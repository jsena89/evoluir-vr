/* global AFRAME, THREE, EvoluirConfig, EvoluirSync, EvoluirAudioNatureza, EvoluirConforto */
/* Sala de Regulação e Imersão Guiada Sincronizada — Instituto Evoluir VR (D-010)
 *
 * Cenário baseado no Santuário do Riacho (validado no Meta Quest 2), otimizado
 * para participantes sentados, sem necessidade de controles ou menus complexos.
 * Todo o controle em tempo real é feito pelo Painel do Facilitador.
 */
(function () {
  "use strict";

  var NIVEL_AGUA = -0.52;
  var MURO_OESTE = -13.5;
  var MURO_LESTE = 13.5;
  var MURO_NORTE = -15.5;
  var MURO_SUL = 12.5;

  // =========================================================================
  // 1. GERADOR PROCEDURAL DE TEXTURAS PBR (ZERO DOWNLOAD EXTERNO NA REDE)
  // =========================================================================
  function hash2D(ix, iy) {
    var n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function valueNoise2D(x, y, periodoX, periodoY) {
    var xi = Math.floor(x);
    var yi = Math.floor(y);
    var xf = x - xi;
    var yf = y - yi;
    var u = xf * xf * (3 - 2 * xf);
    var v = yf * yf * (3 - 2 * yf);

    var x0 = ((xi % periodoX) + periodoX) % periodoX;
    var x1 = (x0 + 1) % periodoX;
    var y0 = ((yi % periodoY) + periodoY) % periodoY;
    var y1 = (y0 + 1) % periodoY;

    var a = hash2D(x0, y0);
    var b = hash2D(x1, y0);
    var c = hash2D(x0, y1);
    var d = hash2D(x1, y1);

    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function fbmTileable(u, v, freqX, freqY, oitavas) {
    var total = 0;
    var amp = 0.5;
    var norm = 0;
    var fx = freqX;
    var fy = freqY;
    for (var o = 0; o < oitavas; o++) {
      total += valueNoise2D(u * fx, v * fy, fx, fy) * amp;
      norm += amp;
      amp *= 0.5;
      fx *= 2;
      fy *= 2;
    }
    return total / norm;
  }

  function criarNormalMapDeAltura(alturas, size, forca) {
    var canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext("2d");
    var img = ctx.createImageData(size, size);
    var data = img.data;

    for (var y = 0; y < size; y++) {
      var ym = (y - 1 + size) % size;
      var yp = (y + 1) % size;
      for (var x = 0; x < size; x++) {
        var xm = (x - 1 + size) % size;
        var xp = (x + 1) % size;
        var hL = alturas[y * size + xm];
        var hR = alturas[y * size + xp];
        var hU = alturas[ym * size + x];
        var hD = alturas[yp * size + x];
        var dx = (hL - hR) * forca;
        var dy = (hU - hD) * forca;
        var dz = 1.0;
        var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        var idx = (y * size + x) * 4;
        data[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function criarTexturaPBR(tipo, repX, repY) {
    var size = 256;
    var canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext("2d");
    var img = ctx.createImageData(size, size);
    var d = img.data;
    var alturas = new Float32Array(size * size);

    for (var y = 0; y < size; y++) {
      var v = y / size;
      for (var x = 0; x < size; x++) {
        var u = x / size;
        var idx = (y * size + x) * 4;
        var r = 128;
        var g = 128;
        var b = 128;
        var h = 0.5;

        if (tipo === "madeira") {
          var faixa = Math.floor(v * 6);
          var junta = (v * 6) % 1;
          var fenda = junta < 0.035 || junta > 0.965 ? 0.45 : 1.0;
          var fibra = fbmTileable(u, v + faixa * 0.13, 3, 28, 3);
          var anel = Math.sin((v * 24 + fibra * 3.8) * Math.PI) * 0.5 + 0.5;
          var tom = (0.76 + anel * 0.24) * fenda;
          r = Math.round(138 * tom);
          g = Math.round(98 * tom);
          b = Math.round(66 * tom);
          h = fibra * 0.65 * fenda;
        } else if (tipo === "muro") {
          var row = Math.floor(v * 6);
          var colOff = (row % 2) * 0.5;
          var bx = (u * 4 + colOff) % 1;
          var by = (v * 6) % 1;
          var argamassa = bx < 0.04 || bx > 0.96 || by < 0.05 || by > 0.95;
          var gran = fbmTileable(u, v, 10, 10, 3);
          if (argamassa) {
            r = Math.round(130 + gran * 18);
            g = Math.round(126 + gran * 16);
            b = Math.round(118 + gran * 16);
            h = 0.25;
          } else {
            var matiz = 0.84 + hash2D(Math.floor(u * 4 + colOff), row) * 0.22;
            r = Math.round((152 + gran * 36) * matiz);
            g = Math.round((146 + gran * 34) * matiz);
            b = Math.round((134 + gran * 30) * matiz);
            h = 0.65 + gran * 0.35;
          }
        } else if (tipo === "pedra") {
          var n1 = fbmTileable(u, v, 8, 8, 4);
          var base = 112 + n1 * 56;
          r = Math.round(base);
          g = Math.round(base * 0.99);
          b = Math.round(base * 0.94);
          h = n1;
        } else if (tipo === "casca") {
          var sulco = fbmTileable(u, v, 16, 4, 4);
          r = Math.round(74 + sulco * 46);
          g = Math.round(56 + sulco * 34);
          b = Math.round(42 + sulco * 24);
          h = sulco;
        } else {
          var solo = fbmTileable(u, v, 10, 10, 4);
          r = Math.round(162 + solo * 48);
          g = Math.round(176 + solo * 44);
          b = Math.round(150 + solo * 40);
          h = solo;
        }

        d[idx] = Math.min(255, Math.max(0, r));
        d[idx + 1] = Math.min(255, Math.max(0, g));
        d[idx + 2] = Math.min(255, Math.max(0, b));
        d[idx + 3] = 255;
        alturas[y * size + x] = h;
      }
    }

    ctx.putImageData(img, 0, 0);
    var map = new THREE.CanvasTexture(canvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repX || 1, repY || 1);
    if (THREE.SRGBColorSpace) {
      map.colorSpace = THREE.SRGBColorSpace;
    }

    var normalCanvas = criarNormalMapDeAltura(alturas, size, 2.2);
    var normalMap = new THREE.CanvasTexture(normalCanvas);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(repX || 1, repY || 1);

    return { map: map, normalMap: normalMap };
  }

  // Batching (#21): une geometrias estaticas com o mesmo material em 1 unica chamada de GPU
  function mesclarGeometrias(listaGeos) {
    var naoIndexadas = [];
    var totalVerts = 0;
    for (var i = 0; i < listaGeos.length; i++) {
      var g = listaGeos[i].index ? listaGeos[i].toNonIndexed() : listaGeos[i];
      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      naoIndexadas.push(g);
      totalVerts += g.attributes.position.count;
    }

    var positions = new Float32Array(totalVerts * 3);
    var normals = new Float32Array(totalVerts * 3);
    var uvs = new Float32Array(totalVerts * 2);
    var offset = 0;

    for (var j = 0; j < naoIndexadas.length; j++) {
      var geo = naoIndexadas[j];
      var count = geo.attributes.position.count;
      positions.set(geo.attributes.position.array, offset * 3);
      normals.set(geo.attributes.normal.array, offset * 3);
      if (geo.attributes.uv) {
        uvs.set(geo.attributes.uv.array, offset * 2);
      }
      offset += count;
    }

    var merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    return merged;
  }

  // Mapa de brilho/umidade (#4) para o deck de madeira (borda proxima ao riacho mais umida)
  function criarRoughnessMapDeck() {
    var canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext("2d");
    var grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#7e7e7e"); // borda norte (perto do riacho): mais brilhante/umida
    grad.addColorStop(0.28, "#bdbdbd");
    grad.addColorStop(1.0, "#d4d4d4"); // centro/sul: madeira mais seca/fosca
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 420; i++) {
      var x = hash2D(i, 7) * 256;
      var y = hash2D(i, 19) * 256;
      var v = 135 + Math.round(hash2D(i, 31) * 75);
      ctx.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.16)";
      ctx.fillRect(x, y, 22, 2);
    }
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  // Textura radial de Ambient Occlusion de contato (#8)
  function criarTexturaAOContato() {
    var canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    var ctx = canvas.getContext("2d");
    var g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, "rgba(14, 22, 16, 0.62)");
    g.addColorStop(0.48, "rgba(16, 24, 18, 0.34)");
    g.addColorStop(0.8, "rgba(18, 26, 20, 0.10)");
    g.addColorStop(1.0, "rgba(18, 26, 20, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  // Textura radial de halo luminoso (#17) para lanternas (substituto leve do Bloom em VR)
  function criarTexturaHaloLanterna() {
    var canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    var ctx = canvas.getContext("2d");
    var g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0.0, "rgba(255, 244, 205, 0.95)");
    g.addColorStop(0.28, "rgba(255, 190, 96, 0.52)");
    g.addColorStop(0.62, "rgba(255, 148, 56, 0.14)");
    g.addColorStop(1.0, "rgba(255, 130, 40, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  // Textura de feixe solar volumetrico falso (#13)
  function criarTexturaFeixeSolar() {
    var canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 256;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 128, 256);

    var gVert = ctx.createLinearGradient(0, 0, 0, 256);
    gVert.addColorStop(0.0, "rgba(255, 245, 215, 0.0)");
    gVert.addColorStop(0.18, "rgba(255, 242, 205, 0.42)");
    gVert.addColorStop(0.65, "rgba(255, 232, 185, 0.16)");
    gVert.addColorStop(1.0, "rgba(255, 225, 170, 0.0)");
    ctx.fillStyle = gVert;
    ctx.fillRect(0, 0, 128, 256);

    // Mascaramento horizontal para bordas macias sem recorte reto
    ctx.globalCompositeOperation = "destination-in";
    var gHor = ctx.createLinearGradient(0, 0, 128, 0);
    gHor.addColorStop(0.0, "rgba(0,0,0,0)");
    gHor.addColorStop(0.28, "rgba(0,0,0,0.85)");
    gHor.addColorStop(0.5, "rgba(0,0,0,1)");
    gHor.addColorStop(0.72, "rgba(0,0,0,0.85)");
    gHor.addColorStop(1.0, "rgba(0,0,0,0)");
    ctx.fillStyle = gHor;
    ctx.fillRect(0, 0, 128, 256);
    return new THREE.CanvasTexture(canvas);
  }

  // Panorama de serra e mata distante atmosferica (#23 Billboard) — sem formas blocadas
  function criarTexturaFlorestaBillboard() {
    var w = 2048;
    var h = 512;
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);

    // Funcao de ruido multi-oitava para contorno organico de montanhas e copas
    function perfilSerra(xNorm, seedOff) {
      var a = xNorm * Math.PI * 2;
      return (
        Math.sin(a * 2 + seedOff) * 0.42 +
        Math.sin(a * 5 + seedOff * 1.7) * 0.26 +
        Math.cos(a * 11 + seedOff * 2.3) * 0.15 +
        Math.sin(a * 23 + seedOff * 0.9) * 0.09 +
        Math.cos(a * 47 + seedOff * 3.1) * 0.05 +
        Math.sin(a * 95 + seedOff * 1.3) * 0.03
      );
    }

    // Camada 1: cordilheira distante bem diluida na nevoa atmosferica
    var gDist = ctx.createLinearGradient(0, h * 0.34, 0, h);
    gDist.addColorStop(0.0, "rgba(116, 138, 128, 0.48)");
    gDist.addColorStop(0.55, "rgba(92, 114, 102, 0.58)");
    gDist.addColorStop(1.0, "rgba(72, 92, 80, 0.72)");
    ctx.fillStyle = gDist;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var x1 = 0; x1 <= w; x1 += 4) {
      var n1 = x1 / w;
      var y1 = h * 0.52 - perfilSerra(n1, 0.5) * 62;
      ctx.lineTo(x1, y1);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Camada 2: encosta arborizada intermediaria com recorte fino de vegetacao
    var gMid = ctx.createLinearGradient(0, h * 0.5, 0, h);
    gMid.addColorStop(0.0, "rgba(62, 86, 66, 0.72)");
    gMid.addColorStop(0.5, "rgba(48, 70, 52, 0.85)");
    gMid.addColorStop(1.0, "rgba(34, 52, 38, 0.95)");
    ctx.fillStyle = gMid;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var x2 = 0; x2 <= w; x2 += 2) {
      var n2 = x2 / w;
      var serra = perfilSerra(n2, 2.4) * 38;
      // Textura miuda de copas naturais no topo da encosta (2 a 7 px, nao circulos grandes)
      var folhagem =
        Math.abs(Math.sin(n2 * Math.PI * 2 * 130)) * 7 +
        Math.abs(Math.cos(n2 * Math.PI * 2 * 240 + 1.2)) * 5;
      var y2 = h * 0.66 - serra - folhagem;
      ctx.lineTo(x2, y2);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Nevoa na base para integrar atras dos muros sem linha dura
    var gBase = ctx.createLinearGradient(0, h * 0.82, 0, h);
    gBase.addColorStop(0, "rgba(28, 42, 32, 0.0)");
    gBase.addColorStop(1, "rgba(24, 36, 28, 0.92)");
    ctx.fillStyle = gBase;
    ctx.fillRect(0, h * 0.82, w, h * 0.18);

    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  // Textura de silhueta real de folha (para folhas secas no chao e folhas caindo no vento)
  function criarTexturaFolha() {
    var canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 64, 64);

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(6, 32);
    ctx.quadraticCurveTo(28, 8, 58, 32);
    ctx.quadraticCurveTo(28, 56, 6, 32);
    ctx.closePath();
    ctx.fill();

    // Nervura central sutil
    ctx.strokeStyle = "rgba(180, 195, 165, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 32);
    ctx.lineTo(54, 32);
    ctx.stroke();

    var tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  // Textura de nevoa baixa translúcida sobre o riacho
  function criarTexturaNevoaAgua() {
    var canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);
    var g = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    g.addColorStop(0.0, "rgba(255, 255, 255, 0.52)");
    g.addColorStop(0.45, "rgba(255, 255, 255, 0.22)");
    g.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }

  // Textura de anel de espuma na agua ao redor de rochas
  function criarTexturaEspumaRocha() {
    var canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 128, 128);
    var g = ctx.createRadialGradient(64, 64, 24, 64, 64, 60);
    g.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
    g.addColorStop(0.55, "rgba(235, 248, 252, 0.42)");
    g.addColorStop(0.76, "rgba(245, 252, 255, 0.26)");
    g.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  // =========================================================================
  // 2. TOPOGRAFIA DO VALE ABERTO E PRESETS (4 HORARIOS)
  // =========================================================================
  function centroRiachoX(z) {
    // Curva natural mais acentuada ao fundo para esconder a curva do rio atras da encosta
    var curvaFundo = z < -10 ? Math.pow((-10 - z) * 0.16, 1.6) * 2.2 : 0;
    return 2.2 + Math.sin(z * 0.13) * 1.45 + curvaFundo;
  }

  function larguraRiacho(z) {
    return 2.2 + Math.cos(z * 0.11) * 0.32;
  }

  function alturaTerreno(x, z) {
    var distRio = Math.abs(x - centroRiachoX(z));
    var larg = larguraRiacho(z);
    var perfilRio = Math.min(1, Math.max(0, (distRio - (larg - 0.5)) / 2.6));
    var suave = perfilRio * perfilRio * (3 - 2 * perfilRio);
    var base = -1.02 + suave * 1.02;
    var ondulacao =
      (Math.sin(x * 0.19 + 0.5) * Math.cos(z * 0.16) * 0.28 +
        Math.sin((x - z) * 0.11) * 0.22 +
        Math.cos(x * 0.08 + z * 0.09) * 0.26) *
      suave;

    // Colinas baixas assimetricas nas bordas (sem paredes ingremes nem canal artificial)
    var raioVale = Math.hypot(x * 0.85, (z + 2.0) * 0.78);
    var fatorEncosta = Math.max(0, (raioVale - 11.0) / 16.0);
    var assimetria = 0.72 + 0.48 * Math.sin(Math.atan2(z, x) * 2.0 + 0.9);
    var elevacaoEncosta = fatorEncosta * fatorEncosta * 2.1 * assimetria * suave;

    var deckDist = Math.hypot(x, z);
    var planoDeck = Math.min(1, Math.max(0, (deckDist - 3.1) / 2.5));
    return (base + ondulacao + elevacaoEncosta) * planoDeck - 0.08 * (1 - planoDeck);
  }

  var PRESETS_CLIMA = {
    amanhecer: {
      nome: "Amanhecer",
      skyRotY: 0.0, // Sol da foto HDRI nasce a Leste (+X, -Z)
      ceuTop: "#365c87",
      ceuMeio: "#829bb5",
      ceuLaranjaAlto: "#e09f74",
      ceuHorizonte: "#ffb469",
      ceuBase: "#4f6859",
      solCor: "#ffd296",
      solIntensidade: 2.25,
      solPos: [38, 6.2, -26],
      solVisivel: true,
      ambCor: "#e0c6b0",
      ambIntensidade: 0.68,
      hemiCeu: "#ffe4c4",
      hemiChao: "#425943",
      fogCor: "#d9a984",
      fogDensidade: 0.011,
      aguaFunda: "#134b52",
      aguaRasa: "#2d827d",
      aguaReflexo: "#ffad69",
      exposure: 1.04,
      lanternaIntensidade: 0.45,
      vagalumes: false,
      estrelasVisivel: 0.0,
      nuvemCor: "255,196,142"
    },
    meiodia: {
      nome: "Meio-Dia",
      skyRotY: -0.45, // Sol alto sobre o vale
      ceuTop: "#2467b0",
      ceuMeio: "#6eb0e0",
      ceuLaranjaAlto: "#a8d4ef",
      ceuHorizonte: "#d9effa",
      ceuBase: "#4a7357",
      solCor: "#fffaf0",
      solIntensidade: 2.45,
      solPos: [14, 38, -28],
      solVisivel: true,
      ambCor: "#d6e8f7",
      ambIntensidade: 0.82,
      hemiCeu: "#dff0ff",
      hemiChao: "#516b4a",
      fogCor: "#c8e0ea",
      fogDensidade: 0.0078,
      aguaFunda: "#0f5e70",
      aguaRasa: "#2ea3ab",
      aguaReflexo: "#d4eefc",
      exposure: 1.03,
      lanternaIntensidade: 0.05,
      vagalumes: false,
      estrelasVisivel: 0.0,
      nuvemCor: "255,255,255"
    },
    pordosol: {
      nome: "Pôr do Sol",
      skyRotY: Math.PI, // 180 graus oposto ao Amanhecer: Sol se poe a Oeste (-X, +Z)
      ceuTop: "#1f2e57",
      ceuMeio: "#6d567a",
      ceuLaranjaAlto: "#d46f5c",
      ceuHorizonte: "#ff723b",
      ceuBase: "#3b353c",
      solCor: "#ff7c43",
      solIntensidade: 2.0,
      solPos: [-38, 5.5, 26],
      solVisivel: true,
      ambCor: "#c79194",
      ambIntensidade: 0.52,
      hemiCeu: "#f0a786",
      hemiChao: "#3d3734",
      fogCor: "#c48472",
      fogDensidade: 0.0125,
      aguaFunda: "#1c384a",
      aguaRasa: "#3c6670",
      aguaReflexo: "#ff9b66",
      exposure: 1.0,
      lanternaIntensidade: 1.35,
      vagalumes: false,
      estrelasVisivel: 0.18,
      nuvemCor: "255,168,128"
    },
    crepusculo: {
      nome: "Crepúsculo",
      skyRotY: 0.15, // Lua real do HDRI no quadrante superior direito
      ceuTop: "#040a14",
      ceuMeio: "#0a172b",
      ceuLaranjaAlto: "#132945",
      ceuHorizonte: "#1f3c57",
      ceuBase: "#0a131c",
      solCor: "#8fb7e6",
      solIntensidade: 0.45,
      solPos: [28, 16, -28],
      solVisivel: false,
      ambCor: "#365173",
      ambIntensidade: 0.24,
      hemiCeu: "#3c5b82",
      hemiChao: "#111b1b",
      fogCor: "#0e1c2b",
      fogDensidade: 0.0145,
      aguaFunda: "#061521",
      aguaRasa: "#123244",
      aguaReflexo: "#5278a1",
      exposure: 0.84,
      lanternaIntensidade: 2.2,
      vagalumes: true,
      estrelasVisivel: 0.85,
      nuvemCor: "96,130,170"
    }
  };

  function gerarTexturaCeu(preset) {
    var w = 1024;
    var h = 512;
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");

    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, preset.ceuTop);
    grad.addColorStop(0.26, preset.ceuMeio);
    grad.addColorStop(0.41, preset.ceuLaranjaAlto);
    grad.addColorStop(0.5, preset.ceuHorizonte);
    grad.addColorStop(0.58, preset.ceuBase);
    grad.addColorStop(1.0, preset.ceuBase);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (preset.solVisivel && preset.solPos[1] < 12) {
      var angSol = Math.atan2(preset.solPos[0], preset.solPos[2]);
      var uSol = 0.75 - angSol / (Math.PI * 2);
      uSol = ((uSol % 1) + 1) % 1;
      var sx = uSol * w;
      var sy = h * 0.48;
      var glow = ctx.createRadialGradient(sx, sy, 16, sx, sy, 260);
      glow.addColorStop(0.0, "rgba(255, 224, 150, 0.78)");
      glow.addColorStop(0.32, "rgba(255, 146, 62, 0.45)");
      glow.addColorStop(0.7, "rgba(240, 102, 46, 0.14)");
      glow.addColorStop(1.0, "rgba(240, 102, 46, 0.0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }

    var seed = 55;
    function rand() {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    }
    for (var i = 0; i < 36; i++) {
      var cx = rand() * w;
      var cy = h * (0.2 + rand() * 0.24);
      var rx = 55 + rand() * 125;
      var ry = 10 + rand() * 19;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      var g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      g.addColorStop(0, "rgba(" + preset.nuvemCor + "," + (preset.vagalumes ? 0.08 : 0.24) + ")");
      g.addColorStop(1, "rgba(" + preset.nuvemCor + ",0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.wrapS = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  // =========================================================================
  // 3. SHADERS: AGUA CORRENDO, ESTRELAS 3D E VAGALUMES
  // =========================================================================
  function criarMaterialAgua(preset) {
    var vertexShader = [
      "uniform float uTime;",
      "varying vec3 vWorldPos;",
      "varying vec2 vUv;",
      "void main() {",
      "  vUv = uv;",
      "  vec3 pos = position;",
      "  float onda1 = sin(pos.z * 1.45 - uTime * 2.1 + pos.x * 0.85) * 0.022;",
      "  float onda2 = cos(pos.x * 2.3 - uTime * 1.5 - pos.z * 1.15) * 0.014;",
      "  pos.y += onda1 + onda2;",
      "  vec4 worldPosition = modelMatrix * vec4(pos, 1.0);",
      "  vWorldPos = worldPosition.xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * worldPosition;",
      "}"
    ].join("\n");

    var fragmentShader = [
      "uniform float uTime;",
      "uniform vec3 uDeepColor;",
      "uniform vec3 uShallowColor;",
      "uniform vec3 uSkyColor;",
      "uniform vec3 uSunColor;",
      "uniform vec3 uSunDir;",
      "uniform vec3 uFogColor;",
      "uniform float uFogDensity;",
      "varying vec3 vWorldPos;",
      "varying vec2 vUv;",
      "float onda(vec2 p) {",
      "  return sin(p.x * 3.0 + p.y * 2.6) * 0.45 +",
      "         cos(p.x * 5.6 - p.y * 4.4) * 0.30 +",
      "         sin(p.y * 9.5 + p.x * 2.4) * 0.25;",
      "}",
      "void main() {",
      "  vec2 fluxo1 = vWorldPos.xz * 0.78 + vec2(0.0, -uTime * 1.02);",
      "  vec2 fluxo2 = vWorldPos.xz * 1.50 + vec2(uTime * 0.16, -uTime * 1.60);",
      "  float h0 = onda(fluxo1) * 0.58 + onda(fluxo2) * 0.42;",
      "  float hx = onda(fluxo1 + vec2(0.08, 0.0)) * 0.58 + onda(fluxo2 + vec2(0.08, 0.0)) * 0.42;",
      "  float hz = onda(fluxo1 + vec2(0.0, 0.08)) * 0.58 + onda(fluxo2 + vec2(0.0, 0.08)) * 0.42;",
      "  vec3 N = normalize(vec3((h0 - hx) * 1.1, 1.0, (h0 - hz) * 1.1));",
      "  vec3 V = normalize(cameraPosition - vWorldPos);",
      "  vec3 L = normalize(uSunDir);",
      "  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);",
      "  float borda = abs(vUv.x - 0.5) * 2.0;",
      "  // Transparencia e caustics refratados nas margens rasas (#10 Water Refraction leve)",
      "  float raso = smoothstep(0.32, 0.92, borda);",
      "  float caustic = pow(max(0.0, sin(vWorldPos.x * 8.5 + h0 * 3.4) * cos(vWorldPos.z * 7.2 - uTime * 2.4 + h0 * 2.8)), 3.0);",
      "  vec3 corAgua = mix(uDeepColor, uShallowColor, smoothstep(0.10, 0.90, borda));",
      "  corAgua += uSunColor * caustic * raso * 0.28;",
      "  vec3 corFinal = mix(corAgua, uSkyColor, clamp(fresnel * 0.78 + 0.12, 0.0, 0.85));",
      "  vec3 H = normalize(L + V);",
      "  float spec = pow(max(dot(N, H), 0.0), 56.0) * 0.95;",
      "  corFinal += uSunColor * spec;",
      "  float linhasFluxo = smoothstep(0.52, 0.95, sin(vWorldPos.x * 4.5 + h0 * 2.2) * cos(vWorldPos.z * 0.8 - uTime * 2.0));",
      "  float espumaMargem = smoothstep(0.74, 0.96, borda) * (0.45 + 0.55 * smoothstep(0.1, 0.65, h0));",
      "  float espumaCrista = smoothstep(0.55, 0.92, h0) * 0.22 + linhasFluxo * 0.15;",
      "  corFinal = mix(corFinal, vec3(0.93, 0.97, 0.98), clamp(espumaMargem * 0.62 + espumaCrista, 0.0, 0.70));",
      "  float dist = length(cameraPosition - vWorldPos);",
      "  float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));",
      "  corFinal = mix(corFinal, uFogColor, clamp(fogFactor, 0.0, 1.0));",
      "  // Centro mais fundo e opaco, margens translucidas revelando os seixos submersos reais",
      "  float alfaProfundidade = mix(0.86, 0.34, raso);",
      "  float alfaBase = mix(alfaProfundidade, 0.92, fresnel);",
      "  float alfa = smoothstep(1.0, 0.82, borda) * alfaBase;",
      "  gl_FragColor = vec4(corFinal, alfa);",
      "}"
    ].join("\n");

    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(preset.aguaFunda) },
        uShallowColor: { value: new THREE.Color(preset.aguaRasa) },
        uSkyColor: { value: new THREE.Color(preset.aguaReflexo) },
        uSunColor: { value: new THREE.Color(preset.solCor) },
        uSunDir: { value: new THREE.Vector3(preset.solPos[0], preset.solPos[1], preset.solPos[2]).normalize() },
        uFogColor: { value: new THREE.Color(preset.fogCor) },
        uFogDensity: { value: preset.fogDensidade }
      },
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      transparent: true,
      side: THREE.DoubleSide
    });
  }

  function criarMaterialEstrelas() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uVisivel: { value: 0.0 }
      },
      vertexShader: [
        "uniform float uTime;",
        "uniform float uVisivel;",
        "attribute float aSize;",
        "attribute float aPhase;",
        "attribute float aTwinkle;",
        "attribute vec3 aColor;",
        "varying vec3 vColor;",
        "varying float vAlpha;",
        "void main() {",
        "  vColor = aColor;",
        "  vAlpha = uVisivel * (0.80 + 0.20 * sin(uTime * aTwinkle + aPhase));",
        "  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);",
        "  gl_PointSize = aSize;",
        "  gl_Position = projectionMatrix * mvPosition;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "varying vec3 vColor;",
        "varying float vAlpha;",
        "void main() {",
        "  if (vAlpha < 0.01) discard;",
        "  vec2 p = gl_PointCoord - vec2(0.5);",
        "  float d = length(p) * 2.0;",
        "  if (d > 1.0) discard;",
        "  float core = pow(max(0.0, 1.0 - d), 4.0);",
        "  float halo = pow(max(0.0, 1.0 - d), 1.8) * 0.25;",
        "  gl_FragColor = vec4(vColor, clamp(core * 1.45 + halo, 0.0, 1.0) * vAlpha);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
  }

  function criarMaterialVagalumes() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uVisivel: { value: 0.0 }
      },
      vertexShader: [
        "uniform float uTime;",
        "uniform float uVisivel;",
        "attribute float aPhase;",
        "attribute float aSpeed;",
        "attribute float aSize;",
        "varying float vGlow;",
        "void main() {",
        "  vec3 pos = position;",
        "  pos.x += sin(uTime * 0.42 + aPhase) * 0.85;",
        "  pos.y += cos(uTime * 0.36 + aPhase * 1.3) * 0.45;",
        "  pos.z += cos(uTime * 0.38 + aPhase * 0.8) * 0.85;",
        "  float onda = sin(uTime * aSpeed + aPhase);",
        "  vGlow = smoothstep(0.35, 0.96, onda) * uVisivel;",
        "  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);",
        "  gl_PointSize = aSize * (205.0 / max(1.5, -mvPosition.z)) * (0.55 + 0.55 * vGlow);",
        "  gl_Position = projectionMatrix * mvPosition;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "varying float vGlow;",
        "void main() {",
        "  if (vGlow < 0.01) discard;",
        "  vec2 c = gl_PointCoord - vec2(0.5);",
        "  float d = length(c) * 2.0;",
        "  if (d > 1.0) discard;",
        "  float core = smoothstep(1.0, 0.0, d);",
        "  vec3 cor = mix(vec3(0.76, 0.96, 0.42), vec3(1.0, 0.95, 0.65), core);",
        "  gl_FragColor = vec4(cor, core * core * vGlow * 0.95);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
  }

  // =========================================================================
  // 4. COMPONENTE DE PLACA 3D LEGIVEL (CANVAS ALTA DEFINICAO)
  // =========================================================================
  AFRAME.registerComponent("placa-canvas-3d", {
    schema: {
      titulo: { type: "string", default: "" },
      subtitulo: { type: "string", default: "" },
      corFundo: { type: "string", default: "#f8fbfa" },
      corBorda: { type: "string", default: "#2c7471" },
      corTexto: { type: "string", default: "#172b2a" },
      largura: { type: "number", default: 2.3 },
      altura: { type: "number", default: 0.62 }
    },
    init: function () {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 1024;
      this.canvas.height = 300;
      this.tex = new THREE.CanvasTexture(this.canvas);
      if (THREE.SRGBColorSpace) {
        this.tex.colorSpace = THREE.SRGBColorSpace;
      }
      var geo = new THREE.PlaneGeometry(this.data.largura, this.data.altura);
      var mat = new THREE.MeshBasicMaterial({
        map: this.tex,
        transparent: true,
        opacity: 0.94,
        depthTest: false
      });
      this.mesh = new THREE.Mesh(geo, mat);
      this.mesh.renderOrder = 20;
      this.el.setObject3D("mesh", this.mesh);
      this.desenhar();
    },
    update: function () {
      this.desenhar();
    },
    desenhar: function () {
      var ctx = this.canvas.getContext("2d");
      var w = this.canvas.width;
      var h = this.canvas.height;
      ctx.clearRect(0, 0, w, h);

      var r = 34;
      ctx.beginPath();
      ctx.moveTo(r + 8, 8);
      ctx.lineTo(w - r - 8, 8);
      ctx.quadraticCurveTo(w - 8, 8, w - 8, r + 8);
      ctx.lineTo(w - 8, h - r - 8);
      ctx.quadraticCurveTo(w - 8, h - 8, w - r - 8, h - 8);
      ctx.lineTo(r + 8, h - 8);
      ctx.quadraticCurveTo(8, h - 8, 8, h - r - 8);
      ctx.lineTo(8, r + 8);
      ctx.quadraticCurveTo(8, 8, r + 8, 8);
      ctx.closePath();

      ctx.fillStyle = this.data.corFundo;
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = this.data.corBorda;
      ctx.stroke();

      ctx.fillStyle = this.data.corTexto;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      var titulo = (this.data.titulo || "").trim();
      var subtitulo = (this.data.subtitulo || "").trim();

      function quebrarLinhas(texto, maxWidth, font) {
        ctx.font = font;
        var palavras = texto.split(/\s+/);
        var linhas = [];
        var atual = "";
        for (var i = 0; i < palavras.length; i++) {
          var teste = atual ? atual + " " + palavras[i] : palavras[i];
          if (ctx.measureText(teste).width > maxWidth && atual) {
            linhas.push(atual);
            atual = palavras[i];
          } else {
            atual = teste;
          }
        }
        if (atual) {
          linhas.push(atual);
        }
        return linhas;
      }

      if (subtitulo) {
        ctx.font = "700 46px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillText(titulo, w / 2, h * 0.34, w - 90);
        var linhasSub = quebrarLinhas(
          subtitulo,
          w - 110,
          "500 34px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        );
        ctx.font = "500 34px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        var inicioY = h * 0.64 - ((linhasSub.length - 1) * 42) / 2;
        for (var j = 0; j < linhasSub.length; j++) {
          ctx.fillText(linhasSub[j], w / 2, inicioY + j * 42);
        }
      } else {
        var linhasTit = quebrarLinhas(
          titulo,
          w - 100,
          "600 46px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        );
        ctx.font = "600 46px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        var yIni = h / 2 - ((linhasTit.length - 1) * 58) / 2;
        for (var k = 0; k < linhasTit.length; k++) {
          ctx.fillText(linhasTit[k], w / 2, yIni + k * 58);
        }
      }

      this.tex.needsUpdate = true;
    }
  });

  // =========================================================================
  // 5. COMPONENTE PRINCIPAL DA CENA DA SALA DE REGULACAO (SENTADO)
  // =========================================================================
  AFRAME.registerComponent("sala-regulacao-vr", {
    init: function () {
      var self = this;
      var sceneEl = this.el;

      this.copasVento = [];
      this.passaros = [];
      this.lanternasLuz = [];
      this.lanternasVidro = [];
      this.lanternasHalo = [];
      this.lanternasFallback = [];
      this.feixesVolumetricos = [];
      this.nevoaAguaCamadas = [];
      this.espumasRochas = [];
      this.folhasCaindo = [];
      this.folhasCaindoMesh = null;
      this.folhaDummy = new THREE.Object3D();
      this.libelulas = [];
      this.grupoLibelulas = null;
      this.grupoPassaros = null;
      this.obstaculosColisao = [];
      this.copasArvoresReais = [];
      this.teclasMov = {};
      this.distPassoAcum = 0;
      this.ultimoSnapTurnMs = 0;
      this.onPassoCallback = null;
      this.camDirTemp = new THREE.Vector3();
      this.camDirRight = new THREE.Vector3();
      this.florestaBillboardMat = null;
      this.aoContatoMesh = null;
      this.aoContatoCount = 0;
      this.aoDummy = new THREE.Object3D();
      this.texHaloLanterna = criarTexturaHaloLanterna();
      this.petalasExternas = [];
      this.petalasInternas = [];
      this.silhuetasGrupo = [];
      this.forcaVento = 1.0;
      this.climaAtual = "amanhecer";
      this.modoLotus = "quietude";
      this.perspectivaAtual = "deck";
      this.indiceCalma = 0.25;
      this.ultimaQuat = new THREE.Quaternion();
      this.quatTemp = new THREE.Quaternion();
      this.temQuatAnterior = false;
      this.cacheEnv = {};
      this.cachePmrem = {};
      this.framesFps = 0;
      this.ultimoFpsMs = performance.now();
      this.fpsAtual = 60;
      this.modelosCarregados = false;
      this.grupoFallbackNatureza = new THREE.Group();
      this.grupoModelosReais = new THREE.Group();

      var renderer = sceneEl.renderer;
      if (renderer) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = PRESETS_CLIMA.amanhecer.exposure;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
      this.pmrem = renderer ? new THREE.PMREMGenerator(renderer) : null;
      if (this.pmrem) {
        this.pmrem.compileEquirectangularShader();
      }
      this.texLoader = new THREE.TextureLoader();

      this.pbrMadeira = criarTexturaPBR("madeira", 2, 2);
      this.pbrMuro = criarTexturaPBR("muro", 6, 1.5);
      this.pbrPedra = criarTexturaPBR("pedra", 2, 2);
      this.pbrCasca = criarTexturaPBR("casca", 2, 2);
      this.pbrSolo = criarTexturaPBR("solo", 14, 14);

      this.mundo = new THREE.Group();
      sceneEl.object3D.add(this.mundo);
      this.mundo.add(this.grupoFallbackNatureza);
      this.mundo.add(this.grupoModelosReais);

      this.criarIluminacao();
      this.criarCeuCupula();
      this.criarEstrelas();
      this.criarTerrenoVale();
      this.criarSistemaAOContato();
      this.criarSeixosInstanciados();
      this.criarFolhasSecasNoChao();
      this.criarRiachoAnimado();
      this.criarEspumaRochas();
      this.criarNevoaRiacho();
      this.criarDeckEArquitetura();
      this.criarPedrasESamambaias();
      this.criarFlorestaOrganica();
      this.criarHorizonteFlorestaBillboard();
      this.criarFeixesVolumetricos();
      this.criarFolhasCaindo();
      this.criarLibelulas();
      this.criarPassaros();
      this.criarVagalumes();
      this.criarFlorDeLotusEGuiaRespiratorio();
      this.criarPresencaGrupoSilenciosa();
      this.carregarModelos3DProfissionais();
      this.iniciarControlesCaminhada();

      this.perspectivas = {
        deck: { x: 0, y: 0, z: 0, rotY: 0 },
        margem: { x: -0.9, y: alturaTerreno(-0.9, -4.4), z: -4.4, rotY: -22 },
        mirante: { x: -6.2, y: alturaTerreno(-6.2, -3.5), z: -3.5, rotY: -44 }
      };

      this.aplicarClima("amanhecer");

      window.SalaRegulacaoAPI = {
        aplicarClima: function (chave) {
          self.aplicarClima(chave);
        },
        definirVento: function (nivel) {
          self.forcaVento = Math.max(0.2, Math.min(2.2, Number(nivel) || 1.0));
        },
        definirModoLotus: function (modo) {
          self.modoLotus = modo || "quietude";
        },
        definirPresencaGrupo: function (visivel) {
          if (self.grupoPresenca) {
            self.grupoPresenca.visible = !!visivel;
          }
        },
        definirCallbackPasso: function (fn) {
          self.onPassoCallback = typeof fn === "function" ? fn : null;
        },
        trocarPerspectiva: function (chave, controladorConforto) {
          self.trocarPerspectiva(chave, controladorConforto);
        },
        obterFpsAtual: function () {
          return self.fpsAtual || 0;
        }
      };
    },

    criarIluminacao: function () {
      var p = PRESETS_CLIMA.amanhecer;
      this.luzSol = new THREE.DirectionalLight(p.solCor, p.solIntensidade);
      this.luzSol.position.set(p.solPos[0], p.solPos[1], p.solPos[2]);
      this.luzSol.castShadow = true;
      this.luzSol.shadow.mapSize.width = 1024;
      this.luzSol.shadow.mapSize.height = 1024;
      this.luzSol.shadow.camera.near = 2;
      this.luzSol.shadow.camera.far = 85;
      this.luzSol.shadow.camera.left = -20;
      this.luzSol.shadow.camera.right = 20;
      this.luzSol.shadow.camera.top = 20;
      this.luzSol.shadow.camera.bottom = -20;
      this.luzSol.shadow.bias = -0.0005;
      this.mundo.add(this.luzSol);

      this.luzAmbiente = new THREE.AmbientLight(p.ambCor, p.ambIntensidade);
      this.mundo.add(this.luzAmbiente);

      this.luzHemi = new THREE.HemisphereLight(p.hemiCeu, p.hemiChao, 0.72);
      this.mundo.add(this.luzHemi);
    },

    // Cupula celeste real com o HDRI 360 rotacionavel (1 unico Sol/Lua fisico, sem esfera falsa)
    criarCeuCupula: function () {
      var geo = new THREE.SphereGeometry(47, 32, 20);
      this.skyDomeMat = new THREE.MeshBasicMaterial({
        color: "#ffffff",
        side: THREE.BackSide,
        fog: false,
        depthWrite: false
      });
      this.skyDome = new THREE.Mesh(geo, this.skyDomeMat);
      this.skyDome.renderOrder = -10;
      this.mundo.add(this.skyDome);
    },

    criarEstrelas: function () {
      var total = 1100;
      var pos = new Float32Array(total * 3);
      var sizes = new Float32Array(total);
      var phases = new Float32Array(total);
      var twinkles = new Float32Array(total);
      var colors = new Float32Array(total * 3);
      var seed = 2026;
      function rand() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }
      var paleta = [
        new THREE.Color("#ffffff"),
        new THREE.Color("#dbeaff"),
        new THREE.Color("#fff1d6")
      ];
      for (var i = 0; i < total; i++) {
        var theta = rand() * Math.PI * 2;
        var phi = Math.acos(0.14 + rand() * 0.86);
        var r = 46;
        pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pos[i * 3 + 1] = r * Math.cos(phi);
        pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        var mag = rand();
        sizes[i] = mag > 0.93 ? 4.8 : mag > 0.75 ? 3.1 : 1.9;
        phases[i] = rand() * Math.PI * 2;
        twinkles[i] = 0.6 + rand() * 1.3;
        var cor = paleta[Math.floor(rand() * paleta.length)];
        var b = 0.72 + rand() * 0.28;
        colors[i * 3] = cor.r * b;
        colors[i * 3 + 1] = cor.g * b;
        colors[i * 3 + 2] = cor.b * b;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
      geo.setAttribute("aTwinkle", new THREE.BufferAttribute(twinkles, 1));
      geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

      this.estrelasMat = criarMaterialEstrelas();
      var pts = new THREE.Points(geo, this.estrelasMat);
      pts.frustumCulled = false;
      this.mundo.add(pts);
    },

    criarTerrenoVale: function () {
      // Vale natural amplo (54x54m) com mistura organica de terra, musgo, folhas secas e cascalho
      var geo = new THREE.PlaneGeometry(54, 54, 112, 112);
      geo.rotateX(-Math.PI / 2);
      var pos = geo.attributes.position;
      var cores = new Float32Array(pos.count * 3);
      var corGrama = new THREE.Color("#486942");
      var corMusgo = new THREE.Color("#3b5a3d");
      var corTerraUmida = new THREE.Color("#564d41");
      var corFolhasSecas = new THREE.Color("#6b593f");
      var corCascalho = new THREE.Color("#635c50");
      var temp = new THREE.Color();

      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i);
        var z = pos.getZ(i) - 1.5;
        pos.setZ(i, z);
        var y = alturaTerreno(x, z);
        pos.setY(i, y);

        var distRio = Math.abs(x - centroRiachoX(z));
        var larg = larguraRiacho(z);
        var mancha1 = Math.sin(x * 0.42 + z * 0.31) * 0.5 + 0.5;
        var mancha2 = Math.cos(x * 0.78 - z * 0.64) * 0.5 + 0.5;

        if (distRio < larg + 0.25) {
          temp.copy(corCascalho);
        } else if (distRio < larg + 1.9) {
          var fMarg = (distRio - (larg + 0.25)) / 1.65;
          temp.copy(corTerraUmida).lerp(corMusgo, fMarg);
        } else {
          temp.copy(corGrama).lerp(corMusgo, mancha1 * 0.55);
          // Manchas naturais de terra e folhas secas caidas sob as arvores e encostas
          if (mancha2 > 0.62) {
            temp.lerp(corFolhasSecas, (mancha2 - 0.62) * 1.45);
          }
          if (y > 0.65) {
            temp.lerp(corMusgo, Math.min(0.65, (y - 0.65) * 0.35));
          }
        }
        var varC = 0.88 + hash2D(Math.round(x * 2), Math.round(z * 2)) * 0.22;
        cores[i * 3] = temp.r * varC;
        cores[i * 3 + 1] = temp.g * varC;
        cores[i * 3 + 2] = temp.b * varC;
      }

      geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
      geo.computeVertexNormals();
      var mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: this.pbrSolo.map,
        normalMap: this.pbrSolo.normalMap,
        roughness: 0.94,
        metalness: 0.02
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.mundo.add(mesh);
    },

    criarRiachoAnimado: function () {
      var geo = new THREE.PlaneGeometry(1, 1, 18, 120);
      geo.rotateX(-Math.PI / 2);
      var pos = geo.attributes.position;
      var uvs = geo.attributes.uv;
      var zMin = -27.0;
      var zMax = 24.0;
      for (var i = 0; i < pos.count; i++) {
        var u = uvs.getX(i);
        var v = uvs.getY(i);
        var z = zMax - v * (zMax - zMin);
        var cx = centroRiachoX(z);
        var meiaL = larguraRiacho(z) + 0.55;
        pos.setXYZ(i, cx + (u - 0.5) * 2 * meiaL, NIVEL_AGUA, z);
      }
      geo.computeVertexNormals();
      this.aguaMaterial = criarMaterialAgua(PRESETS_CLIMA.amanhecer);
      this.mundo.add(new THREE.Mesh(geo, this.aguaMaterial));
    },

    criarLanterna: function (matPedra, x, z) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);

      // Pedestal baixo de pedra natural onde apoia a lanterna 3D real (wooden_lantern_01)
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.24, 8), matPedra);
      base.position.y = 0.12;
      base.receiveShadow = true;
      g.add(base);

      // Placeholder simples (ocultado assim que wooden_lantern_01 carregar)
      var fallback = new THREE.Group();
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.34, 8), matPedra);
      col.position.y = 0.41;
      fallback.add(col);
      var teto = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), matPedra);
      teto.position.y = 0.68;
      fallback.add(teto);
      g.add(fallback);
      this.lanternasFallback.push(fallback);

      // Nucleo luminoso interno (vela quente) + halo aditivo leve (#17)
      var matVidro = new THREE.MeshStandardMaterial({
        color: "#fff3d6",
        emissive: "#ffbe6b",
        emissiveIntensity: 0.62,
        roughness: 0.2
      });
      var nucleo = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), matVidro);
      nucleo.position.y = 0.48;
      g.add(nucleo);
      this.lanternasVidro.push(matVidro);

      var matHalo = new THREE.SpriteMaterial({
        map: this.texHaloLanterna,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      var halo = new THREE.Sprite(matHalo);
      halo.position.set(0, 0.5, 0);
      halo.scale.set(1.18, 1.18, 1);
      g.add(halo);
      this.lanternasHalo.push(matHalo);

      var luz = new THREE.PointLight("#ffbe73", 0.45, 9.0, 1.8);
      luz.position.set(0, 0.52, 0);
      g.add(luz);
      this.lanternasLuz.push(luz);

      this.adicionarAOContato(x, 0.012, z, 0.72, 0.72);
      return g;
    },

    criarDeckEArquitetura: function () {
      var deck = new THREE.Group();
      var matMadeira = new THREE.MeshStandardMaterial({
        map: this.pbrMadeira.map,
        normalMap: this.pbrMadeira.normalMap,
        roughnessMap: criarRoughnessMapDeck(),
        roughness: 0.84
      });
      var matViga = new THREE.MeshStandardMaterial({
        map: this.pbrMadeira.map,
        normalMap: this.pbrMadeira.normalMap,
        color: "#8f755a",
        roughness: 0.88
      });
      var matPedra = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        roughness: 0.82
      });

      // Primeiro plano realista: 22 tabuas individuais de madeira com frestas reais (Batching #21 = 1 draw call!)
      var geosTabuas = [];
      var numTabuas = 22;
      var largDeck = 5.6;
      var compDeck = 4.6;
      var passoZ = compDeck / numTabuas;
      for (var t = 0; t < numTabuas; t++) {
        var zt = -compDeck / 2 + (t + 0.5) * passoZ;
        var gTabua = new THREE.BoxGeometry(largDeck, 0.065, passoZ - 0.018);
        gTabua.translate(0, -0.032, zt);
        geosTabuas.push(gTabua);
      }
      // Borda baixa elegante de acabamento na frente (sem grade alta bloqueando a vista do riacho!)
      var gBordaFrente = new THREE.BoxGeometry(largDeck + 0.12, 0.11, 0.14);
      gBordaFrente.translate(0, 0.025, -compDeck / 2 - 0.02);
      geosTabuas.push(gBordaFrente);
      var gBordaEsq = new THREE.BoxGeometry(0.14, 0.11, compDeck + 0.14);
      gBordaEsq.translate(-largDeck / 2 - 0.02, 0.025, 0);
      geosTabuas.push(gBordaEsq);
      var gBordaDir = new THREE.BoxGeometry(0.14, 0.11, compDeck + 0.14);
      gBordaDir.translate(largDeck / 2 + 0.02, 0.025, 0);
      geosTabuas.push(gBordaDir);

      var meshTabuas = new THREE.Mesh(mesclarGeometrias(geosTabuas), matMadeira);
      meshTabuas.castShadow = true;
      meshTabuas.receiveShadow = true;
      deck.add(meshTabuas);

      // Vigas estruturais escuras embaixo das frestas das tabuas (1 draw call)
      var geosVigas = [];
      [-2.2, 0, 2.2].forEach(function (vx) {
        var gv = new THREE.BoxGeometry(0.18, 0.22, compDeck - 0.1);
        gv.translate(vx, -0.17, 0);
        geosVigas.push(gv);
      });
      var meshVigas = new THREE.Mesh(mesclarGeometrias(geosVigas), matViga);
      meshVigas.receiveShadow = true;
      deck.add(meshVigas);

      this.adicionarAOContato(0, -0.06, 0, 7.2, 6.1);

      this.lanternaGrupoEsq = this.criarLanterna(matPedra, -1.78, -2.02);
      this.lanternaGrupoDir = this.criarLanterna(matPedra, 1.78, -2.02);
      deck.add(this.lanternaGrupoEsq);
      deck.add(this.lanternaGrupoDir);

      // Barreiras fisicas das 2 lanternas no deck
      this.obstaculosColisao.push({ x: -1.78, z: -2.02, r: 0.36 });
      this.obstaculosColisao.push({ x: 1.78, z: -2.02, r: 0.36 });

      this.mundo.add(deck);
    },

    criarSistemaAOContato: function () {
      var geo = new THREE.PlaneGeometry(1, 1);
      geo.rotateX(-Math.PI / 2);
      var mat = new THREE.MeshBasicMaterial({
        map: criarTexturaAOContato(),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      this.aoContatoMesh = new THREE.InstancedMesh(geo, mat, 96);
      this.aoContatoMesh.count = 0;
      this.aoContatoMesh.renderOrder = 2;
      this.aoContatoMesh.frustumCulled = false;
      this.mundo.add(this.aoContatoMesh);
    },

    adicionarAOContato: function (x, y, z, escX, escZ) {
      if (!this.aoContatoMesh || this.aoContatoCount >= 96) {
        return;
      }
      this.aoDummy.position.set(x, y, z);
      this.aoDummy.rotation.set(0, 0, 0);
      this.aoDummy.scale.set(escX, 1, escZ || escX);
      this.aoDummy.updateMatrix();
      this.aoContatoMesh.setMatrixAt(this.aoContatoCount, this.aoDummy.matrix);
      this.aoContatoCount += 1;
      this.aoContatoMesh.count = this.aoContatoCount;
      this.aoContatoMesh.instanceMatrix.needsUpdate = true;
    },

    // Detalhe organico de chao: 360 folhas secas recortadas sob as arvores (1 draw call)
    criarFolhasSecasNoChao: function () {
      var shape = new THREE.PlaneGeometry(0.14, 0.14);
      shape.rotateX(-Math.PI / 2);
      this.texFolha = this.texFolha || criarTexturaFolha();
      var mat = new THREE.MeshStandardMaterial({
        map: this.texFolha,
        alphaTest: 0.42,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide
      });
      var total = 360;
      var inst = new THREE.InstancedMesh(shape, mat, total);
      inst.receiveShadow = true;

      var seed = 6311;
      function rand() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }

      var dummy = new THREE.Object3D();
      var cor = new THREE.Color();
      var paleta = ["#6e573b", "#7c6240", "#594832", "#5a693d", "#876944"];
      var count = 0;

      for (var i = 0; i < total; i++) {
        var x = -14 + rand() * 28;
        var z = -15 + rand() * 25;
        if (Math.abs(x) < 3.4 && Math.abs(z) < 2.9) {
          continue;
        }
        var distRio = Math.abs(x - centroRiachoX(z));
        if (distRio < larguraRiacho(z) + 0.55) {
          continue;
        }
        var y = alturaTerreno(x, z);
        if (y < NIVEL_AGUA + 0.08) {
          continue;
        }
        var esc = 0.65 + rand() * 0.9;
        dummy.position.set(x, y + 0.016, z);
        dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
        dummy.scale.set(esc, 1, esc);
        dummy.updateMatrix();
        inst.setMatrixAt(count, dummy.matrix);

        cor.set(paleta[Math.floor(rand() * paleta.length)]);
        inst.setColorAt(count, cor);
        count += 1;
      }

      inst.count = count;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) {
        inst.instanceColor.needsUpdate = true;
      }
      this.mundo.add(inst);
    },

    // Espuma animada na agua ao redor das rochas das margens
    criarEspumaRochas: function () {
      var texEspuma = criarTexturaEspumaRocha();
      var pontos = [
        { x: -1.1, z: -4.9, r: 1.35, fase: 0.4 },
        { x: 4.9, z: -4.4, r: 1.55, fase: 1.6 },
        { x: 5.1, z: -7.1, r: 1.45, fase: 2.9 },
        { x: -1.6, z: -8.0, r: 1.65, fase: 4.1 }
      ];
      for (var i = 0; i < pontos.length; i++) {
        var p = pontos[i];
        var mat = new THREE.MeshBasicMaterial({
          map: texEspuma,
          color: "#eaf6fa",
          transparent: true,
          opacity: 0.52,
          depthWrite: false
        });
        var mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.r, p.r), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(p.x, NIVEL_AGUA + 0.022, p.z);
        mesh.renderOrder = 3;
        this.mundo.add(mesh);
        this.espumasRochas.push({ mesh: mesh, mat: mat, baseR: p.r, fase: p.fase });
      }
    },

    // Nevoa baixa deslizando sobre a superficie do riacho (Amanhecer e Crepusculo)
    criarNevoaRiacho: function () {
      var texNevoa = criarTexturaNevoaAgua();
      for (var i = 0; i < 7; i++) {
        var mat = new THREE.MeshBasicMaterial({
          map: texNevoa,
          color: "#ffe8cc",
          transparent: true,
          opacity: 0.22,
          depthWrite: false
        });
        var mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), mat);
        mesh.rotation.x = -Math.PI / 2;
        var zIni = -14 + i * 3.8;
        mesh.position.set(centroRiachoX(zIni), NIVEL_AGUA + 0.24 + (i % 2) * 0.14, zIni);
        mesh.renderOrder = 4;
        this.mundo.add(mesh);
        this.nevoaAguaCamadas.push({
          mesh: mesh,
          mat: mat,
          z: zIni,
          vel: 0.28 + (i % 3) * 0.08,
          fase: i * 1.15
        });
      }
    },

    // Folhas soltas recortadas caindo devagar das arvores no vento (Object Pooling em 1 draw call)
    criarFolhasCaindo: function () {
      var geo = new THREE.PlaneGeometry(0.13, 0.13);
      this.texFolha = this.texFolha || criarTexturaFolha();
      var mat = new THREE.MeshStandardMaterial({
        map: this.texFolha,
        alphaTest: 0.42,
        color: "#6b8447",
        roughness: 0.72,
        side: THREE.DoubleSide
      });
      var total = 42;
      var inst = new THREE.InstancedMesh(geo, mat, total);
      inst.frustumCulled = false;

      var seed = 5109;
      function rand() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }

      var cor = new THREE.Color();
      var tons = ["#5a7c3f", "#6e8b44", "#8a7a42", "#4c6e38"];
      for (var i = 0; i < total; i++) {
        var xBase = (rand() - 0.5) * 18;
        var zBase = -12 + rand() * 16;
        this.folhasCaindo.push({
          xBase: xBase,
          zBase: zBase,
          y: 0.4 + rand() * 5.2,
          velY: 0.22 + rand() * 0.24,
          fase: rand() * Math.PI * 2,
          raio: 0.35 + rand() * 0.65
        });
        cor.set(tons[Math.floor(rand() * tons.length)]);
        inst.setColorAt(i, cor);
      }
      if (inst.instanceColor) {
        inst.instanceColor.needsUpdate = true;
      }
      this.folhasCaindoMesh = inst;
      this.mundo.add(inst);
    },

    // 3 libelulas voando perto da Flor de Lotus nos horarios claros
    criarLibelulas: function () {
      var grupo = new THREE.Group();
      var matCorpo = new THREE.MeshStandardMaterial({
        color: "#1b8aa8",
        emissive: "#0d4a5c",
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.45
      });
      var matAsa = new THREE.MeshBasicMaterial({
        color: "#e6f8ff",
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide
      });

      for (var i = 0; i < 3; i++) {
        var lib = new THREE.Group();
        var corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.14, 6), matCorpo);
        corpo.rotation.x = Math.PI / 2;
        lib.add(corpo);

        var asaE = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.025), matAsa);
        asaE.position.set(-0.055, 0.006, -0.01);
        asaE.rotation.x = -Math.PI / 2;
        lib.add(asaE);

        var asaD = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.025), matAsa);
        asaD.position.set(0.055, 0.006, -0.01);
        asaD.rotation.x = -Math.PI / 2;
        lib.add(asaD);

        grupo.add(lib);
        this.libelulas.push({
          grupo: lib,
          asaE: asaE,
          asaD: asaD,
          cx: 1.55 + (i - 1) * 1.15,
          cz: -3.55 - i * 0.85,
          cy: NIVEL_AGUA + 0.45 + i * 0.16,
          vel: 0.62 + i * 0.14,
          fase: i * 2.1
        });
      }
      this.grupoLibelulas = grupo;
      this.mundo.add(grupo);
    },

    // Instance Scattering (#14) + Leito visivel sob agua rasa (#10): 420 seixos texturizados em 1 draw call
    criarSeixosInstanciados: function () {
      var geo = new THREE.IcosahedronGeometry(0.11, 1);
      geo.scale(1.2, 0.46, 0.92);
      var mat = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        roughness: 0.56,
        metalness: 0.03
      });
      var total = 420;
      var inst = new THREE.InstancedMesh(geo, mat, total);
      inst.receiveShadow = true;

      var seed = 9183;
      function rand() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }

      var dummy = new THREE.Object3D();
      var cor = new THREE.Color();
      var tons = ["#5f5d57", "#736e64", "#4d524e", "#7d7669", "#464e48"];
      var count = 0;

      for (var i = 0; i < total; i++) {
        var z = MURO_NORTE + 0.5 + rand() * (MURO_SUL - MURO_NORTE - 1.0);
        var cx = centroRiachoX(z);
        var larg = larguraRiacho(z);
        var faixa = (rand() - 0.5) * 2.0 * (larg + 0.85);
        var x = cx + faixa;
        if (Math.abs(x) < 3.1 && Math.abs(z) < 2.65) {
          continue;
        }
        // Evita seixos encostando na Flor de Lotus (1.55, -3.45)
        if (Math.hypot(x - 1.55, z - -3.45) < 1.05) {
          continue;
        }
        var y = alturaTerreno(x, z);
        var esc = 0.5 + rand() * 1.15;
        dummy.position.set(x, y + 0.012 * esc, z);
        dummy.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI * 2, (rand() - 0.5) * 0.4);
        dummy.scale.set(esc * (0.85 + rand() * 0.4), esc * 0.72, esc * (0.85 + rand() * 0.4));
        dummy.updateMatrix();
        inst.setMatrixAt(count, dummy.matrix);

        cor.set(tons[Math.floor(rand() * tons.length)]);
        if (y < NIVEL_AGUA) {
          cor.multiplyScalar(0.68);
        }
        inst.setColorAt(count, cor);
        count += 1;
      }

      inst.count = count;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) {
        inst.instanceColor.needsUpdate = true;
      }
      this.mundo.add(inst);
    },

    // Billboard panoramico de serra e mata distante (#23) — 1 unica draw call
    criarHorizonteFlorestaBillboard: function () {
      var geo = new THREE.CylinderGeometry(24.5, 24.5, 11.5, 56, 1, true);
      this.florestaBillboardMat = new THREE.MeshBasicMaterial({
        map: criarTexturaFlorestaBillboard(),
        color: "#b7c9b2",
        transparent: true,
        opacity: 0.88,
        side: THREE.BackSide,
        depthWrite: false,
        fog: true
      });
      var cilindro = new THREE.Mesh(geo, this.florestaBillboardMat);
      cilindro.position.set(0, 4.4, -1.5);
      cilindro.renderOrder = 1;
      this.mundo.add(cilindro);
    },

    // Feixes de luz solar volumetricos falsos (#13) atravessando as copas das arvores
    criarFeixesVolumetricos: function () {
      var texFeixe = criarTexturaFeixeSolar();
      var specs = [
        { x: -2.4, y: 3.7, z: -6.4, w: 2.3, h: 9.2, rotY: 0.22, fase: 0.2 },
        { x: 1.5, y: 4.0, z: -7.8, w: 2.8, h: 9.8, rotY: -0.15, fase: 1.4 },
        { x: 4.8, y: 3.6, z: -5.8, w: 2.2, h: 8.8, rotY: -0.35, fase: 2.6 },
        { x: -5.2, y: 3.9, z: -4.2, w: 2.3, h: 9.0, rotY: 0.42, fase: 3.8 },
        { x: 2.9, y: 3.6, z: -3.4, w: 1.9, h: 8.2, rotY: -0.22, fase: 4.9 }
      ];

      this.grupoFeixes = new THREE.Group();
      for (var i = 0; i < specs.length; i++) {
        var s = specs[i];
        var mat = new THREE.MeshBasicMaterial({
          map: texFeixe,
          color: "#ffdda6",
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false
        });
        var mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat);
        mesh.position.set(s.x, s.y, s.z);
        mesh.rotation.set(0.14, s.rotY, 0.32);
        mesh.renderOrder = 4;
        this.grupoFeixes.add(mesh);
        this.feixesVolumetricos.push({ mesh: mesh, mat: mat, baseRotY: s.rotY, fase: s.fase });
      }
      this.mundo.add(this.grupoFeixes);
    },

    criarPedrasESamambaias: function () {
      var matPedra = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        color: "#9d9a91",
        roughness: 0.84
      });
      var matSamambaia = new THREE.MeshStandardMaterial({
        color: "#3f7545",
        roughness: 0.75,
        side: THREE.DoubleSide
      });

      var seed = 109;
      function rand() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }

      for (var i = 0; i < 38; i++) {
        var z = -12 + rand() * 21;
        var lado = rand() > 0.5 ? 1 : -1;
        var x = centroRiachoX(z) + lado * (larguraRiacho(z) + 0.15 + rand() * 1.4);
        if (Math.abs(x) < 3.2 && Math.abs(z) < 2.8) {
          continue;
        }
        var rx = 0.25 + rand() * 0.55;
        var ry = 0.18 + rand() * 0.32;
        var pedra = new THREE.Mesh(new THREE.DodecahedronGeometry(rx, 1), matPedra);
        pedra.scale.set(1, ry / rx, 0.85 + rand() * 0.35);
        pedra.position.set(x, alturaTerreno(x, z) + ry * 0.35, z);
        pedra.rotation.set(rand(), rand() * Math.PI, rand() * 0.3);
        pedra.castShadow = true;
        pedra.receiveShadow = true;
        this.grupoFallbackNatureza.add(pedra);

        if (rand() > 0.45) {
          var tufo = new THREE.Group();
          tufo.position.set(x + (rand() - 0.5) * 0.6, alturaTerreno(x, z) + 0.04, z + (rand() - 0.5) * 0.6);
          for (var f = 0; f < 6; f++) {
            var folha = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.68, 4), matSamambaia);
            folha.rotation.z = 0.55 + rand() * 0.3;
            folha.rotation.y = (f / 6) * Math.PI * 2;
            folha.position.y = 0.2;
            tufo.add(folha);
          }
          this.grupoFallbackNatureza.add(tufo);
        }
      }
    },

    criarFlorestaOrganica: function () {
      var matTronco = new THREE.MeshStandardMaterial({
        map: this.pbrCasca.map,
        normalMap: this.pbrCasca.normalMap,
        roughness: 0.9
      });
      var coresCopa = ["#35663d", "#3f7646", "#2f5d38", "#4a804d"];

      var posicoes = [
        [-6.5, -6.2, 1.15],
        [-9.2, -3.4, 1.25],
        [-7.8, 1.2, 1.05],
        [-10.5, -10.5, 1.3],
        [-4.5, -11.2, 1.1],
        [7.6, -5.8, 1.2],
        [9.8, -1.8, 1.15],
        [8.4, 3.2, 1.05],
        [10.2, -10.2, 1.28],
        [-3.8, -12.6, 1.2],
        [-5.2, 6.8, 1.1],
        [5.6, 7.6, 1.15],
        [-11.2, 5.2, 1.22],
        [11.0, -6.2, 1.12]
      ];

      for (var i = 0; i < posicoes.length; i++) {
        var tx = posicoes[i][0];
        var tz = posicoes[i][1];
        var esc = posicoes[i][2];
        var ty = alturaTerreno(tx, tz);

        var arvore = new THREE.Group();
        arvore.position.set(tx, ty, tz);

        var altTronco = 3.2 * esc;
        var tronco = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16 * esc, 0.3 * esc, altTronco, 8),
          matTronco
        );
        tronco.position.y = altTronco / 2;
        tronco.castShadow = true;
        arvore.add(tronco);

        var copaGrupo = new THREE.Group();
        copaGrupo.position.y = altTronco * 0.92;
        var matCopa = new THREE.MeshStandardMaterial({
          color: coresCopa[i % coresCopa.length],
          roughness: 0.84
        });

        var subCopas = [
          [0, 0.6, 0, 1.55],
          [-0.9, 0.1, 0.5, 1.15],
          [0.95, 0.2, -0.45, 1.2],
          [0.1, 1.35, 0.2, 1.08]
        ];
        for (var s = 0; s < subCopas.length; s++) {
          var esfera = new THREE.Mesh(
            new THREE.IcosahedronGeometry(subCopas[s][3] * esc, 1),
            matCopa
          );
          esfera.position.set(subCopas[s][0] * esc, subCopas[s][1] * esc, subCopas[s][2] * esc);
          esfera.scale.set(1.05, 0.82, 1.05);
          esfera.castShadow = true;
          copaGrupo.add(esfera);
        }

        arvore.add(copaGrupo);
        this.grupoFallbackNatureza.add(arvore);
        this.copasVento.push({ obj: copaGrupo, fase: i * 1.13 });
      }
    },

    carregarGltfAframe: function (caminho, onPronto) {
      var holder = document.createElement("a-entity");
      holder.setAttribute("visible", false);
      holder.setAttribute("position", "0 0 0");
      holder.setAttribute("gltf-model", "url(" + caminho + ")");
      holder.addEventListener("model-loaded", function () {
        var mesh = holder.getObject3D("mesh");
        if (mesh) {
          var solto = mesh.clone();
          solto.position.set(0, 0, 0);
          solto.rotation.set(0, 0, 0);
          solto.scale.set(1, 1, 1);
          solto.visible = true;
          onPronto(solto);
        }
        if (holder.parentNode) {
          holder.parentNode.removeChild(holder);
        }
      });
      holder.addEventListener("model-error", function () {
        if (holder.parentNode) {
          holder.parentNode.removeChild(holder);
        }
      });
      this.el.appendChild(holder);
    },

    carregarModelos3DProfissionais: function () {
      // 10 modelos 3D CC0 quantizados — kits desmembrados em pecas individuais com pivo exato na raiz
      var self = this;
      var base3d = "../../shared/assets/3d/";
      var carregados = 0;
      var totalModelos = 10;

      function atualizarProgresso3D() {
        carregados += 1;
        var pct = Math.min(100, Math.round((carregados / totalModelos) * 100));
        var barra = document.getElementById("progresso-3d-barra");
        var txt = document.getElementById("progresso-3d-texto");
        if (barra) {
          barra.style.width = pct + "%";
        }
        if (txt) {
          txt.textContent =
            carregados >= totalModelos
              ? "✓ Cenário 3D pronto"
              : "Carregando cenário 3D (" + carregados + " de " + totalModelos + ")...";
        }
      }

      // Normaliza uma peca individual para ter base exata em y=0 e centro X/Z em (0, 0)
      function normalizarPeca(objetoOriginal) {
        var wrapper = new THREE.Group();
        var copia = objetoOriginal.clone();
        wrapper.add(copia);
        wrapper.updateMatrixWorld(true);
        var box = new THREE.Box3().setFromObject(wrapper);
        var size = new THREE.Vector3();
        var center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        copia.position.x -= center.x;
        copia.position.y -= box.min.y;
        copia.position.z -= center.z;
        return {
          modelo: wrapper,
          alt: Math.max(0.05, size.y),
          larg: Math.max(0.05, Math.max(size.x, size.z))
        };
      }

      // Separa kits da Poly Haven (que vem com 4-6 modelos enfileirados!) em variantes independentes
      function extrairVariantesKit(meshRaiz, modo) {
        meshRaiz.updateMatrixWorld(true);
        var container = meshRaiz;
        while (container.children && container.children.length === 1 && !container.children[0].isMesh) {
          container = container.children[0];
        }
        if (modo === "unico" || !container.children || container.children.length <= 1) {
          return [normalizarPeca(meshRaiz)];
        }
        if (modo === "sufixo") {
          // Agrupa pares como pachira_aquatica_01_bark_a + pachira_aquatica_01_leaves_a
          var grupos = {};
          var ordem = [];
          for (var i = 0; i < container.children.length; i++) {
            var filho = container.children[i];
            var nome = String(filho.name || "");
            var m = nome.match(/_([a-z])$/i);
            var chave = m ? m[1].toLowerCase() : "v" + i;
            if (!grupos[chave]) {
              grupos[chave] = new THREE.Group();
              ordem.push(chave);
            }
            grupos[chave].add(filho.clone());
          }
          return ordem.map(function (k) {
            return normalizarPeca(grupos[k]);
          });
        }
        // modo === "filhos": cada filho e uma planta ou rocha independente
        var lista = [];
        for (var j = 0; j < container.children.length; j++) {
          lista.push(normalizarPeca(container.children[j]));
        }
        return lista;
      }

      // Posiciona 1 peca individual com pivo cravado na raiz, assentada no terreno e com barreira fisica
      function instanciarPeca(peca, x, z, alturaDesejada, rotY, opts) {
        var o = opts || {};
        var esc = alturaDesejada / peca.alt;
        var raioReal = Math.max(0.25, (peca.larg * esc) * 0.5);

        // 1. Trava absoluta contra o deck considerando o raio real da peca (nada encosta na madeira!)
        var margemDeckX = 3.05 + raioReal;
        var margemDeckZ = 2.55 + raioReal;
        if (Math.abs(x) < margemDeckX && Math.abs(z) < margemDeckZ) {
          if (Math.abs(x) >= Math.abs(z)) {
            x = x >= 0 ? margemDeckX + 0.6 : -(margemDeckX + 0.6);
          } else {
            z = z >= 0 ? margemDeckZ + 0.6 : -(margemDeckZ + 0.6);
          }
        }

        // 2. Trava de margem seca para arvores e folhagens (nunca nascem na agua)
        if (o.folhagem) {
          var cxRio = centroRiachoX(z);
          var largRio = larguraRiacho(z);
          var distRio = x - cxRio;
          var minMargem = largRio + Math.max(0.75, raioReal * 0.85);
          if (Math.abs(distRio) < minMargem) {
            x = cxRio + (distRio >= 0 ? minMargem : -minMargem);
          }
        }

        // 3. Amostra 5 pontos sob a base para assentar firme na encosta sem flutuar
        var rBase = Math.min(1.1, raioReal * 0.65);
        var yC = alturaTerreno(x, z);
        var yMin = Math.min(
          yC,
          alturaTerreno(x + rBase, z),
          alturaTerreno(x - rBase, z),
          alturaTerreno(x, z + rBase),
          alturaTerreno(x, z - rBase)
        );
        var afundar = o.enterrar !== undefined ? o.enterrar : 0.08;

        // Pivo cravado exatamente na raiz/base no chao: vento balanca lateralmente sem subir/descer
        var pivotRaiz = new THREE.Group();
        pivotRaiz.position.set(x, yMin - afundar, z);
        pivotRaiz.rotation.y = rotY;

        var clone = peca.modelo.clone();
        clone.scale.set(esc, esc, esc);
        clone.traverse(function (n) {
          if (n.isMesh) {
            n.castShadow = alturaDesejada >= 1.0;
            n.receiveShadow = true;
            if (o.folhagem && n.material && !n.material._evSssAplicado) {
              n.material.side = THREE.DoubleSide;
              if (n.material.emissive) {
                n.material.emissive.set("#1c3014");
                n.material.emissiveIntensity = 0.08;
              }
              n.material._evSssAplicado = true;
            }
          }
        });
        pivotRaiz.add(clone);
        self.grupoModelosReais.add(pivotRaiz);

        var raioAO = Math.max(0.65, Math.min(3.2, peca.larg * esc * 0.92));
        self.adicionarAOContato(x, yC + 0.022, z, raioAO, raioAO);

        if (o.vento) {
          self.copasVento.push({
            obj: pivotRaiz,
            fase: o.fase || 0,
            amplitude: o.ampVento || 0.006,
            baseRotY: rotY
          });
        }

        if (o.colisorRaio && o.colisorRaio > 0) {
          self.obstaculosColisao.push({ x: x, z: z, r: o.colisorRaio });
        }

        if (o.ehArvore) {
          self.copasArvoresReais.push({
            x: x,
            z: z,
            yBase: yC,
            altura: alturaDesejada,
            raioCopa: Math.max(1.2, raioReal * 0.95)
          });
          self.reposicionarFolhasSobArvores();
        }
      }

      // 1. Arvores especie A: Pachira Aquatica — 4 variantes individuais separadas (a, b, c, d)
      this.carregarGltfAframe(base3d + "pachira_aquatica_01/pachira_aquatica_01_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "sufixo");
        [
          { v: 0, x: -7.2, z: -6.4, h: 4.8, r: 0.4 },
          { v: 1, x: 8.6, z: -5.6, h: 5.1, r: 2.8 },
          { v: 2, x: -8.2, z: 5.4, h: 4.6, r: 1.9 },
          { v: 3, x: 8.2, z: 5.8, h: 4.9, r: 4.1 }
        ].forEach(function (p, idx) {
          instanciarPeca(vars[p.v % vars.length], p.x, p.z, p.h, p.r, {
            folhagem: true,
            vento: true,
            ampVento: 0.007,
            fase: idx * 1.4,
            enterrar: 0.14,
            colisorRaio: 0.42,
            ehArvore: true
          });
        });
        self.grupoFallbackNatureza.visible = false;
        self.modelosCarregados = true;
        atualizarProgresso3D();
      });

      // 2. Arvoretas especie B: Shrub 02 — 4 variantes individuais de copa larga
      this.carregarGltfAframe(base3d + "shrub_02/shrub_02_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "filhos");
        [
          { v: 0, x: -10.2, z: -10.8, h: 3.4, r: 1.2 },
          { v: 1, x: 9.8, z: -10.2, h: 3.3, r: 3.9 },
          { v: 2, x: -9.8, z: -0.6, h: 2.9, r: 0.5 }
        ].forEach(function (p, idx) {
          instanciarPeca(vars[p.v % vars.length], p.x, p.z, p.h, p.r, {
            folhagem: true,
            vento: true,
            ampVento: 0.006,
            fase: idx * 1.1 + 3,
            enterrar: 0.12,
            colisorRaio: 0.55,
            ehArvore: true
          });
        });
        atualizarProgresso3D();
      });

      // 3. Especie C: Shrub 04 — arbusto frondoso medio nas laterais
      this.carregarGltfAframe(base3d + "shrub_04/shrub_04_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "unico");
        [
          { x: 9.2, z: 0.8, h: 2.4, r: 2.4 },
          { x: -5.4, z: -11.6, h: 2.2, r: 4.8 }
        ].forEach(function (p, idx) {
          instanciarPeca(vars[0], p.x, p.z, p.h, p.r, {
            folhagem: true,
            vento: true,
            ampVento: 0.005,
            fase: idx * 1.3 + 6,
            enterrar: 0.1,
            colisorRaio: 0.55
          });
        });
        atualizarProgresso3D();
      });

      // 4. Calathea Orbifolia — 5 variantes individuais de folhas largas nas margens
      this.carregarGltfAframe(base3d + "calathea_orbifolia_01/calathea_orbifolia_01_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "filhos");
        [
          { v: 0, x: -4.4, z: -4.6, h: 0.78, r: 0.6 },
          { v: 1, x: 5.8, z: -3.8, h: 0.82, r: 2.7 },
          { v: 2, x: -5.2, z: 3.9, h: 0.76, r: 4.1 },
          { v: 3, x: 6.4, z: -7.8, h: 0.85, r: 1.5 }
        ].forEach(function (p, idx) {
          instanciarPeca(vars[p.v % vars.length], p.x, p.z, p.h, p.r, {
            folhagem: true,
            vento: true,
            ampVento: 0.004,
            fase: idx * 0.9 + 8,
            enterrar: 0.06
          });
        });
        atualizarProgresso3D();
      });

      // 5. Shrub 03 — apenas 3 unidades individuais em pontos distantes
      this.carregarGltfAframe(base3d + "shrub_03/shrub_03_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "filhos");
        [
          { v: 0, x: -6.8, z: -9.4, h: 1.35, r: 1.1 },
          { v: 1, x: 7.6, z: -8.6, h: 1.4, r: 3.4 },
          { v: 2, x: 6.6, z: 4.8, h: 1.3, r: 0.5 }
        ].forEach(function (p, idx) {
          instanciarPeca(vars[p.v % vars.length], p.x, p.z, p.h, p.r, {
            folhagem: true,
            vento: true,
            ampVento: 0.004,
            fase: idx * 0.8 + 11,
            enterrar: 0.08
          });
        });
        atualizarProgresso3D();
      });

      // 6. Fern 02 — 5 samambaias individuais junto as rochas fora da agua
      this.carregarGltfAframe(base3d + "fern_02/fern_02_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "filhos");
        [
          { v: 0, x: -2.4, z: -5.4, h: 0.68, r: 0.6 },
          { v: 1, x: 5.6, z: -5.2, h: 0.74, r: 2.4 },
          { v: 2, x: -3.4, z: -8.4, h: 0.72, r: 3.9 },
          { v: 3, x: 6.4, z: -9.8, h: 0.75, r: 1.5 },
          { v: 0, x: 5.2, z: 3.6, h: 0.7, r: 4.8 }
        ].forEach(function (p, idx) {
          instanciarPeca(vars[p.v % vars.length], p.x, p.z, p.h, p.r, {
            folhagem: true,
            vento: true,
            ampVento: 0.004,
            fase: idx * 0.7 + 14,
            enterrar: 0.05
          });
        });
        atualizarProgresso3D();
      });

      // 7. Rochas grandes de rio: Rock 07 (assentadas com colisor fisico)
      this.carregarGltfAframe(base3d + "rock_07/rock_07_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "unico");
        [
          { x: -1.6, z: -5.0, h: 0.82, r: 0.6, col: 0.65 },
          { x: 5.3, z: -4.4, h: 0.94, r: 2.1, col: 0.72 },
          { x: 5.6, z: -7.2, h: 0.92, r: 4.3, col: 0.7 },
          { x: -2.1, z: -8.2, h: 1.05, r: 1.4, col: 0.8 },
          { x: -3.2, z: -13.6, h: 1.55, r: 0.9, col: 1.1 },
          { x: 7.0, z: -13.8, h: 1.5, r: 2.8, col: 1.05 }
        ].forEach(function (p) {
          instanciarPeca(vars[0], p.x, p.z, p.h, p.r, {
            enterrar: 0.14,
            colisorRaio: p.col
          });
        });
        atualizarProgresso3D();
      });

      // 8. Rochas com musgo: Rock Moss Set 01 — 6 pedras individuais separadas!
      this.carregarGltfAframe(base3d + "rock_moss_set_01/rock_moss_set_01_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "filhos");
        [
          { v: 0, x: -2.1, z: -6.4, h: 0.56, r: 1.2 },
          { v: 1, x: 5.2, z: -5.8, h: 0.62, r: 3.1 },
          { v: 2, x: 5.4, z: -8.8, h: 0.58, r: 0.7 },
          { v: 3, x: -4.2, z: -6.8, h: 0.54, r: 5.4 },
          { v: 4, x: 4.8, z: -2.2, h: 0.5, r: 2.2 }
        ].forEach(function (p) {
          instanciarPeca(vars[p.v % vars.length], p.x, p.z, p.h, p.r, {
            enterrar: 0.1,
            colisorRaio: 0.45
          });
        });
        atualizarProgresso3D();
      });

      // 9. Tocos de arvore naturais: Tree Stump 01 (com colisor fisico)
      this.carregarGltfAframe(base3d + "tree_stump_01/tree_stump_01_1k.gltf", function (mesh) {
        var vars = extrairVariantesKit(mesh, "unico");
        [
          { x: -4.8, z: -6.6, h: 0.68, r: 1.1 },
          { x: 6.6, z: -1.8, h: 0.64, r: 3.9 }
        ].forEach(function (p) {
          instanciarPeca(vars[0], p.x, p.z, p.h, p.r, {
            enterrar: 0.08,
            colisorRaio: 0.52
          });
        });
        atualizarProgresso3D();
      });

      // 10. Lanternas reais de madeira (Wooden Lantern 01) nos 2 cantos do deck
      this.carregarGltfAframe(base3d + "wooden_lantern_01/wooden_lantern_01_1k.gltf", function (mesh) {
        var pecaL = normalizarPeca(mesh);
        var alturaLanterna = 0.56;
        var esc = alturaLanterna / pecaL.alt;
        [self.lanternaGrupoEsq, self.lanternaGrupoDir].forEach(function (grupoL, idx) {
          if (!grupoL) {
            return;
          }
          var clone = pecaL.modelo.clone();
          clone.scale.set(esc, esc, esc);
          clone.position.set(0, 0.24, 0);
          clone.rotation.y = idx === 0 ? 0.35 : -0.35;
          clone.traverse(function (n) {
            if (n.isMesh) {
              n.castShadow = true;
              n.receiveShadow = true;
            }
          });
          grupoL.add(clone);
        });
        for (var k = 0; k < self.lanternasFallback.length; k++) {
          self.lanternasFallback[k].visible = false;
        }
        atualizarProgresso3D();
      });
    },

    // Reposiciona as folhas caindo para nascerem fisicamente apenas sob as copas das arvores reais
    reposicionarFolhasSobArvores: function () {
      if (!this.copasArvoresReais.length || !this.folhasCaindo.length) {
        return;
      }
      for (var i = 0; i < this.folhasCaindo.length; i++) {
        var copa = this.copasArvoresReais[i % this.copasArvoresReais.length];
        var ang = (i * 2.39996) % (Math.PI * 2);
        var rad = copa.raioCopa * (0.25 + ((i * 37) % 100) / 135);
        this.folhasCaindo[i].xBase = copa.x + Math.cos(ang) * rad;
        this.folhasCaindo[i].zBase = copa.z + Math.sin(ang) * rad;
        this.folhasCaindo[i].yMax = copa.yBase + copa.altura * 0.86;
        this.folhasCaindo[i].yMin = copa.yBase + 0.08;
        if (this.folhasCaindo[i].y > this.folhasCaindo[i].yMax || this.folhasCaindo[i].y < this.folhasCaindo[i].yMin) {
          this.folhasCaindo[i].y =
            this.folhasCaindo[i].yMin +
            ((i * 19) % 100) / 100 * (this.folhasCaindo[i].yMax - this.folhasCaindo[i].yMin);
        }
      }
    },

    // Controles de caminhada pelo cenario (WASD/Setas no PC + analogico no Quest 2)
    iniciarControlesCaminhada: function () {
      var self = this;
      window.addEventListener("keydown", function (evt) {
        var tag = evt.target && evt.target.tagName ? evt.target.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select") {
          return;
        }
        self.teclasMov[evt.code] = true;
      });
      window.addEventListener("keyup", function (evt) {
        self.teclasMov[evt.code] = false;
      });
      window.addEventListener("blur", function () {
        self.teclasMov = {};
      });
    },

    detectarTipoTerreno: function (x, z) {
      if (Math.abs(x) <= 2.95 && Math.abs(z) <= 2.45) {
        return "madeira";
      }
      var distRio = Math.abs(x - centroRiachoX(z));
      if (distRio < larguraRiacho(z) + 1.45) {
        return "cascalho";
      }
      return "terra";
    },

    atualizarCaminhada: function (dt) {
      var rigEl = document.getElementById("rig");
      var camEl = document.getElementById("cam-principal");
      if (!rigEl || !camEl || !rigEl.object3D || !camEl.object3D) {
        return;
      }

      // 1. Entrada de teclado (WASD / Setas)
      var frente = 0;
      var lateral = 0;
      if (this.teclasMov.KeyW || this.teclasMov.ArrowUp) {
        frente += 1;
      }
      if (this.teclasMov.KeyS || this.teclasMov.ArrowDown) {
        frente -= 1;
      }
      if (this.teclasMov.KeyD || this.teclasMov.ArrowRight) {
        lateral += 1;
      }
      if (this.teclasMov.KeyA || this.teclasMov.ArrowLeft) {
        lateral -= 1;
      }

      // 2. Entrada de controles WebXR no Meta Quest 2 (analogico esquerdo anda, direito gira 30 graus)
      var sessao = this.el.renderer && this.el.renderer.xr && this.el.renderer.xr.getSession
        ? this.el.renderer.xr.getSession()
        : null;
      if (sessao && sessao.inputSources) {
        for (var i = 0; i < sessao.inputSources.length; i++) {
          var src = sessao.inputSources[i];
          var gp = src && src.gamepad;
          if (!gp || !gp.axes || gp.axes.length < 4) {
            continue;
          }
          var axX = gp.axes[2] || 0;
          var axY = gp.axes[3] || 0;
          if (src.handedness === "left") {
            if (Math.abs(axY) > 0.18) {
              frente -= axY;
            }
            if (Math.abs(axX) > 0.18) {
              lateral += axX;
            }
          } else if (src.handedness === "right") {
            var agora = performance.now();
            if (Math.abs(axX) > 0.65 && agora - this.ultimoSnapTurnMs > 300) {
              rigEl.object3D.rotation.y += THREE.MathUtils.degToRad(axX > 0 ? -30 : 30);
              this.ultimoSnapTurnMs = agora;
            }
          }
        }
      }

      var mag = Math.hypot(frente, lateral);
      if (mag < 0.05) {
        return;
      }
      if (mag > 1) {
        frente /= mag;
        lateral /= mag;
      }

      // Velocidade fisica natural e confortavel em VR (1.35 m/s)
      var velocidade = 1.35;
      var camObj = (camEl.getObject3D && camEl.getObject3D("camera")) || camEl.object3D;
      camObj.getWorldDirection(this.camDirTemp);
      if (!camObj.isCamera) {
        this.camDirTemp.multiplyScalar(-1);
      }
      this.camDirTemp.y = 0;
      if (this.camDirTemp.lengthSq() < 0.0001) {
        this.camDirTemp.set(0, 0, -1);
      } else {
        this.camDirTemp.normalize();
      }
      this.camDirRight.set(-this.camDirTemp.z, 0, this.camDirTemp.x);

      var posAtual = rigEl.object3D.position;
      var oldX = posAtual.x;
      var oldZ = posAtual.z;
      var nx = oldX + (this.camDirTemp.x * frente + this.camDirRight.x * lateral) * velocidade * dt;
      var nz = oldZ + (this.camDirTemp.z * frente + this.camDirRight.z * lateral) * velocidade * dt;

      // Barreira 1: limites naturais do vale
      nx = Math.max(-15.0, Math.min(15.0, nx));
      nz = Math.max(-13.5, Math.min(10.5, nz));

      // Barreira 2: impede entrar dentro do canal fundo do riacho (para na margem de cascalho)
      var cxRio = centroRiachoX(nz);
      var largRio = larguraRiacho(nz);
      var distRio = nx - cxRio;
      var limiteAgua = largRio - 0.1;
      if (Math.abs(distRio) < limiteAgua) {
        // Desliza pela margem sem cruzar o rio fundo
        var ladoAnterior = oldX - centroRiachoX(oldZ);
        nx = cxRio + (ladoAnterior >= 0 ? limiteAgua : -limiteAgua);
      }

      // Barreira 3: colisao circular deslizante contra troncos, rochas, tocos e lanternas
      var raioJogador = 0.4;
      for (var c = 0; c < this.obstaculosColisao.length; c++) {
        var obs = this.obstaculosColisao[c];
        var dx = nx - obs.x;
        var dz = nz - obs.z;
        var dist = Math.hypot(dx, dz);
        var minD = obs.r + raioJogador;
        if (dist < minD) {
          if (dist < 0.001) {
            dx = 1;
            dz = 0;
            dist = 1;
          }
          nx = obs.x + (dx / dist) * minD;
          nz = obs.z + (dz / dist) * minD;
        }
      }

      // Altura fisica dos pes (0.0 no deck de madeira, alturaTerreno no vale)
      var sobreDeck = Math.abs(nx) <= 2.95 && Math.abs(nz) <= 2.45;
      var yAlvo = sobreDeck ? 0.0 : alturaTerreno(nx, nz);
      posAtual.x = nx;
      posAtual.z = nz;
      posAtual.y += (yAlvo - posAtual.y) * Math.min(1, dt * 10);

      // Sons de passo fisicos conforme a distancia real percorrida e o tipo de terreno
      var passoDelta = Math.hypot(nx - oldX, nz - oldZ);
      if (passoDelta > 0.001) {
        this.distPassoAcum += passoDelta;
        if (this.distPassoAcum >= 0.68) {
          this.distPassoAcum = 0;
          if (this.onPassoCallback) {
            this.onPassoCallback(this.detectarTipoTerreno(nx, nz));
          }
        }
      }
    },

    criarPassaros: function () {
      var grupo = new THREE.Group();
      var matPassaro = new THREE.MeshStandardMaterial({ color: "#3d3a36", roughness: 0.7 });
      for (var i = 0; i < 6; i++) {
        var ave = new THREE.Group();
        var corpo = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 5), matPassaro);
        corpo.rotation.x = Math.PI / 2;
        ave.add(corpo);

        var asaE = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.08), matPassaro);
        asaE.position.x = -0.14;
        ave.add(asaE);
        var asaD = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.08), matPassaro);
        asaD.position.x = 0.14;
        ave.add(asaD);

        grupo.add(ave);
        this.passaros.push({
          grupo: ave,
          asaE: asaE,
          asaD: asaD,
          raio: 7.5 + i * 1.4,
          altura: 6.4 + (i % 3) * 1.3,
          vel: 0.16 + (i % 3) * 0.04,
          fase: i * 1.2
        });
      }
      this.grupoPassaros = grupo;
      this.mundo.add(grupo);
    },

    criarVagalumes: function () {
      var total = 115;
      var pos = new Float32Array(total * 3);
      var phases = new Float32Array(total);
      var speeds = new Float32Array(total);
      var sizes = new Float32Array(total);
      for (var i = 0; i < total; i++) {
        if (i < 60) {
          // Metade concentrada bem visivel sobre o riacho e margens a frente do deck
          pos[i * 3] = -4.2 + Math.random() * 10.5;
          pos[i * 3 + 1] = 0.25 + Math.random() * 2.2;
          pos[i * 3 + 2] = -9.5 + Math.random() * 7.2;
          sizes[i] = 0.95 + Math.random() * 0.85;
        } else {
          pos[i * 3] = (Math.random() - 0.5) * 20;
          pos[i * 3 + 1] = 0.45 + Math.random() * 3.0;
          pos[i * 3 + 2] = -12 + Math.random() * 16;
          sizes[i] = 0.75 + Math.random() * 0.75;
        }
        phases[i] = Math.random() * Math.PI * 2;
        speeds[i] = 1.0 + Math.random() * 1.4;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
      geo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
      geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
      this.vagalumesMat = criarMaterialVagalumes();
      this.mundo.add(new THREE.Points(geo, this.vagalumesMat));
    },

    criarFlorDeLotusEGuiaRespiratorio: function () {
      var lotus = new THREE.Group();
      lotus.position.set(1.55, NIVEL_AGUA + 0.03, -3.45);

      var folhaGeo = new THREE.CircleGeometry(0.52, 28, 0.25, Math.PI * 1.9);
      folhaGeo.rotateX(-Math.PI / 2);
      var folha = new THREE.Mesh(
        folhaGeo,
        new THREE.MeshStandardMaterial({ color: "#3b6e47", roughness: 0.72, side: THREE.DoubleSide })
      );
      lotus.add(folha);

      var geoPetala = new THREE.SphereGeometry(0.18, 10, 10, 0, Math.PI, 0, Math.PI);
      geoPetala.scale(0.65, 1.55, 0.28);
      geoPetala.translate(0, 0.22, 0);

      var matExt = new THREE.MeshStandardMaterial({
        color: "#f2c6d4",
        emissive: "#d47d99",
        emissiveIntensity: 0.16,
        roughness: 0.42,
        side: THREE.DoubleSide
      });
      var matInt = new THREE.MeshStandardMaterial({
        color: "#fff0f5",
        emissive: "#f5b8cb",
        emissiveIntensity: 0.24,
        roughness: 0.36,
        side: THREE.DoubleSide
      });

      for (var i = 0; i < 8; i++) {
        var angExt = (i / 8) * Math.PI * 2;
        var pivExt = new THREE.Group();
        pivExt.rotation.y = angExt;
        var petExt = new THREE.Mesh(geoPetala, matExt);
        petExt.rotation.x = 0.48;
        pivExt.add(petExt);
        lotus.add(pivExt);
        this.petalasExternas.push(petExt);

        var pivInt = new THREE.Group();
        pivInt.rotation.y = angExt + Math.PI / 8;
        var petInt = new THREE.Mesh(geoPetala, matInt);
        petInt.scale.set(0.76, 0.8, 0.76);
        petInt.rotation.x = 0.28;
        pivInt.add(petInt);
        lotus.add(pivInt);
        this.petalasInternas.push(petInt);
      }

      this.mioloLotusMat = new THREE.MeshStandardMaterial({
        color: "#ffd970",
        emissive: "#ffba3b",
        emissiveIntensity: 0.4,
        roughness: 0.3
      });
      var miolo = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 16), this.mioloLotusMat);
      miolo.position.y = 0.11;
      lotus.add(miolo);

      // Halo translúcido suave acima da Lotus para guiar a respiracao sincronizada
      this.haloRespMat = new THREE.MeshBasicMaterial({
        color: "#b8f2ea",
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      this.haloResp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 24), this.haloRespMat);
      this.haloResp.position.y = 0.62;
      lotus.add(this.haloResp);

      this.lotusLuz = new THREE.PointLight("#ffd075", 0.25, 4.2, 2);
      this.lotusLuz.position.set(0, 0.34, 0);
      lotus.add(this.lotusLuz);

      this.lotusGrupo = lotus;
      this.mundo.add(lotus);
    },

    criarPresencaGrupoSilenciosa: function () {
      var grupo = new THREE.Group();
      grupo.visible = false;
      var pontos = [
        { x: -1.95, z: -0.45, cor: "#9be0d8" },
        { x: -1.65, z: 1.1, cor: "#c4d7f5" },
        { x: 1.85, z: -0.35, cor: "#f5d7a8" },
        { x: 1.55, z: 1.25, cor: "#c9e8bd" },
        { x: -0.2, z: 1.55, cor: "#e5c8f0" }
      ];

      pontos.forEach(function (p, idx) {
        var aura = new THREE.Group();
        aura.position.set(p.x, 0.08, p.z);
        var mat = new THREE.MeshStandardMaterial({
          color: p.cor,
          emissive: p.cor,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.36,
          roughness: 0.25
        });
        var corpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 8, 14), mat);
        corpo.position.y = 0.52;
        aura.add(corpo);
        var cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), mat);
        cabeca.position.y = 1.02;
        aura.add(cabeca);
        grupo.add(aura);
        this.silhuetasGrupo.push({ obj: aura, fase: idx * 1.1 });
      }, this);

      this.grupoPresenca = grupo;
      this.mundo.add(grupo);
    },

    aplicarClima: function (chave) {
      var self = this;
      var p = PRESETS_CLIMA[chave] || PRESETS_CLIMA.amanhecer;
      var chaveReal = PRESETS_CLIMA[chave] ? chave : "amanhecer";
      this.climaAtual = chaveReal;

      // Fallback instantaneo enquanto a foto 360 HDRI carrega
      if (!this.cacheEnv[chaveReal]) {
        var texFallback = gerarTexturaCeu(p);
        this.cacheEnv[chaveReal] = texFallback;
      }
      if (this.skyDome && this.skyDomeMat) {
        this.skyDomeMat.map = this.cacheEnv[chaveReal];
        this.skyDomeMat.needsUpdate = true;
        // Rotaciona o ceu 360 fisicamente: Amanhecer (Leste) <-> Por do Sol (Oeste, 180 deg)
        this.skyDome.rotation.y = p.skyRotY || 0;
      }
      if (this.cachePmrem[chaveReal]) {
        this.el.object3D.environment = this.cachePmrem[chaveReal];
      }

      // Carrega o ceu fotografico 360 graus real (Poly Haven CC0) + reflexo real IBL (PMREM)
      if (!this.cachePmrem[chaveReal]) {
        var urlFoto = "../../shared/assets/hdri/" + chaveReal + ".jpg";
        this.texLoader.load(urlFoto, function (texFoto) {
          texFoto.mapping = THREE.EquirectangularReflectionMapping;
          if (THREE.SRGBColorSpace) {
            texFoto.colorSpace = THREE.SRGBColorSpace;
          }
          self.cacheEnv[chaveReal] = texFoto;
          if (self.pmrem) {
            self.cachePmrem[chaveReal] = self.pmrem.fromEquirectangular(texFoto).texture;
          }
          if (self.climaAtual === chaveReal) {
            if (self.skyDomeMat) {
              self.skyDomeMat.map = texFoto;
              self.skyDomeMat.needsUpdate = true;
            }
            if (self.cachePmrem[chaveReal]) {
              self.el.object3D.environment = self.cachePmrem[chaveReal];
            }
          }
        });
      }

      this.el.object3D.fog = new THREE.FogExp2(p.fogCor, p.fogDensidade);

      this.luzSol.color.set(p.solCor);
      this.luzSol.intensity = p.solIntensidade;
      this.luzSol.position.set(p.solPos[0], p.solPos[1], p.solPos[2]);

      this.luzAmbiente.color.set(p.ambCor);
      this.luzAmbiente.intensity = p.ambIntensidade;
      this.luzHemi.color.set(p.hemiCeu);
      this.luzHemi.groundColor.set(p.hemiChao);
      this.luzHemi.intensity = chaveReal === "crepusculo" ? 0.34 : 0.72;

      if (this.el.renderer) {
        this.el.renderer.toneMappingExposure = p.exposure;
      }

      if (this.estrelasMat) {
        this.estrelasMat.uniforms.uVisivel.value = p.estrelasVisivel;
      }
      if (this.vagalumesMat) {
        this.vagalumesMat.uniforms.uVisivel.value = p.vagalumes ? 1.0 : 0.0;
      }
      // Passaros diurnos e libelulas somem no breu do Crepusculo
      if (this.grupoPassaros) {
        this.grupoPassaros.visible = chaveReal !== "crepusculo";
      }

      if (this.aguaMaterial) {
        this.aguaMaterial.uniforms.uDeepColor.value.set(p.aguaFunda);
        this.aguaMaterial.uniforms.uShallowColor.value.set(p.aguaRasa);
        this.aguaMaterial.uniforms.uSkyColor.value.set(p.aguaReflexo);
        this.aguaMaterial.uniforms.uSunColor.value.set(p.solCor);
        this.aguaMaterial.uniforms.uSunDir.value
          .set(p.solPos[0], p.solPos[1], p.solPos[2])
          .normalize();
        this.aguaMaterial.uniforms.uFogColor.value.set(p.fogCor);
        this.aguaMaterial.uniforms.uFogDensity.value = p.fogDensidade;
      }

      for (var i = 0; i < this.lanternasLuz.length; i++) {
        this.lanternasLuz[i].intensity = p.lanternaIntensidade;
      }
      for (var j = 0; j < this.lanternasVidro.length; j++) {
        this.lanternasVidro[j].emissiveIntensity = Math.max(0.25, p.lanternaIntensidade * 0.9);
      }
      for (var h = 0; h < this.lanternasHalo.length; h++) {
        this.lanternasHalo[h].opacity = Math.min(0.85, Math.max(0.08, p.lanternaIntensidade * 0.45));
      }

      // Nevoa baixa sobre a agua: mais visivel no Amanhecer e Crepusculo
      var corNevoaAgua =
        chaveReal === "amanhecer"
          ? "#ffe6c7"
          : chaveReal === "pordosol"
            ? "#ffd0b0"
            : chaveReal === "crepusculo"
              ? "#6b8fb3"
              : "#e6f5fa";
      var opNevoaAgua =
        chaveReal === "amanhecer" ? 0.24 : chaveReal === "crepusculo" ? 0.18 : chaveReal === "pordosol" ? 0.14 : 0.05;
      for (var nv = 0; nv < this.nevoaAguaCamadas.length; nv++) {
        this.nevoaAguaCamadas[nv].mat.color.set(corNevoaAgua);
        this.nevoaAguaCamadas[nv].baseOpacity = opNevoaAgua;
        this.nevoaAguaCamadas[nv].mat.opacity = opNevoaAgua;
      }

      // Libelulas visiveis apenas nos horarios claros
      if (this.grupoLibelulas) {
        this.grupoLibelulas.visible = chaveReal !== "crepusculo";
      }

      // Sincroniza cor do horizonte de mata distante (#23)
      if (this.florestaBillboardMat) {
        var corMata =
          chaveReal === "amanhecer"
            ? "#b4c5b2"
            : chaveReal === "meiodia"
              ? "#bfd6be"
              : chaveReal === "pordosol"
                ? "#b0887e"
                : "#3c546e";
        this.florestaBillboardMat.color.set(corMata);
      }

      // Sincroniza feixes solares volumetricos falsos (#13)
      if (this.grupoFeixes) {
        var ativoFeixe = p.solVisivel;
        this.grupoFeixes.visible = ativoFeixe;
        var opacidadeBase =
          chaveReal === "amanhecer" ? 0.26 : chaveReal === "pordosol" ? 0.28 : 0.09;
        var inclZ = p.solPos[0] >= 0 ? 0.34 : -0.34;
        for (var f = 0; f < this.feixesVolumetricos.length; f++) {
          var fx = this.feixesVolumetricos[f];
          fx.mat.color.set(p.solCor);
          fx.baseOpacity = opacidadeBase;
          fx.mat.opacity = opacidadeBase;
          fx.mesh.rotation.z = inclZ;
        }
      }
    },

    trocarPerspectiva: function (chave, controladorConforto) {
      if (!this.perspectivas[chave] || chave === this.perspectivaAtual) {
        return;
      }
      this.perspectivaAtual = chave;
      var dest = this.perspectivas[chave];
      var rigEl = document.getElementById("rig");
      if (!rigEl) {
        return;
      }
      var aplicarPos = function () {
        rigEl.object3D.position.set(dest.x, dest.y, dest.z);
        rigEl.object3D.rotation.y = THREE.MathUtils.degToRad(dest.rotY);
      };
      if (controladorConforto && controladorConforto.piscarTrocaVista) {
        controladorConforto.piscarTrocaVista(aplicarPos);
      } else {
        aplicarPos();
      }
    },

    tick: function (time, delta) {
      var t = time * 0.001;
      var dt = Math.min(0.05, (delta || 16) * 0.001);

      this.framesFps += 1;
      var agoraPerf = performance.now();
      if (agoraPerf - this.ultimoFpsMs >= 1000) {
        this.fpsAtual = Math.round((this.framesFps * 1000) / (agoraPerf - this.ultimoFpsMs));
        this.framesFps = 0;
        this.ultimoFpsMs = agoraPerf;
      }

      if (this.aguaMaterial) {
        this.aguaMaterial.uniforms.uTime.value = t;
      }
      if (this.grupoFeixes && this.grupoFeixes.visible) {
        for (var f = 0; f < this.feixesVolumetricos.length; f++) {
          var fx = this.feixesVolumetricos[f];
          fx.mat.opacity = (fx.baseOpacity || 0.14) * (0.82 + 0.18 * Math.sin(t * 0.45 + fx.fase));
        }
      }

      // Nevoa baixa deslizando sobre o riacho
      for (var nv = 0; nv < this.nevoaAguaCamadas.length; nv++) {
        var cam = this.nevoaAguaCamadas[nv];
        cam.z += cam.vel * dt * (0.65 + this.forcaVento * 0.4);
        if (cam.z > 10.0) {
          cam.z = -16.0;
        }
        cam.mesh.position.x = centroRiachoX(cam.z) + Math.sin(t * 0.3 + cam.fase) * 0.45;
        cam.mesh.position.z = cam.z;
        cam.mesh.rotation.z = t * 0.05 + cam.fase;
        var baseOp = cam.baseOpacity !== undefined ? cam.baseOpacity : 0.2;
        cam.mat.opacity = baseOp * (0.75 + 0.25 * Math.sin(t * 0.5 + cam.fase));
      }

      // Espuma pulsando ao redor das rochas no riacho
      for (var es = 0; es < this.espumasRochas.length; es++) {
        var ep = this.espumasRochas[es];
        var pulso = 1.0 + Math.sin(t * 1.9 + ep.fase) * 0.08;
        ep.mesh.scale.set(pulso, pulso, 1);
        ep.mesh.rotation.z = Math.sin(t * 0.6 + ep.fase) * 0.18;
        ep.mat.opacity = 0.36 + 0.16 * Math.sin(t * 2.1 + ep.fase);
      }

      // Caminhada fisica com barreiras e som por terreno
      this.atualizarCaminhada(dt);

      // Folhas soltas caindo devagar apenas sob as copas reais das arvores
      if (this.folhasCaindoMesh && this.folhasCaindo.length) {
        var temCopas = this.copasArvoresReais.length > 0;
        this.folhasCaindoMesh.visible = temCopas;
        if (temCopas) {
          for (var fl = 0; fl < this.folhasCaindo.length; fl++) {
            var fo = this.folhasCaindo[fl];
            fo.y -= fo.velY * dt * (0.75 + this.forcaVento * 0.35);
            var yMinF = fo.yMin !== undefined ? fo.yMin : 0.08;
            var yMaxF = fo.yMax !== undefined ? fo.yMax : 4.2;
            if (fo.y < yMinF) {
              fo.y = yMaxF;
            }
            // Vento consistente na mesma direcao (+X leve, +Z correnteza)
            var progressoQueda = Math.max(0, yMaxF - fo.y);
            var fxPos = fo.xBase + progressoQueda * 0.14 * this.forcaVento + Math.sin(t * 0.85 + fo.fase) * 0.28;
            var fzPos = fo.zBase + progressoQueda * 0.18 * this.forcaVento + Math.cos(t * 0.7 + fo.fase) * 0.24;
            this.folhaDummy.position.set(fxPos, fo.y, fzPos);
            this.folhaDummy.rotation.set(
              Math.sin(t * 1.8 + fo.fase) * 0.8,
              t * 0.9 + fo.fase,
              Math.cos(t * 1.5 + fo.fase) * 0.7
            );
            this.folhaDummy.scale.set(1, 1, 1);
            this.folhaDummy.updateMatrix();
            this.folhasCaindoMesh.setMatrixAt(fl, this.folhaDummy.matrix);
          }
          this.folhasCaindoMesh.instanceMatrix.needsUpdate = true;
        }
      }

      // 3 libelulas voando perto da Flor de Lotus
      if (this.grupoLibelulas && this.grupoLibelulas.visible) {
        for (var lb = 0; lb < this.libelulas.length; lb++) {
          var li = this.libelulas[lb];
          var a = t * li.vel + li.fase;
          var nx = li.cx + Math.sin(a) * 0.95;
          var nz = li.cz + Math.sin(a * 2.0) * 0.55;
          var ny = li.cy + Math.cos(a * 1.7) * 0.14;
          var dx = Math.cos(a) * 0.95 * li.vel;
          var dz = Math.cos(a * 2.0) * 1.1 * li.vel;
          li.grupo.position.set(nx, ny, nz);
          li.grupo.rotation.y = Math.atan2(dx, dz);
          var batida = Math.sin(t * 38.0 + li.fase) * 0.42;
          li.asaE.rotation.z = batida;
          li.asaD.rotation.z = -batida;
        }
      }
      if (this.estrelasMat) {
        this.estrelasMat.uniforms.uTime.value = t;
      }
      if (this.vagalumesMat) {
        this.vagalumesMat.uniforms.uTime.value = t;
      }

      // Balanco suave das copas e arvores reais com o vento
      for (var i = 0; i < this.copasVento.length; i++) {
        var c = this.copasVento[i];
        var amp = (c.amplitude || 0.018) * this.forcaVento;
        c.obj.rotation.z = Math.sin(t * 0.85 + c.fase) * amp;
        c.obj.rotation.x = Math.cos(t * 0.65 + c.fase) * amp * 0.65;
      }

      // Passaros em voo calmo
      for (var p = 0; p < this.passaros.length; p++) {
        var ave = this.passaros[p];
        var ang = t * ave.vel + ave.fase;
        ave.grupo.position.set(
          Math.cos(ang) * ave.raio,
          ave.altura + Math.sin(t * 0.7 + ave.fase) * 0.35,
          Math.sin(ang) * ave.raio - 3.5
        );
        ave.grupo.rotation.y = -ang;
        var bater = Math.sin(t * 6.2 + ave.fase * 2.0) * 0.42;
        ave.asaE.rotation.z = bater;
        ave.asaD.rotation.z = -bater;
      }

      // Presenca silenciosa do grupo respirando suavemente
      if (this.grupoPresenca && this.grupoPresenca.visible) {
        for (var g = 0; g < this.silhuetasGrupo.length; g++) {
          var s = this.silhuetasGrupo[g];
          var sEsc = 1.0 + Math.sin(t * 0.75 + s.fase) * 0.028;
          s.obj.scale.set(sEsc, sEsc, sEsc);
        }
      }

      // Flor de Lotus: quietude ou guia visual de respiracao sincronizada
      var abertura = 0.5;
      var haloOpacidade = 0.0;
      var haloEscala = 0.72;

      if (this.modoLotus === "respiracao-4-4" || this.modoLotus === "respiracao-4-6") {
        var insp = 4.0;
        var exp = this.modoLotus === "respiracao-4-6" ? 6.0 : 4.0;
        var ciclo = insp + exp;
        var posCiclo = (Date.now() * 0.001) % ciclo;
        var faseResp = 0;
        if (posCiclo < insp) {
          var uIn = posCiclo / insp;
          faseResp = 0.5 - 0.5 * Math.cos(uIn * Math.PI);
        } else {
          var uEx = (posCiclo - insp) / exp;
          faseResp = 0.5 + 0.5 * Math.cos(uEx * Math.PI);
        }
        abertura = 0.18 + faseResp * 0.82;
        haloOpacidade = 0.14 + faseResp * 0.24;
        haloEscala = 0.62 + faseResp * 0.68;
      } else if (this.modoLotus === "quietude") {
        var camEl = document.getElementById("cam-principal");
        if (camEl && camEl.object3D) {
          camEl.object3D.getWorldQuaternion(this.quatTemp);
          if (this.temQuatAnterior) {
            var dot = Math.min(1, Math.abs(this.ultimaQuat.dot(this.quatTemp)));
            var angMov = 2 * Math.acos(dot);
            var velAng = angMov / Math.max(0.01, dt);
            if (velAng < 0.22) {
              this.indiceCalma = Math.min(1.0, this.indiceCalma + dt * 0.075);
            } else {
              this.indiceCalma = Math.max(0.15, this.indiceCalma - dt * 0.18);
            }
          }
          this.ultimaQuat.copy(this.quatTemp);
          this.temQuatAnterior = true;
        }
        abertura = this.indiceCalma;
      } else {
        abertura = 0.62;
      }

      var angExt = 0.34 + abertura * 0.72;
      var angInt = 0.16 + abertura * 0.48;
      for (var pe = 0; pe < this.petalasExternas.length; pe++) {
        this.petalasExternas[pe].rotation.x = angExt;
      }
      for (var pi = 0; pi < this.petalasInternas.length; pi++) {
        this.petalasInternas[pi].rotation.x = angInt;
      }
      if (this.lotusGrupo) {
        this.lotusGrupo.position.y = NIVEL_AGUA + 0.03 + Math.sin(t * 1.15) * 0.014;
        this.lotusGrupo.rotation.y = Math.sin(t * 0.22) * 0.12;
      }
      if (this.mioloLotusMat) {
        this.mioloLotusMat.emissiveIntensity = 0.28 + abertura * 0.62;
      }
      if (this.lotusLuz) {
        this.lotusLuz.intensity = 0.18 + abertura * 0.45;
      }
      if (this.haloResp && this.haloRespMat) {
        this.haloRespMat.opacity = haloOpacidade;
        this.haloResp.visible = haloOpacidade > 0.01;
        this.haloResp.scale.set(haloEscala, haloEscala, haloEscala);
      }
    }
  });

  // =========================================================================
  // 6. ORQUESTRACAO DA SALA DOS OCULOS + SINCRONIZACAO EM TEMPO REAL
  // =========================================================================
  window.addEventListener("DOMContentLoaded", function () {
    var sceneEl = document.getElementById("cena-regulacao");
    var telaEntradaEl = document.getElementById("tela-entrada");
    var badgeStatusEl = document.getElementById("badge-status-entrada");
    var textoStatusEl = document.getElementById("texto-status-entrada");
    var btnEntrarEl = document.getElementById("btn-entrar-sala");
    var btnToggleCfgEl = document.getElementById("btn-toggle-config");
    var painelCfgEl = document.getElementById("painel-config-sala");
    var cfgSalaEl = document.getElementById("cfg-sala");
    var cfgOculosEl = document.getElementById("cfg-oculos");
    var cfgModoEl = document.getElementById("cfg-modo");
    var cfgDbEl = document.getElementById("cfg-db");
    var grupoCfgDbEl = document.getElementById("grupo-cfg-db");
    var btnSalvarCfgEl = document.getElementById("btn-salvar-cfg");
    var tagIdentificacaoEl = document.getElementById("tag-identificacao");

    var barraEl = document.getElementById("barra-discreta");
    var barraTextoEl = document.getElementById("barra-status-texto");
    var btnBarraVrEl = document.getElementById("btn-barra-vr");
    var btnBarraConfigEl = document.getElementById("btn-barra-tela-inicial");
    var btnRetornarEl = document.getElementById("btn-retornar-sala");

    var grupoPlacaMsgEl = document.getElementById("grupo-placa-mensagem");
    var placaMsgEl = document.getElementById("placa-mensagem-facilitador");

    var textoAutonomiaEl = document.getElementById("texto-autonomia-entrada");
    if (textoAutonomiaEl && window.EvoluirConfig && EvoluirConfig.textoAutonomia) {
      textoAutonomiaEl.textContent = EvoluirConfig.textoAutonomia;
    }

    var motorSom = EvoluirAudioNatureza.criarMotor();
    var conforto = EvoluirConforto.criarControlador({ sceneEl: sceneEl });

    // Liga o som de passos por terreno (madeira / cascalho / terra) quando a cena estiver pronta
    function vincularPassosAudio() {
      if (window.SalaRegulacaoAPI && SalaRegulacaoAPI.definirCallbackPasso) {
        SalaRegulacaoAPI.definirCallbackPasso(function (terreno) {
          if (
            participanteEntrou &&
            estadoAtualSala.audioNatureza &&
            !estadoAtualSala.encerrada &&
            motorSom &&
            typeof motorSom.tocarPasso === "function"
          ) {
            motorSom.tocarPasso(terreno);
          }
        });
      } else {
        setTimeout(vincularPassosAudio, 250);
      }
    }
    vincularPassosAudio();

    var conexaoAtiva = null;
    var estadoAtualSala = {
      clima: "amanhecer",
      vento: 1.0,
      perspectiva: "deck",
      modoLotus: "quietude",
      presencaGrupo: false,
      audioNatureza: true,
      volumeNatureza: 0.7,
      modoVozAoVivo: false,
      mensagem: "",
      mostrarMensagem: false,
      sinoId: 0,
      encerrada: false
    };
    var ultimoSinoId = 0;
    var participanteEntrou = false;
    var emModoVr = false;
    var numeroOculosAtual = 0;
    var ultimaLatenciaMs = null;
    var conectadoEmMs = Date.now();

    function obterInfoPresenca() {
      var fps =
        window.SalaRegulacaoAPI && window.SalaRegulacaoAPI.obterFpsAtual
          ? window.SalaRegulacaoAPI.obterFpsAtual()
          : 0;
      return {
        numeroOculos: numeroOculosAtual,
        vr: emModoVr || participanteEntrou,
        audioAtivo: motorSom.estaAtivo(),
        fps: fps,
        latenciaMs: ultimaLatenciaMs
      };
    }

    function atualizarStatusUI(tipo, msg) {
      badgeStatusEl.classList.remove("conectado", "erro");
      if (tipo === "conectado") {
        badgeStatusEl.classList.add("conectado");
      } else if (tipo === "erro") {
        badgeStatusEl.classList.add("erro");
      }
      textoStatusEl.textContent = msg;
      barraTextoEl.textContent = msg;
    }

    function aplicarEstadoSala(novoEstado) {
      var limpo = EvoluirSync.sanitizarEstadoRegulacao
        ? EvoluirSync.sanitizarEstadoRegulacao(novoEstado)
        : novoEstado;
      if (!limpo || typeof limpo !== "object") {
        return;
      }
      if (limpo.atualizadoEm && Number(limpo.atualizadoEm) >= conectadoEmMs) {
        var diff = Date.now() - Number(limpo.atualizadoEm);
        if (diff >= 0 && diff <= 15000) {
          ultimaLatenciaMs = diff;
        }
      }
      var estado = Object.assign({}, estadoAtualSala, limpo);
      estadoAtualSala = estado;

      if (window.SalaRegulacaoAPI) {
        SalaRegulacaoAPI.aplicarClima(estado.clima || "amanhecer");
        SalaRegulacaoAPI.definirVento(estado.vento !== undefined ? estado.vento : 1.0);
        SalaRegulacaoAPI.definirModoLotus(estado.modoLotus || "quietude");
        SalaRegulacaoAPI.definirPresencaGrupo(!!estado.presencaGrupo);
        SalaRegulacaoAPI.trocarPerspectiva(estado.perspectiva || "deck", conforto);
      }

      motorSom.definirPeriodo(estado.clima || "amanhecer");
      motorSom.definirVolume(estado.volumeNatureza !== undefined ? estado.volumeNatureza : 0.7);
      motorSom.definirModoVozAoVivo(!!estado.modoVozAoVivo);

      if (participanteEntrou && !estado.encerrada) {
        if (estado.audioNatureza) {
          motorSom.iniciarAmbiente();
        } else {
          motorSom.fadeOutEParar(1.0);
        }
      }

      if (estado.sinoId && estado.sinoId !== ultimoSinoId) {
        ultimoSinoId = estado.sinoId;
        if (participanteEntrou) {
          motorSom.tocarSinoSuave();
        }
      }

      // Mensagem discreta na placa 3D
      var textoMsg = String(estado.mensagem || "").trim();
      var exibirMsg = !!estado.mostrarMensagem && textoMsg.length > 0 && !estado.encerrada;
      if (grupoPlacaMsgEl && placaMsgEl) {
        grupoPlacaMsgEl.setAttribute("visible", exibirMsg);
        if (exibirMsg) {
          placaMsgEl.setAttribute("placa-canvas-3d", { titulo: textoMsg, subtitulo: "" });
        }
      }

      // Encerramento suave sincronizado
      if (estado.encerrada) {
        conforto.encerrarSuavemente({
          onAudioFade: function () {
            motorSom.fadeOutEParar(2.2);
          }
        });
      } else if (conforto.estaEncerrado()) {
        conforto.retomarCena();
        if (participanteEntrou && estado.audioNatureza) {
          motorSom.iniciarAmbiente();
        }
      }

      if (conexaoAtiva && conexaoAtiva.atualizarPresencaOculos) {
        conexaoAtiva.atualizarPresencaOculos(obterInfoPresenca());
      }
    }

    function preencherFormularioCfg(cfg) {
      cfgSalaEl.value = cfg.sala || "EVOLUIR01";
      numeroOculosAtual = EvoluirSync.normalizarNumeroOculos(cfg.numeroOculos);
      if (cfgOculosEl) {
        cfgOculosEl.value = String(numeroOculosAtual);
      }
      if (tagIdentificacaoEl) {
        var etiq = EvoluirSync.formatarEtiquetaOculos(numeroOculosAtual);
        tagIdentificacaoEl.textContent = etiq
          ? "Instituto Evoluir • Óculos #" + etiq
          : "Instituto Evoluir • Sala de Regulação";
      }
      cfgModoEl.value = cfg.modo === "firebase" ? "firebase" : "local";
      cfgDbEl.value = cfg.dbUrl || "";
      grupoCfgDbEl.style.display = cfgModoEl.value === "firebase" ? "flex" : "none";
    }

    function conectarComConfig(cfg) {
      if (conexaoAtiva) {
        conexaoAtiva.desconectar();
        conexaoAtiva = null;
      }
      conectadoEmMs = Date.now();
      ultimaLatenciaMs = null;
      var salva = EvoluirSync.salvarConfig(cfg);
      preencherFormularioCfg(salva);

      conexaoAtiva = EvoluirSync.conectar(salva, {
        subcaminhoEstado: "regulacao",
        onStatus: atualizarStatusUI,
        onEstado: aplicarEstadoSala
      });

      if (conexaoAtiva && conexaoAtiva.iniciarPulsoOculos) {
        conexaoAtiva.iniciarPulsoOculos(obterInfoPresenca);
      }
    }

    function iniciarVivenciaNosOculos() {
      participanteEntrou = true;
      motorSom.destravarAudio();
      if (estadoAtualSala.audioNatureza && !estadoAtualSala.encerrada) {
        motorSom.iniciarAmbiente();
      }
      telaEntradaEl.classList.add("oculta");
      barraEl.classList.add("visivel");

      if (conexaoAtiva && conexaoAtiva.atualizarPresencaOculos) {
        conexaoAtiva.atualizarPresencaOculos(obterInfoPresenca());
      }

      // No Meta Quest 2 (WebXR disponivel), entra direto no modo VR em 1 clique
      if (sceneEl && sceneEl.enterVR && navigator.xr && navigator.xr.isSessionSupported) {
        navigator.xr
          .isSessionSupported("immersive-vr")
          .then(function (suporta) {
            if (suporta) {
              sceneEl.enterVR();
            }
          })
          .catch(function () {});
      }
    }

    btnEntrarEl.addEventListener("click", iniciarVivenciaNosOculos);

    btnToggleCfgEl.addEventListener("click", function () {
      painelCfgEl.classList.toggle("aberto");
    });

    cfgModoEl.addEventListener("change", function () {
      grupoCfgDbEl.style.display = cfgModoEl.value === "firebase" ? "flex" : "none";
    });

    btnSalvarCfgEl.addEventListener("click", function () {
      conectarComConfig({
        modo: cfgModoEl.value,
        sala: cfgSalaEl.value,
        dbUrl: cfgDbEl.value,
        numeroOculos: cfgOculosEl ? Number(cfgOculosEl.value) : 0
      });
      painelCfgEl.classList.remove("aberto");
    });

    btnBarraVrEl.addEventListener("click", function () {
      motorSom.destravarAudio();
      if (sceneEl && sceneEl.enterVR) {
        sceneEl.enterVR();
      }
    });

    btnBarraConfigEl.addEventListener("click", function () {
      telaEntradaEl.classList.remove("oculta");
      barraEl.classList.remove("visivel");
    });

    btnRetornarEl.addEventListener("click", function () {
      conforto.retomarCena();
      telaEntradaEl.classList.remove("oculta");
      barraEl.classList.remove("visivel");
    });

    if (sceneEl) {
      sceneEl.addEventListener("enter-vr", function () {
        emModoVr = true;
        telaEntradaEl.classList.add("oculta");
        barraEl.classList.remove("visivel");
        if (conexaoAtiva && conexaoAtiva.atualizarPresencaOculos) {
          conexaoAtiva.atualizarPresencaOculos(obterInfoPresenca());
        }
      });

      sceneEl.addEventListener("exit-vr", function () {
        emModoVr = false;
        if (!conforto.estaEncerrado()) {
          barraEl.classList.add("visivel");
        }
        if (conexaoAtiva && conexaoAtiva.atualizarPresencaOculos) {
          conexaoAtiva.atualizarPresencaOculos(obterInfoPresenca());
        }
      });
    }

    var cfgInicial = EvoluirSync.carregarConfig();
    conectarComConfig(cfgInicial);

    window.addEventListener("load", function () {
      setTimeout(function () {
        conforto.ocultarTelaCarregamento();
      }, 550);
    });
  });
})();
