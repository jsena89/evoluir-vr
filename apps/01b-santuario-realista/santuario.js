/* global AFRAME, THREE */

(function () {
  "use strict";

  // =========================================================================
  // 1. UTILITARIOS DE RUIDO DETERMINISTICO (fBm) E GERADOR PBR (ALBEDO/NORMAL/ROUGHNESS)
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
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function criarTexturaPBR(tipo, repeticao) {
    var size = 256;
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
          var anel = Math.sin((u * 18 + veio * 2.8) * Math.PI * 2) * 0.5 + 0.5;
          var micro = fbmTileable(u, v, 16, 48, 3);
          var junta = (y % 64 < 3) ? 0.18 : 1.0;
          var tom = (0.52 + anel * 0.28 + micro * 0.20) * junta;
          r = Math.round(148 * tom + 22);
          g = Math.round(102 * tom + 15);
          b = Math.round(68 * tom + 10);
          h = (anel * 0.35 + micro * 0.35) * junta;
          rough = Math.round(135 + (1 - anel) * 55 + (junta < 1 ? 60 : 0));
        } else if (tipo === "pedra") {
          var base = fbmTileable(u, v, 8, 8, 4);
          var poro = fbmTileable(u, v, 24, 24, 3);
          var musgo = Math.max(0, fbmTileable(u + 0.3, v + 0.2, 6, 6, 3) - 0.62) * 2.2;
          var tomP = 0.52 + base * 0.34 + poro * 0.14;
          r = Math.round((138 * tomP) * (1 - musgo * 0.55) + 52 * musgo * 0.55);
          g = Math.round((136 * tomP) * (1 - musgo * 0.45) + 96 * musgo * 0.45);
          b = Math.round((128 * tomP) * (1 - musgo * 0.65) + 54 * musgo * 0.65);
          h = base * 0.65 + poro * 0.35;
          rough = Math.round(150 + poro * 85);
        } else if (tipo === "casca") {
          var sulco = fbmTileable(u, v, 20, 4, 4);
          var fib = fbmTileable(u, v, 40, 8, 3);
          var tomC = 0.40 + sulco * 0.42 + fib * 0.18;
          r = Math.round(92 * tomC + 14);
          g = Math.round(70 * tomC + 10);
          b = Math.round(54 * tomC + 8);
          h = sulco * 0.72 + fib * 0.28;
          rough = Math.round(195 + (1 - sulco) * 50);
        } else if (tipo === "folha") {
          var cl = fbmTileable(u, v, 14, 14, 4);
          var det = fbmTileable(u, v, 32, 32, 3);
          var tomF = 0.48 + cl * 0.38 + det * 0.14;
          r = Math.round(62 * tomF + 14);
          g = Math.round(118 * tomF + 20);
          b = Math.round(58 * tomF + 10);
          h = cl * 0.5 + det * 0.5;
          rough = Math.round(155 + det * 65);
        } else {
          // Solo / grama organica
          var gr = fbmTileable(u, v, 12, 12, 4);
          var microG = fbmTileable(u, v, 32, 32, 3);
          var tomG = 0.55 + gr * 0.32 + microG * 0.13;
          r = Math.round(115 * tomG + 20);
          g = Math.round(138 * tomG + 20);
          b = Math.round(92 * tomG + 14);
          h = gr * 0.6 + microG * 0.4;
          rough = Math.round(195 + microG * 50);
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
      tipo === "casca" ? 4.2 : tipo === "pedra" ? 3.2 : 2.4
    );
    normalMap.repeat.set(repeticao, repeticao);

    return { map: map, normalMap: normalMap, roughnessMap: roughnessMap };
  }

  // =========================================================================
  // 2. GEOGRAFIA DO VALE E LEITO DO RIACHO (MODELAGEM ORGANICA)
  // =========================================================================
  function centroRiachoX(z) {
    return 2.8 + Math.sin(z * 0.11 + 0.5) * 3.2 + z * 0.12;
  }

  function larguraRiacho(z) {
    return 2.5 + Math.sin(z * 0.17 + 1.2) * 0.45;
  }

  function alturaTerreno(x, z) {
    var distDeck = Math.sqrt(x * x + z * z);
    var distRio = Math.abs(x - centroRiachoX(z));
    var meiaLargura = larguraRiacho(z);

    // Vale amplo subindo nas bordas (colinas envolventes ao redor do santuario)
    var elevacaoBorda = Math.max(0, (distDeck - 8.0) * 0.22);
    var colinas =
      Math.sin(x * 0.08 + 0.4) * Math.cos(z * 0.07 - 0.3) * 2.8 +
      Math.sin(x * 0.19 - z * 0.14) * 0.75 +
      Math.cos(x * 0.35 + z * 0.28) * 0.22;

    var pesoColina = Math.min(1, Math.max(0, (distDeck - 4.5) / 14.0));
    var h = -0.35 + elevacaoBorda + colinas * pesoColina;

    // Area plana suavizada sob o deck de madeira (origem)
    if (distDeck < 4.5) {
      var tDeck = Math.max(0, Math.min(1, (distDeck - 2.4) / 2.1));
      var hDeck = -0.32;
      h = hDeck * (1 - tDeck) + h * tDeck;
    }

    // Escava o leito suave do riacho
    var fatorRio = Math.max(0, 1 - distRio / (meiaLargura + 1.8));
    var curvaRio = fatorRio * fatorRio * (3 - 2 * fatorRio);
    var fundoRio = -1.35;
    h = h * (1 - curvaRio) + fundoRio * curvaRio;

    return h;
  }

  // =========================================================================
  // 3. GERADOR DE CEU HDR / IBL 360 PARA REFLEXOS E ATMOSFERA
  // =========================================================================
  var PRESETS_FILTRO = {
    amanhecer: {
      nome: "Amanhecer Dourado",
      ceuTop: "#3d6b99",
      ceuMeio: "#8ab5ce",
      ceuHorizonte: "#f6d5aa",
      ceuBase: "#4f6d65",
      solCor: "#ffe2b0",
      solIntensidade: 2.2,
      solPos: [-18, 12, -30],
      ambCor: "#c8d8e6",
      ambIntensidade: 0.72,
      hemiCeu: "#e8f0f7",
      hemiChao: "#4c5c4a",
      fogCor: "#c9d4cc",
      fogDensidade: 0.0155,
      aguaFunda: "#184f52",
      aguaRasa: "#2d7c79",
      aguaReflexo: "#f5d7b0",
      exposure: 1.08,
      raiosOpacidade: 0.14,
      lanternaIntensidade: 0.35,
      vagalumes: false,
      estrelas: false,
      nuvemCor: "255,236,210"
    },
    meiodia: {
      nome: "Meio-Dia Cristalino",
      ceuTop: "#2b6eb5",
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
      fogDensidade: 0.0105,
      aguaFunda: "#145763",
      aguaRasa: "#2d9299",
      aguaReflexo: "#cde8f7",
      exposure: 1.05,
      raiosOpacidade: 0.08,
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
      fogDensidade: 0.017,
      aguaFunda: "#1d3847",
      aguaRasa: "#3c626e",
      aguaReflexo: "#f5a976",
      exposure: 1.06,
      raiosOpacidade: 0.16,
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
      solCor: "#8fb7e3",
      solIntensidade: 0.85,
      solPos: [16, 18, -28],
      ambCor: "#4c6c91",
      ambIntensidade: 0.45,
      hemiCeu: "#5d82ad",
      hemiChao: "#1a2626",
      fogCor: "#172a3b",
      fogDensidade: 0.019,
      aguaFunda: "#091c29",
      aguaRasa: "#16384a",
      aguaReflexo: "#638db5",
      exposure: 1.0,
      raiosOpacidade: 0.0,
      lanternaIntensidade: 1.75,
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

    // Nuvens volumetricas suaves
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
      g.addColorStop(0, "rgba(" + preset.nuvemCor + "," + (preset.estrelas ? 0.10 : 0.26) + ")");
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
      // Lua suave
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
      // Halo solar suave alinhado com a direcao da luz principal
      var solX = preset.solPos[0] < 0 ? w * 0.66 : w * 0.80;
      var solY = preset.solPos[1] > 20 ? h * 0.25 : preset.solPos[1] < 9 ? h * 0.45 : h * 0.39;
      var haloS = ctx.createRadialGradient(solX, solY, 16, solX, solY, 340);
      haloS.addColorStop(0, "rgba(255,252,238,0.98)");
      haloS.addColorStop(0.28, "rgba(255,224,172,0.52)");
      haloS.addColorStop(1, "rgba(255,214,160,0)");
      ctx.fillStyle = haloS;
      ctx.fillRect(0, 0, w, h);
    }

    // Cadeia de montanhas distantes no horizonte 360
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
  // 4. SHADER GLSL DE AGUA CORRENDO REALISTA (ONDAS + FRESNEL + ESPUMA)
  // =========================================================================
  function criarMaterialAgua(preset) {
    var vertexShader = [
      "uniform float uTime;",
      "varying vec3 vWorldPos;",
      "varying vec2 vUv;",
      "void main() {",
      "  vUv = uv;",
      "  vec3 pos = position;",
      "  float onda1 = sin(pos.z * 1.4 - uTime * 2.1 + pos.x * 0.8) * 0.025;",
      "  float onda2 = cos(pos.x * 2.2 - uTime * 1.5 - pos.z * 1.1) * 0.015;",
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
      "  return sin(p.x * 3.1 + p.y * 2.4) * 0.5 + cos(p.x * 5.7 - p.y * 4.3) * 0.3 + sin(p.y * 9.2 + p.x * 2.1) * 0.2;",
      "}",
      "",
      "void main() {",
      "  vec2 fluxo1 = vWorldPos.xz * 0.72 + vec2(0.0, -uTime * 0.85);",
      "  vec2 fluxo2 = vWorldPos.xz * 1.35 + vec2(uTime * 0.14, -uTime * 1.35);",
      "",
      "  float h0 = onda(fluxo1) * 0.6 + onda(fluxo2) * 0.4;",
      "  float hx = onda(fluxo1 + vec2(0.08, 0.0)) * 0.6 + onda(fluxo2 + vec2(0.08, 0.0)) * 0.4;",
      "  float hz = onda(fluxo1 + vec2(0.0, 0.08)) * 0.6 + onda(fluxo2 + vec2(0.0, 0.08)) * 0.4;",
      "",
      "  vec3 N = normalize(vec3((h0 - hx) * 0.95, 1.0, (h0 - hz) * 0.95));",
      "  vec3 V = normalize(cameraPosition - vWorldPos);",
      "  vec3 L = normalize(uSunDir);",
      "",
      "  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);",
      "  float borda = abs(vUv.x - 0.5) * 2.0;",
      "  vec3 corAgua = mix(uDeepColor, uShallowColor, smoothstep(0.15, 0.92, borda));",
      "  vec3 corFinal = mix(corAgua, uSkyColor, clamp(fresnel * 0.85 + 0.10, 0.0, 0.88));",
      "",
      "  vec3 H = normalize(L + V);",
      "  float spec = pow(max(dot(N, H), 0.0), 64.0) * 0.85;",
      "  corFinal += uSunColor * spec;",
      "",
      "  // Espuma suave nas margens e cristas",
      "  float espumaMargem = smoothstep(0.74, 0.98, borda) * (0.45 + 0.55 * smoothstep(0.15, 0.65, h0));",
      "  float espumaCrista = smoothstep(0.68, 0.95, h0) * 0.22;",
      "  corFinal = mix(corFinal, vec3(0.92, 0.96, 0.97), clamp(espumaMargem * 0.55 + espumaCrista, 0.0, 0.65));",
      "",
      "  // Nevoa exponencial alinhada com a cena",
      "  float dist = length(cameraPosition - vWorldPos);",
      "  float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));",
      "  corFinal = mix(corFinal, uFogColor, clamp(fogFactor, 0.0, 1.0));",
      "",
      "  float alfa = smoothstep(1.0, 0.82, borda) * 0.92;",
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
      transparent: true
    });
  }

  // =========================================================================
  // 5. COMPONENTES 3D DE UI (PLACAS HD LEGIVEIS + REALCE SUAVE)
  // =========================================================================
  AFRAME.registerComponent("placa-texto", {
    schema: {
      titulo: { type: "string", default: "" },
      subtitulo: { type: "string", default: "" },
      corFundo: { type: "string", default: "#fbfdfc" },
      corBorda: { type: "string", default: "#246a68" },
      corTexto: { type: "string", default: "#172726" },
      corSubtitulo: { type: "string", default: "#435957" },
      largura: { type: "number", default: 0.72 },
      altura: { type: "number", default: 0.28 },
      tamanhoTitulo: { type: "number", default: 54 },
      tamanhoSubtitulo: { type: "number", default: 32 }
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
      if (d.subtitulo) {
        ctx.fillStyle = d.corTexto;
        ctx.font = "700 " + d.tamanhoTitulo + "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
        ctx.fillText(d.titulo, w / 2, h * 0.38);
        ctx.fillStyle = d.corSubtitulo;
        ctx.font = "500 " + d.tamanhoSubtitulo + "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
        ctx.fillText(d.subtitulo, w / 2, h * 0.70);
      } else {
        ctx.fillStyle = d.corTexto;
        ctx.font = "700 " + d.tamanhoTitulo + "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
        ctx.fillText(d.titulo, w / 2, h * 0.52);
      }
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
  // 6. SOM ESPACIAL 3D DA NATUREZA (RIACHO + BRISA + PASSAROS DISTANTES)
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
      if (!audioListenerState.ativo || !audioListenerState.ctx) {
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

  function criarSomNatureza3D() {
    var ctx = null;
    var ativo = false;
    var nos = [];
    var timerPassaro = null;

    function criarBufferRuidoRosa(contexto, segundos) {
      var len = contexto.sampleRate * segundos;
      var buf = contexto.createBuffer(1, len, contexto.sampleRate);
      var d = buf.getChannelData(0);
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
      return buf;
    }

    function criarPanner(contexto, x, y, z) {
      var p = contexto.createPanner();
      p.panningModel = "HRTF";
      p.distanceModel = "inverse";
      p.refDistance = 1.5;
      p.rolloffFactor = 1.0;
      if (p.positionX) {
        p.positionX.setValueAtTime(x, contexto.currentTime);
        p.positionY.setValueAtTime(y, contexto.currentTime);
        p.positionZ.setValueAtTime(z, contexto.currentTime);
      }
      p.connect(contexto.destination);
      return p;
    }

    function iniciar() {
      if (ativo) {
        return true;
      }
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return false;
      }
      if (!ctx) {
        ctx = new AudioCtx();
        audioListenerState.ctx = ctx;
      }
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      var buf = criarBufferRuidoRosa(ctx, 3);
      var agora = ctx.currentTime;

      // 1. Riacho suave a direita/frente (+2.8, 0.2, -3.2)
      var panRio = criarPanner(ctx, 2.8, 0.2, -3.2);
      var srcRio = ctx.createBufferSource();
      srcRio.buffer = buf;
      srcRio.loop = true;
      var filtRio = ctx.createBiquadFilter();
      filtRio.type = "bandpass";
      filtRio.frequency.value = 920;
      filtRio.Q.value = 0.7;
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

      // 2. Brisa nas copas das arvores a esquerda (-4.5, 3.2, -4.5)
      var panBrisa = criarPanner(ctx, -4.5, 3.2, -4.5);
      var srcBrisa = ctx.createBufferSource();
      srcBrisa.buffer = buf;
      srcBrisa.loop = true;
      var filtBrisa = ctx.createBiquadFilter();
      filtBrisa.type = "lowpass";
      filtBrisa.frequency.value = 420;
      var gainBrisa = ctx.createGain();
      gainBrisa.gain.setValueAtTime(0.0001, agora);
      gainBrisa.gain.linearRampToValueAtTime(0.10, agora + 0.8);

      srcBrisa.connect(filtBrisa);
      filtBrisa.connect(gainBrisa);
      gainBrisa.connect(panBrisa);
      srcBrisa.start();

      // 3. Passaros distantes suaves (ocasionais, a cada 6-10 segundos)
      var panPassaro = criarPanner(ctx, 4.0, 9.0, -9.0);
      function cantoDistante() {
        if (!ativo || !ctx) {
          return;
        }
        var t = ctx.currentTime;
        var baseFreq = 1850 + Math.random() * 550;
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, t + 0.14);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.96, t + 0.32);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.025, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
        osc.connect(g);
        g.connect(panPassaro);
        osc.start(t);
        osc.stop(t + 0.4);
      }
      timerPassaro = setInterval(cantoDistante, 6500);
      setTimeout(cantoDistante, 1600);

      nos = [
        { stop: function () { try { srcRio.stop(); lfoRio.stop(); } catch (e) {} panRio.disconnect(); } },
        { stop: function () { try { srcBrisa.stop(); } catch (e) {} panBrisa.disconnect(); } },
        { stop: function () { panPassaro.disconnect(); } }
      ];
      ativo = true;
      audioListenerState.ativo = true;
      return true;
    }

    function parar() {
      ativo = false;
      audioListenerState.ativo = false;
      if (timerPassaro) {
        clearInterval(timerPassaro);
        timerPassaro = null;
      }
      for (var i = 0; i < nos.length; i++) {
        nos[i].stop();
      }
      nos = [];
    }

    return {
      alternar: function () {
        if (ativo) {
          parar();
          return false;
        }
        return iniciar();
      },
      parar: parar,
      estaAtivo: function () {
        return ativo;
      }
    };
  }

  // =========================================================================
  // 7. COMPONENTE PRINCIPAL DO SANTUARIO 3D REALISTA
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
      this.forcaVento = 1.0; // 0.35 calmaria, 1.0 brisa suave, 1.85 vento moderado
      this.filtroAtual = "amanhecer";
      this.cacheEnv = {};
      this.envRTAtual = null;
      this.frames = 0;
      this.ultimoFpsMs = performance.now();

      // Configuracao cinematografica do renderizador (ACES Filmic + Sombras suaves)
      var renderer = sceneEl.renderer;
      if (renderer) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = PRESETS_FILTRO.amanhecer.exposure;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      this.pmrem = renderer ? new THREE.PMREMGenerator(renderer) : null;

      // Gera texturas PBR multi-canal uma unica vez
      this.pbrMadeira = criarTexturaPBR("madeira", 2);
      this.pbrPedra = criarTexturaPBR("pedra", 2);
      this.pbrCasca = criarTexturaPBR("casca", 2);
      this.pbrFolha = criarTexturaPBR("folha", 2);
      this.pbrSolo = criarTexturaPBR("solo", 18);

      // Grupo raiz do mundo 3D construido em Three.js
      this.mundo = new THREE.Group();
      sceneEl.object3D.add(this.mundo);

      this.criarIluminacao();
      this.criarTerrenoVale();
      this.criarRiachoAnimado();
      this.criarDeckMadeira();
      this.criarPedrasERibeira();
      this.criarFlorestaOrganica();
      this.criarPassaros();
      this.criarRaiosDeSol();
      this.criarParticulas();

      this.aplicarFiltro("amanhecer");

      // Expoe metodos para a interface (HUD 2D + Console VR)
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
      this.luzSol.shadow.camera.left = -18;
      this.luzSol.shadow.camera.right = 18;
      this.luzSol.shadow.camera.top = 18;
      this.luzSol.shadow.camera.bottom = -18;
      this.luzSol.shadow.bias = -0.0005;
      this.mundo.add(this.luzSol);

      this.luzAmbiente = new THREE.AmbientLight(p.ambCor, p.ambIntensidade);
      this.mundo.add(this.luzAmbiente);

      this.luzHemi = new THREE.HemisphereLight(p.hemiCeu, p.hemiChao, 0.55);
      this.mundo.add(this.luzHemi);
    },

    criarTerrenoVale: function () {
      var geo = new THREE.PlaneGeometry(88, 88, 110, 110);
      geo.rotateX(-Math.PI / 2);

      var pos = geo.attributes.position;
      var cores = new Float32Array(pos.count * 3);
      var corGrama = new THREE.Color("#4e7347");
      var corMusgo = new THREE.Color("#456648");
      var corPedraRio = new THREE.Color("#5c5a52");
      var corColina = new THREE.Color("#3b5e46");
      var temp = new THREE.Color();

      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i);
        var z = pos.getZ(i);
        var y = alturaTerreno(x, z);
        pos.setY(i, y);

        var distRio = Math.abs(x - centroRiachoX(z));
        var larg = larguraRiacho(z);

        if (distRio < larg + 0.5) {
          temp.copy(corPedraRio);
        } else if (distRio < larg + 2.6) {
          var t = (distRio - (larg + 0.5)) / 2.1;
          temp.copy(corPedraRio).lerp(corMusgo, t);
        } else if (y > 1.8) {
          var tCol = Math.min(1, (y - 1.8) / 4.5);
          temp.copy(corGrama).lerp(corColina, tCol);
        } else {
          temp.copy(corGrama);
        }

        // Leve variacao organica por vertice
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
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughnessMap: this.pbrSolo.roughnessMap,
        roughness: 0.94,
        metalness: 0.02
      });

      var mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.mundo.add(mesh);
    },

    criarRiachoAnimado: function () {
      // Malha longa seguindo exatamente a curva do riacho
      var segZ = 96;
      var segX = 16;
      var zMin = -38;
      var zMax = 30;
      var geo = new THREE.PlaneGeometry(1, 1, segX, segZ);
      geo.rotateX(-Math.PI / 2);

      var pos = geo.attributes.position;
      var uvs = geo.attributes.uv;
      for (var i = 0; i < pos.count; i++) {
        var u = uvs.getX(i); // 0..1 largura
        var v = uvs.getY(i); // 0..1 comprimento
        var z = zMin + v * (zMax - zMin);
        var cx = centroRiachoX(z);
        var meiaL = larguraRiacho(z) + 0.55;
        var x = cx + (u - 0.5) * 2 * meiaL;
        pos.setXYZ(i, x, -0.78, z);
      }
      geo.computeVertexNormals();

      this.aguaMaterial = criarMaterialAgua(PRESETS_FILTRO.amanhecer);
      var meshAgua = new THREE.Mesh(geo, this.aguaMaterial);
      this.mundo.add(meshAgua);
    },

    criarDeckMadeira: function () {
      var deck = new THREE.Group();

      var matMadeira = new THREE.MeshStandardMaterial({
        map: this.pbrMadeira.map,
        normalMap: this.pbrMadeira.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: this.pbrMadeira.roughnessMap,
        roughness: 0.72,
        metalness: 0.04
      });

      var matPedra = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: this.pbrPedra.roughnessMap,
        roughness: 0.82,
        metalness: 0.04
      });

      // Tabuas individuais do deck (modelagem detalhada com frisos entre tabuas)
      var numTabuas = 18;
      var larguraTabua = 0.25;
      for (var i = 0; i < numTabuas; i++) {
        var zTabua = -2.35 + i * 0.27;
        // Arredondamento suave nas bordas dianteira e traseira
        var comp = 5.0 - Math.pow(Math.abs(zTabua + 0.1) / 2.6, 2) * 1.1;
        var geoT = new THREE.BoxGeometry(comp, 0.09, larguraTabua);
        var tabua = new THREE.Mesh(geoT, matMadeira);
        tabua.position.set(0, -0.045, zTabua);
        tabua.castShadow = true;
        tabua.receiveShadow = true;
        deck.add(tabua);
      }

      // Vigas estruturais e pilares de pedra apoiados no terreno
      var pilares = [
        [-2.0, -2.0],
        [2.0, -2.0],
        [-2.0, 1.8],
        [2.0, 1.8]
      ];
      for (var p = 0; p < pilares.length; p++) {
        var px = pilares[p][0];
        var pz = pilares[p][1];
        var pilar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 1.1, 12), matPedra);
        pilar.position.set(px, -0.62, pz);
        pilar.castShadow = true;
        pilar.receiveShadow = true;
        deck.add(pilar);
      }

      // Guarda-corpo baixo e aberto (nao bloqueia a visao sentado)
      var postes = [
        [-2.35, -1.9],
        [-2.45, 0.0],
        [-2.35, 1.8],
        [2.35, -1.9],
        [2.45, 0.0],
        [2.35, 1.8]
      ];
      for (var k = 0; k < postes.length; k++) {
        var poste = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.11), matMadeira);
        poste.position.set(postes[k][0], 0.34, postes[k][1]);
        poste.castShadow = true;
        deck.add(poste);
      }

      // Corrimoes laterais
      var corrimaoEsq = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.07, 3.85), matMadeira);
      corrimaoEsq.position.set(-2.40, 0.68, -0.05);
      corrimaoEsq.castShadow = true;
      deck.add(corrimaoEsq);

      var corrimaoDir = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.07, 3.85), matMadeira);
      corrimaoDir.position.set(2.40, 0.68, -0.05);
      corrimaoDir.castShadow = true;
      deck.add(corrimaoDir);

      // Duas lanternas de pedra esculpidas nas quinas frontais do deck
      var posLanternas = [
        [-2.15, -2.12],
        [2.15, -2.12]
      ];
      for (var l = 0; l < posLanternas.length; l++) {
        var lx = posLanternas[l][0];
        var lz = posLanternas[l][1];
        var grupoL = new THREE.Group();
        grupoL.position.set(lx, 0, lz);

        var baseL = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.42, 8), matPedra);
        baseL.position.y = 0.21;
        baseL.castShadow = true;
        grupoL.add(baseL);

        var matVidro = new THREE.MeshStandardMaterial({
          color: "#fff2d6",
          emissive: "#ffbe6b",
          emissiveIntensity: 0.45,
          roughness: 0.25
        });
        var vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 8), matVidro);
        vidro.position.y = 0.53;
        grupoL.add(vidro);
        this.lanternasVidro.push(matVidro);

        var tetoL = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), matPedra);
        tetoL.position.y = 0.72;
        tetoL.castShadow = true;
        grupoL.add(tetoL);

        var pontoLuz = new THREE.PointLight("#ffbe73", 0.35, 7.5, 1.8);
        pontoLuz.position.set(0, 0.55, 0);
        grupoL.add(pontoLuz);
        this.lanternasLuz.push(pontoLuz);

        deck.add(grupoL);
      }

      this.mundo.add(deck);
    },

    criarPedrasERibeira: function () {
      var matPedraSeca = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: this.pbrPedra.roughnessMap,
        roughness: 0.82,
        metalness: 0.04
      });

      var matPedraUmida = new THREE.MeshStandardMaterial({
        map: this.pbrPedra.map,
        normalMap: this.pbrPedra.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        color: "#858a84",
        roughness: 0.28,
        metalness: 0.12
      });

      var matJunco = new THREE.MeshStandardMaterial({
        color: "#4d7845",
        roughness: 0.80,
        side: THREE.DoubleSide
      });

      // Pedras de rio esculpidas ao longo das margens do riacho
      for (var i = 0; i < 34; i++) {
        var z = -26 + i * 1.45;
        var lado = i % 2 === 0 ? -1 : 1;
        var offset = larguraRiacho(z) * (0.72 + hash2D(i, 3) * 0.55) * lado;
        var x = centroRiachoX(z) + offset;

        // Evita sobrepor o deck de madeira
        if (Math.abs(x) < 2.8 && z > -2.8 && z < 2.4) {
          continue;
        }

        var raio = 0.26 + hash2D(i, 7) * 0.48;
        var geoP = new THREE.DodecahedronGeometry(raio, 1);
        var pos = geoP.attributes.position;
        for (var v = 0; v < pos.count; v++) {
          var vx = pos.getX(v);
          var vy = pos.getY(v);
          var vz = pos.getZ(v);
          var deform = 0.82 + hash2D(Math.round(vx * 10 + i), Math.round(vz * 10)) * 0.34;
          pos.setXYZ(v, vx * deform * 1.15, vy * deform * 0.68, vz * deform);
        }
        geoP.computeVertexNormals();

        var ySolo = alturaTerreno(x, z);
        var umida = ySolo < -0.62;
        var pedra = new THREE.Mesh(geoP, umida ? matPedraUmida : matPedraSeca);
        pedra.position.set(x, Math.max(ySolo + raio * 0.25, -0.88), z);
        pedra.rotation.set(hash2D(i, 11) * 0.4, hash2D(i, 13) * Math.PI * 2, 0);
        pedra.castShadow = true;
        pedra.receiveShadow = true;
        this.mundo.add(pedra);

        // Touceiras de juncos / vegetacao ribeirinha que balancam com o vento
        if (i % 2 === 0) {
          var touceira = new THREE.Group();
          touceira.position.set(x + lado * 0.38, Math.max(ySolo, -0.82), z + 0.25);
          for (var f = 0; f < 5; f++) {
            var altF = 0.65 + hash2D(i + f, 19) * 0.48;
            var geoF = new THREE.ConeGeometry(0.032, altF, 4);
            geoF.translate(0, altF / 2, 0);
            var folha = new THREE.Mesh(geoF, matJunco);
            folha.rotation.set((hash2D(f, i) - 0.5) * 0.35, (f / 5) * Math.PI * 2, (hash2D(i, f) - 0.5) * 0.35);
            touceira.add(folha);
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

    criarArvoreOrganica: function (x, z, escala, tomVerde, seedIdx) {
      var grupo = new THREE.Group();
      var yBase = alturaTerreno(x, z);
      grupo.position.set(x, yBase - 0.12, z);

      var matCasca = new THREE.MeshStandardMaterial({
        map: this.pbrCasca.map,
        normalMap: this.pbrCasca.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: this.pbrCasca.roughnessMap,
        roughness: 0.92
      });

      var matCopa = new THREE.MeshStandardMaterial({
        color: tomVerde,
        map: this.pbrFolha.map,
        normalMap: this.pbrFolha.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: this.pbrFolha.roughnessMap,
        roughness: 0.84,
        metalness: 0.02
      });

      // Tronco afilado com curvatura organica
      var altTronco = 3.2 * escala;
      var geoTronco = new THREE.CylinderGeometry(0.14 * escala, 0.29 * escala, altTronco, 8, 5);
      geoTronco.translate(0, altTronco / 2, 0);
      var pT = geoTronco.attributes.position;
      for (var i = 0; i < pT.count; i++) {
        var ty = pT.getY(i);
        var frac = ty / altTronco;
        pT.setX(i, pT.getX(i) + Math.sin(frac * 2.2 + seedIdx) * 0.14 * escala);
        pT.setZ(i, pT.getZ(i) + Math.cos(frac * 1.9 + seedIdx) * 0.10 * escala);
      }
      geoTronco.computeVertexNormals();
      var tronco = new THREE.Mesh(geoTronco, matCasca);
      tronco.castShadow = true;
      tronco.receiveShadow = true;
      grupo.add(tronco);

      // Grupo de galhos + folhagem que balanca com o vento
      var copaGrupo = new THREE.Group();
      copaGrupo.position.set(0, altTronco * 0.86, 0);
      grupo.add(copaGrupo);

      var galhos = [
        { rx: 0.42, rz: 0.35, len: 1.55, rCopa: 1.22 },
        { rx: -0.38, rz: 0.42, len: 1.48, rCopa: 1.15 },
        { rx: 0.32, rz: -0.44, len: 1.52, rCopa: 1.18 },
        { rx: -0.25, rz: -0.30, len: 1.65, rCopa: 1.32 }
      ];

      for (var g = 0; g < galhos.length; g++) {
        var cfg = galhos[g];
        var lenG = cfg.len * escala;
        var geoG = new THREE.CylinderGeometry(0.05 * escala, 0.10 * escala, lenG, 6);
        geoG.translate(0, lenG / 2, 0);
        var galho = new THREE.Mesh(geoG, matCasca);
        galho.rotation.set(cfg.rx, g * 1.5, cfg.rz);
        galho.castShadow = true;
        copaGrupo.add(galho);

        // Folhagem organica esculpida na ponta de cada galho
        var rC = cfg.rCopa * escala;
        var geoC = new THREE.IcosahedronGeometry(rC, 2);
        var posC = geoC.attributes.position;
        for (var k = 0; k < posC.count; k++) {
          var cx = posC.getX(k);
          var cy = posC.getY(k);
          var cz = posC.getZ(k);
          var n = 0.80 + hash2D(Math.round(cx * 5 + g * 7 + seedIdx), Math.round(cz * 5 + cy * 3)) * 0.38;
          posC.setXYZ(k, cx * n * 1.12, cy * n * 0.82, cz * n * 1.12);
        }
        geoC.computeVertexNormals();
        var tufo = new THREE.Mesh(geoC, matCopa);
        tufo.position.set(0, lenG * 0.92, 0);
        tufo.castShadow = true;
        tufo.receiveShadow = true;
        galho.add(tufo);
      }

      // Topo central da copa
      var geoTopo = new THREE.IcosahedronGeometry(1.38 * escala, 2);
      var pTop = geoTopo.attributes.position;
      for (var t = 0; t < pTop.count; t++) {
        var x0 = pTop.getX(t);
        var y0 = pTop.getY(t);
        var z0 = pTop.getZ(t);
        var nt = 0.82 + hash2D(Math.round(x0 * 4 + seedIdx), Math.round(z0 * 4)) * 0.35;
        pTop.setXYZ(t, x0 * nt * 1.15, y0 * nt * 0.85, z0 * nt * 1.15);
      }
      geoTopo.computeVertexNormals();
      var topo = new THREE.Mesh(geoTopo, matCopa);
      topo.position.set(0, 1.35 * escala, 0);
      topo.castShadow = true;
      topo.receiveShadow = true;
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

    criarFlorestaOrganica: function () {
      var arvores = [
        // Margem esquerda proxima e media
        { x: -6.2, z: -5.5, s: 1.15, cor: "#4b7b4c" },
        { x: -9.5, z: -11.0, s: 1.38, cor: "#3e6c46" },
        { x: -4.8, z: -14.8, s: 1.25, cor: "#58854e" },
        { x: -12.5, z: -4.0, s: 1.30, cor: "#42704a" },
        { x: -8.5, z: 3.5, s: 1.18, cor: "#4c7a4e" },
        { x: -14.0, z: -17.0, s: 1.55, cor: "#375e42" },
        // Margem direita apos o riacho
        { x: 7.4, z: -6.8, s: 1.22, cor: "#4f7e4d" },
        { x: 9.8, z: -13.5, s: 1.42, cor: "#3e6945" },
        { x: 5.8, z: -19.5, s: 1.35, cor: "#558250" },
        { x: 10.5, z: 1.8, s: 1.26, cor: "#45744a" },
        { x: 13.8, z: -8.0, s: 1.48, cor: "#396144" },
        { x: 12.0, z: 8.5, s: 1.32, cor: "#446e48" },
        // Fundo panoramico do vale
        { x: -1.5, z: -24.5, s: 1.55, cor: "#3e6749" },
        { x: -10.5, z: -24.0, s: 1.62, cor: "#355a42" },
        { x: 9.5, z: -25.0, s: 1.60, cor: "#385f46" },
        { x: -4.5, z: 10.5, s: 1.28, cor: "#47734c" },
        { x: 3.5, z: 13.0, s: 1.34, cor: "#3f6a48" }
      ];

      for (var i = 0; i < arvores.length; i++) {
        var a = arvores[i];
        this.criarArvoreOrganica(a.x, a.z, a.s, a.cor, i + 1);
      }
    },

    criarPassaros: function () {
      var matPassaro = new THREE.MeshStandardMaterial({
        color: "#2a343b",
        roughness: 0.75
      });

      for (var i = 0; i < 7; i++) {
        var ave = new THREE.Group();

        // Corpo esguio
        var corpo = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.38, 6), matPassaro);
        corpo.rotation.x = Math.PI / 2;
        ave.add(corpo);

        // Asa esquerda articulada
        var pivEsq = new THREE.Group();
        var geoAsaE = new THREE.BoxGeometry(0.46, 0.018, 0.14);
        geoAsaE.translate(-0.23, 0, 0);
        var asaE = new THREE.Mesh(geoAsaE, matPassaro);
        pivEsq.add(asaE);
        ave.add(pivEsq);

        // Asa direita articulada
        var pivDir = new THREE.Group();
        var geoAsaD = new THREE.BoxGeometry(0.46, 0.018, 0.14);
        geoAsaD.translate(0.23, 0, 0);
        var asaD = new THREE.Mesh(geoAsaD, matPassaro);
        pivDir.add(asaD);
        ave.add(pivDir);

        this.mundo.add(ave);
        this.passaros.push({
          grupo: ave,
          asaEsq: pivEsq,
          asaDir: pivDir,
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
      // Feixes volumetricos suaves inclinados entrando entre as copas
      var canvasRaio = document.createElement("canvas");
      canvasRaio.width = 128;
      canvasRaio.height = 256;
      var ctx = canvasRaio.getContext("2d");
      var g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, "rgba(255, 240, 200, 0)");
      g.addColorStop(0.3, "rgba(255, 236, 188, 0.55)");
      g.addColorStop(0.8, "rgba(255, 232, 180, 0.18)");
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

    criarParticulas: function () {
      // Sprite circular luminoso suave (polen ao sol ou vagalumes no crepusculo)
      var c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      var ctx = c.getContext("2d");
      var grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, "rgba(255, 250, 224, 1)");
      grad.addColorStop(0.4, "rgba(255, 238, 175, 0.55)");
      grad.addColorStop(1, "rgba(255, 232, 150, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);

      var spriteTex = new THREE.CanvasTexture(c);
      var total = 220;
      var pos = new Float32Array(total * 3);
      this.particulasMeta = [];

      for (var i = 0; i < total; i++) {
        var px = (Math.random() - 0.5) * 24;
        var py = 0.25 + Math.random() * 5.2;
        var pz = -20 + Math.random() * 24;
        pos[i * 3] = px;
        pos[i * 3 + 1] = py;
        pos[i * 3 + 2] = pz;
        this.particulasMeta.push({
          baseX: px,
          baseY: py,
          baseZ: pz,
          vel: 0.25 + Math.random() * 0.45,
          fase: Math.random() * Math.PI * 2
        });
      }

      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));

      this.particulasMat = new THREE.PointsMaterial({
        size: 0.16,
        map: spriteTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: "#fff2c2"
      });

      this.particulasPoints = new THREE.Points(geo, this.particulasMat);
      this.mundo.add(this.particulasPoints);
    },

    aplicarFiltro: function (chave) {
      var preset = PRESETS_FILTRO[chave] || PRESETS_FILTRO.amanhecer;
      this.filtroAtual = chave;
      var sceneObj = this.el.object3D;

      // Ceu 360 + Reflexo ambiental (IBL)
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

      // Nevoa atmosferica cinematografica
      sceneObj.fog = new THREE.FogExp2(preset.fogCor, preset.fogDensidade);

      // Exposicao do Tone Mapping ACES Filmic
      if (this.el.renderer) {
        this.el.renderer.toneMappingExposure = preset.exposure;
      }

      // Iluminacao
      this.luzSol.color.set(preset.solCor);
      this.luzSol.intensity = preset.solIntensidade;
      this.luzSol.position.set(preset.solPos[0], preset.solPos[1], preset.solPos[2]);
      this.luzAmbiente.color.set(preset.ambCor);
      this.luzAmbiente.intensity = preset.ambIntensidade;
      this.luzHemi.color.set(preset.hemiCeu);
      this.luzHemi.groundColor.set(preset.hemiChao);

      // Shader da agua sincronizado com o clima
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

      // Raios de sol
      for (var r = 0; r < this.raiosLuz.length; r++) {
        this.raiosLuz[r].opacity = preset.raiosOpacidade;
      }

      // Lanternas do deck
      for (var l = 0; l < this.lanternasLuz.length; l++) {
        this.lanternasLuz[l].intensity = preset.lanternaIntensidade;
      }
      for (var v = 0; v < this.lanternasVidro.length; v++) {
        this.lanternasVidro[v].emissiveIntensity = preset.vagalumes ? 1.45 : preset.lanternaIntensidade * 0.7;
      }

      // Particulas: polen dourado de dia vs vagalumes suaves a noite
      if (this.particulasMat) {
        this.particulasMat.size = preset.vagalumes ? 0.24 : 0.15;
        this.particulasMat.color.set(preset.vagalumes ? "#ffe27a" : "#fff5d1");
        this.particulasMat.opacity = preset.vagalumes ? 0.90 : 0.62;
      }
    },

    tick: function (time) {
      var t = time * 0.001;

      // 1. Fluxo continuo da agua no shader GLSL
      if (this.aguaMaterial) {
        this.aguaMaterial.uniforms.uTime.value = t;
      }

      // 2. Ondas de vento atravessando as copas das arvores
      var vento = this.forcaVento;
      for (var i = 0; i < this.copasVento.length; i++) {
        var item = this.copasVento[i];
        var onda = Math.sin(t * 0.95 + item.x * 0.16 + item.z * 0.12 + item.fase);
        var brisa = Math.sin(t * 2.1 + item.fase * 1.7) * 0.35;
        item.obj.rotation.z = (onda + brisa) * 0.032 * vento * item.rigidez;
        item.obj.rotation.x = Math.cos(t * 0.75 + item.fase) * 0.022 * vento * item.rigidez;
      }

      // 3. Juncos ribeirinhos balancando mais leve
      for (var j = 0; j < this.juncosVento.length; j++) {
        var junc = this.juncosVento[j];
        var balanco = Math.sin(t * 1.85 + junc.x * 0.3 + junc.fase);
        junc.obj.rotation.z = balanco * 0.095 * vento;
        junc.obj.rotation.x = Math.cos(t * 1.4 + junc.fase) * 0.055 * vento;
      }

      // 4. Passaros planando e batendo asas suavemente ao longe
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

        // Ciclo natural: bate asas suavemente e depois plana
        var cicloPlanar = Math.sin(t * 0.55 + ave.fase) > -0.15 ? 1.0 : 0.18;
        var batida = Math.sin(t * ave.freqAsa + ave.fase) * 0.55 * cicloPlanar;
        ave.asaEsq.rotation.z = batida;
        ave.asaDir.rotation.z = -batida;
      }

      // 5. Particulas vivas (polen / vagalumes)
      if (this.particulasPoints) {
        var attr = this.particulasPoints.geometry.attributes.position;
        var arr = attr.array;
        for (var k = 0; k < this.particulasMeta.length; k++) {
          var m = this.particulasMeta[k];
          arr[k * 3] = m.baseX + Math.sin(t * m.vel + m.fase) * (0.65 + vento * 0.45);
          arr[k * 3 + 1] = m.baseY + Math.cos(t * m.vel * 0.8 + m.fase) * 0.35;
          arr[k * 3 + 2] = m.baseZ + Math.cos(t * m.vel * 0.6 + m.fase) * 0.55;
        }
        attr.needsUpdate = true;

        if (PRESETS_FILTRO[this.filtroAtual] && PRESETS_FILTRO[this.filtroAtual].vagalumes) {
          this.particulasMat.opacity = 0.68 + Math.sin(t * 1.4) * 0.22;
        }
      }

      // 6. Monitor discreto de FPS no HUD 2D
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
  // 8. CONTROLADOR DE INTERFACE (HUD 2D + CONSOLE VR + TELA LIVRE + AUDIO)
  // =========================================================================
  window.addEventListener("DOMContentLoaded", function () {
    var sceneEl = document.getElementById("cena-santuario");
    var hudEl = document.getElementById("hud");
    var btnMostrarHud = document.getElementById("btn-mostrar-hud");
    var btnOcultarHud = document.getElementById("btn-ocultar-hud");
    var btnAudio = document.getElementById("btn-audio-natureza");
    var overlayEl = document.getElementById("fade-overlay");
    var fadeTitleEl = document.getElementById("fade-title");
    var fadeTextEl = document.getElementById("fade-text");
    var fadeActionsEl = document.getElementById("fade-actions");

    var consoleExp = document.getElementById("console-expandido");
    var consoleMin = document.getElementById("console-minimizado");

    var somNatureza = criarSomNatureza3D();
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

    // Eventos HUD 2D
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
      var ligado = somNatureza.alternar();
      atualizarBotaoAudio(ligado);
    });

    // Eventos Console VR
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
        atualizarBotaoAudio(somNatureza.alternar());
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

    // Encerramento suave
    function encerrarSuavemente() {
      somNatureza.parar();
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
