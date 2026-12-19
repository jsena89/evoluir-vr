/* global AFRAME, THREE */

(function () {
  "use strict";

  var NIVEL_AGUA = -0.58;
  var RAIO_JOGADOR = 0.34;
  var DISTANCIA_PASSO = 0.72;

  // =========================================================================
  // 1. RUIDO DETERMINISTICO (fBm) E GERADOR PBR HD 512x512
  // =========================================================================
  function hash2D(ix, iy) {
    var n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function hash3D(ix, iy, iz) {
    var n = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453123;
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

  function noise3DSuave(x, y, z) {
    var xi = Math.floor(x);
    var yi = Math.floor(y);
    var zi = Math.floor(z);
    var xf = x - xi;
    var yf = y - yi;
    var zf = z - zi;
    var u = xf * xf * (3 - 2 * xf);
    var v = yf * yf * (3 - 2 * yf);
    var w = zf * zf * (3 - 2 * zf);

    var c000 = hash3D(xi, yi, zi);
    var c100 = hash3D(xi + 1, yi, zi);
    var c010 = hash3D(xi, yi + 1, zi);
    var c110 = hash3D(xi + 1, yi + 1, zi);
    var c001 = hash3D(xi, yi, zi + 1);
    var c101 = hash3D(xi + 1, yi, zi + 1);
    var c011 = hash3D(xi, yi + 1, zi + 1);
    var c111 = hash3D(xi + 1, yi + 1, zi + 1);

    var x00 = c000 + (c100 - c000) * u;
    var x10 = c010 + (c110 - c010) * u;
    var x01 = c001 + (c101 - c001) * u;
    var x11 = c011 + (c111 - c011) * u;

    var y0 = x00 + (x10 - x00) * v;
    var y1 = x01 + (x11 - x01) * v;
    return y0 + (y1 - y0) * w;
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
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function criarTexturaPBR(tipo, repeticao) {
    var size = 512;
    var canvasCor = document.createElement("canvas");
    canvasCor.width = size;
    canvasCor.height = size;
    var ctxCor = canvasCor.getContext("2d");
    var imgCor = ctxCor.createImageData(size, size);

    var canvasRough = document.createElement("canvas");
    canvasRough.width = size;
    canvasRough.height = size;
    var ctxRough = canvasRough.getContext("2d");
    var imgRough = ctxRough.createImageData(size, size);

    var alturas = new Float32Array(size * size);

    for (var y = 0; y < size; y++) {
      var v = y / size;
      for (var x = 0; x < size; x++) {
        var u = x / size;
        var idx = (y * size + x) * 4;
        var h = 0.5;
        var r = 128;
        var g = 128;
        var b = 128;
        var rough = 180;

        if (tipo === "madeira") {
          var veio = fbmTileable(u, v, 4, 24, 4);
          var anel = Math.sin((u * 16 + veio * 3.1) * Math.PI * 2) * 0.5 + 0.5;
          var fibra = fbmTileable(u, v, 24, 64, 3);
          var junta = (y % 128 < 4) ? 0.22 : 1.0;
          var tom = (0.50 + anel * 0.28 + fibra * 0.22) * junta;
          r = Math.round(154 * tom + 22);
          g = Math.round(104 * tom + 15);
          b = Math.round(68 * tom + 10);
          h = (anel * 0.35 + fibra * 0.35) * junta;
          rough = Math.round(128 + (1 - anel) * 58 + (junta < 1 ? 65 : 0));
        } else if (tipo === "pedra") {
          var base = fbmTileable(u, v, 8, 8, 4);
          var poro = fbmTileable(u, v, 28, 28, 3);
          var musgo = Math.max(0, fbmTileable(u + 0.3, v + 0.2, 6, 6, 3) - 0.60) * 2.1;
          var tomP = 0.50 + base * 0.35 + poro * 0.15;
          r = Math.round((142 * tomP) * (1 - musgo * 0.55) + 52 * musgo * 0.55);
          g = Math.round((139 * tomP) * (1 - musgo * 0.42) + 98 * musgo * 0.42);
          b = Math.round((130 * tomP) * (1 - musgo * 0.62) + 54 * musgo * 0.62);
          h = base * 0.65 + poro * 0.35;
          rough = Math.round(145 + poro * 88);
        } else if (tipo === "casca") {
          var sulco = fbmTileable(u, v, 24, 4, 4);
          var fib = fbmTileable(u, v, 48, 8, 3);
          var tomC = 0.36 + sulco * 0.44 + fib * 0.20;
          r = Math.round(96 * tomC + 14);
          g = Math.round(72 * tomC + 10);
          b = Math.round(54 * tomC + 8);
          h = sulco * 0.72 + fib * 0.28;
          rough = Math.round(192 + (1 - sulco) * 52);
        } else if (tipo === "folha") {
          var cl = fbmTileable(u, v, 16, 16, 4);
          var det = fbmTileable(u, v, 40, 40, 3);
          var tomF = 0.50 + cl * 0.35 + det * 0.15;
          r = Math.round(86 * tomF + 16);
          g = Math.round(138 * tomF + 22);
          b = Math.round(78 * tomF + 14);
          h = cl * 0.5 + det * 0.5;
          rough = Math.round(150 + det * 68);
        } else {
          var gr = fbmTileable(u, v, 12, 12, 4);
          var microG = fbmTileable(u, v, 36, 36, 3);
          var tomG = 0.55 + gr * 0.32 + microG * 0.13;
          r = Math.round(118 * tomG + 18);
          g = Math.round(142 * tomG + 20);
          b = Math.round(92 * tomG + 12);
          h = gr * 0.6 + microG * 0.4;
          rough = Math.round(192 + microG * 50);
        }

        alturas[y * size + x] = h;
        imgCor.data[idx] = Math.min(255, Math.max(0, r));
        imgCor.data[idx + 1] = Math.min(255, Math.max(0, g));
        imgCor.data[idx + 2] = Math.min(255, Math.max(0, b));
        imgCor.data[idx + 3] = 255;

        imgRough.data[idx] = rough;
        imgRough.data[idx + 1] = rough;
        imgRough.data[idx + 2] = rough;
        imgRough.data[idx + 3] = 255;
      }
    }

    ctxCor.putImageData(imgCor, 0, 0);
    ctxRough.putImageData(imgRough, 0, 0);

    var map = new THREE.CanvasTexture(canvasCor);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeticao, repeticao);
    if (THREE.SRGBColorSpace) {
      map.colorSpace = THREE.SRGBColorSpace;
    }

    var roughnessMap = new THREE.CanvasTexture(canvasRough);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(repeticao, repeticao);

    var normalMap = criarNormalMapDeAltura(
      alturas,
      size,
      tipo === "casca" ? 4.8 : tipo === "pedra" ? 3.8 : 2.8
    );
    normalMap.repeat.set(repeticao, repeticao);

    return { map: map, normalMap: normalMap, roughnessMap: roughnessMap };
  }

  // =========================================================================
  // 2. GEOGRAFIA DO VALE, DECK, ESCADA E DETECCAO DE SUPERFICIE / ALTURA
  // =========================================================================
  function centroRiachoX(z) {
    return 2.9 + Math.sin(z * 0.11 + 0.5) * 3.1 + z * 0.12;
  }

  function larguraRiacho(z) {
    return 2.65 + Math.sin(z * 0.17 + 1.2) * 0.45;
  }

  function alturaTerreno(x, z) {
    var distDeck = Math.sqrt(x * x + z * z);
    var distRio = Math.abs(x - centroRiachoX(z));
    var meiaLargura = larguraRiacho(z);

    var elevacaoBorda = Math.max(0, (distDeck - 8.5) * 0.22);
    var colinas =
      Math.sin(x * 0.08 + 0.4) * Math.cos(z * 0.07 - 0.3) * 2.7 +
      Math.sin(x * 0.19 - z * 0.14) * 0.72 +
      Math.cos(x * 0.35 + z * 0.28) * 0.22;

    var pesoColina = Math.min(1, Math.max(0, (distDeck - 4.5) / 14.0));
    var h = -0.34 + elevacaoBorda + colinas * pesoColina;

    // Area suavizada sob o deck e entrada da escada
    if (distDeck < 4.8) {
      var tDeck = Math.max(0, Math.min(1, (distDeck - 2.6) / 2.2));
      h = -0.34 * (1 - tDeck) + h * tDeck;
    }

    // Escava leito amplo e suave do riacho
    var fatorRio = Math.max(0, 1 - distRio / (meiaLargura + 1.9));
    var curvaRio = fatorRio * fatorRio * (3 - 2 * fatorRio);
    var fundoRio = -1.32;
    h = h * (1 - curvaRio) + fundoRio * curvaRio;

    return h;
  }

  function obterInfoSuperficie(x, z) {
    // 1. Em cima do deck principal de madeira
    if (x >= -2.42 && x <= 2.42 && z >= -2.36 && z <= 2.10) {
      return { altura: 0.0, superficie: "madeira" };
    }

    // 2. Na escada/rampa aberta de madeira (lado esquerdo do deck)
    if (x >= -4.05 && x < -2.42 && z >= -0.90 && z <= 0.90) {
      var t = (-2.42 - x) / (4.05 - 2.42); // 0 no deck -> 1 na grama
      var hSolo = alturaTerreno(-4.05, z);
      return {
        altura: 0.0 * (1 - t) + hSolo * t,
        superficie: "madeira"
      };
    }

    // 3. No terreno natural (grama ou dentro do riacho raso)
    var hTerreno = alturaTerreno(x, z);
    if (hTerreno < NIVEL_AGUA - 0.03) {
      // Caminha na agua rasa sem afundar demais (minimo 42 cm de profundidade visual)
      var hAguaPiso = Math.max(hTerreno, NIVEL_AGUA - 0.42);
      return { altura: hAguaPiso, superficie: "agua" };
    }
    return { altura: hTerreno, superficie: "grama" };
  }

  // =========================================================================
  // 3. PRESETS DE FILTROS CINEMATOGRAFICOS E CEU 360 HDR / IBL
  // =========================================================================
  var PRESETS_FILTRO = {
    amanhecer: {
      nome: "Amanhecer Dourado",
      ceuTop: "#3b6998",
      ceuMeio: "#8ab5ce",
      ceuHorizonte: "#f6d5aa",
      ceuBase: "#4f6d65",
      solCor: "#ffe2b0",
      solIntensidade: 2.25,
      solPos: [-18, 12, -30],
      ambCor: "#c8d8e6",
      ambIntensidade: 0.72,
      hemiCeu: "#e8f0f7",
      hemiChao: "#4c5c4a",
      fogCor: "#c9d4cc",
      fogDensidade: 0.0145,
      aguaFunda: "#135259",
      aguaRasa: "#2d8d8a",
      aguaReflexo: "#f7dfb9",
      exposure: 1.08,
      raiosOpacidade: 0.13,
      lanternaIntensidade: 0.35,
      vagalumes: false,
      estrelas: false,
      nuvemCor: "255,236,210"
    },
    meiodia: {
      nome: "Meio-Dia Cristalino",
      ceuTop: "#286bb3",
      ceuMeio: "#78b5e3",
      ceuHorizonte: "#d9eef8",
      ceuBase: "#4a7357",
      solCor: "#fffaf0",
      solIntensidade: 2.5,
      solPos: [10, 28, -18],
      ambCor: "#d6e8f7",
      ambIntensidade: 0.85,
      hemiCeu: "#dff0ff",
      hemiChao: "#516b4a",
      fogCor: "#c8e0ea",
      fogDensidade: 0.010,
      aguaFunda: "#106073",
      aguaRasa: "#2ea3ab",
      aguaReflexo: "#d4eefc",
      exposure: 1.05,
      raiosOpacidade: 0.07,
      lanternaIntensidade: 0.08,
      vagalumes: false,
      estrelas: false,
      nuvemCor: "255,255,255"
    },
    pordosol: {
      nome: "Pôr do Sol Âmbar",
      ceuTop: "#273a61",
      ceuMeio: "#7d6887",
      ceuHorizonte: "#f29d6b",
      ceuBase: "#3b3840",
      solCor: "#ffaa6b",
      solIntensidade: 2.1,
      solPos: [-24, 7, -26],
      ambCor: "#c29aa4",
      ambIntensidade: 0.62,
      hemiCeu: "#f0b89e",
      hemiChao: "#3d3b38",
      fogCor: "#b99386",
      fogDensidade: 0.016,
      aguaFunda: "#1c3c4f",
      aguaRasa: "#3f6e78",
      aguaReflexo: "#f7b07e",
      exposure: 1.06,
      raiosOpacidade: 0.14,
      lanternaIntensidade: 1.15,
      vagalumes: false,
      estrelas: false,
      nuvemCor: "255,190,152"
    },
    crepusculo: {
      nome: "Crepúsculo com Vagalumes",
      ceuTop: "#07101f",
      ceuMeio: "#12243d",
      ceuHorizonte: "#274763",
      ceuBase: "#0c1721",
      solCor: "#94bce8",
      solIntensidade: 0.90,
      solPos: [16, 18, -28],
      ambCor: "#4c6c91",
      ambIntensidade: 0.46,
      hemiCeu: "#5d82ad",
      hemiChao: "#1a2626",
      fogCor: "#172a3b",
      fogDensidade: 0.0175,
      aguaFunda: "#092130",
      aguaRasa: "#1a485e",
      aguaReflexo: "#709bc4",
      exposure: 1.02,
      raiosOpacidade: 0.0,
      lanternaIntensidade: 1.80,
      vagalumes: true,
      estrelas: true,
      nuvemCor: "120,155,190"
    }
  };

  function gerarTexturaCeuEquiretangular(preset) {
    var w = 2048;
    var h = 1024;
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");

    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, preset.ceuTop);
    grad.addColorStop(0.30, preset.ceuMeio);
    grad.addColorStop(0.495, preset.ceuHorizonte);
    grad.addColorStop(0.56, preset.ceuBase);
    grad.addColorStop(1.0, preset.ceuBase);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    var seed = 55;
    function rand() {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    }
    for (var i = 0; i < 48; i++) {
      var cx = rand() * w;
      var cy = h * (0.18 + rand() * 0.25);
      var rx = 110 + rand() * 260;
      var ry = 20 + rand() * 44;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      var g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      g.addColorStop(0, "rgba(" + preset.nuvemCor + "," + (preset.estrelas ? 0.10 : 0.25) + ")");
      g.addColorStop(1, "rgba(" + preset.nuvemCor + ",0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (preset.estrelas) {
      for (var s = 0; s < 650; s++) {
        var sx = rand() * w;
        var sy = rand() * (h * 0.46);
        var sr = 0.7 + rand() * 1.7;
        ctx.fillStyle = "rgba(232,244,255," + (0.35 + rand() * 0.6).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      var luaX = w * 0.64;
      var luaY = h * 0.24;
      var haloL = ctx.createRadialGradient(luaX, luaY, 18, luaX, luaY, 150);
      haloL.addColorStop(0, "rgba(220,238,255,0.45)");
      haloL.addColorStop(1, "rgba(220,238,255,0)");
      ctx.fillStyle = haloL;
      ctx.beginPath();
      ctx.arc(luaX, luaY, 150, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(luaX, luaY, 26, 0, Math.PI * 2);
      ctx.fillStyle = "#f0f7ff";
      ctx.fill();
    } else {
      var solX = preset.solPos[0] < 0 ? w * 0.66 : w * 0.80;
      var solY = preset.solPos[1] > 20 ? h * 0.25 : preset.solPos[1] < 9 ? h * 0.45 : h * 0.39;
      var haloS = ctx.createRadialGradient(solX, solY, 16, solX, solY, 340);
      haloS.addColorStop(0, "rgba(255,252,238,0.98)");
      haloS.addColorStop(0.28, "rgba(255,224,172,0.52)");
      haloS.addColorStop(1, "rgba(255,214,160,0)");
      ctx.fillStyle = haloS;
      ctx.fillRect(0, 0, w, h);
    }

    var camadas = [
      { base: 0.515, amp: 46, f: 3, fase: 0.5, cor: preset.fogCor },
      { base: 0.535, amp: 28, f: 5, fase: 1.9, cor: preset.ceuBase }
    ];
    for (var c = 0; c < camadas.length; c++) {
      var cam = camadas[c];
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (var x = 0; x <= w; x += 8) {
        var ang = (x / w) * Math.PI * 2;
        var ym = h * cam.base - Math.sin(ang * cam.f + cam.fase) * cam.amp - Math.cos(ang * (cam.f * 2 + 1)) * (cam.amp * 0.35);
        ctx.lineTo(x, ym);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = cam.cor;
      ctx.fill();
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
  // 4. SHADER GLSL DE AGUA CORRENDO (CORRIGIDO: NORMAL PARA CIMA + DOUBLESIDE)
  // =========================================================================
  function criarMaterialAgua(preset) {
    var vertexShader = [
      "uniform float uTime;",
      "varying vec3 vWorldPos;",
      "varying vec2 vUv;",
      "void main() {",
      "  vUv = uv;",
      "  vec3 pos = position;",
      "  float onda1 = sin(pos.z * 1.45 - uTime * 2.2 + pos.x * 0.85) * 0.028;",
      "  float onda2 = cos(pos.x * 2.3 - uTime * 1.6 - pos.z * 1.15) * 0.018;",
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
      "",
      "float onda(vec2 p) {",
      "  return sin(p.x * 3.0 + p.y * 2.6) * 0.45 +",
      "         cos(p.x * 5.6 - p.y * 4.4) * 0.30 +",
      "         sin(p.y * 9.5 + p.x * 2.4) * 0.25;",
      "}",
      "",
      "void main() {",
      "  vec2 fluxo1 = vWorldPos.xz * 0.78 + vec2(0.0, -uTime * 1.05);",
      "  vec2 fluxo2 = vWorldPos.xz * 1.50 + vec2(uTime * 0.16, -uTime * 1.65);",
      "",
      "  float h0 = onda(fluxo1) * 0.58 + onda(fluxo2) * 0.42;",
      "  float hx = onda(fluxo1 + vec2(0.08, 0.0)) * 0.58 + onda(fluxo2 + vec2(0.08, 0.0)) * 0.42;",
      "  float hz = onda(fluxo1 + vec2(0.0, 0.08)) * 0.58 + onda(fluxo2 + vec2(0.0, 0.08)) * 0.42;",
      "",
      "  vec3 N = normalize(vec3((h0 - hx) * 1.1, 1.0, (h0 - hz) * 1.1));",
      "  vec3 V = normalize(cameraPosition - vWorldPos);",
      "  vec3 L = normalize(uSunDir);",
      "",
      "  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);",
      "  float borda = abs(vUv.x - 0.5) * 2.0;",
      "  vec3 corAgua = mix(uDeepColor, uShallowColor, smoothstep(0.10, 0.90, borda));",
      "  vec3 corFinal = mix(corAgua, uSkyColor, clamp(fresnel * 0.78 + 0.14, 0.0, 0.85));",
      "",
      "  // Brilho solar e filetes de correnteza visiveis",
      "  vec3 H = normalize(L + V);",
      "  float spec = pow(max(dot(N, H), 0.0), 56.0) * 0.95;",
      "  corFinal += uSunColor * spec;",
      "",
      "  float linhasFluxo = smoothstep(0.52, 0.95, sin(vWorldPos.x * 4.5 + h0 * 2.2) * cos(vWorldPos.z * 0.8 - uTime * 2.0));",
      "  float espumaMargem = smoothstep(0.72, 0.96, borda) * (0.45 + 0.55 * smoothstep(0.1, 0.65, h0));",
      "  float espumaCrista = smoothstep(0.55, 0.92, h0) * 0.24 + linhasFluxo * 0.16;",
      "  corFinal = mix(corFinal, vec3(0.93, 0.97, 0.98), clamp(espumaMargem * 0.65 + espumaCrista, 0.0, 0.72));",
      "",
      "  float dist = length(cameraPosition - vWorldPos);",
      "  float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));",
      "  corFinal = mix(corFinal, uFogColor, clamp(fogFactor, 0.0, 1.0));",
      "",
      "  float alfa = smoothstep(1.0, 0.80, borda) * 0.92;",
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

  // =========================================================================
  // 5. SHADER DE VAGALUMES INDIVIDUAIS PISCANDO SUAVEMENTE A NOITE
  // =========================================================================
  function criarMaterialVagalumes() {
    var vertexShader = [
      "uniform float uTime;",
      "uniform float uVisivel;",
      "attribute float aPhase;",
      "attribute float aSpeed;",
      "attribute float aSize;",
      "varying float vGlow;",
      "void main() {",
      "  vec3 pos = position;",
      "  pos.x += sin(uTime * 0.45 + aPhase) * 0.85;",
      "  pos.y += cos(uTime * 0.38 + aPhase * 1.3) * 0.48;",
      "  pos.z += cos(uTime * 0.40 + aPhase * 0.8) * 0.85;",
      "  // Pisca de forma organica e lenta: acende suave, brilha e descansa apagado",
      "  float onda = sin(uTime * aSpeed + aPhase);",
      "  vGlow = smoothstep(0.32, 0.95, onda) * uVisivel;",
      "  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);",
      "  gl_PointSize = aSize * (220.0 / max(1.5, -mvPosition.z)) * (0.55 + 0.55 * vGlow);",
      "  gl_Position = projectionMatrix * mvPosition;",
      "}"
    ].join("\n");

    var fragmentShader = [
      "varying float vGlow;",
      "void main() {",
      "  if (vGlow < 0.01) discard;",
      "  vec2 c = gl_PointCoord - vec2(0.5);",
      "  float d = length(c) * 2.0;",
      "  if (d > 1.0) discard;",
      "  float core = smoothstep(1.0, 0.0, d);",
      "  float halo = core * core;",
      "  vec3 cor = mix(vec3(0.76, 0.96, 0.42), vec3(1.0, 0.95, 0.65), core);",
      "  gl_FragColor = vec4(cor, halo * vGlow * 0.95);",
      "}"
    ].join("\n");

    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uVisivel: { value: 0.0 }
      },
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
  }

  // =========================================================================
  // 6. COMPONENTES DE UI 3D (PLACAS HD LEGIVEIS + REALCE SUAVE)
  // =========================================================================
  AFRAME.registerComponent("placa-texto", {
    schema: {
      titulo: { type: "string", default: "" },
      corFundo: { type: "string", default: "#fbfdfc" },
      corBorda: { type: "string", default: "#246a68" },
      corTexto: { type: "string", default: "#172726" },
      largura: { type: "number", default: 0.72 },
      altura: { type: "number", default: 0.25 },
      tamanhoTitulo: { type: "number", default: 54 }
    },
    init: function () {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 1024;
      this.canvas.height = Math.max(256, Math.round((this.data.altura / this.data.largura) * 1024));
      this.ctx = this.canvas.getContext("2d");
      this.texture = new THREE.CanvasTexture(this.canvas);
      if (THREE.SRGBColorSpace) {
        this.texture.colorSpace = THREE.SRGBColorSpace;
      }
      var geo = new THREE.PlaneGeometry(this.data.largura, this.data.altura);
      var mat = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true });
      this.mesh = new THREE.Mesh(geo, mat);
      this.el.setObject3D("mesh", this.mesh);
      this.desenhar();
    },
    update: function () {
      if (this.ctx) {
        this.desenhar();
      }
    },
    desenhar: function () {
      var d = this.data;
      var ctx = this.ctx;
      var w = this.canvas.width;
      var h = this.canvas.height;
      var m = 18;
      var r = 36;
      ctx.clearRect(0, 0, w, h);

      ctx.beginPath();
      ctx.moveTo(m + r, m);
      ctx.lineTo(w - m - r, m);
      ctx.quadraticCurveTo(w - m, m, w - m, m + r);
      ctx.lineTo(w - m, h - m - r);
      ctx.quadraticCurveTo(w - m, h - m, w - m - r, h - m);
      ctx.lineTo(m + r, h - m);
      ctx.quadraticCurveTo(m, h - m, m, h - m - r);
      ctx.lineTo(m, m + r);
      ctx.quadraticCurveTo(m, m, m + r, m);
      ctx.closePath();

      ctx.fillStyle = d.corFundo;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = d.corBorda;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = d.corTexto;
      ctx.font = "700 " + d.tamanhoTitulo + "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      ctx.fillText(d.titulo, w / 2, h * 0.52);
      this.texture.needsUpdate = true;
    }
  });

  AFRAME.registerComponent("realce-suave", {
    schema: { escala: { type: "number", default: 1.06 } },
    init: function () {
      var el = this.el;
      var s = this.data.escala;
      el.addEventListener("mouseenter", function () {
        el.setAttribute("scale", { x: s, y: s, z: s });
        document.body.style.cursor = "pointer";
      });
      el.addEventListener("mouseleave", function () {
        el.setAttribute("scale", { x: 1, y: 1, z: 1 });
        document.body.style.cursor = "default";
      });
    }
  });

  // =========================================================================
  // 7. MOTOR SONORO 3D (PERIODOS DO DIA + PASSOS EM MADEIRA / GRAMA / AGUA)
  // =========================================================================
  var audioListenerState = { ctx: null, ativo: false };

  AFRAME.registerComponent("ouvinte-natureza", {
    init: function () {
      this.pos = new THREE.Vector3();
      this.quat = new THREE.Quaternion();
      this.frente = new THREE.Vector3();
      this.cima = new THREE.Vector3();
    },
    tick: function () {
      if (!audioListenerState.ctx) {
        return;
      }
      var listener = audioListenerState.ctx.listener;
      if (!listener || !this.el.object3D) {
        return;
      }
      this.el.object3D.getWorldPosition(this.pos);
      this.el.object3D.getWorldQuaternion(this.quat);
      this.frente.set(0, 0, -1).applyQuaternion(this.quat).normalize();
      this.cima.set(0, 1, 0).applyQuaternion(this.quat).normalize();
      var t = audioListenerState.ctx.currentTime;
      if (listener.positionX) {
        listener.positionX.setValueAtTime(this.pos.x, t);
        listener.positionY.setValueAtTime(this.pos.y, t);
        listener.positionZ.setValueAtTime(this.pos.z, t);
        listener.forwardX.setValueAtTime(this.frente.x, t);
        listener.forwardY.setValueAtTime(this.frente.y, t);
        listener.forwardZ.setValueAtTime(this.frente.z, t);
        listener.upX.setValueAtTime(this.cima.x, t);
        listener.upY.setValueAtTime(this.cima.y, t);
        listener.upZ.setValueAtTime(this.cima.z, t);
      }
    }
  });

  function criarMotorSonoroFloresta() {
    var ctx = null;
    var ambienteAtivo = false;
    var passosSilenciados = false;
    var periodoAtual = "amanhecer";
    var bufferRuido = null;
    var nosBase = [];
    var timers = [];
    var panPassaroEsq = null;
    var panPassaroDir = null;
    var panGriloEsq = null;
    var panGriloDir = null;
    var panCoruja = null;
    var gainCigarra = null;
    var passoAlternado = false;

    function garantirContexto() {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      if (!ctx) {
        ctx = new AudioCtx();
        audioListenerState.ctx = ctx;
      }
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      if (!bufferRuido) {
        var len = ctx.sampleRate * 3;
        bufferRuido = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = bufferRuido.getChannelData(0);
        var b0 = 0;
        var b1 = 0;
        var b2 = 0;
        for (var i = 0; i < len; i++) {
          var w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.950 * b2 + w * 0.048;
          d[i] = (b0 + b1 + b2 + w * 0.015) * 1.5;
        }
      }
      return ctx;
    }

    function criarPanner(x, y, z) {
      var p = ctx.createPanner();
      p.panningModel = "HRTF";
      p.distanceModel = "inverse";
      p.refDistance = 1.6;
      p.rolloffFactor = 0.9;
      if (p.positionX) {
        p.positionX.setValueAtTime(x, ctx.currentTime);
        p.positionY.setValueAtTime(y, ctx.currentTime);
        p.positionZ.setValueAtTime(z, ctx.currentTime);
      }
      p.connect(ctx.destination);
      return p;
    }

    // --- PASSOS REALISTAS POR SUPERFICIE (MADEIRA, GRAMA, AGUA) ---
    function tocarPasso(superficie) {
      if (passosSilenciados) {
        return;
      }
      if (!garantirContexto()) {
        return;
      }
      passoAlternado = !passoAlternado;
      var t = ctx.currentTime;
      var varTom = passoAlternado ? 1.0 : 0.92 + Math.random() * 0.14;

      if (superficie === "madeira") {
        // Batida oca suave em tabua de cedro
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(175 * varTom, t);
        osc.frequency.exponentialRampToValueAtTime(82 * varTom, t + 0.085);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);

        // Leve estalo de contato da sola na madeira
        var nSrc = ctx.createBufferSource();
        nSrc.buffer = bufferRuido;
        var bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 820 * varTom;
        bp.Q.value = 2.0;
        var ng = ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.07, t + 0.006);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        nSrc.connect(bp);
        bp.connect(ng);
        ng.connect(ctx.destination);
        nSrc.start(t, Math.random() * 1.5, 0.07);
      } else if (superficie === "agua") {
        // Chapinhar suave na agua rasa do riacho
        var wSrc = ctx.createBufferSource();
        wSrc.buffer = bufferRuido;
        var wFilt = ctx.createBiquadFilter();
        wFilt.type = "bandpass";
        wFilt.frequency.setValueAtTime(1600 * varTom, t);
        wFilt.frequency.exponentialRampToValueAtTime(680 * varTom, t + 0.20);
        wFilt.Q.value = 1.1;
        var wg = ctx.createGain();
        wg.gain.setValueAtTime(0.001, t);
        wg.gain.linearRampToValueAtTime(0.19, t + 0.02);
        wg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        wSrc.connect(wFilt);
        wFilt.connect(wg);
        wg.connect(ctx.destination);
        wSrc.start(t, Math.random() * 1.5, 0.26);

        // Bolhinha sutil d'agua
        var bolha = ctx.createOscillator();
        var bg = ctx.createGain();
        bolha.type = "sine";
        bolha.frequency.setValueAtTime(420 * varTom, t + 0.02);
        bolha.frequency.exponentialRampToValueAtTime(880 * varTom, t + 0.11);
        bg.gain.setValueAtTime(0.001, t + 0.02);
        bg.gain.linearRampToValueAtTime(0.045, t + 0.04);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        bolha.connect(bg);
        bg.connect(ctx.destination);
        bolha.start(t + 0.02);
        bolha.stop(t + 0.13);
      } else {
        // Passo macio na grama / terra fofa
        var gSrc = ctx.createBufferSource();
        gSrc.buffer = bufferRuido;
        var gFilt = ctx.createBiquadFilter();
        gFilt.type = "bandpass";
        gFilt.frequency.value = 1250 * varTom;
        gFilt.Q.value = 0.85;
        var gg = ctx.createGain();
        gg.gain.setValueAtTime(0.001, t);
        gg.gain.linearRampToValueAtTime(0.14, t + 0.025);
        gg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        gSrc.connect(gFilt);
        gFilt.connect(gg);
        gg.connect(ctx.destination);
        gSrc.start(t, Math.random() * 1.5, 0.16);

        var grave = ctx.createOscillator();
        var gg2 = ctx.createGain();
        grave.type = "sine";
        grave.frequency.setValueAtTime(95 * varTom, t);
        grave.frequency.exponentialRampToValueAtTime(48, t + 0.08);
        gg2.gain.setValueAtTime(0.001, t);
        gg2.gain.linearRampToValueAtTime(0.075, t + 0.01);
        gg2.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        grave.connect(gg2);
        gg2.connect(ctx.destination);
        grave.start(t);
        grave.stop(t + 0.10);
      }
    }

    // --- SONS DA FAUNA POR PERIODO DO DIA ---
    function tocarPassaro(panner, estilo) {
      if (!ambienteAtivo || !ctx || !panner) {
        return;
      }
      var t = ctx.currentTime;
      var notas = estilo === "tarde" ? [1520, 1340] : [2050 + Math.random() * 450, 2450 + Math.random() * 350, 1920 + Math.random() * 250];
      for (var i = 0; i < notas.length; i++) {
        var inicio = t + i * 0.16;
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(notas[i], inicio);
        osc.frequency.exponentialRampToValueAtTime(notas[i] * (i % 2 === 0 ? 1.12 : 0.93), inicio + 0.13);
        g.gain.setValueAtTime(0.0001, inicio);
        g.gain.linearRampToValueAtTime(0.022, inicio + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.15);
        osc.connect(g);
        g.connect(panner);
        osc.start(inicio);
        osc.stop(inicio + 0.17);
      }
    }

    function tocarGrilo(panner, freqBase) {
      if (!ambienteAtivo || !ctx || !panner) {
        return;
      }
      var t = ctx.currentTime;
      var pulsos = 3 + Math.floor(Math.random() * 2);
      for (var i = 0; i < pulsos; i++) {
        var ini = t + i * 0.075;
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freqBase, ini);
        g.gain.setValueAtTime(0.0001, ini);
        g.gain.linearRampToValueAtTime(0.015, ini + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, ini + 0.055);
        osc.connect(g);
        g.connect(panner);
        osc.start(ini);
        osc.stop(ini + 0.065);
      }
    }

    function tocarCoruja() {
      if (!ambienteAtivo || !ctx || !panCoruja) {
        return;
      }
      var t = ctx.currentTime;
      var tempos = [0, 0.42];
      var freqs = [430, 395];
      for (var i = 0; i < 2; i++) {
        var ini = t + tempos[i];
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freqs[i], ini);
        osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.94, ini + 0.34);
        g.gain.setValueAtTime(0.0001, ini);
        g.gain.linearRampToValueAtTime(0.028, ini + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, ini + 0.38);
        osc.connect(g);
        g.connect(panCoruja);
        osc.start(ini);
        osc.stop(ini + 0.42);
      }
    }

    function limparTimersFauna() {
      for (var i = 0; i < timers.length; i++) {
        clearInterval(timers[i]);
      }
      timers = [];
    }

    function aplicarFaunaPeriodo(periodo) {
      periodoAtual = periodo;
      limparTimersFauna();
      if (!ambienteAtivo || !ctx) {
        return;
      }

      // Cigarra suave apenas no meio-dia
      if (gainCigarra) {
        var alvoCig = periodo === "meiodia" ? 0.014 : 0.0001;
        gainCigarra.gain.setTargetAtTime(alvoCig, ctx.currentTime, 0.5);
      }

      if (periodo === "amanhecer") {
        setTimeout(function () { tocarPassaro(panPassaroEsq, "manha"); }, 800);
        timers.push(setInterval(function () { tocarPassaro(panPassaroEsq, "manha"); }, 4600));
        timers.push(setInterval(function () { tocarPassaro(panPassaroDir, "manha"); }, 6400));
      } else if (periodo === "meiodia") {
        timers.push(setInterval(function () { tocarPassaro(panPassaroDir, "manha"); }, 8500));
      } else if (periodo === "pordosol") {
        setTimeout(function () { tocarPassaro(panPassaroEsq, "tarde"); }, 900);
        timers.push(setInterval(function () { tocarPassaro(panPassaroEsq, "tarde"); }, 7200));
        timers.push(setInterval(function () { tocarGrilo(panGriloDir, 4150); }, 2900));
      } else if (periodo === "crepusculo") {
        setTimeout(function () { tocarGrilo(panGriloEsq, 4280); }, 500);
        setTimeout(function () { tocarGrilo(panGriloDir, 4520); }, 1350);
        timers.push(setInterval(function () { tocarGrilo(panGriloEsq, 4280); }, 2150));
        timers.push(setInterval(function () { tocarGrilo(panGriloDir, 4520); }, 2750));
        timers.push(setInterval(tocarCoruja, 17000));
      }
    }

    function iniciarAmbiente() {
      if (ambienteAtivo) {
        return true;
      }
      if (!garantirContexto()) {
        return false;
      }
      passosSilenciados = false;
      var agora = ctx.currentTime;

      // 1. Riacho continuo na direita/frente
      var panRio = criarPanner(3.0, 0.1, -3.5);
      var srcRio = ctx.createBufferSource();
      srcRio.buffer = bufferRuido;
      srcRio.loop = true;
      var filtRio = ctx.createBiquadFilter();
      filtRio.type = "bandpass";
      filtRio.frequency.value = 940;
      filtRio.Q.value = 0.65;
      var gainRio = ctx.createGain();
      gainRio.gain.setValueAtTime(0.0001, agora);
      gainRio.gain.linearRampToValueAtTime(0.14, agora + 0.6);

      var lfoRio = ctx.createOscillator();
      var lfoRioG = ctx.createGain();
      lfoRio.frequency.value = 0.35;
      lfoRioG.gain.value = 180;
      lfoRio.connect(lfoRioG);
      lfoRioG.connect(filtRio.frequency);
      lfoRio.start();

      srcRio.connect(filtRio);
      filtRio.connect(gainRio);
      gainRio.connect(panRio);
      srcRio.start();

      // 2. Brisa nas copas
      var panBrisa = criarPanner(-4.5, 3.2, -4.5);
      var srcBrisa = ctx.createBufferSource();
      srcBrisa.buffer = bufferRuido;
      srcBrisa.loop = true;
      var filtBrisa = ctx.createBiquadFilter();
      filtBrisa.type = "lowpass";
      filtBrisa.frequency.value = 420;
      var gainBrisa = ctx.createGain();
      gainBrisa.gain.setValueAtTime(0.0001, agora);
      gainBrisa.gain.linearRampToValueAtTime(0.09, agora + 0.8);
      srcBrisa.connect(filtBrisa);
      filtBrisa.connect(gainBrisa);
      gainBrisa.connect(panBrisa);
      srcBrisa.start();

      // 3. Cigarra distante sutil (ativa no meio-dia)
      var panCigarra = criarPanner(-7.0, 4.0, -8.0);
      var srcCig = ctx.createBufferSource();
      srcCig.buffer = bufferRuido;
      srcCig.loop = true;
      var filtCig = ctx.createBiquadFilter();
      filtCig.type = "bandpass";
      filtCig.frequency.value = 5100;
      filtCig.Q.value = 8.0;
      gainCigarra = ctx.createGain();
      gainCigarra.gain.setValueAtTime(0.0001, agora);
      srcCig.connect(filtCig);
      filtCig.connect(gainCigarra);
      gainCigarra.connect(panCigarra);
      srcCig.start();

      panPassaroEsq = criarPanner(-5.5, 8.5, -9.0);
      panPassaroDir = criarPanner(6.5, 9.5, -11.0);
      panGriloEsq = criarPanner(-5.0, 0.5, -4.5);
      panGriloDir = criarPanner(5.8, 0.5, -6.5);
      panCoruja = criarPanner(-9.0, 9.0, -14.0);

      nosBase = [
        { stop: function () { try { srcRio.stop(); lfoRio.stop(); } catch (e) {} panRio.disconnect(); } },
        { stop: function () { try { srcBrisa.stop(); } catch (e) {} panBrisa.disconnect(); } },
        { stop: function () { try { srcCig.stop(); } catch (e) {} panCigarra.disconnect(); } },
        { stop: function () { panPassaroEsq.disconnect(); panPassaroDir.disconnect(); panGriloEsq.disconnect(); panGriloDir.disconnect(); panCoruja.disconnect(); } }
      ];

      ambienteAtivo = true;
      audioListenerState.ativo = true;
      aplicarFaunaPeriodo(periodoAtual);
      return true;
    }

    function pararTudo(silenciarPassosTambem) {
      ambienteAtivo = false;
      audioListenerState.ativo = false;
      if (silenciarPassosTambem) {
        passosSilenciados = true;
      }
      limparTimersFauna();
      for (var i = 0; i < nosBase.length; i++) {
        nosBase[i].stop();
      }
      nosBase = [];
      gainCigarra = null;
    }

    return {
      alternarAmbiente: function () {
        if (ambienteAtivo) {
          pararTudo(false);
          return false;
        }
        return iniciarAmbiente();
      },
      definirPeriodo: aplicarFaunaPeriodo,
      tocarPasso: tocarPasso,
      pararTudo: pararTudo
    };
  }

  // =========================================================================
  // 8. COMPONENTE DE CAMINHADA FISICA (ALTURA + COLISOES + SOM DE PASSOS)
  // =========================================================================
  var sistemaFisicaGlobal = {
    circulos: [],
    caixas: [],
    motorSom: null,
    onSuperficieMudar: null
  };

  AFRAME.registerComponent("caminhada-fisica", {
    schema: {
      velocidade: { type: "number", default: 2.35 }
    },
    init: function () {
      this.teclas = {};
      this.eixoStick = { x: 0, y: 0 };
      this.camEl = this.el.querySelector("a-camera");
      this.dirFrente = new THREE.Vector3();
      this.dirDireita = new THREE.Vector3();
      this.quatCam = new THREE.Quaternion();
      this.distAcumulada = 0;
      this.ultimaSuperficie = "madeira";
      this.ySuave = 0;

      var self = this;
      window.addEventListener("keydown", function (evt) {
        self.teclas[evt.code] = true;
      });
      window.addEventListener("keyup", function (evt) {
        self.teclas[evt.code] = false;
      });
      window.addEventListener("blur", function () {
        self.teclas = {};
      });

      // Suporte ao analogico dos controles no Meta Quest 2 (so move quando o usuario empurra)
      ["laser-left", "laser-right"].forEach(function (idCtrl) {
        var ctrl = document.getElementById(idCtrl);
        if (ctrl) {
          ctrl.addEventListener("thumbstickmoved", function (evt) {
            if (evt.detail) {
              self.eixoStick.x = evt.detail.x || 0;
              self.eixoStick.y = evt.detail.y || 0;
            }
          });
        }
      });
    },

    resolverColisoes: function (x, z) {
      var nx = x;
      var nz = z;

      for (var passo = 0; passo < 2; passo++) {
        // 1. Barreiras retangulares (guarda-corpos e bordas fechadas do deck)
        var caixas = sistemaFisicaGlobal.caixas;
        for (var b = 0; b < caixas.length; b++) {
          var box = caixas[b];
          var cx = Math.max(box.minX, Math.min(nx, box.maxX));
          var cz = Math.max(box.minZ, Math.min(nz, box.maxZ));
          var dx = nx - cx;
          var dz = nz - cz;
          var d2 = dx * dx + dz * dz;
          if (d2 < RAIO_JOGADOR * RAIO_JOGADOR) {
            if (d2 > 0.00001) {
              var d = Math.sqrt(d2);
              var empurrao = RAIO_JOGADOR - d;
              nx += (dx / d) * empurrao;
              nz += (dz / d) * empurrao;
            } else {
              // Dentro da caixa: empurra pela menor distancia ate uma borda
              var dLeft = Math.abs(nx - box.minX);
              var dRight = Math.abs(box.maxX - nx);
              var dFront = Math.abs(nz - box.minZ);
              var dBack = Math.abs(box.maxZ - nz);
              var m = Math.min(dLeft, dRight, dFront, dBack);
              if (m === dLeft) {
                nx = box.minX - RAIO_JOGADOR;
              } else if (m === dRight) {
                nx = box.maxX + RAIO_JOGADOR;
              } else if (m === dFront) {
                nz = box.minZ - RAIO_JOGADOR;
              } else {
                nz = box.maxZ + RAIO_JOGADOR;
              }
            }
          }
        }

        // 2. Obstaculos cilindricos (troncos de arvores, pedras grandes e lanternas)
        var circs = sistemaFisicaGlobal.circulos;
        for (var c = 0; c < circs.length; c++) {
          var obs = circs[c];
          var ox = nx - obs.x;
          var oz = nz - obs.z;
          var minDist = obs.r + RAIO_JOGADOR;
          var dist2 = ox * ox + oz * oz;
          if (dist2 < minDist * minDist && dist2 > 0.00001) {
            var dist = Math.sqrt(dist2);
            var corr = minDist - dist;
            nx += (ox / dist) * corr;
            nz += (oz / dist) * corr;
          }
        }

        // 3. Limite suave da borda do vale (raio 25m)
        var distOrigem = Math.sqrt(nx * nx + nz * nz);
        if (distOrigem > 25.0) {
          nx = (nx / distOrigem) * 25.0;
          nz = (nz / distOrigem) * 25.0;
        }
      }

      return { x: nx, z: nz };
    },

    tick: function (time, deltaMs) {
      if (!deltaMs) {
        return;
      }
      var dt = Math.min(deltaMs / 1000, 0.05);
      var frenteIn = 0;
      var ladoIn = 0;

      if (this.teclas.KeyW || this.teclas.ArrowUp) {
        frenteIn += 1;
      }
      if (this.teclas.KeyS || this.teclas.ArrowDown) {
        frenteIn -= 1;
      }
      if (this.teclas.KeyD || this.teclas.ArrowRight) {
        ladoIn += 1;
      }
      if (this.teclas.KeyA || this.teclas.ArrowLeft) {
        ladoIn -= 1;
      }

      if (Math.abs(this.eixoStick.y) > 0.16) {
        frenteIn -= this.eixoStick.y;
      }
      if (Math.abs(this.eixoStick.x) > 0.16) {
        ladoIn += this.eixoStick.x;
      }

      var overlay = document.getElementById("fade-overlay");
      if (overlay && overlay.classList.contains("active")) {
        return;
      }
      var pos = this.el.object3D.position;
      var moveu = Math.abs(frenteIn) > 0.01 || Math.abs(ladoIn) > 0.01;

      if (moveu && this.camEl && this.camEl.object3D) {
        this.camEl.object3D.getWorldQuaternion(this.quatCam);
        this.dirFrente.set(0, 0, -1).applyQuaternion(this.quatCam);
        this.dirFrente.y = 0;
        if (this.dirFrente.lengthSq() > 0.0001) {
          this.dirFrente.normalize();
        }
        this.dirDireita.set(1, 0, 0).applyQuaternion(this.quatCam);
        this.dirDireita.y = 0;
        if (this.dirDireita.lengthSq() > 0.0001) {
          this.dirDireita.normalize();
        }

        var mag = Math.sqrt(frenteIn * frenteIn + ladoIn * ladoIn);
        if (mag > 1) {
          frenteIn /= mag;
          ladoIn /= mag;
        }

        // Velocidade ligeiramente menor ao caminhar dentro da agua
        var fatorVel = this.ultimaSuperficie === "agua" ? 0.68 : 1.0;
        var vel = this.data.velocidade * fatorVel * dt;

        var alvoX = pos.x + (this.dirFrente.x * frenteIn + this.dirDireita.x * ladoIn) * vel;
        var alvoZ = pos.z + (this.dirFrente.z * frenteIn + this.dirDireita.z * ladoIn) * vel;

        var resolvido = this.resolverColisoes(alvoX, alvoZ);
        var deslocado = Math.hypot(resolvido.x - pos.x, resolvido.z - pos.z);
        pos.x = resolvido.x;
        pos.z = resolvido.z;

        var info = obterInfoSuperficie(pos.x, pos.z);
        this.ultimaSuperficie = info.superficie;
        if (sistemaFisicaGlobal.onSuperficieMudar) {
          sistemaFisicaGlobal.onSuperficieMudar(info.superficie);
        }

        if (deslocado > 0.002) {
          this.distAcumulada += deslocado;
          if (this.distAcumulada >= DISTANCIA_PASSO) {
            this.distAcumulada = 0;
            if (sistemaFisicaGlobal.motorSom) {
              sistemaFisicaGlobal.motorSom.tocarPasso(info.superficie);
            }
          }
        }
      }

      // Acompanha suavemente a altura exata do piso (deck, escada, grama ou leito do riacho)
      var infoAtual = obterInfoSuperficie(pos.x, pos.z);
      this.ySuave += (infoAtual.altura - this.ySuave) * Math.min(1, dt * 12);
      pos.y = this.ySuave;
    }
  });

  // =========================================================================
  // 9. COMPONENTE PRINCIPAL DO SANTUARIO 3D REALISTA (V2 HD)
  // =========================================================================
  AFRAME.registerComponent("santuario-realista", {
    init: function () {
      var self = this;
      var sceneEl = this.el;
      this.copasVento = [];
      this.juncosVento = [];
      this.passaros = [];
      this.raiosLuz = [];
      this.lanternasLuz = [];
      this.lanternasVidro = [];
      this.forcaVento = 1.0;
      this.filtroAtual = "amanhecer";
      this.cacheEnv = {};
      this.envRTAtual = null;
      this.frames = 0;
      this.ultimoFpsMs = performance.now();

      sistemaFisicaGlobal.circulos = [];
      sistemaFisicaGlobal.caixas = [];

      var renderer = sceneEl.renderer;
      if (renderer) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = PRESETS_FILTRO.amanhecer.exposure;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      this.pmrem = renderer ? new THREE.PMREMGenerator(renderer) : null;

      this.pbrMadeira = criarTexturaPBR("madeira", 2);
      this.pbrPedra = criarTexturaPBR("pedra", 2);
      this.pbrCasca = criarTexturaPBR("casca", 2);
      this.pbrFolha = criarTexturaPBR("folha", 2);
      this.pbrSolo = criarTexturaPBR("solo", 20);

      this.mundo = new THREE.Group();
      sceneEl.object3D.add(this.mundo);

      this.criarIluminacao();
      this.criarTerrenoVale();
      this.criarRiachoAnimado();
      this.criarDeckMadeiraHD();
      this.criarPedrasESamambaiasHD();
      this.criarFlorestaOrganicaHD();
      this.criarPassarosHD();
      this.criarRaiosDeSol();
      this.criarParticulasEVagalumes();

      this.aplicarFiltro("amanhecer");

      window.SantuarioAPI = {
        aplicarFiltro: function (chave) {
          self.aplicarFiltro(chave);
        },
        definirVento: function (nivel) {
          self.forcaVento = nivel;
        }
      };
    },

    criarIluminacao: function () {
      var p = PRESETS_FILTRO.amanhecer;

      this.luzSol = new THREE.DirectionalLight(p.solCor, p.solIntensidade);
      this.luzSol.position.set(p.solPos[0], p.solPos[1], p.solPos[2]);
      this.luzSol.castShadow = true;
      this.luzSol.shadow.mapSize.width = 1024;
      this.luzSol.shadow.mapSize.height = 1024;
      this.luzSol.shadow.camera.near = 2;
      this.luzSol.shadow.camera.far = 65;
      this.luzSol.shadow.camera.left = -20;
      this.luzSol.shadow.camera.right = 20;
      this.luzSol.shadow.camera.top = 20;
      this.luzSol.shadow.camera.bottom = -20;
      this.luzSol.shadow.bias = -0.0005;
      this.mundo.add(this.luzSol);

      this.luzAmbiente = new THREE.AmbientLight(p.ambCor, p.ambIntensidade);
      this.mundo.add(this.luzAmbiente);

      this.luzHemi = new THREE.HemisphereLight(p.hemiCeu, p.hemiChao, 0.58);
      this.mundo.add(this.luzHemi);
    },

    criarTerrenoVale: function () {
      var geo = new THREE.PlaneGeometry(92, 92, 132, 132);
      geo.rotateX(-Math.PI / 2);

      var pos = geo.attributes.position;
      var cores = new Float32Array(pos.count * 3);
      var corGrama = new THREE.Color("#4f7448");
      var corMusgo = new THREE.Color("#446648");
      var corCascalho = new THREE.Color("#635e54");
      var corColina = new THREE.Color("#3a5d45");
      var temp = new THREE.Color();

      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i);
        var z = pos.getZ(i);
        var y = alturaTerreno(x, z);
        pos.setY(i, y);

        var distRio = Math.abs(x - centroRiachoX(z));
        var larg = larguraRiacho(z);

        if (distRio < larg + 0.45) {
          temp.copy(corCascalho);
        } else if (distRio < larg + 2.6) {
          var t = (distRio - (larg + 0.45)) / 2.15;
          temp.copy(corCascalho).lerp(corMusgo, t);
        } else if (y > 1.8) {
          var tCol = Math.min(1, (y - 1.8) / 4.5);
          temp.copy(corGrama).lerp(corColina, tCol);
        } else {
          temp.copy(corGrama);
        }

        var variacao = 0.90 + hash2D(Math.round(x * 2), Math.round(z * 2)) * 0.20;
        cores[i * 3] = temp.r * variacao;
        cores[i * 3 + 1] = temp.g * variacao;
        cores[i * 3 + 2] = temp.b * variacao;
      }

      geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
      geo.computeVertexNormals();

      var mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: this.pbrSolo.map,
        normalMap: this.pbrSolo.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: this.pbrSolo.roughnessMap,
        roughness: 0.94,
        metalness: 0.02
      });

      var mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.mundo.add(mesh);
    },

    criarRiachoAnimado: function () {
      var segZ = 110;
      var segX = 20;
      var zMin = -40;
      var zMax = 32;
      var geo = new THREE.PlaneGeometry(1, 1, segX, segZ);
      geo.rotateX(-Math.PI / 2);

      var pos = geo.attributes.position;
      var uvs = geo.attributes.uv;
      for (var i = 0; i < pos.count; i++) {
        var u = uvs.getX(i);
        var v = uvs.getY(i);
        // Mantem a orientacao original dos triangulos com a normal apontando para CIMA (+Y)!
        var z = zMax - v * (zMax - zMin);
        var cx = centroRiachoX(z);
        var meiaL = larguraRiacho(z) + 0.65;
        var x = cx + (u - 0.5) * 2 * meiaL;
        pos.setXYZ(i, x, NIVEL_AGUA, z);
      }
      geo.computeVertexNormals();

      this.aguaMaterial = criarMaterialAgua(PRESETS_FILTRO.amanhecer);
      var meshAgua = new THREE.Mesh(geo, this.aguaMaterial);
      this.mundo.add(meshAgua);
    },

    criarLanternaJaponesaHD: function (matPedra, x, z) {
      var grupo = new THREE.Group();
      grupo.position.set(x, 0, z);

      // Base escalonada hexagonal
      var base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.10, 6), matPedra);
      base1.position.y = 0.05;
      base1.castShadow = true;
      grupo.add(base1);

      var coluna = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 12), matPedra);
      coluna.position.y = 0.27;
      coluna.castShadow = true;
      grupo.add(coluna);

      var prato = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.15, 0.08, 6), matPedra);
      prato.position.y = 0.48;
      prato.castShadow = true;
      grupo.add(prato);

      // Camara de luz com 4 pilaretes de pedra ao redor do nucleo luminoso
      var matVidro = new THREE.MeshStandardMaterial({
        color: "#fff3d6",
        emissive: "#ffbe6b",
        emissiveIntensity: 0.45,
        roughness: 0.22
      });
      var nucleo = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.22, 12), matVidro);
      nucleo.position.y = 0.62;
      grupo.add(nucleo);
      this.lanternasVidro.push(matVidro);

      for (var p = 0; p < 4; p++) {
        var ang = (p / 4) * Math.PI * 2 + Math.PI / 4;
        var pil = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), matPedra);
        pil.position.set(Math.cos(ang) * 0.14, 0.63, Math.sin(ang) * 0.14);
        grupo.add(pil);
      }

      // Telhado pagode curvo de 16 segmentos + pino no topo
      var pontosTelhado = [
        new THREE.Vector2(0.0, 0.22),
        new THREE.Vector2(0.05, 0.17),
        new THREE.Vector2(0.14, 0.10),
        new THREE.Vector2(0.27, 0.03),
        new THREE.Vector2(0.30, 0.0),
        new THREE.Vector2(0.14, 0.0)
      ];
      var geoTeto = new THREE.LatheGeometry(pontosTelhado, 16);
      var teto = new THREE.Mesh(geoTeto, matPedra);
      teto.position.y = 0.74;
      teto.castShadow = true;
      grupo.add(teto);

      var pontoLuz = new THREE.PointLight("#ffbe73", 0.35, 8.5, 1.8);
      pontoLuz.position.set(0, 0.62, 0);
      grupo.add(pontoLuz);
      this.lanternasLuz.push(pontoLuz);

      // Colisor fisico da lanterna
      sistemaFisicaGlobal.circulos.push({ x: x, z: z, r: 0.30 });
      return grupo;
    },

    criarDeckMadeiraHD: function () {
      var deck = new THREE.Group();

      var matMadeira = new THREE.MeshStandardMaterial({
        map: this.pbrMadeira.map,
        normalMap: this.pbrMadeira.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: this.pbrMadeira.roughnessMap,
        roughness: 0.70,
        metalness: 0.04
      });

      var matMadeiraEscura = new THREE.MeshStandardMaterial({
        map: this.pbrMadeira.map,
        normalMap: this.pbrMadeira.normalMap,
        color: "#b0967f",
        roughness: 0.78
      });

      var matPedra = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: this.pbrPedra.roughnessMap,
        roughness: 0.80,
        metalness: 0.04
      });

      // Tabuas individuais do deck com bordas chanfradas
      var numTabuas = 17;
      for (var i = 0; i < numTabuas; i++) {
        var zTabua = -2.26 + i * 0.27;
        var tabua = new THREE.Mesh(new THREE.BoxGeometry(4.86, 0.09, 0.245), matMadeira);
        tabua.position.set(0, -0.045, zTabua);
        tabua.castShadow = true;
        tabua.receiveShadow = true;
        deck.add(tabua);
      }

      // Vigas estruturais sob o deck
      [-1.95, 0, 1.95].forEach(function (vx) {
        var viga = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 4.45), matMadeiraEscura);
        viga.position.set(vx, -0.17, -0.12);
        deck.add(viga);
      });

      // Pilares de pedra esculpidos apoiados no solo
      [
        [-2.05, -2.05],
        [2.05, -2.05],
        [-2.05, 1.80],
        [2.05, 1.80]
      ].forEach(function (pt) {
        var pilar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 1.2, 16), matPedra);
        pilar.position.set(pt[0], -0.68, pt[1]);
        pilar.castShadow = true;
        pilar.receiveShadow = true;
        deck.add(pilar);
      });

      // Escada aberta de madeira no lado esquerdo (x: -2.42 ate -4.05, z: -0.88 ate +0.88)
      var hSoloEscada = alturaTerreno(-4.05, 0);
      for (var d = 0; d < 4; d++) {
        var frac = (d + 0.5) / 4;
        var dx = -2.42 - frac * 1.62;
        var dy = 0.0 * (1 - frac) + hSoloEscada * frac - 0.04;
        var degrau = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 1.76), matMadeira);
        degrau.position.set(dx, dy, 0);
        degrau.castShadow = true;
        degrau.receiveShadow = true;
        deck.add(degrau);
      }

      // Postes torneados com capitel + guarda-corpo duplo (aberto apenas na escada esquerda)
      var postes = [
        [-2.38, -2.30],
        [0, -2.30],
        [2.38, -2.30],
        [2.38, -0.12],
        [2.38, 2.06],
        [0, 2.06],
        [-2.38, 2.06],
        [-2.38, -0.90],
        [-2.38, 0.90]
      ];
      for (var k = 0; k < postes.length; k++) {
        var px = postes[k][0];
        var pz = postes[k][1];
        var poste = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.66, 0.11), matMadeiraEscura);
        poste.position.set(px, 0.33, pz);
        poste.castShadow = true;
        deck.add(poste);

        var capitel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.15), matMadeira);
        capitel.position.set(px, 0.68, pz);
        deck.add(capitel);
      }

      // Barras horizontais dos guarda-corpos (dupla altura para acabamento elegante)
      function adicionarCorrimao(x, z, compX, compZ) {
        [0.34, 0.64].forEach(function (alt) {
          var barra = new THREE.Mesh(new THREE.BoxGeometry(compX, 0.055, compZ), matMadeira);
          barra.position.set(x, alt, z);
          barra.castShadow = true;
          deck.add(barra);
        });
      }
      adicionarCorrimao(0, -2.30, 4.78, 0.08);       // Frente
      adicionarCorrimao(0, 2.06, 4.78, 0.08);        // Tras
      adicionarCorrimao(2.38, -0.12, 0.08, 4.38);    // Direita
      adicionarCorrimao(-2.38, -1.60, 0.08, 1.42);   // Esquerda-frente
      adicionarCorrimao(-2.38, 1.48, 0.08, 1.18);    // Esquerda-tras

      // Barreiras fisicas reais alinhadas aos guarda-corpos (deixando a escada aberta!)
      sistemaFisicaGlobal.caixas.push({ minX: -2.46, maxX: 2.46, minZ: -2.38, maxZ: -2.22 }); // Frente
      sistemaFisicaGlobal.caixas.push({ minX: -2.46, maxX: 2.46, minZ: 1.98, maxZ: 2.14 });   // Tras
      sistemaFisicaGlobal.caixas.push({ minX: 2.30, maxX: 2.46, minZ: -2.38, maxZ: 2.14 });   // Direita
      sistemaFisicaGlobal.caixas.push({ minX: -2.46, maxX: -2.30, minZ: -2.38, maxZ: -0.90 }); // Esq-frente
      sistemaFisicaGlobal.caixas.push({ minX: -2.46, maxX: -2.30, minZ: 0.90, maxZ: 2.14 });   // Esq-tras

      // Duas lanternas japonesas esculpidas nas quinas frontais
      deck.add(this.criarLanternaJaponesaHD(matPedra, -2.14, -2.06));
      deck.add(this.criarLanternaJaponesaHD(matPedra, 2.14, -2.06));

      this.mundo.add(deck);
    },

    criarPedrasESamambaiasHD: function () {
      var matPedra = new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: this.pbrPedra.roughnessMap,
        roughness: 0.72,
        metalness: 0.06
      });

      var matFolhaRibeira = new THREE.MeshStandardMaterial({
        color: "#4a7a43",
        roughness: 0.74,
        side: THREE.DoubleSide
      });

      // Geometria curvada de folha de samambaia/junco reutilizada
      var geoFolhaCurva = new THREE.PlaneGeometry(0.11, 0.92, 1, 7);
      var pf = geoFolhaCurva.attributes.position;
      for (var fi = 0; fi < pf.count; fi++) {
        var fy = pf.getY(fi) + 0.46; // 0 na base ate 0.92 na ponta
        var frac = fy / 0.92;
        var largura = Math.sin(frac * Math.PI) * (1.0 - frac * 0.25);
        pf.setX(fi, pf.getX(fi) * Math.max(0.15, largura));
        pf.setY(fi, fy);
        pf.setZ(fi, frac * frac * 0.34); // Curvatura botanica em arco
      }
      geoFolhaCurva.computeVertexNormals();

      var corMolhada = new THREE.Color("#49504d");
      var corRocha = new THREE.Color("#8b8a82");
      var corMusgo = new THREE.Color("#4d6e47");
      var temp = new THREE.Color();

      for (var i = 0; i < 32; i++) {
        var z = -26 + i * 1.55;
        var lado = i % 2 === 0 ? -1 : 1;
        var offset = larguraRiacho(z) * (0.76 + hash2D(i, 3) * 0.52) * lado;
        var x = centroRiachoX(z) + offset;

        if (x > -4.5 && x < 3.0 && z > -3.0 && z < 2.6) {
          continue;
        }

        // Rocha de alta resolucao (Icosahedron nivel 3) com erosao 3D suave + cores por vertice
        var raio = 0.28 + hash2D(i, 7) * 0.50;
        var geoP = new THREE.IcosahedronGeometry(raio, 3);
        var pos = geoP.attributes.position;
        var cols = new Float32Array(pos.count * 3);
        for (var v = 0; v < pos.count; v++) {
          var vx = pos.getX(v);
          var vy = pos.getY(v);
          var vz = pos.getZ(v);
          var n3 = noise3DSuave(vx * 2.1 + i * 3.1, vy * 2.1, vz * 2.1 + i * 1.7);
          var deform = 0.78 + n3 * 0.42;
          var nx = vx * deform * 1.18;
          var ny = vy * deform * 0.70;
          var nz = vz * deform;
          pos.setXYZ(v, nx, ny, nz);

          var normY = ny / (raio * 0.85);
          if (normY < -0.15) {
            temp.copy(corMolhada);
          } else if (normY > 0.42) {
            temp.copy(corRocha).lerp(corMusgo, (normY - 0.42) * 1.3);
          } else {
            temp.copy(corRocha);
          }
          cols[v * 3] = temp.r;
          cols[v * 3 + 1] = temp.g;
          cols[v * 3 + 2] = temp.b;
        }
        geoP.setAttribute("color", new THREE.BufferAttribute(cols, 3));
        geoP.computeVertexNormals();

        var ySolo = alturaTerreno(x, z);
        var pedra = new THREE.Mesh(geoP, matPedra);
        pedra.position.set(x, Math.max(ySolo + raio * 0.22, NIVEL_AGUA - 0.24), z);
        pedra.rotation.set(0, hash2D(i, 13) * Math.PI * 2, 0);
        pedra.castShadow = true;
        pedra.receiveShadow = true;
        this.mundo.add(pedra);

        // Colisor fisico para pedras maiores
        if (raio >= 0.36) {
          sistemaFisicaGlobal.circulos.push({ x: x, z: z, r: raio * 0.95 });
        }

        // Touceira de samambaias arqueadas na margem
        if (i % 2 === 0) {
          var touceira = new THREE.Group();
          touceira.position.set(x + lado * 0.44, Math.max(ySolo, NIVEL_AGUA - 0.05), z + 0.22);
          for (var f = 0; f < 7; f++) {
            var fronde = new THREE.Mesh(geoFolhaCurva, matFolhaRibeira);
            var escF = 0.72 + hash2D(i + f, 19) * 0.55;
            fronde.scale.set(escF, escF, escF);
            fronde.rotation.y = (f / 7) * Math.PI * 2 + hash2D(i, f) * 0.4;
            fronde.rotation.x = 0.12 + hash2D(f, i) * 0.20;
            touceira.add(fronde);
          }
          this.mundo.add(touceira);
          this.juncosVento.push({
            obj: touceira,
            x: x,
            z: z,
            fase: hash2D(i, 23) * Math.PI * 2
          });
        }
      }
    },

    criarArvoreOrganicaHD: function (x, z, escala, tomVerde, seedIdx) {
      var grupo = new THREE.Group();
      var yBase = alturaTerreno(x, z);
      grupo.position.set(x, yBase - 0.14, z);

      var matCasca = new THREE.MeshStandardMaterial({
        map: this.pbrCasca.map,
        normalMap: this.pbrCasca.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: this.pbrCasca.roughnessMap,
        roughness: 0.92
      });

      var matCopa = new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: this.pbrFolha.map,
        normalMap: this.pbrFolha.normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: this.pbrFolha.roughnessMap,
        roughness: 0.84,
        metalness: 0.02
      });

      // Tronco HD (14 segmentos radiais, 10 verticais) com raizes alargadas na base
      var altTronco = 3.35 * escala;
      var geoTronco = new THREE.CylinderGeometry(0.14 * escala, 0.30 * escala, altTronco, 14, 10);
      geoTronco.translate(0, altTronco / 2, 0);
      var pT = geoTronco.attributes.position;
      for (var i = 0; i < pT.count; i++) {
        var tx = pT.getX(i);
        var ty = pT.getY(i);
        var tz = pT.getZ(i);
        var frac = ty / altTronco;
        var ang = Math.atan2(tz, tx);
        // Alargamento de raizes organicas na base (buttress roots)
        var raiz = Math.pow(Math.max(0, 1 - frac * 3.8), 2) * (0.45 + 0.55 * Math.abs(Math.sin(ang * 2.5 + seedIdx)));
        var multRaiz = 1.0 + raiz * 0.72;
        pT.setX(i, tx * multRaiz + Math.sin(frac * 2.1 + seedIdx) * 0.16 * escala);
        pT.setZ(i, tz * multRaiz + Math.cos(frac * 1.8 + seedIdx) * 0.12 * escala);
      }
      geoTronco.computeVertexNormals();
      var tronco = new THREE.Mesh(geoTronco, matCasca);
      tronco.castShadow = true;
      tronco.receiveShadow = true;
      grupo.add(tronco);

      // Colisor fisico solido do tronco
      sistemaFisicaGlobal.circulos.push({ x: x, z: z, r: 0.38 * escala });

      // Grupo de galhos + folhagem com sombreamento organico (AO por vertice)
      var copaGrupo = new THREE.Group();
      copaGrupo.position.set(0, altTronco * 0.86, 0);
      grupo.add(copaGrupo);

      var corBase = new THREE.Color(tomVerde);
      var corSombra = corBase.clone().multiplyScalar(0.56);
      var corSol = corBase.clone().lerp(new THREE.Color("#9cc266"), 0.28);
      var tempCor = new THREE.Color();

      function criarTufoFolhagemHD(raio, seedLocal) {
        var geoC = new THREE.IcosahedronGeometry(raio, 3);
        var posC = geoC.attributes.position;
        var colsC = new Float32Array(posC.count * 3);
        for (var k = 0; k < posC.count; k++) {
          var cx = posC.getX(k);
          var cy = posC.getY(k);
          var cz = posC.getZ(k);
          var n3 = noise3DSuave(cx * 1.6 + seedLocal, cy * 1.6, cz * 1.6 + seedLocal);
          var nDet = noise3DSuave(cx * 3.6, cy * 3.6 + seedLocal, cz * 3.6);
          var deform = 0.74 + n3 * 0.36 + nDet * 0.14;
          var nx = cx * deform * 1.15;
          var ny = cy * deform * 0.80;
          var nz = cz * deform * 1.15;
          posC.setXYZ(k, nx, ny, nz);

          // Oclusao ambiental natural: mais escuro embaixo, iluminado no topo
          var alturaNorm = Math.max(0, Math.min(1, (ny / (raio * 0.9) + 1) * 0.5));
          if (alturaNorm < 0.45) {
            tempCor.copy(corSombra).lerp(corBase, alturaNorm / 0.45);
          } else {
            tempCor.copy(corBase).lerp(corSol, (alturaNorm - 0.45) / 0.55);
          }
          colsC[k * 3] = tempCor.r;
          colsC[k * 3 + 1] = tempCor.g;
          colsC[k * 3 + 2] = tempCor.b;
        }
        geoC.setAttribute("color", new THREE.BufferAttribute(colsC, 3));
        geoC.computeVertexNormals();
        var mesh = new THREE.Mesh(geoC, matCopa);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
      }

      var galhos = [
        { rx: 0.44, rz: 0.36, len: 1.65, rCopa: 1.24 },
        { rx: -0.40, rz: 0.44, len: 1.55, rCopa: 1.16 },
        { rx: 0.34, rz: -0.45, len: 1.58, rCopa: 1.20 },
        { rx: -0.28, rz: -0.32, len: 1.72, rCopa: 1.32 },
        { rx: 0.12, rz: 0.52, len: 1.38, rCopa: 1.05 }
      ];

      for (var g = 0; g < galhos.length; g++) {
        var cfg = galhos[g];
        var lenG = cfg.len * escala;
        var geoG = new THREE.CylinderGeometry(0.045 * escala, 0.105 * escala, lenG, 8);
        geoG.translate(0, lenG / 2, 0);
        var galho = new THREE.Mesh(geoG, matCasca);
        galho.rotation.set(cfg.rx, g * 1.25, cfg.rz);
        galho.castShadow = true;
        copaGrupo.add(galho);

        var tufo = criarTufoFolhagemHD(cfg.rCopa * escala, seedIdx * 11 + g * 5);
        tufo.position.set(0, lenG * 0.90, 0);
        galho.add(tufo);
      }

      var topo = criarTufoFolhagemHD(1.42 * escala, seedIdx * 17 + 3);
      topo.position.set(0, 1.42 * escala, 0);
      copaGrupo.add(topo);

      this.mundo.add(grupo);
      this.copasVento.push({
        obj: copaGrupo,
        x: x,
        z: z,
        fase: hash2D(seedIdx, 9) * Math.PI * 2,
        rigidez: 0.75 + hash2D(seedIdx, 15) * 0.5
      });
    },

    criarFlorestaOrganicaHD: function () {
      var arvores = [
        { x: -6.4, z: -5.5, s: 1.15, cor: "#4b7b4c" },
        { x: -9.5, z: -11.0, s: 1.38, cor: "#3e6c46" },
        { x: -4.8, z: -14.8, s: 1.25, cor: "#58854e" },
        { x: -12.5, z: -4.0, s: 1.30, cor: "#42704a" },
        { x: -8.5, z: 3.5, s: 1.18, cor: "#4c7a4e" },
        { x: -14.0, z: -17.0, s: 1.55, cor: "#375e42" },
        { x: 7.6, z: -6.8, s: 1.22, cor: "#4f7e4d" },
        { x: 9.8, z: -13.5, s: 1.42, cor: "#3e6945" },
        { x: 5.8, z: -19.5, s: 1.35, cor: "#558250" },
        { x: 10.6, z: 1.8, s: 1.26, cor: "#45744a" },
        { x: 13.8, z: -8.0, s: 1.48, cor: "#396144" },
        { x: 12.0, z: 8.5, s: 1.32, cor: "#446e48" },
        { x: -1.5, z: -24.5, s: 1.55, cor: "#3e6749" },
        { x: -10.5, z: -24.0, s: 1.62, cor: "#355a42" },
        { x: 9.5, z: -25.0, s: 1.60, cor: "#385f46" },
        { x: -4.5, z: 10.5, s: 1.28, cor: "#47734c" },
        { x: 3.5, z: 13.0, s: 1.34, cor: "#3f6a48" }
      ];

      for (var i = 0; i < arvores.length; i++) {
        var a = arvores[i];
        this.criarArvoreOrganicaHD(a.x, a.z, a.s, a.cor, i + 1);
      }
    },

    criarPassarosHD: function () {
      var matCorpo = new THREE.MeshStandardMaterial({ color: "#2b363e", roughness: 0.70 });
      var matAsa = new THREE.MeshStandardMaterial({ color: "#36444d", roughness: 0.68, side: THREE.DoubleSide });

      // Perfil aerodinamico de corpo de ave (LatheGeometry)
      var perfilAve = [
        new THREE.Vector2(0.0, 0.24),
        new THREE.Vector2(0.032, 0.16),
        new THREE.Vector2(0.056, 0.04),
        new THREE.Vector2(0.042, -0.10),
        new THREE.Vector2(0.015, -0.22),
        new THREE.Vector2(0.0, -0.25)
      ];
      var geoCorpo = new THREE.LatheGeometry(perfilAve, 10);
      geoCorpo.rotateX(Math.PI / 2);

      // Cauda em leque
      var geoCauda = new THREE.ConeGeometry(0.09, 0.18, 4);
      geoCauda.scale(1.2, 1, 0.18);
      geoCauda.rotateX(-Math.PI / 2);

      for (var i = 0; i < 7; i++) {
        var ave = new THREE.Group();
        ave.add(new THREE.Mesh(geoCorpo, matCorpo));

        var cauda = new THREE.Mesh(geoCauda, matAsa);
        cauda.position.set(0, 0, -0.26);
        ave.add(cauda);

        // Asas em duas secoes articuladas (braco interno + ponta envergada)
        function criarAsa(sinal) {
          var piv = new THREE.Group();
          var interna = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.016, 0.15), matAsa);
          interna.position.set(sinal * 0.15, 0, 0.01);
          piv.add(interna);

          var ponta = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.012, 0.10), matAsa);
          ponta.position.set(sinal * 0.41, -0.01, -0.03);
          ponta.rotation.y = -sinal * 0.22;
          ponta.rotation.z = -sinal * 0.12;
          piv.add(ponta);
          return piv;
        }

        var asaEsq = criarAsa(-1);
        var asaDir = criarAsa(1);
        ave.add(asaEsq);
        ave.add(asaDir);

        this.mundo.add(ave);
        this.passaros.push({
          grupo: ave,
          asaEsq: asaEsq,
          asaDir: asaDir,
          centroX: -2 + (i % 3) * 3.5,
          centroZ: -16 - (i % 2) * 5,
          raioX: 11 + i * 2.1,
          raioZ: 8 + i * 1.6,
          altura: 9.5 + (i % 4) * 1.9,
          velocidade: 0.12 + (i % 3) * 0.032,
          fase: i * 1.15,
          freqAsa: 4.8 + (i % 3) * 0.65
        });
      }
    },

    criarRaiosDeSol: function () {
      var canvasRaio = document.createElement("canvas");
      canvasRaio.width = 128;
      canvasRaio.height = 256;
      var ctx = canvasRaio.getContext("2d");
      var g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, "rgba(255, 240, 200, 0)");
      g.addColorStop(0.3, "rgba(255, 236, 188, 0.48)");
      g.addColorStop(0.8, "rgba(255, 232, 180, 0.14)");
      g.addColorStop(1.0, "rgba(255, 232, 180, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 256);

      var texRaio = new THREE.CanvasTexture(canvasRaio);
      var posRaios = [
        { x: -3.2, y: 5.5, z: -11.5, rx: 0.25, rz: -0.45, r: 2.2 },
        { x: 1.8, y: 6.0, z: -14.5, rx: 0.20, rz: -0.42, r: 2.6 },
        { x: 5.5, y: 5.2, z: -9.5, rx: 0.22, rz: -0.48, r: 2.0 }
      ];

      for (var i = 0; i < posRaios.length; i++) {
        var r = posRaios[i];
        var matR = new THREE.MeshBasicMaterial({
          map: texRaio,
          transparent: true,
          opacity: PRESETS_FILTRO.amanhecer.raiosOpacidade,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        var cone = new THREE.Mesh(new THREE.CylinderGeometry(r.r * 0.45, r.r, 13, 12, 1, true), matR);
        cone.position.set(r.x, r.y, r.z);
        cone.rotation.set(r.rx, 0, r.rz);
        this.mundo.add(cone);
        this.raiosLuz.push(matR);
      }
    },

    criarParticulasEVagalumes: function () {
      // 1. Particulas diurnas ultra-suaves (polen ao sol — 110 particulas delicadas)
      var c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      var ctx = c.getContext("2d");
      var grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
      grad.addColorStop(0, "rgba(255, 252, 232, 0.9)");
      grad.addColorStop(0.45, "rgba(255, 240, 195, 0.35)");
      grad.addColorStop(1, "rgba(255, 236, 180, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);

      var spriteTex = new THREE.CanvasTexture(c);
      var totalPolen = 110;
      var posPolen = new Float32Array(totalPolen * 3);
      this.polenMeta = [];

      for (var i = 0; i < totalPolen; i++) {
        var px = (Math.random() - 0.5) * 22;
        var py = 0.4 + Math.random() * 5.0;
        var pz = -18 + Math.random() * 22;
        posPolen[i * 3] = px;
        posPolen[i * 3 + 1] = py;
        posPolen[i * 3 + 2] = pz;
        this.polenMeta.push({
          baseX: px,
          baseY: py,
          baseZ: pz,
          vel: 0.22 + Math.random() * 0.35,
          fase: Math.random() * Math.PI * 2
        });
      }

      var geoPolen = new THREE.BufferGeometry();
      geoPolen.setAttribute("position", new THREE.BufferAttribute(posPolen, 3));
      this.polenMat = new THREE.PointsMaterial({
        size: 0.085,
        map: spriteTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: "#fff7dc"
      });
      this.polenPoints = new THREE.Points(geoPolen, this.polenMat);
      this.mundo.add(this.polenPoints);

      // 2. Vagalumes noturnos discretos (32 unidades espalhadas pelo ceu, copas e riacho)
      var totalVag = 32;
      var posVag = new Float32Array(totalVag * 3);
      var phases = new Float32Array(totalVag);
      var speeds = new Float32Array(totalVag);
      var sizes = new Float32Array(totalVag);

      for (var v = 0; v < totalVag; v++) {
        posVag[v * 3] = (Math.random() - 0.5) * 26;
        posVag[v * 3 + 1] = 0.6 + Math.random() * 7.8; // Do riacho ate o ceu entre as copas
        posVag[v * 3 + 2] = -20 + Math.random() * 24;
        phases[v] = Math.random() * Math.PI * 2;
        speeds[v] = 0.55 + Math.random() * 0.65; // Ciclo lento (~6 a 11 segundos)
        sizes[v] = 0.42 + Math.random() * 0.28;
      }

      var geoVag = new THREE.BufferGeometry();
      geoVag.setAttribute("position", new THREE.BufferAttribute(posVag, 3));
      geoVag.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
      geoVag.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
      geoVag.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

      this.vagalumesMat = criarMaterialVagalumes();
      this.vagalumesPoints = new THREE.Points(geoVag, this.vagalumesMat);
      this.mundo.add(this.vagalumesPoints);
    },

    aplicarFiltro: function (chave) {
      var preset = PRESETS_FILTRO[chave] || PRESETS_FILTRO.amanhecer;
      this.filtroAtual = chave;
      var sceneObj = this.el.object3D;

      if (!this.cacheEnv[chave]) {
        this.cacheEnv[chave] = gerarTexturaCeuEquiretangular(preset);
      }
      var texCeu = this.cacheEnv[chave];
      sceneObj.background = texCeu;

      if (this.pmrem) {
        if (this.envRTAtual) {
          this.envRTAtual.dispose();
        }
        this.envRTAtual = this.pmrem.fromEquirectangular(texCeu);
        sceneObj.environment = this.envRTAtual.texture;
      }

      sceneObj.fog = new THREE.FogExp2(preset.fogCor, preset.fogDensidade);

      if (this.el.renderer) {
        this.el.renderer.toneMappingExposure = preset.exposure;
      }

      this.luzSol.color.set(preset.solCor);
      this.luzSol.intensity = preset.solIntensidade;
      this.luzSol.position.set(preset.solPos[0], preset.solPos[1], preset.solPos[2]);
      this.luzAmbiente.color.set(preset.ambCor);
      this.luzAmbiente.intensity = preset.ambIntensidade;
      this.luzHemi.color.set(preset.hemiCeu);
      this.luzHemi.groundColor.set(preset.hemiChao);

      if (this.aguaMaterial) {
        this.aguaMaterial.uniforms.uDeepColor.value.set(preset.aguaFunda);
        this.aguaMaterial.uniforms.uShallowColor.value.set(preset.aguaRasa);
        this.aguaMaterial.uniforms.uSkyColor.value.set(preset.aguaReflexo);
        this.aguaMaterial.uniforms.uSunColor.value.set(preset.solCor);
        this.aguaMaterial.uniforms.uSunDir.value
          .set(preset.solPos[0], preset.solPos[1], preset.solPos[2])
          .normalize();
        this.aguaMaterial.uniforms.uFogColor.value.set(preset.fogCor);
        this.aguaMaterial.uniforms.uFogDensity.value = preset.fogDensidade;
      }

      for (var r = 0; r < this.raiosLuz.length; r++) {
        this.raiosLuz[r].opacity = preset.raiosOpacidade;
      }

      for (var l = 0; l < this.lanternasLuz.length; l++) {
        this.lanternasLuz[l].intensity = preset.lanternaIntensidade;
      }
      for (var v = 0; v < this.lanternasVidro.length; v++) {
        this.lanternasVidro[v].emissiveIntensity = preset.vagalumes ? 1.55 : preset.lanternaIntensidade * 0.7;
      }

      // Polen suave de dia vs poucos vagalumes piscando suavemente a noite
      if (this.polenMat) {
        this.polenMat.opacity = preset.vagalumes ? 0.0 : 0.34;
      }
      if (this.vagalumesMat) {
        this.vagalumesMat.uniforms.uVisivel.value = preset.vagalumes ? 1.0 : 0.0;
      }

      // Atualiza tambem a paisagem sonora da floresta (passaros / cigarras / grilos)
      if (sistemaFisicaGlobal.motorSom) {
        sistemaFisicaGlobal.motorSom.definirPeriodo(chave);
      }
    },

    tick: function (time) {
      var t = time * 0.001;

      if (this.aguaMaterial) {
        this.aguaMaterial.uniforms.uTime.value = t;
      }
      if (this.vagalumesMat) {
        this.vagalumesMat.uniforms.uTime.value = t;
      }

      var vento = this.forcaVento;
      for (var i = 0; i < this.copasVento.length; i++) {
        var item = this.copasVento[i];
        var onda = Math.sin(t * 0.95 + item.x * 0.16 + item.z * 0.12 + item.fase);
        var brisa = Math.sin(t * 2.1 + item.fase * 1.7) * 0.35;
        item.obj.rotation.z = (onda + brisa) * 0.032 * vento * item.rigidez;
        item.obj.rotation.x = Math.cos(t * 0.75 + item.fase) * 0.022 * vento * item.rigidez;
      }

      for (var j = 0; j < this.juncosVento.length; j++) {
        var junc = this.juncosVento[j];
        var balanco = Math.sin(t * 1.85 + junc.x * 0.3 + junc.fase);
        junc.obj.rotation.z = balanco * 0.095 * vento;
        junc.obj.rotation.x = Math.cos(t * 1.4 + junc.fase) * 0.055 * vento;
      }

      for (var p = 0; p < this.passaros.length; p++) {
        var ave = this.passaros[p];
        var ang = t * ave.velocidade + ave.fase;
        var nx = ave.centroX + Math.cos(ang) * ave.raioX;
        var nz = ave.centroZ + Math.sin(ang) * ave.raioZ;
        var ny = ave.altura + Math.sin(ang * 2.0 + ave.fase) * 0.85;

        var dx = -Math.sin(ang) * ave.raioX;
        var dz = Math.cos(ang) * ave.raioZ;
        ave.grupo.position.set(nx, ny, nz);
        ave.grupo.rotation.y = Math.atan2(dx, dz);
        ave.grupo.rotation.z = -0.18;

        var cicloPlanar = Math.sin(t * 0.55 + ave.fase) > -0.15 ? 1.0 : 0.18;
        var batida = Math.sin(t * ave.freqAsa + ave.fase) * 0.55 * cicloPlanar;
        ave.asaEsq.rotation.z = batida;
        ave.asaDir.rotation.z = -batida;
      }

      if (this.polenPoints && this.polenMat.opacity > 0.01) {
        var attr = this.polenPoints.geometry.attributes.position;
        var arr = attr.array;
        for (var k = 0; k < this.polenMeta.length; k++) {
          var m = this.polenMeta[k];
          arr[k * 3] = m.baseX + Math.sin(t * m.vel + m.fase) * (0.55 + vento * 0.35);
          arr[k * 3 + 1] = m.baseY + Math.cos(t * m.vel * 0.8 + m.fase) * 0.28;
          arr[k * 3 + 2] = m.baseZ + Math.cos(t * m.vel * 0.6 + m.fase) * 0.45;
        }
        attr.needsUpdate = true;
      }

      this.frames += 1;
      var agoraMs = performance.now();
      if (agoraMs - this.ultimoFpsMs >= 600) {
        var fps = Math.round((this.frames * 1000) / (agoraMs - this.ultimoFpsMs));
        var fpsEl = document.getElementById("hud-fps");
        if (fpsEl) {
          fpsEl.textContent = fps + " fps";
        }
        this.frames = 0;
        this.ultimoFpsMs = agoraMs;
      }
    }
  });

  // =========================================================================
  // 10. INTERFACE (HUD 2D + CONSOLE VR + TELA LIVRE + INDICADOR DE PISO)
  // =========================================================================
  window.addEventListener("DOMContentLoaded", function () {
    var sceneEl = document.getElementById("cena-santuario");
    var hudEl = document.getElementById("hud");
    var btnMostrarHud = document.getElementById("btn-mostrar-hud");
    var btnOcultarHud = document.getElementById("btn-ocultar-hud");
    var btnAudio = document.getElementById("btn-audio-natureza");
    var pisoEl = document.getElementById("hud-piso");
    var overlayEl = document.getElementById("fade-overlay");
    var fadeTitleEl = document.getElementById("fade-title");
    var fadeTextEl = document.getElementById("fade-text");
    var fadeActionsEl = document.getElementById("fade-actions");

    var consoleExp = document.getElementById("console-expandido");
    var consoleMin = document.getElementById("console-minimizado");

    var motorSom = criarMotorSonoroFloresta();
    sistemaFisicaGlobal.motorSom = motorSom;

    var nomesPiso = {
      madeira: "Pisando em: Madeira",
      grama: "Pisando em: Grama",
      agua: "Pisando em: Água"
    };
    sistemaFisicaGlobal.onSuperficieMudar = function (sup) {
      if (pisoEl && nomesPiso[sup]) {
        pisoEl.textContent = nomesPiso[sup];
      }
    };

    var hudOculto = false;
    var consoleOculto = false;

    function definirHudOculto(oculto) {
      hudOculto = !!oculto;
      hudEl.classList.toggle("oculto", hudOculto);
      btnMostrarHud.classList.toggle("visivel", hudOculto);
    }

    function definirConsoleOculto(oculto) {
      consoleOculto = !!oculto;
      if (consoleExp) {
        consoleExp.setAttribute("visible", !consoleOculto);
        consoleExp.setAttribute("position", consoleOculto ? "0 -50 0" : "0 0 0");
      }
      if (consoleMin) {
        consoleMin.setAttribute("visible", consoleOculto);
        consoleMin.setAttribute("position", consoleOculto ? "0 -0.10 0" : "0 -50 0");
      }
    }

    function atualizarBotaoAudio(ligado) {
      if (btnAudio) {
        btnAudio.textContent = ligado ? "Som da natureza 3D: LIGADO" : "Ligar som da natureza 3D";
        btnAudio.classList.toggle("active", ligado);
      }
      var vrAudio = document.getElementById("vr-btn-audio");
      if (vrAudio) {
        vrAudio.setAttribute("placa-texto", {
          titulo: ligado ? "Som: LIGADO" : "Som: OFF",
          corFundo: ligado ? "#246a68" : "#fbfdfc",
          corTexto: ligado ? "#ffffff" : "#172726"
        });
      }
    }

    function selecionarFiltro(chave) {
      if (window.SantuarioAPI) {
        window.SantuarioAPI.aplicarFiltro(chave);
      }
      var btns = document.querySelectorAll("[data-filtro]");
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle("active", btns[i].getAttribute("data-filtro") === chave);
      }
      var mapaVr = {
        amanhecer: "vr-filtro-amanhecer",
        meiodia: "vr-filtro-meiodia",
        pordosol: "vr-filtro-pordosol",
        crepusculo: "vr-filtro-crepusculo"
      };
      Object.keys(mapaVr).forEach(function (k) {
        var el = document.getElementById(mapaVr[k]);
        if (el) {
          var ativo = k === chave;
          el.setAttribute("placa-texto", {
            corFundo: ativo ? "#246a68" : "#fbfdfc",
            corTexto: ativo ? "#ffffff" : "#172726",
            corBorda: ativo ? "#154745" : "#246a68"
          });
        }
      });
    }

    function selecionarVento(nivel) {
      if (window.SantuarioAPI) {
        window.SantuarioAPI.definirVento(nivel);
      }
      var btns = document.querySelectorAll("[data-vento]");
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle("active", Number(btns[i].getAttribute("data-vento")) === nivel);
      }
    }

    btnOcultarHud.addEventListener("click", function () {
      definirHudOculto(true);
    });
    btnMostrarHud.addEventListener("click", function () {
      definirHudOculto(false);
    });
    window.addEventListener("keydown", function (evt) {
      if (evt.key === "h" || evt.key === "H") {
        definirHudOculto(!hudOculto);
      }
    });

    var btnsFiltro = document.querySelectorAll("[data-filtro]");
    for (var i = 0; i < btnsFiltro.length; i++) {
      btnsFiltro[i].addEventListener("click", function () {
        selecionarFiltro(this.getAttribute("data-filtro"));
      });
    }

    var btnsVento = document.querySelectorAll("[data-vento]");
    for (var j = 0; j < btnsVento.length; j++) {
      btnsVento[j].addEventListener("click", function () {
        selecionarVento(Number(this.getAttribute("data-vento")));
      });
    }

    btnAudio.addEventListener("click", function () {
      var ligado = motorSom.alternarAmbiente();
      atualizarBotaoAudio(ligado);
    });

    [
      { id: "vr-filtro-amanhecer", chave: "amanhecer" },
      { id: "vr-filtro-meiodia", chave: "meiodia" },
      { id: "vr-filtro-pordosol", chave: "pordosol" },
      { id: "vr-filtro-crepusculo", chave: "crepusculo" }
    ].forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) {
        el.addEventListener("click", function () {
          selecionarFiltro(item.chave);
        });
      }
    });

    var vrAudioEl = document.getElementById("vr-btn-audio");
    if (vrAudioEl) {
      vrAudioEl.addEventListener("click", function () {
        atualizarBotaoAudio(motorSom.alternarAmbiente());
      });
    }

    var vrOcultar = document.getElementById("vr-btn-ocultar");
    var vrMostrar = document.getElementById("vr-btn-mostrar");
    if (vrOcultar) {
      vrOcultar.addEventListener("click", function () {
        definirConsoleOculto(true);
      });
    }
    if (vrMostrar) {
      vrMostrar.addEventListener("click", function () {
        definirConsoleOculto(false);
      });
    }

    function encerrarSuavemente() {
      motorSom.pararTudo(false);
      atualizarBotaoAudio(false);
      if (sceneEl && sceneEl.is && sceneEl.is("vr-mode")) {
        sceneEl.exitVR();
      }
      fadeTitleEl.textContent = "Encerramento suave";
      fadeTextEl.textContent =
        "Prática encerrada. Ao usar os óculos, retire-os com calma e permaneça sentado por 2 minutos antes de se levantar.";
      fadeActionsEl.style.display = "flex";
      overlayEl.classList.remove("hidden");
      overlayEl.classList.add("active");
    }

    document.getElementById("btn-encerrar").addEventListener("click", encerrarSuavemente);
    var vrEncerrar = document.getElementById("vr-btn-encerrar");
    if (vrEncerrar) {
      vrEncerrar.addEventListener("click", encerrarSuavemente);
    }
    document.getElementById("btn-retornar-cena").addEventListener("click", function () {
      overlayEl.classList.remove("active");
      overlayEl.classList.add("hidden");
    });

    if (sceneEl) {
      sceneEl.addEventListener("enter-vr", function () {
        hudEl.style.display = "none";
        btnMostrarHud.style.display = "none";
      });
      sceneEl.addEventListener("exit-vr", function () {
        hudEl.style.display = "block";
        btnMostrarHud.style.display = "";
      });
    }

    window.addEventListener("load", function () {
      definirConsoleOculto(false);
      setTimeout(function () {
        overlayEl.classList.add("hidden");
      }, 650);
    });
  });
})();
