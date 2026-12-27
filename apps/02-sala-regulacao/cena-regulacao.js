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

  // =========================================================================
  // 2. TOPOGRAFIA DO VALE E PRESETS CINEMATOGRAFICOS (4 HORARIOS)
  // =========================================================================
  function centroRiachoX(z) {
    return 2.6 + Math.sin(z * 0.16) * 1.45;
  }

  function larguraRiacho(z) {
    return 2.35 + Math.cos(z * 0.13) * 0.35;
  }

  function alturaTerreno(x, z) {
    var distRio = Math.abs(x - centroRiachoX(z));
    var larg = larguraRiacho(z);
    var perfilRio = Math.min(1, Math.max(0, (distRio - (larg - 0.55)) / 2.25));
    var suave = perfilRio * perfilRio * (3 - 2 * perfilRio);
    var base = -1.06 + suave * 1.06;
    var ondulacao =
      (Math.sin(x * 0.24) * Math.cos(z * 0.21) * 0.22 +
        Math.sin((x + z) * 0.15) * 0.14) *
      suave;
    var deckDist = Math.hypot(x, z);
    var planoDeck = Math.min(1, Math.max(0, (deckDist - 2.9) / 2.4));
    return (base + ondulacao) * planoDeck - 0.08 * (1 - planoDeck);
  }

  var PRESETS_CLIMA = {
    amanhecer: {
      nome: "Amanhecer Dourado",
      ceuTop: "#365c87",
      ceuMeio: "#829bb5",
      ceuLaranjaAlto: "#e09f74",
      ceuHorizonte: "#ffb469",
      ceuBase: "#4f6859",
      solCor: "#ffd296",
      solNucleo: "#fff6dc",
      solHalo: "#ffa54c",
      solIntensidade: 2.25,
      solPos: [10.5, 4.4, -44],
      solVisivel: true,
      solTamanho: 4.8,
      ambCor: "#e0c6b0",
      ambIntensidade: 0.72,
      hemiCeu: "#ffe4c4",
      hemiChao: "#425943",
      fogCor: "#d9a984",
      fogDensidade: 0.0115,
      aguaFunda: "#134b52",
      aguaRasa: "#2d827d",
      aguaReflexo: "#ffad69",
      exposure: 1.06,
      lanternaIntensidade: 0.35,
      vagalumes: false,
      estrelasVisivel: 0.0,
      luaVisivel: false,
      nuvemCor: "255,196,142"
    },
    meiodia: {
      nome: "Meio-Dia Cristalino",
      ceuTop: "#2467b0",
      ceuMeio: "#6eb0e0",
      ceuLaranjaAlto: "#a8d4ef",
      ceuHorizonte: "#d9effa",
      ceuBase: "#4a7357",
      solCor: "#fffaf0",
      solNucleo: "#ffffff",
      solHalo: "#fff5d6",
      solIntensidade: 2.5,
      solPos: [10, 30, -24],
      solVisivel: true,
      solTamanho: 3.4,
      ambCor: "#d6e8f7",
      ambIntensidade: 0.85,
      hemiCeu: "#dff0ff",
      hemiChao: "#516b4a",
      fogCor: "#c8e0ea",
      fogDensidade: 0.0082,
      aguaFunda: "#0f5e70",
      aguaRasa: "#2ea3ab",
      aguaReflexo: "#d4eefc",
      exposure: 1.05,
      lanternaIntensidade: 0.08,
      vagalumes: false,
      estrelasVisivel: 0.0,
      luaVisivel: false,
      nuvemCor: "255,255,255"
    },
    pordosol: {
      nome: "Pôr do Sol Âmbar",
      ceuTop: "#1f2e57",
      ceuMeio: "#6d567a",
      ceuLaranjaAlto: "#d46f5c",
      ceuHorizonte: "#ff723b",
      ceuBase: "#3b353c",
      solCor: "#ff7c43",
      solNucleo: "#ffe5ad",
      solHalo: "#ff5c26",
      solIntensidade: 2.08,
      solPos: [-10.5, 4.3, -44],
      solVisivel: true,
      solTamanho: 5.2,
      ambCor: "#c79194",
      ambIntensidade: 0.6,
      hemiCeu: "#f0a786",
      hemiChao: "#3d3734",
      fogCor: "#c48472",
      fogDensidade: 0.013,
      aguaFunda: "#1c384a",
      aguaRasa: "#3c6670",
      aguaReflexo: "#ff9b66",
      exposure: 1.05,
      lanternaIntensidade: 1.2,
      vagalumes: false,
      estrelasVisivel: 0.22,
      luaVisivel: false,
      nuvemCor: "255,168,128"
    },
    crepusculo: {
      nome: "Crepúsculo com Vagalumes",
      ceuTop: "#040a14",
      ceuMeio: "#0a172b",
      ceuLaranjaAlto: "#132945",
      ceuHorizonte: "#1f3c57",
      ceuBase: "#0a131c",
      solCor: "#8fb7e6",
      solNucleo: "#eef6ff",
      solHalo: "#7fa8d4",
      solIntensidade: 0.88,
      solPos: [14, 22, -32],
      solVisivel: false,
      solTamanho: 2.8,
      ambCor: "#4a6a91",
      ambIntensidade: 0.46,
      hemiCeu: "#5a80ab",
      hemiChao: "#182424",
      fogCor: "#142536",
      fogDensidade: 0.0135,
      aguaFunda: "#081d2c",
      aguaRasa: "#174257",
      aguaReflexo: "#6b96bf",
      exposure: 1.02,
      lanternaIntensidade: 1.85,
      vagalumes: true,
      estrelasVisivel: 1.0,
      luaVisivel: true,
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
      "  vec3 corAgua = mix(uDeepColor, uShallowColor, smoothstep(0.10, 0.90, borda));",
      "  vec3 corFinal = mix(corAgua, uSkyColor, clamp(fresnel * 0.78 + 0.14, 0.0, 0.85));",
      "  vec3 H = normalize(L + V);",
      "  float spec = pow(max(dot(N, H), 0.0), 56.0) * 0.92;",
      "  corFinal += uSunColor * spec;",
      "  float linhasFluxo = smoothstep(0.52, 0.95, sin(vWorldPos.x * 4.5 + h0 * 2.2) * cos(vWorldPos.z * 0.8 - uTime * 2.0));",
      "  float espumaMargem = smoothstep(0.72, 0.96, borda) * (0.45 + 0.55 * smoothstep(0.1, 0.65, h0));",
      "  float espumaCrista = smoothstep(0.55, 0.92, h0) * 0.24 + linhasFluxo * 0.16;",
      "  corFinal = mix(corFinal, vec3(0.93, 0.97, 0.98), clamp(espumaMargem * 0.65 + espumaCrista, 0.0, 0.72));",
      "  float dist = length(cameraPosition - vWorldPos);",
      "  float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));",
      "  corFinal = mix(corFinal, uFogColor, clamp(fogFactor, 0.0, 1.0));",
      "  float alfaBase = mix(0.72, 0.92, fresnel);",
      "  float alfa = smoothstep(1.0, 0.78, borda) * alfaBase;",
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
      this.criarSolELua();
      this.criarEstrelas();
      this.criarTerrenoVale();
      this.criarRiachoAnimado();
      this.criarParedesSantuario();
      this.criarDeckEArquitetura();
      this.criarPedrasESamambaias();
      this.criarFlorestaOrganica();
      this.criarPassaros();
      this.criarVagalumes();
      this.criarFlorDeLotusEGuiaRespiratorio();
      this.criarPresencaGrupoSilenciosa();
      this.carregarModelos3DProfissionais();

      this.perspectivas = {
        deck: { x: 0, y: 0, z: 0, rotY: 0 },
        margem: { x: 0.9, y: -0.25, z: -2.6, rotY: -18 },
        mirante: { x: -5.4, y: 0.55, z: -4.2, rotY: -44 }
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
      this.luzSol.shadow.camera.far = 75;
      this.luzSol.shadow.camera.left = -18;
      this.luzSol.shadow.camera.right = 18;
      this.luzSol.shadow.camera.top = 18;
      this.luzSol.shadow.camera.bottom = -18;
      this.luzSol.shadow.bias = -0.0005;
      this.mundo.add(this.luzSol);

      this.luzAmbiente = new THREE.AmbientLight(p.ambCor, p.ambIntensidade);
      this.mundo.add(this.luzAmbiente);

      this.luzHemi = new THREE.HemisphereLight(p.hemiCeu, p.hemiChao, 0.72);
      this.mundo.add(this.luzHemi);
    },

    criarSolELua: function () {
      var cSol = document.createElement("canvas");
      cSol.width = 256;
      cSol.height = 256;
      var ctx = cSol.getContext("2d");
      var grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
      grad.addColorStop(0.0, "rgba(255,252,235,1)");
      grad.addColorStop(0.22, "rgba(255,220,145,0.92)");
      grad.addColorStop(0.5, "rgba(255,155,75,0.34)");
      grad.addColorStop(1.0, "rgba(255,130,50,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      this.solMat = new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(cSol),
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending
      });
      this.solSprite = new THREE.Sprite(this.solMat);
      this.mundo.add(this.solSprite);

      this.solDiscoMat = new THREE.MeshBasicMaterial({ color: "#fff3cc", fog: false });
      this.solDisco = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 20), this.solDiscoMat);
      this.mundo.add(this.solDisco);

      var cLua = document.createElement("canvas");
      cLua.width = 256;
      cLua.height = 256;
      var ctxL = cLua.getContext("2d");
      var gL = ctxL.createRadialGradient(128, 128, 16, 128, 128, 122);
      gL.addColorStop(0.0, "rgba(244,249,255,1)");
      gL.addColorStop(0.25, "rgba(232,242,255,0.9)");
      gL.addColorStop(0.5, "rgba(175,206,240,0.26)");
      gL.addColorStop(1.0, "rgba(175,206,240,0)");
      ctxL.fillStyle = gL;
      ctxL.fillRect(0, 0, 256, 256);

      this.luaSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: new THREE.CanvasTexture(cLua),
          transparent: true,
          depthWrite: false,
          fog: false
        })
      );
      this.luaSprite.position.set(14, 22, -36);
      this.luaSprite.scale.set(7.2, 7.2, 1);
      this.luaSprite.visible = false;
      this.mundo.add(this.luaSprite);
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
      var geo = new THREE.PlaneGeometry(36, 36, 92, 92);
      geo.rotateX(-Math.PI / 2);
      var pos = geo.attributes.position;
      var cores = new Float32Array(pos.count * 3);
      var corGrama = new THREE.Color("#4f7448");
      var corMusgo = new THREE.Color("#446648");
      var corCascalho = new THREE.Color("#6b6457");
      var temp = new THREE.Color();

      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i);
        var z = pos.getZ(i) - 1.5;
        pos.setZ(i, z);
        pos.setY(i, alturaTerreno(x, z));

        var distRio = Math.abs(x - centroRiachoX(z));
        var larg = larguraRiacho(z);
        if (distRio < larg + 0.35) {
          temp.copy(corCascalho);
        } else if (distRio < larg + 2.3) {
          temp.copy(corCascalho).lerp(corMusgo, (distRio - (larg + 0.35)) / 1.95);
        } else {
          temp.copy(corGrama);
        }
        var varC = 0.91 + hash2D(Math.round(x * 2), Math.round(z * 2)) * 0.18;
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
      var geo = new THREE.PlaneGeometry(1, 1, 18, 84);
      geo.rotateX(-Math.PI / 2);
      var pos = geo.attributes.position;
      var uvs = geo.attributes.uv;
      var zMin = MURO_NORTE - 1.2;
      var zMax = MURO_SUL + 1.2;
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

    criarParedesSantuario: function () {
      var grupo = new THREE.Group();
      var altMuro = 3.1;
      var yCentro = 0.62;
      var matMuro = new THREE.MeshStandardMaterial({
        map: this.pbrMuro.map,
        normalMap: this.pbrMuro.normalMap,
        roughness: 0.88
      });
      var matCapitel = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        color: "#cfc8ba",
        roughness: 0.8
      });

      function parede(x, z, lx, lz) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(lx, altMuro, lz), matMuro);
        m.position.set(x, yCentro, z);
        m.receiveShadow = true;
        grupo.add(m);
        var c = new THREE.Mesh(new THREE.BoxGeometry(lx + 0.14, 0.16, lz + 0.14), matCapitel);
        c.position.set(x, yCentro + altMuro / 2 + 0.08, z);
        grupo.add(c);
      }

      var compNS = MURO_SUL - MURO_NORTE + 0.8;
      var meioZ = (MURO_NORTE + MURO_SUL) / 2;
      parede(MURO_OESTE - 0.35, meioZ, 0.7, compNS);
      parede(MURO_LESTE + 0.35, meioZ, 0.7, compNS);

      [MURO_NORTE - 0.35, MURO_SUL + 0.35].forEach(function (zp) {
        var cx = centroRiachoX(zp);
        var abertura = larguraRiacho(zp) + 0.3;
        var lEsq = cx - abertura - (MURO_OESTE - 0.35);
        var lDir = MURO_LESTE + 0.35 - (cx + abertura);
        if (lEsq > 0.5) {
          parede(MURO_OESTE - 0.35 + lEsq / 2, zp, lEsq, 0.7);
        }
        if (lDir > 0.5) {
          parede(cx + abertura + lDir / 2, zp, lDir, 0.7);
        }
        var arco = new THREE.Mesh(new THREE.BoxGeometry(abertura * 2 + 0.4, 0.8, 0.72), matCapitel);
        arco.position.set(cx, yCentro + altMuro / 2 - 0.35, zp);
        grupo.add(arco);
      });

      this.mundo.add(grupo);
    },

    criarLanterna: function (matPedra, x, z) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.1, 6), matPedra);
      base.position.y = 0.05;
      g.add(base);
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.36, 10), matPedra);
      col.position.y = 0.28;
      g.add(col);
      var matVidro = new THREE.MeshStandardMaterial({
        color: "#fff3d6",
        emissive: "#ffbe6b",
        emissiveIntensity: 0.45,
        roughness: 0.24
      });
      var nucleo = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 10), matVidro);
      nucleo.position.y = 0.58;
      g.add(nucleo);
      this.lanternasVidro.push(matVidro);

      var teto = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 6), matPedra);
      teto.position.y = 0.78;
      g.add(teto);

      var luz = new THREE.PointLight("#ffbe73", 0.35, 8.5, 1.8);
      luz.position.set(0, 0.6, 0);
      g.add(luz);
      this.lanternasLuz.push(luz);
      return g;
    },

    criarDeckEArquitetura: function () {
      var deck = new THREE.Group();
      var matMadeira = new THREE.MeshStandardMaterial({
        map: this.pbrMadeira.map,
        normalMap: this.pbrMadeira.normalMap,
        roughness: 0.72
      });
      var matPedra = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        roughness: 0.82
      });

      // Deck de madeira sereno para assento
      var tablado = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 4.6), matMadeira);
      tablado.position.set(0, -0.09, 0);
      tablado.receiveShadow = true;
      deck.add(tablado);

      // Guarda-corpo baixo e acolhedor na borda do riacho
      [
        [-2.6, -2.15],
        [-0.9, -2.15],
        [0.9, -2.15],
        [2.6, -2.15]
      ].forEach(function (p) {
        var poste = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.84, 0.11), matMadeira);
        poste.position.set(p[0], 0.42, p[1]);
        poste.castShadow = true;
        deck.add(poste);
      });
      var corrimao = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 0.11), matMadeira);
      corrimao.position.set(0, 0.84, -2.15);
      deck.add(corrimao);

      deck.add(this.criarLanterna(matPedra, -2.35, -1.9));
      deck.add(this.criarLanterna(matPedra, 2.35, -1.9));

      this.mundo.add(deck);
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
      // Substitui primitivas geometricas por modelos 3D reais CC0 (Poly Haven) otimizados para Quest 2
      var self = this;
      var base3d = "../../shared/assets/3d/";
      var carregados = 0;
      var totalModelos = 5;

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
              ? "✓ Natureza 3D fotorealista pronta"
              : "Preparando natureza 3D (" + carregados + " de " + totalModelos + ")...";
        }
      }

      function medirModelo(obj) {
        obj.updateMatrixWorld(true);
        var box = new THREE.Box3().setFromObject(obj);
        var size = new THREE.Vector3();
        box.getSize(size);
        return { minY: box.min.y, alt: Math.max(0.05, size.y), larg: Math.max(0.05, size.x) };
      }

      function instanciarNoTerreno(modeloOriginal, metricas, x, z, alturaDesejada, rotY, comVento, fase, enterrar) {
        var clone = modeloOriginal.clone();
        var esc = alturaDesejada / metricas.alt;
        clone.scale.set(esc, esc, esc);
        var ySolo = alturaTerreno(x, z);
        var afundar = enterrar !== undefined ? enterrar : 0.14;
        clone.position.set(x, ySolo - metricas.minY * esc - afundar, z);
        clone.rotation.y = rotY;
        clone.traverse(function (n) {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
          }
        });
        self.grupoModelosReais.add(clone);
        if (comVento) {
          self.copasVento.push({ obj: clone, fase: fase || 0, amplitude: 0.008 });
        }
      }

      // 1. Arvores botanicas reais (Pachira Aquatica CC0 esculpida com tronco organico e folhas reais)
      this.carregarGltfAframe(base3d + "pachira_aquatica_01/pachira_aquatica_01_1k.gltf", function (mesh) {
        var met = medirModelo(mesh);
        var pontosArvores = [
          [-5.8, -5.6, 5.4, 0.4],
          [-8.8, -2.5, 5.9, 1.8],
          [-7.2, 1.8, 5.0, 3.1],
          [-9.6, -9.8, 6.2, 2.4],
          [-6.2, -10.4, 5.6, 0.9],
          [7.4, -5.2, 5.7, 4.2],
          [9.4, -1.2, 5.4, 1.1],
          [8.0, 3.4, 4.9, 2.9],
          [9.8, -9.6, 6.0, 5.1],
          [-5.2, 6.2, 5.2, 3.7],
          [5.8, 7.0, 5.4, 0.2],
          [-10.6, 4.8, 5.7, 2.2]
        ];
        pontosArvores.forEach(function (p, idx) {
          instanciarNoTerreno(mesh, met, p[0], p[1], p[2], p[3], true, idx * 1.15, 0.28);
        });
        // Assim que as arvores reais carregam, oculta os placeholders geometricos!
        self.grupoFallbackNatureza.visible = false;
        self.modelosCarregados = true;
        atualizarProgresso3D();
      });

      // 2. Arbustos florestais reais (Shrub 03 CC0)
      this.carregarGltfAframe(base3d + "shrub_03/shrub_03_1k.gltf", function (mesh) {
        var met = medirModelo(mesh);
        var pontosArbustos = [
          [-4.6, -3.6, 1.55, 0.3],
          [-5.8, -0.8, 1.75, 1.5],
          [-4.4, -7.8, 1.9, 2.6],
          [-7.6, -6.5, 2.0, 0.8],
          [6.0, -3.8, 1.65, 4.1],
          [6.8, -7.8, 1.85, 2.1],
          [6.4, 1.2, 1.6, 3.4],
          [-4.2, -11.4, 1.9, 1.2],
          [6.8, -11.5, 2.0, 5.0],
          [-6.4, 4.0, 1.7, 2.8],
          [5.0, 4.5, 1.6, 0.6],
          [9.6, -4.5, 1.95, 3.9]
        ];
        pontosArbustos.forEach(function (p, idx) {
          instanciarNoTerreno(mesh, met, p[0], p[1], p[2], p[3], true, idx * 0.8 + 4, 0.16);
        });
        atualizarProgresso3D();
      });

      // 3. Samambaias reais escaneadas (Fern 02 CC0) nas margens sem invadir o deck
      this.carregarGltfAframe(base3d + "fern_02/fern_02_1k.gltf", function (mesh) {
        var met = medirModelo(mesh);
        var pontosSam = [
          [-1.6, -4.4, 0.85, 0.5],
          [-2.2, -5.6, 0.92, 1.8],
          [-1.4, -7.2, 0.88, 2.9],
          [4.9, -3.6, 0.9, 4.0],
          [5.3, -5.4, 1.0, 0.9],
          [5.1, -7.8, 0.88, 2.2],
          [-3.8, -3.2, 0.85, 3.3],
          [4.2, 2.8, 0.88, 1.1],
          [-4.0, 2.2, 0.92, 4.7],
          [-2.4, -9.2, 0.95, 0.4],
          [4.8, -9.8, 0.92, 2.7],
          [5.6, 0.2, 0.85, 5.3]
        ];
        pontosSam.forEach(function (p, idx) {
          instanciarNoTerreno(mesh, met, p[0], p[1], p[2], p[3], true, idx * 0.7 + 9, 0.12);
        });
        atualizarProgresso3D();
      });

      // 4. Rochas de rio reais escaneadas (Rock 07 + Rock Moss Set 01 CC0) bem afastadas do deck
      this.carregarGltfAframe(base3d + "rock_07/rock_07_1k.gltf", function (mesh) {
        var met = medirModelo(mesh);
        var pontosPedras = [
          [-1.5, -4.8, 0.82, 0.6],
          [4.8, -4.2, 0.95, 2.1],
          [5.2, -6.6, 0.92, 4.3],
          [-2.0, -7.8, 1.05, 1.4],
          [4.9, -1.2, 0.78, 3.6],
          [-1.8, -10.4, 1.15, 0.9],
          [5.4, -10.8, 1.1, 2.8],
          [4.4, 3.8, 0.85, 5.1]
        ];
        pontosPedras.forEach(function (p) {
          instanciarNoTerreno(mesh, met, p[0], p[1], p[2], p[3], false, 0, 0.18);
        });
        atualizarProgresso3D();
      });

      this.carregarGltfAframe(base3d + "rock_moss_set_01/rock_moss_set_01_1k.gltf", function (mesh) {
        var met = medirModelo(mesh);
        var pontosMusgo = [
          [-1.8, -6.2, 0.46, 1.2],
          [4.9, -5.2, 0.5, 3.1],
          [4.8, -8.4, 0.52, 0.7],
          [4.6, 2.2, 0.44, 2.4],
          [-3.2, -6.4, 0.48, 5.4]
        ];
        pontosMusgo.forEach(function (p) {
          instanciarNoTerreno(mesh, met, p[0], p[1], p[2], p[3], false, 0, 0.16);
        });
        atualizarProgresso3D();
      });
    },

    criarPassaros: function () {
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

        this.mundo.add(ave);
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
    },

    criarVagalumes: function () {
      var total = 85;
      var pos = new Float32Array(total * 3);
      var phases = new Float32Array(total);
      var speeds = new Float32Array(total);
      var sizes = new Float32Array(total);
      for (var i = 0; i < total; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 18;
        pos[i * 3 + 1] = 0.35 + Math.random() * 3.1;
        pos[i * 3 + 2] = -10 + Math.random() * 14;
        phases[i] = Math.random() * Math.PI * 2;
        speeds[i] = 1.0 + Math.random() * 1.4;
        sizes[i] = 0.7 + Math.random() * 0.7;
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
      this.el.object3D.background = this.cacheEnv[chaveReal];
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
            self.el.object3D.background = texFoto;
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

      if (this.el.renderer) {
        this.el.renderer.toneMappingExposure = p.exposure;
      }

      this.solSprite.visible = p.solVisivel;
      this.solDisco.visible = p.solVisivel;
      this.solSprite.position.set(p.solPos[0], p.solPos[1], p.solPos[2]);
      this.solSprite.scale.set(p.solTamanho * 3.1, p.solTamanho * 3.1, 1);
      this.solDisco.position.set(p.solPos[0], p.solPos[1], p.solPos[2]);
      this.solDiscoMat.color.set(p.solNucleo);

      this.luaSprite.visible = p.luaVisivel;
      if (this.estrelasMat) {
        this.estrelasMat.uniforms.uVisivel.value = p.estrelasVisivel;
      }
      if (this.vagalumesMat) {
        this.vagalumesMat.uniforms.uVisivel.value = p.vagalumes ? 1.0 : 0.0;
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
