/* global AFRAME, THREE, EvoluirConfig, EvoluirSync, EvoluirConforto */
/* App 04 — Abertura Assinatura "Instituto Evoluir" (D-014)
 *
 * Experiência coletiva sincronizada de 3 minutos para até 12 óculos Meta Quest 2:
 *   Ato 1 — Silêncio Cósmico (estrelas 3D + nebulosa nas cores Evoluir + piso espelhado)
 *   Ato 2 — Respiração da Luz (2.600 partículas pulsando em ritmo 4-6 ao redor em 360°)
 *   Ato 3 — A Espiral Evoluir se Forma (partículas convergem formando a Espiral 3D do logo!)
 *   Ato 4 — Presença e Unidade (Logo branco Evoluir + 12 luzes do grupo conectadas + frase da turma)
 *   Ato 5 — Amanhecer de Abertura (horizonte dourado acolhedor preparando o início do curso)
 */
(function () {
  "use strict";

  var NOMES_ATOS = {
    1: "Ato 1 — Silêncio Cósmico",
    2: "Ato 2 — Respiração da Luz",
    3: "Ato 3 — A Espiral Evoluir se Forma",
    4: "Ato 4 — Presença e Unidade",
    5: "Ato 5 — Amanhecer de Abertura"
  };

  // =========================================================================
  // 1. MOTOR SONORO SINFONICO ESPACIAL (OTIMIZADO PARA AUDIO-TECHNICA)
  // =========================================================================
  function criarMotorSonoroAbertura() {
    var ctx = null;
    var masterGain = null;
    var ativo = false;
    var volumeBase = 0.72;
    var vozAoVivo = false;
    var oscs = [];
    var filtroPad = null;
    var gainAcordeAlto = null;

    function calcularGanho() {
      return Math.max(0.0001, Math.min(1.0, volumeBase * (vozAoVivo ? 0.26 : 1.0)));
    }

    function aplicarGanho(tc) {
      if (!ctx || !masterGain) {
        return;
      }
      masterGain.gain.setTargetAtTime(ativo ? calcularGanho() : 0.0001, ctx.currentTime, tc || 0.45);
    }

    function garantirContexto() {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function iniciarPad() {
      if (!garantirContexto()) {
        return;
      }
      if (ativo) {
        aplicarGanho(0.5);
        return;
      }
      var t = ctx.currentTime;

      filtroPad = ctx.createBiquadFilter();
      filtroPad.type = "lowpass";
      filtroPad.frequency.setValueAtTime(340, t);
      filtroPad.Q.value = 1.2;
      filtroPad.connect(masterGain);

      // Base harmônica cálida em Dó maior / Sol (130.8Hz, 196Hz, 261.6Hz)
      var freqsBase = [
        { f: 130.81, g: 0.13, tipo: "sine" },
        { f: 196.0, g: 0.08, tipo: "triangle" },
        { f: 261.63, g: 0.06, tipo: "sine" },
        { f: 262.4, g: 0.04, tipo: "sine" } // leve batimento coral acolhedor
      ];

      freqsBase.forEach(function (item) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = item.tipo;
        o.frequency.setValueAtTime(item.f, t);
        g.gain.setValueAtTime(item.g, t);
        o.connect(g);
        g.connect(filtroPad);
        o.start(t);
        oscs.push(o);
      });

      // Camada celestial (acorde luminoso que abre nos Atos 3 e 4!)
      gainAcordeAlto = ctx.createGain();
      gainAcordeAlto.gain.setValueAtTime(0.0001, t);
      gainAcordeAlto.connect(masterGain);

      [329.63, 392.0, 493.88, 587.33].forEach(function (freq) {
        var o2 = ctx.createOscillator();
        var g2 = ctx.createGain();
        o2.type = "sine";
        o2.frequency.setValueAtTime(freq, t);
        g2.gain.setValueAtTime(0.032, t);
        o2.connect(g2);
        g2.connect(gainAcordeAlto);
        o2.start(t);
        oscs.push(o2);
      });

      ativo = true;
      aplicarGanho(1.1);
    }

    function ajustarParaAto(ato) {
      if (!ctx || !ativo) {
        return;
      }
      var t = ctx.currentTime;
      var corte = ato === 1 ? 300 : ato === 2 ? 480 : ato === 3 ? 980 : ato === 4 ? 1250 : 720;
      var alto = ato <= 2 ? 0.0001 : ato === 3 ? 0.85 : ato === 4 ? 1.0 : 0.45;
      if (filtroPad) {
        filtroPad.frequency.setTargetAtTime(corte, t, 1.4);
      }
      if (gainAcordeAlto) {
        gainAcordeAlto.gain.setTargetAtTime(alto, t, 1.5);
      }
    }

    function tocarSinoCristalino() {
      if (!garantirContexto()) {
        return;
      }
      var t = ctx.currentTime;
      [
        { f: 523.25, g: 0.12, d: 4.8 },
        { f: 783.99, g: 0.055, d: 3.6 },
        { f: 1046.5, g: 0.03, d: 2.8 }
      ].forEach(function (h) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(h.f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(h.g, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + h.d);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t);
        o.stop(t + h.d + 0.08);
      });
    }

    function fadeOutEParar(seg) {
      if (!ativo) {
        return;
      }
      var dur = seg || 2.0;
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, dur * 0.35);
      }
      setTimeout(function () {
        for (var i = 0; i < oscs.length; i++) {
          try {
            oscs[i].stop();
          } catch (e) {}
        }
        oscs = [];
        ativo = false;
      }, Math.round(dur * 1000));
    }

    return {
      destravar: garantirContexto,
      iniciar: iniciarPad,
      ajustarParaAto: ajustarParaAto,
      tocarSino: tocarSinoCristalino,
      definirVolume: function (v) {
        volumeBase = Math.max(0, Math.min(1, Number(v)));
        aplicarGanho(0.35);
      },
      definirVozAoVivo: function (v) {
        vozAoVivo = !!v;
        aplicarGanho(0.35);
      },
      fadeOutEParar: fadeOutEParar,
      estaAtivo: function () {
        return ativo;
      }
    };
  }

  // =========================================================================
  // 2. SHADERS: DOMO NEBULOSA EVOLUIR + PARTICULAS MORPHING ESPIRAL 3D
  // =========================================================================
  function criarMaterialDomoNebulosa() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAmanhecer: { value: 0.0 }
      },
      vertexShader: [
        "varying vec3 vDir;",
        "void main() {",
        "  vDir = normalize(position);",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform float uTime;",
        "uniform float uAmanhecer;",
        "varying vec3 vDir;",
        "float onda(vec3 p) {",
        "  return sin(p.x * 2.8 + uTime * 0.08) * cos(p.y * 3.2 - uTime * 0.06) +",
        "         sin(p.z * 2.4 + p.x * 1.9 - uTime * 0.05) * 0.6;",
        "}",
        "void main() {",
        "  float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);",
        "  vec3 topoNoite = vec3(0.05, 0.03, 0.11);",
        "  vec3 meioRoxo = vec3(0.24, 0.09, 0.34);",
        "  vec3 cianoNeb = vec3(0.04, 0.36, 0.48);",
        "  vec3 esmeralda = vec3(0.09, 0.38, 0.34);",
        "  float n1 = smoothstep(-0.7, 0.9, onda(vDir * 1.4));",
        "  float n2 = smoothstep(-0.4, 0.85, onda(vDir.yzx * 1.9 + vec3(1.2)));",
        "  vec3 cor = mix(meioRoxo, topoNoite, smoothstep(0.45, 0.95, h));",
        "  cor = mix(cor, cianoNeb, n1 * 0.42 * (1.0 - abs(vDir.y) * 0.7));",
        "  cor = mix(cor, esmeralda, n2 * 0.25 * smoothstep(0.35, 0.75, h));",
        "  // Calor dourado do Ato 5 (Amanhecer de Abertura)",
        "  float faixaHoriz = exp(-pow((vDir.y - 0.04) * 4.5, 2.0));",
        "  vec3 amanhecerCor = mix(vec3(0.14, 0.44, 0.56), vec3(0.95, 0.68, 0.32), faixaHoriz);",
        "  cor = mix(cor, amanhecerCor, uAmanhecer * (0.45 + 0.55 * faixaHoriz));",
        "  gl_FragColor = vec4(cor, 1.0);",
        "}"
      ].join("\n"),
      side: THREE.BackSide,
      depthWrite: false
    });
  }

  function criarTexturaFraseBoasVindas(frase) {
    var canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 180;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    var texto = String(frase || "").trim();
    if (texto) {
      ctx.font = "600 44px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(8, 158, 194, 0.65)";
      ctx.shadowBlur = 18;
      ctx.fillText(texto, 512, 90, 960);
    }
    var tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  // =========================================================================
  // 3. COMPONENTE 3D DA JORNADA DA ESPIRAL EVOLUIR
  // =========================================================================
  AFRAME.registerComponent("abertura-evoluir-vr", {
    init: function () {
      var self = this;
      this.atoAlvo = 1;
      this.morphEspiral = 0; // 0 = nuvem, 1 = espiral perfeita
      this.morphResp = 0; // 0 = livre, 1 = anel respiratorio
      this.nivelAmanhecer = 0;
      this.nivelLogo = 0;
      this.mostrarCirculo12 = true;

      var renderer = this.el.renderer;
      if (renderer) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
      }

      this.mundo = new THREE.Group();
      this.el.object3D.add(this.mundo);

      this.criarDomoEEstrelas();
      this.criarPisoEspelhado();
      this.criarParticulasEspiral();
      this.criarFilamentoEspiral3D();
      this.criarLogoEFrase();
      this.criarCirculo12Luzes();

      window.AberturaEvoluirAPI = {
        definirAto: function (ato) {
          self.atoAlvo = Math.max(1, Math.min(5, Number(ato) || 1));
        },
        definirFrase: function (texto) {
          self.atualizarFrase(texto);
        },
        definirCirculoGrupo: function (ativo) {
          self.mostrarCirculo12 = !!ativo;
        }
      };
    },

    criarDomoEEstrelas: function () {
      this.domoMat = criarMaterialDomoNebulosa();
      var domo = new THREE.Mesh(new THREE.SphereGeometry(52, 32, 24), this.domoMat);
      this.mundo.add(domo);

      // 1600 estrelas 3D pontuais cintilantes
      var total = 1600;
      var pos = new Float32Array(total * 3);
      var col = new Float32Array(total * 3);
      var paleta = [
        new THREE.Color("#ffffff"),
        new THREE.Color("#b5ecff"),
        new THREE.Color("#e8c8ff"),
        new THREE.Color("#ffe7b3")
      ];
      for (var i = 0; i < total; i++) {
        var theta = Math.random() * Math.PI * 2;
        var phi = Math.acos(0.06 + Math.random() * 0.94);
        var r = 42 + Math.random() * 6;
        pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pos[i * 3 + 1] = r * Math.cos(phi);
        pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        var c = paleta[i % paleta.length];
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      var mat = new THREE.PointsMaterial({
        size: 0.16,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.estrelas = new THREE.Points(geo, mat);
      this.mundo.add(this.estrelas);
    },

    criarPisoEspelhado: function () {
      // Chao escuro suave com aneis luminosos Evoluir (ancoragem confortavel sentado)
      var piso = new THREE.Mesh(
        new THREE.CircleGeometry(14, 64),
        new THREE.MeshBasicMaterial({
          color: "#150e22",
          transparent: true,
          opacity: 0.88
        })
      );
      piso.rotation.x = -Math.PI / 2;
      piso.position.y = 0;
      this.mundo.add(piso);

      this.aneisPiso = [];
      [
        { r: 2.2, cor: "#089ec2", op: 0.34 },
        { r: 4.0, cor: "#612272", op: 0.36 },
        { r: 6.2, cor: "#089ec2", op: 0.24 },
        { r: 9.0, cor: "#d48224", op: 0.16 }
      ].forEach(function (item) {
        var anel = new THREE.Mesh(
          new THREE.RingGeometry(item.r - 0.025, item.r + 0.025, 72),
          new THREE.MeshBasicMaterial({
            color: item.cor,
            transparent: true,
            opacity: item.op,
            side: THREE.DoubleSide
          })
        );
        anel.rotation.x = -Math.PI / 2;
        anel.position.y = 0.015;
        this.mundo.add(anel);
        this.aneisPiso.push(anel);
      }, this);
    },

    criarParticulasEspiral: function () {
      var total = 2400;
      this.totalParticulas = total;

      var posAtual = new Float32Array(total * 3);
      var posNuvem = new Float32Array(total * 3);
      var posResp = new Float32Array(total * 3);
      var posEspiral = new Float32Array(total * 3);
      var cores = new Float32Array(total * 3);

      var corCiano = new THREE.Color("#00c4ee");
      var corIndigo = new THREE.Color("#5268c8");
      var corRoxo = new THREE.Color("#a84bc4");
      var corOuro = new THREE.Color("#ffca63");
      var tmp = new THREE.Color();

      var centroZ = -5.4;

      for (var i = 0; i < total; i++) {
        var u = i / (total - 1); // 0 na ponta inferior -> 1 no topo aberto da espiral Evoluir!

        // 1. Posicao Nuvem Cosmica 360 graus ao redor
        var angN = Math.random() * Math.PI * 2;
        var raioN = 3.2 + Math.random() * 11.5;
        var altN = 0.4 + Math.random() * 6.5;
        posNuvem[i * 3] = Math.cos(angN) * raioN;
        posNuvem[i * 3 + 1] = altN;
        posNuvem[i * 3 + 2] = Math.sin(angN) * raioN;

        // 2. Posicao Respiracao (esfera orbital acolhedora a frente)
        var angR = u * Math.PI * 28;
        var elevR = (u - 0.5) * Math.PI * 0.78;
        var rResp = 3.8 + Math.sin(u * 19.0) * 0.45;
        posResp[i * 3] = Math.cos(angR) * Math.cos(elevR) * rResp;
        posResp[i * 3 + 1] = 2.1 + Math.sin(elevR) * 2.2;
        posResp[i * 3 + 2] = Math.sin(angR) * Math.cos(elevR) * rResp - 2.2;

        // 3. Posicao Espiral Conica Ascendente (fiel a geometria do logo do Instituto Evoluir!)
        var voltas = 4.25;
        var theta = u * Math.PI * 2 * voltas;
        // Raio cresce da ponta fina embaixo ate o topo aberto, com leve dispersao organica
        var raioEsp = 0.08 + Math.pow(u, 1.18) * 1.65;
        var espalh = 0.07 + u * 0.09;
        var ox = (Math.random() - 0.5) * espalh;
        var oy = (Math.random() - 0.5) * espalh;
        var oz = (Math.random() - 0.5) * espalh;

        posEspiral[i * 3] = Math.cos(theta) * raioEsp + ox;
        posEspiral[i * 3 + 1] = 1.05 + u * 2.75 + oy;
        posEspiral[i * 3 + 2] = Math.sin(theta) * raioEsp + centroZ + oz;

        // Posicao inicial = nuvem
        posAtual[i * 3] = posNuvem[i * 3];
        posAtual[i * 3 + 1] = posNuvem[i * 3 + 1];
        posAtual[i * 3 + 2] = posNuvem[i * 3 + 2];

        // Gradiente exato da espiral Evoluir: Ciano embaixo -> Indigo -> Roxo no topo + brilhos dourados
        if (i % 13 === 0) {
          tmp.copy(corOuro);
        } else if (u < 0.5) {
          tmp.copy(corCiano).lerp(corIndigo, u * 2.0);
        } else {
          tmp.copy(corIndigo).lerp(corRoxo, (u - 0.5) * 2.0);
        }
        cores[i * 3] = tmp.r;
        cores[i * 3 + 1] = tmp.g;
        cores[i * 3 + 2] = tmp.b;
      }

      this.posNuvem = posNuvem;
      this.posResp = posResp;
      this.posEspiral = posEspiral;

      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(posAtual, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));

      // Textura circular luminosa para cada particula (suave, sem quadradinhos)
      var cDot = document.createElement("canvas");
      cDot.width = 64;
      cDot.height = 64;
      var ctxD = cDot.getContext("2d");
      var gD = ctxD.createRadialGradient(32, 32, 2, 32, 32, 30);
      gD.addColorStop(0.0, "rgba(255,255,255,1)");
      gD.addColorStop(0.35, "rgba(255,255,255,0.85)");
      gD.addColorStop(1.0, "rgba(255,255,255,0)");
      ctxD.fillStyle = gD;
      ctxD.fillRect(0, 0, 64, 64);

      this.particulasGeo = geo;
      this.particulasMat = new THREE.PointsMaterial({
        size: 0.14,
        map: new THREE.CanvasTexture(cDot),
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });

      this.particulasGroup = new THREE.Group();
      this.particulasPoints = new THREE.Points(geo, this.particulasMat);
      this.particulasGroup.add(this.particulasPoints);
      this.mundo.add(this.particulasGroup);
    },

    criarFilamentoEspiral3D: function () {
      // Tubo luminoso 3D fino desenhando a espiral Evoluir com brilho suave nos Atos 3 e 4
      var pontos = [];
      var passos = 140;
      for (var i = 0; i <= passos; i++) {
        var u = i / passos;
        var theta = u * Math.PI * 2 * 4.25;
        var raio = 0.08 + Math.pow(u, 1.18) * 1.65;
        pontos.push(new THREE.Vector3(Math.cos(theta) * raio, 1.05 + u * 2.75, Math.sin(theta) * raio));
      }
      var curva = new THREE.CatmullRomCurve3(pontos);
      var geo = new THREE.TubeGeometry(curva, 160, 0.032, 8, false);
      this.filamentoMat = new THREE.MeshBasicMaterial({
        color: "#6adcf7",
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.filamentoMesh = new THREE.Mesh(geo, this.filamentoMat);
      this.filamentoMesh.position.set(0, 0, -5.4);
      this.mundo.add(this.filamentoMesh);
    },

    criarLogoEFrase: function () {
      var loader = new THREE.TextureLoader();
      var texLogo = loader.load("../../shared/assets/logo-evoluir-branco.png");
      if (THREE.SRGBColorSpace) {
        texLogo.colorSpace = THREE.SRGBColorSpace;
      }
      this.logoMat = new THREE.MeshBasicMaterial({
        map: texLogo,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      // Proporcao real 685x254 (~2.7 : 1)
      this.logoMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.19), this.logoMat);
      this.logoMesh.position.set(0, 1.68, -3.9);
      this.logoMesh.renderOrder = 25;
      this.mundo.add(this.logoMesh);

      this.fraseMat = new THREE.MeshBasicMaterial({
        map: criarTexturaFraseBoasVindas("Bem-vindos ao Instituto Evoluir"),
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      this.fraseMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.64), this.fraseMat);
      this.fraseMesh.position.set(0, 0.92, -3.85);
      this.fraseMesh.renderOrder = 25;
      this.mundo.add(this.fraseMesh);
    },

    atualizarFrase: function (texto) {
      if (!this.fraseMat) {
        return;
      }
      if (this.fraseMat.map) {
        this.fraseMat.map.dispose();
      }
      this.fraseMat.map = criarTexturaFraseBoasVindas(texto);
      this.fraseMat.needsUpdate = true;
    },

    criarCirculo12Luzes: function () {
      // 12 esferas luminosas ao redor representando os 12 participantes em unidade
      var grupo = new THREE.Group();
      var pontosLinha = [];
      this.esferas12Mat = new THREE.MeshBasicMaterial({
        color: "#ffd685",
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      var raio = 4.0;
      for (var i = 0; i < 12; i++) {
        var ang = (i / 12) * Math.PI * 2;
        var x = Math.cos(ang) * raio;
        var z = Math.sin(ang) * raio;
        var esf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), this.esferas12Mat);
        esf.position.set(x, 0.55, z);
        grupo.add(esf);
        pontosLinha.push(new THREE.Vector3(x, 0.55, z));
      }
      pontosLinha.push(pontosLinha[0].clone());
      var linhaGeo = new THREE.BufferGeometry().setFromPoints(pontosLinha);
      this.linha12Mat = new THREE.LineBasicMaterial({
        color: "#43d0f0",
        transparent: true,
        opacity: 0.0
      });
      grupo.add(new THREE.Line(linhaGeo, this.linha12Mat));

      this.grupo12Luzes = grupo;
      this.mundo.add(grupo);
    },

    tick: function (time, delta) {
      var t = time * 0.001;
      var dt = Math.min(0.05, (delta || 16) * 0.001);

      if (this.domoMat) {
        this.domoMat.uniforms.uTime.value = t;
      }

      // Alvos suaves conforme o Ato (1 a 5)
      var alvoResp = this.atoAlvo === 2 ? 1.0 : 0.0;
      var alvoEspiral = this.atoAlvo === 3 || this.atoAlvo === 4 ? 1.0 : this.atoAlvo === 5 ? 0.35 : 0.0;
      var alvoAmanhecer = this.atoAlvo === 5 ? 1.0 : this.atoAlvo === 4 ? 0.18 : 0.0;
      var alvoLogo = this.atoAlvo === 4 ? 0.96 : this.atoAlvo === 5 ? 0.72 : 0.0;
      var alvoGrupo12 = this.mostrarCirculo12 && (this.atoAlvo === 4 || this.atoAlvo === 5) ? 0.85 : 0.0;

      var vel = Math.min(1, dt * 0.85);
      this.morphResp += (alvoResp - this.morphResp) * vel;
      this.morphEspiral += (alvoEspiral - this.morphEspiral) * vel;
      this.nivelAmanhecer += (alvoAmanhecer - this.nivelAmanhecer) * (dt * 0.55);
      this.nivelLogo += (alvoLogo - this.nivelLogo) * (dt * 0.9);

      if (this.domoMat) {
        this.domoMat.uniforms.uAmanhecer.value = this.nivelAmanhecer;
      }

      // Ritmo respiratorio suave 4-6 (10 segundos por ciclo)
      var ciclo = (t % 10.0);
      var faseResp = ciclo < 4.0 ? 0.5 - 0.5 * Math.cos((ciclo / 4.0) * Math.PI) : 0.5 + 0.5 * Math.cos(((ciclo - 4.0) / 6.0) * Math.PI);
      var escalaResp = 0.88 + faseResp * 0.24;

      // Atualiza 2400 particulas em morphing continuo
      var posArr = this.particulasGeo.attributes.position.array;
      var n = this.totalParticulas;
      var mR = this.morphResp;
      var mE = this.morphEspiral;
      var mN = Math.max(0, 1.0 - mR - mE);
      var soma = mN + mR + mE || 1;
      mN /= soma;
      mR /= soma;
      mE /= soma;

      var rotEsp = t * 0.32;
      var cosR = Math.cos(rotEsp);
      var sinR = Math.sin(rotEsp);

      for (var i = 0; i < n; i++) {
        var i3 = i * 3;
        var nx = this.posNuvem[i3] + Math.sin(t * 0.25 + i) * 0.14;
        var ny = this.posNuvem[i3 + 1] + Math.cos(t * 0.22 + i * 0.7) * 0.12;
        var nz = this.posNuvem[i3 + 2];

        var rx = this.posResp[i3] * escalaResp;
        var ry = 2.1 + (this.posResp[i3 + 1] - 2.1) * escalaResp;
        var rz = -2.2 + (this.posResp[i3 + 2] + 2.2) * escalaResp;

        // Gira suavemente a Espiral 3D em torno do proprio eixo (x=0, z=-5.4)
        var ex0 = this.posEspiral[i3];
        var ez0 = this.posEspiral[i3 + 2] + 5.4;
        var ex = ex0 * cosR - ez0 * sinR;
        var ey = this.posEspiral[i3 + 1] + Math.sin(t * 0.9) * 0.08;
        var ez = ex0 * sinR + ez0 * cosR - 5.4;

        posArr[i3] = nx * mN + rx * mR + ex * mE;
        posArr[i3 + 1] = ny * mN + ry * mR + ey * mE;
        posArr[i3 + 2] = nz * mN + rz * mR + ez * mE;
      }
      this.particulasGeo.attributes.position.needsUpdate = true;

      if (this.filamentoMesh && this.filamentoMat) {
        this.filamentoMesh.rotation.y = -rotEsp;
        this.filamentoMesh.position.y = Math.sin(t * 0.9) * 0.08;
        this.filamentoMat.opacity = Math.max(0, (this.morphEspiral - 0.35) * 0.85);
      }

      if (this.logoMat) {
        this.logoMat.opacity = this.nivelLogo;
      }
      if (this.fraseMat) {
        this.fraseMat.opacity = this.nivelLogo;
      }
      if (this.esferas12Mat && this.linha12Mat) {
        var opAtual = this.esferas12Mat.opacity;
        var novaOp = opAtual + (alvoGrupo12 - opAtual) * Math.min(1, dt * 1.1);
        this.esferas12Mat.opacity = novaOp;
        this.linha12Mat.opacity = novaOp * 0.45;
        this.grupo12Luzes.rotation.y = t * 0.04;
      }

      if (this.estrelas) {
        this.estrelas.rotation.y = t * 0.008;
      }
      for (var a = 0; a < this.aneisPiso.length; a++) {
        var s = 1.0 + Math.sin(t * 0.65 + a * 0.8) * 0.025;
        this.aneisPiso[a].scale.set(s, s, 1);
      }
    }
  });

  // =========================================================================
  // 4. ORQUESTRACAO NOS OCULOS + SINCRONIZACAO
  // =========================================================================
  window.addEventListener("DOMContentLoaded", function () {
    var sceneEl = document.getElementById("cena-abertura");
    var telaEntradaEl = document.getElementById("tela-entrada");
    var badgeStatusEl = document.getElementById("badge-status-entrada");
    var textoStatusEl = document.getElementById("texto-status-entrada");
    var btnEntrarEl = document.getElementById("btn-entrar-abertura");
    var barraEl = document.getElementById("barra-discreta");
    var barraTextoEl = document.getElementById("barra-status-texto");

    var motorSom = criarMotorSonoroAbertura();
    var conforto = EvoluirConforto.criarControlador({ sceneEl: sceneEl });

    var estado = {
      ato: 1,
      audioAtivo: true,
      volume: 0.72,
      vozAoVivo: false,
      mostrarCirculo12: true,
      frase: "Bem-vindos ao Instituto Evoluir",
      sinoId: 0,
      encerrada: false
    };
    var entrou = false;
    var emVr = false;
    var ultimoSinoId = 0;
    var atoAnterior = 1;
    var conexao = null;

    function obterPresenca() {
      var cfg = EvoluirSync.carregarConfig();
      return {
        numeroOculos: cfg.numeroOculos || 0,
        vr: emVr || entrou,
        audioAtivo: motorSom.estaAtivo(),
        fps: 72
      };
    }

    function aplicarEstado(novo) {
      var limpo = EvoluirSync.sanitizarEstadoAbertura
        ? EvoluirSync.sanitizarEstadoAbertura(novo)
        : novo;
      if (!limpo || typeof limpo !== "object") {
        return;
      }
      estado = Object.assign({}, estado, limpo);

      if (window.AberturaEvoluirAPI) {
        AberturaEvoluirAPI.definirAto(estado.ato);
        AberturaEvoluirAPI.definirFrase(estado.frase || "");
        AberturaEvoluirAPI.definirCirculoGrupo(estado.mostrarCirculo12 !== false);
      }

      barraTextoEl.textContent = NOMES_ATOS[estado.ato] || "Abertura Instituto Evoluir";

      motorSom.definirVolume(estado.volume !== undefined ? estado.volume : 0.72);
      motorSom.definirVozAoVivo(!!estado.vozAoVivo);

      if (entrou && !estado.encerrada) {
        if (estado.audioAtivo) {
          motorSom.iniciar();
          motorSom.ajustarParaAto(estado.ato);
        } else {
          motorSom.fadeOutEParar(1.0);
        }
        // Sino automatico suave ao entrar no Ato 3 (climax da Espiral)
        if (estado.ato === 3 && atoAnterior !== 3) {
          motorSom.tocarSino();
        }
      }
      atoAnterior = estado.ato;

      if (estado.sinoId && estado.sinoId !== ultimoSinoId) {
        ultimoSinoId = estado.sinoId;
        if (entrou) {
          motorSom.tocarSino();
        }
      }

      if (estado.encerrada) {
        conforto.encerrarSuavemente({
          titulo: "Abertura concluída",
          onAudioFade: function () {
            motorSom.fadeOutEParar(2.2);
          }
        });
      } else if (conforto.estaEncerrado()) {
        conforto.retomarCena();
        if (entrou && estado.audioAtivo) {
          motorSom.iniciar();
          motorSom.ajustarParaAto(estado.ato);
        }
      }
    }

    btnEntrarEl.addEventListener("click", function () {
      entrou = true;
      motorSom.destravar();
      if (estado.audioAtivo && !estado.encerrada) {
        motorSom.iniciar();
        motorSom.ajustarParaAto(estado.ato);
      }
      telaEntradaEl.classList.add("oculta");
      barraEl.classList.add("visivel");
      if (conexao && conexao.atualizarPresencaOculos) {
        conexao.atualizarPresencaOculos(obterPresenca());
      }
      if (sceneEl && sceneEl.enterVR && navigator.xr && navigator.xr.isSessionSupported) {
        navigator.xr
          .isSessionSupported("immersive-vr")
          .then(function (ok) {
            if (ok) {
              sceneEl.enterVR();
            }
          })
          .catch(function () {});
      }
    });

    document.getElementById("btn-barra-vr").addEventListener("click", function () {
      motorSom.destravar();
      if (sceneEl && sceneEl.enterVR) {
        sceneEl.enterVR();
      }
    });
    document.getElementById("btn-barra-inicio").addEventListener("click", function () {
      telaEntradaEl.classList.remove("oculta");
      barraEl.classList.remove("visivel");
    });
    document.getElementById("btn-retornar-abertura").addEventListener("click", function () {
      conforto.retomarCena();
      telaEntradaEl.classList.remove("oculta");
      barraEl.classList.remove("visivel");
    });

    if (sceneEl) {
      sceneEl.addEventListener("enter-vr", function () {
        emVr = true;
        telaEntradaEl.classList.add("oculta");
        barraEl.classList.remove("visivel");
        if (conexao && conexao.atualizarPresencaOculos) {
          conexao.atualizarPresencaOculos(obterPresenca());
        }
      });
      sceneEl.addEventListener("exit-vr", function () {
        emVr = false;
        if (!conforto.estaEncerrado()) {
          barraEl.classList.add("visivel");
        }
      });
    }

    var cfg = EvoluirSync.carregarConfig();
    conexao = EvoluirSync.conectar(cfg, {
      subcaminhoEstado: "abertura",
      onStatus: function (tipo, msg) {
        badgeStatusEl.classList.toggle("conectado", tipo === "conectado");
        textoStatusEl.textContent =
          tipo === "conectado" ? "Tudo pronto • Sala " + cfg.sala : msg;
      },
      onEstado: aplicarEstado
    });
    if (conexao && conexao.iniciarPulsoOculos) {
      conexao.iniciarPulsoOculos(obterPresenca);
    }

    window.addEventListener("load", function () {
      setTimeout(function () {
        conforto.ocultarTelaCarregamento();
      }, 500);
    });
  });
})();
