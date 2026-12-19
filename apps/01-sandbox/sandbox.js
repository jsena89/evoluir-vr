/* global AFRAME, THREE */

(function () {
  "use strict";

  // =========================================================================
  // 1. COMPONENTE: PLACA DE TEXTO 3D EM CANVAS (ACENTOS NITIDOS EM PORTUGUES)
  // =========================================================================
  AFRAME.registerComponent("placa-texto", {
    schema: {
      titulo: { type: "string", default: "" },
      subtitulo: { type: "string", default: "" },
      corFundo: { type: "string", default: "#ffffff" },
      corBorda: { type: "string", default: "#256f6d" },
      corTexto: { type: "string", default: "#1d2d2c" },
      corSubtitulo: { type: "string", default: "#4a615f" },
      largura: { type: "number", default: 1.2 },
      altura: { type: "number", default: 0.45 },
      tamanhoTitulo: { type: "number", default: 42 },
      tamanhoSubtitulo: { type: "number", default: 26 }
    },

    init: function () {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 1024;
      this.canvas.height = Math.max(
        256,
        Math.round((this.data.altura / this.data.largura) * 1024)
      );
      this.ctx = this.canvas.getContext("2d");
      this.texture = new THREE.CanvasTexture(this.canvas);
      if (THREE.SRGBColorSpace) {
        this.texture.colorSpace = THREE.SRGBColorSpace;
      }

      var geo = new THREE.PlaneGeometry(this.data.largura, this.data.altura);
      var mat = new THREE.MeshBasicMaterial({
        map: this.texture,
        transparent: true
      });
      this.mesh = new THREE.Mesh(geo, mat);
      this.el.setObject3D("mesh", this.mesh);
      this.desenhar();
    },

    update: function () {
      if (this.ctx) {
        this.desenhar();
      }
    },

    remove: function () {
      if (this.mesh) {
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
      }
      if (this.texture) {
        this.texture.dispose();
      }
    },

    quebrarLinhas: function (ctx, texto, maxWidth) {
      if (!texto) {
        return [];
      }
      var palavras = texto.split(" ");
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
    },

    desenharRetanguloArredondado: function (ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    },

    desenhar: function () {
      var d = this.data;
      var ctx = this.ctx;
      var w = this.canvas.width;
      var h = this.canvas.height;
      var margem = 14;
      var raio = 34;

      ctx.clearRect(0, 0, w, h);

      this.desenharRetanguloArredondado(
        ctx,
        margem,
        margem,
        w - margem * 2,
        h - margem * 2,
        raio
      );
      ctx.fillStyle = d.corFundo;
      ctx.fill();

      ctx.lineWidth = 10;
      ctx.strokeStyle = d.corBorda;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      var maxTextWidth = w - 96;
      ctx.font =
        "600 " +
        d.tamanhoTitulo +
        "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      var linhasTitulo = this.quebrarLinhas(ctx, d.titulo, maxTextWidth);

      ctx.font =
        "400 " +
        d.tamanhoSubtitulo +
        "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      var linhasSub = this.quebrarLinhas(ctx, d.subtitulo, maxTextWidth);

      var alturaTitulo = linhasTitulo.length * (d.tamanhoTitulo * 1.24);
      var espacoMeio = linhasSub.length > 0 ? 18 : 0;
      var alturaSub = linhasSub.length * (d.tamanhoSubtitulo * 1.32);
      var alturaTotal = alturaTitulo + espacoMeio + alturaSub;
      var y = (h - alturaTotal) / 2;

      ctx.fillStyle = d.corTexto;
      ctx.font =
        "600 " +
        d.tamanhoTitulo +
        "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      for (var i = 0; i < linhasTitulo.length; i++) {
        y += (d.tamanhoTitulo * 1.24) / 2;
        ctx.fillText(linhasTitulo[i], w / 2, y);
        y += (d.tamanhoTitulo * 1.24) / 2;
      }

      y += espacoMeio;

      ctx.fillStyle = d.corSubtitulo;
      ctx.font =
        "400 " +
        d.tamanhoSubtitulo +
        "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      for (var j = 0; j < linhasSub.length; j++) {
        y += (d.tamanhoSubtitulo * 1.32) / 2;
        ctx.fillText(linhasSub[j], w / 2, y);
        y += (d.tamanhoSubtitulo * 1.32) / 2;
      }

      this.texture.needsUpdate = true;
    }
  });

  // =========================================================================
  // 2. COMPONENTE: REALCE SUAVE AO PASSAR OLHAR / MOUSE / LASER
  // =========================================================================
  AFRAME.registerComponent("realce-suave", {
    schema: {
      escala: { type: "number", default: 1.05 }
    },
    init: function () {
      var el = this.el;
      var s = this.data.escala;

      el.addEventListener("mouseenter", function () {
        el.setAttribute("scale", { x: s, y: s, z: s });
      });
      el.addEventListener("mouseleave", function () {
        el.setAttribute("scale", { x: 1, y: 1, z: 1 });
      });
      el.addEventListener("click", function () {
        el.setAttribute("scale", { x: 1, y: 1, z: 1 });
      });
    }
  });

  // =========================================================================
  // 3. COMPONENTE: SINCRONIZA POSICAO/ROTACAO DA CAMERA COM AUDIO 3D (HRTF)
  // =========================================================================
  var audioListenerRef = { ctx: null, ativo: false };

  AFRAME.registerComponent("ouvinte-espacial", {
    init: function () {
      this.pos = new THREE.Vector3();
      this.quat = new THREE.Quaternion();
      this.frente = new THREE.Vector3();
      this.cima = new THREE.Vector3();
    },
    tick: function () {
      if (!audioListenerRef.ativo || !audioListenerRef.ctx) {
        return;
      }
      var listener = audioListenerRef.ctx.listener;
      if (!listener || !this.el.object3D) {
        return;
      }

      this.el.object3D.getWorldPosition(this.pos);
      this.el.object3D.getWorldQuaternion(this.quat);
      this.frente.set(0, 0, -1).applyQuaternion(this.quat).normalize();
      this.cima.set(0, 1, 0).applyQuaternion(this.quat).normalize();

      var agora = audioListenerRef.ctx.currentTime;
      if (listener.positionX) {
        listener.positionX.setValueAtTime(this.pos.x, agora);
        listener.positionY.setValueAtTime(this.pos.y, agora);
        listener.positionZ.setValueAtTime(this.pos.z, agora);
        listener.forwardX.setValueAtTime(this.frente.x, agora);
        listener.forwardY.setValueAtTime(this.frente.y, agora);
        listener.forwardZ.setValueAtTime(this.frente.z, agora);
        listener.upX.setValueAtTime(this.cima.x, agora);
        listener.upY.setValueAtTime(this.cima.y, agora);
        listener.upZ.setValueAtTime(this.cima.z, agora);
      } else if (listener.setPosition && listener.setOrientation) {
        listener.setPosition(this.pos.x, this.pos.y, this.pos.z);
        listener.setOrientation(
          this.frente.x,
          this.frente.y,
          this.frente.z,
          this.cima.x,
          this.cima.y,
          this.cima.z
        );
      }
    }
  });

  // =========================================================================
  // 4. GERADOR DE PANORAMAS 360 EQUIRETANGULARES LEVES (ESTACAO 4)
  // =========================================================================
  function gerarPanorama360(tipo) {
    var w = 2048;
    var h = 1024;
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");

    if (tipo === "serra") {
      // Ceu de amanhecer suave em degradê vertical
      var grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0.0, "#6388a6");
      grad.addColorStop(0.32, "#a9c5d1");
      grad.addColorStop(0.49, "#f0dec4");
      grad.addColorStop(0.56, "#d9dfd6");
      grad.addColorStop(1.0, "#8fa69d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Halo suave do sol nascente
      var solX = w * 0.25;
      var solY = h * 0.45;
      var solGrad = ctx.createRadialGradient(solX, solY, 16, solX, solY, 260);
      solGrad.addColorStop(0, "rgba(255, 249, 232, 0.95)");
      solGrad.addColorStop(0.35, "rgba(255, 229, 186, 0.45)");
      solGrad.addColorStop(1, "rgba(255, 229, 186, 0)");
      ctx.fillStyle = solGrad;
      ctx.fillRect(0, 0, w, h);

      // Tres camadas de montanhas continuas em 360 (funcoes periodicas: zero emenda!)
      var camadas = [
        { base: 0.51, amp1: 58, amp2: 24, f1: 2, f2: 5, fase: 0.3, cor: "#8fa8ae" },
        { base: 0.54, amp1: 42, amp2: 18, f1: 3, f2: 7, fase: 1.7, cor: "#6d8d8d" },
        { base: 0.58, amp1: 28, amp2: 14, f1: 4, f2: 9, fase: 3.1, cor: "#4c6e6b" }
      ];
      for (var c = 0; c < camadas.length; c++) {
        var cam = camadas[c];
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (var x = 0; x <= w; x += 8) {
          var ang = (x / w) * Math.PI * 2;
          var yMont =
            h * cam.base -
            Math.sin(ang * cam.f1 + cam.fase) * cam.amp1 -
            Math.cos(ang * cam.f2 - cam.fase) * cam.amp2;
          ctx.lineTo(x, yMont);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = cam.cor;
        ctx.fill();
      }

      // Nevoa leve no vale inferior
      var nevoa = ctx.createLinearGradient(0, h * 0.52, 0, h * 0.72);
      nevoa.addColorStop(0, "rgba(235, 241, 238, 0)");
      nevoa.addColorStop(0.5, "rgba(235, 241, 238, 0.25)");
      nevoa.addColorStop(1, "rgba(110, 138, 128, 0.3)");
      ctx.fillStyle = nevoa;
      ctx.fillRect(0, h * 0.52, w, h * 0.25);
    } else if (tipo === "estrelas") {
      // Ceu noturno calmo (sem piscar, respeitando conforto visual)
      var gradNoite = ctx.createLinearGradient(0, 0, 0, h);
      gradNoite.addColorStop(0.0, "#0b1420");
      gradNoite.addColorStop(0.42, "#162638");
      gradNoite.addColorStop(0.54, "#1e3245");
      gradNoite.addColorStop(1.0, "#101b24");
      ctx.fillStyle = gradNoite;
      ctx.fillRect(0, 0, w, h);

      // Faixa sutil de Via Lactea
      ctx.save();
      ctx.translate(w * 0.5, h * 0.28);
      ctx.rotate(-0.22);
      var viaGrad = ctx.createLinearGradient(0, -90, 0, 90);
      viaGrad.addColorStop(0, "rgba(160, 195, 230, 0)");
      viaGrad.addColorStop(0.5, "rgba(175, 205, 235, 0.14)");
      viaGrad.addColorStop(1, "rgba(160, 195, 230, 0)");
      ctx.fillStyle = viaGrad;
      ctx.fillRect(-w, -90, w * 2, 180);
      ctx.restore();

      // Estrelas fixas deterministicas
      var seed = 42;
      function rand() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }
      for (var s = 0; s < 520; s++) {
        var sx = rand() * w;
        var sy = rand() * (h * 0.52);
        var sr = 0.8 + rand() * 1.9;
        var op = 0.35 + rand() * 0.6;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(235, 244, 255, " + op.toFixed(2) + ")";
        ctx.fill();
      }

      // Lua suave
      var luaX = w * 0.72;
      var luaY = h * 0.28;
      var haloLua = ctx.createRadialGradient(luaX, luaY, 20, luaX, luaY, 130);
      haloLua.addColorStop(0, "rgba(235, 244, 255, 0.35)");
      haloLua.addColorStop(1, "rgba(235, 244, 255, 0)");
      ctx.fillStyle = haloLua;
      ctx.beginPath();
      ctx.arc(luaX, luaY, 130, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(luaX, luaY, 28, 0, Math.PI * 2);
      ctx.fillStyle = "#eef4fa";
      ctx.fill();

      // Silhueta suave de colinas no horizonte (continua em 360)
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (var nx = 0; nx <= w; nx += 8) {
        var nang = (nx / w) * Math.PI * 2;
        var ny = h * 0.56 - Math.sin(nang * 3 + 0.8) * 26 - Math.cos(nang * 6) * 12;
        ctx.lineTo(nx, ny);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = "#0e1922";
      ctx.fill();
    } else {
      // Grade de Nitidez 360 para calibracao das lentes no Quest 2
      ctx.fillStyle = "#203335";
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(182, 214, 210, 0.28)";
      ctx.lineWidth = 2;

      // Meridianos a cada 15 graus (24 divisoes)
      for (var m = 0; m < 24; m++) {
        var mx = (m / 24) * w;
        ctx.beginPath();
        ctx.moveTo(mx, 0);
        ctx.lineTo(mx, h);
        ctx.stroke();
      }

      // Paralelos a cada 15 graus (12 divisoes)
      for (var p = 1; p < 12; p++) {
        var py = (p / 12) * h;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
        ctx.stroke();
      }

      // Linha do horizonte destacada
      ctx.strokeStyle = "#69b7b2";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();

      // Pontos cardeais legiveis ao redor de todo o 360
      var pontos = [
        { label: "NORTE (Frente)", x: w * 0.75 },
        { label: "LESTE (Direita)", x: w * 0.0 },
        { label: "SUL (Atrás)", x: w * 0.25 },
        { label: "OESTE (Esquerda)", x: w * 0.5 }
      ];
      ctx.font = "600 44px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (var k = 0; k < pontos.length; k++) {
        var pt = pontos[k];
        var posicoesX = pt.x === 0 ? [120, w - 120] : [pt.x];
        for (var q = 0; q < posicoesX.length; q++) {
          ctx.fillStyle = "rgba(18, 32, 34, 0.78)";
          ctx.fillRect(posicoesX[q] - 190, h * 0.42 - 38, 380, 76);
          ctx.strokeStyle = "#69b7b2";
          ctx.lineWidth = 3;
          ctx.strokeRect(posicoesX[q] - 190, h * 0.42 - 38, 380, 76);
          ctx.fillStyle = "#eef7f6";
          ctx.fillText(pt.label, posicoesX[q], h * 0.42);
        }
      }

      ctx.fillStyle = "#b9dad6";
      ctx.font = "600 34px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      ctx.fillText("GRADE DE NITIDEZ 360° • INSTITUTO EVOLUIR VR", w * 0.75, h * 0.30);
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  // =========================================================================
  // 5. MOTOR DE AUDIO ESPACIAL 3D (WEB AUDIO API + HRTF — ESTACAO 5)
  // =========================================================================
  function criarMotorAudioEspacial() {
    var ctx = null;
    var ativos = { tigela: false, sino: false, brisa: false };
    var fontes = { tigela: null, sino: null, brisa: null };

    function garantirContexto() {
      if (!ctx) {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          return null;
        }
        ctx = new AudioCtx();
        audioListenerRef.ctx = ctx;
      }
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      return ctx;
    }

    function criarPanner(x, y, z) {
      var panner = ctx.createPanner();
      panner.panningModel = "HRTF";
      panner.distanceModel = "inverse";
      panner.refDistance = 1.0;
      panner.maxDistance = 16.0;
      panner.rolloffFactor = 1.2;
      if (panner.positionX) {
        panner.positionX.setValueAtTime(x, ctx.currentTime);
        panner.positionY.setValueAtTime(y, ctx.currentTime);
        panner.positionZ.setValueAtTime(z, ctx.currentTime);
      } else if (panner.setPosition) {
        panner.setPosition(x, y, z);
      }
      panner.connect(ctx.destination);
      return panner;
    }

    function atualizarFlagListener() {
      audioListenerRef.ativo = ativos.tigela || ativos.sino || ativos.brisa;
    }

    function iniciarTigela() {
      var panner = criarPanner(-2.2, 1.35, -0.6);
      var masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 0.35);
      masterGain.connect(panner);

      var lfo = ctx.createOscillator();
      var lfoGain = ctx.createGain();
      lfo.frequency.value = 0.18;
      lfoGain.gain.value = 0.03;
      lfo.connect(lfoGain);
      lfoGain.connect(masterGain.gain);
      lfo.start();

      var freqs = [220, 330, 440];
      var pesos = [0.6, 0.25, 0.15];
      var oscs = [];
      for (var i = 0; i < freqs.length; i++) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freqs[i];
        g.gain.value = pesos[i];
        osc.connect(g);
        g.connect(masterGain);
        osc.start();
        oscs.push(osc);
      }

      return {
        parar: function () {
          var agora = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(agora);
          masterGain.gain.setValueAtTime(masterGain.gain.value, agora);
          masterGain.gain.linearRampToValueAtTime(0.0001, agora + 0.25);
          setTimeout(function () {
            for (var j = 0; j < oscs.length; j++) {
              try {
                oscs[j].stop();
              } catch (e) {}
            }
            try {
              lfo.stop();
            } catch (e) {}
            panner.disconnect();
          }, 300);
        }
      };
    }

    function iniciarSino() {
      var panner = criarPanner(2.2, 1.35, -0.6);
      var ativoLocal = true;

      function tocarBadalada() {
        if (!ativoLocal || !ctx) {
          return;
        }
        var agora = ctx.currentTime;
        var freqs = [528, 792];
        var ganhos = [0.11, 0.045];

        for (var i = 0; i < freqs.length; i++) {
          var osc = ctx.createOscillator();
          var g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freqs[i], agora);
          g.gain.setValueAtTime(0.0001, agora);
          g.gain.linearRampToValueAtTime(ganhos[i], agora + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, agora + 2.0);
          osc.connect(g);
          g.connect(panner);
          osc.start(agora);
          osc.stop(agora + 2.1);
        }
      }

      tocarBadalada();
      var intervalo = setInterval(tocarBadalada, 2800);

      return {
        parar: function () {
          ativoLocal = false;
          clearInterval(intervalo);
          setTimeout(function () {
            panner.disconnect();
          }, 300);
        }
      };
    }

    function iniciarBrisa() {
      var panner = criarPanner(0, 1.45, 2.0);
      var masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.4);
      masterGain.connect(panner);

      // Buffer de ruido rosa suave (2 segundos em loop)
      var tamanho = ctx.sampleRate * 2;
      var buffer = ctx.createBuffer(1, tamanho, ctx.sampleRate);
      var dados = buffer.getChannelData(0);
      var b0 = 0;
      var b1 = 0;
      var b2 = 0;
      for (var i = 0; i < tamanho; i++) {
        var branco = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + branco * 0.029;
        b1 = 0.985 * b1 + branco * 0.032;
        b2 = 0.950 * b2 + branco * 0.048;
        dados[i] = (b0 + b1 + b2 + branco * 0.015) * 1.4;
      }

      var source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      var filtro = ctx.createBiquadFilter();
      filtro.type = "lowpass";
      filtro.frequency.value = 540;

      source.connect(filtro);
      filtro.connect(masterGain);
      source.start();

      return {
        parar: function () {
          var agora = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(agora);
          masterGain.gain.setValueAtTime(masterGain.gain.value, agora);
          masterGain.gain.linearRampToValueAtTime(0.0001, agora + 0.25);
          setTimeout(function () {
            try {
              source.stop();
            } catch (e) {}
            panner.disconnect();
          }, 300);
        }
      };
    }

    function alternar(nome) {
      if (!garantirContexto()) {
        return { suportado: false, ativos: ativos };
      }

      if (ativos[nome]) {
        if (fontes[nome]) {
          fontes[nome].parar();
          fontes[nome] = null;
        }
        ativos[nome] = false;
      } else {
        if (nome === "tigela") {
          fontes.tigela = iniciarTigela();
        } else if (nome === "sino") {
          fontes.sino = iniciarSino();
        } else if (nome === "brisa") {
          fontes.brisa = iniciarBrisa();
        }
        ativos[nome] = true;
      }

      atualizarFlagListener();
      return { suportado: true, ativos: ativos };
    }

    function silenciarTudo() {
      ["tigela", "sino", "brisa"].forEach(function (nome) {
        if (fontes[nome]) {
          fontes[nome].parar();
          fontes[nome] = null;
        }
        ativos[nome] = false;
      });
      atualizarFlagListener();
    }

    return {
      alternar: alternar,
      silenciarTudo: silenciarTudo,
      obterAtivos: function () {
        return ativos;
      }
    };
  }

  // =========================================================================
  // 6. CONTROLADOR PRINCIPAL DO SANDBOX (FASES 1 E 2: ESTACOES 1 A 5)
  // =========================================================================
  window.addEventListener("DOMContentLoaded", function () {
    var sceneEl = document.getElementById("cena-sandbox");
    var rigEl = document.getElementById("rig");
    var skyEl = document.getElementById("ceu-ambiente");
    var groundEl = document.getElementById("chao-ambiente");
    var anelChaoEl = document.getElementById("anel-chao-origem");
    var luzAmbienteEl = document.getElementById("luz-ambiente");
    var gazeCursorEl = document.getElementById("cursor-olhar");
    var vrBlinkEl = document.getElementById("vr-blink-sphere");
    var blinkOverlayEl = document.getElementById("blink-overlay");
    var hudEl = document.getElementById("hud");
    var statusEl = document.getElementById("status-aframe");
    var overlayEl = document.getElementById("fade-overlay");
    var fadeTitleEl = document.getElementById("fade-title");
    var fadeTextEl = document.getElementById("fade-text");
    var fadeActionsEl = document.getElementById("fade-actions");

    var estacoes = {
      hub: document.getElementById("estacao-hub"),
      "estacao-1": document.getElementById("estacao-1"),
      "estacao-2": document.getElementById("estacao-2"),
      "estacao-3": document.getElementById("estacao-3"),
      "estacao-4": document.getElementById("estacao-4"),
      "estacao-5": document.getElementById("estacao-5"),
      "estacao-6": document.getElementById("estacao-6")
    };

    var estacaoAtual = "hub";
    var ultimoCliqueMs = 0;
    var contagemOlhar = 0;
    var contagemControles = 0;
    var contagemTeleportes = 0;
    var tempoOlharMs = 1500;
    var emTransicao = false;
    var usarPiscadaSuave = true;
    var pontoLocomocaoAtual = "A";
    var mostrarChao360 = true;
    var panoramaAtual = null;
    var cachePanoramas = {};
    var audioMotor = criarMotorAudioEspacial();
    var ultimoComandoRemotoId = 0;
    var ambienteRemotoAtual = "padrao";
    var hudSyncStatusEl = document.getElementById("hud-sync-status");

    var temasAmbiente = {
      padrao: {
        ceu: "#dce6e2",
        chao: "#c5d3ce",
        luzCor: "#f4f7f6",
        luzIntensidade: 0.78,
        nome: "Ambiente neutro"
      },
      manha: {
        ceu: "#e6f0e8",
        chao: "#cadbd0",
        luzCor: "#fffdf5",
        luzIntensidade: 0.85,
        nome: "Manhã Serena"
      },
      tarde: {
        ceu: "#efe5d6",
        chao: "#d8cbb8",
        luzCor: "#fff2df",
        luzIntensidade: 0.76,
        nome: "Tarde Dourada"
      },
      noite: {
        ceu: "#1f303e",
        chao: "#263947",
        luzCor: "#c8dcef",
        luzIntensidade: 0.58,
        nome: "Noite Calma"
      }
    };

    var presetsEscultura = {
      suave: {
        geometria: "primitive: sphere; radius: 0.34",
        cor: "#3b8c88",
        rotacaoDur: 16000,
        nome: "Suave (Esfera)"
      },
      equilibrio: {
        geometria: "primitive: box; width: 0.52; height: 0.52; depth: 0.52",
        cor: "#5c7fa3",
        rotacaoDur: 14000,
        nome: "Equilíbrio (Cubo)"
      },
      foco: {
        geometria: "primitive: octahedron; radius: 0.40",
        cor: "#b5864c",
        rotacaoDur: 12000,
        nome: "Foco (Octaedro)"
      }
    };

    var pontosLocomocao = {
      A: { pos: "0 0 0", nome: "Ponto A — Centro" },
      B: { pos: "-2.3 0 -1.2", nome: "Ponto B — Jardim Esquerdo" },
      C: { pos: "2.3 0 -1.2", nome: "Ponto C — Mirante Direito" }
    };

    var nomesPanorama = {
      serra: "Amanhecer na Serra 360°",
      estrelas: "Céu Estrelado 360°",
      calibracao: "Grade de Nitidez 360°"
    };

    var coresEsferasMao = ["#2b7a78", "#5c7fa3", "#c28c4b", "#7a6696"];
    var indiceCorMaoEsq = 0;
    var indiceCorMaoDir = 1;

    function podeAcionar() {
      var agora = Date.now();
      if (agora - ultimoCliqueMs < 320) {
        return false;
      }
      ultimoCliqueMs = agora;
      return true;
    }

    function limparPanorama360() {
      panoramaAtual = null;
      var meshSky = skyEl && skyEl.getObject3D("mesh");
      if (meshSky && meshSky.material) {
        meshSky.material.map = null;
        meshSky.material.color.set("#dce6e2");
        meshSky.material.needsUpdate = true;
      }
      groundEl.setAttribute("visible", true);
      anelChaoEl.setAttribute("visible", true);
    }

    function aplicarTemaAmbiente(chave) {
      limparPanorama360();
      var tema = temasAmbiente[chave] || temasAmbiente.padrao;
      skyEl.setAttribute("color", tema.ceu);
      var meshSky = skyEl && skyEl.getObject3D("mesh");
      if (meshSky && meshSky.material) {
        meshSky.material.color.set(tema.ceu);
        meshSky.material.needsUpdate = true;
      }
      groundEl.setAttribute("material", "color", tema.chao);
      luzAmbienteEl.setAttribute("light", "color", tema.luzCor);
      luzAmbienteEl.setAttribute("light", "intensity", tema.luzIntensidade);
      return tema;
    }

    function executarPiscadaConforto(callbackNoMeio) {
      if (!usarPiscadaSuave) {
        callbackNoMeio();
        return;
      }

      if (blinkOverlayEl) {
        blinkOverlayEl.classList.add("ativa");
      }
      if (vrBlinkEl) {
        vrBlinkEl.setAttribute("visible", true);
        vrBlinkEl.setAttribute("material", "opacity", 0.96);
      }

      setTimeout(function () {
        callbackNoMeio();
        setTimeout(function () {
          if (blinkOverlayEl) {
            blinkOverlayEl.classList.remove("ativa");
          }
          if (vrBlinkEl) {
            vrBlinkEl.setAttribute("material", "opacity", 0);
            vrBlinkEl.setAttribute("visible", false);
          }
        }, 120);
      }, 210);
    }

    function atualizarRaycasters() {
      var elementos = [
        sceneEl,
        gazeCursorEl,
        document.getElementById("laser-left"),
        document.getElementById("laser-right")
      ];
      for (var i = 0; i < elementos.length; i++) {
        var el = elementos[i];
        if (el && el.components && el.components.raycaster) {
          el.components.raycaster.refreshObjects();
        }
      }
    }

    function configurarCursorOlhar(ativo) {
      if (!gazeCursorEl) {
        return;
      }
      gazeCursorEl.setAttribute("visible", ativo);
      gazeCursorEl.setAttribute("raycaster", "enabled", ativo);
      gazeCursorEl.setAttribute("cursor", "fuse", ativo);
      gazeCursorEl.setAttribute("cursor", "fuseTimeout", tempoOlharMs);
    }

    function atualizarBotoesEstacao(id) {
      var botoesHud = document.querySelectorAll("[data-nav-estacao]");
      for (var i = 0; i < botoesHud.length; i++) {
        var btn = botoesHud[i];
        if (btn.getAttribute("data-nav-estacao") === id) {
          btn.classList.add("active");
        } else {
          btn.classList.remove("active");
        }
      }

      var consoleMapa = {
        hub: "console-hub",
        "estacao-1": "console-e1",
        "estacao-2": "console-e2",
        "estacao-3": "console-e3",
        "estacao-4": "console-e4",
        "estacao-5": "console-e5",
        "estacao-6": "console-e6"
      };
      Object.keys(consoleMapa).forEach(function (chave) {
        var el = document.getElementById(consoleMapa[chave]);
        if (!el) {
          return;
        }
        var selecionado = chave === id;
        el.setAttribute("placa-texto", {
          corFundo: selecionado ? "#256f6d" : "#ffffff",
          corTexto: selecionado ? "#ffffff" : "#1d2d2c",
          corBorda: selecionado ? "#164947" : "#256f6d"
        });
      });
    }

    function atualizarVisualAudio() {
      var ativos = audioMotor.obterAtivos();
      var lista = [];
      if (ativos.tigela) {
        lista.push("Tigela (Esq.)");
      }
      if (ativos.sino) {
        lista.push("Sino (Dir.)");
      }
      if (ativos.brisa) {
        lista.push("Brisa (Atrás)");
      }

      var mapaFontes = [
        { chave: "tigela", halo: "e5-halo-tigela", placa: "e5-btn-tigela", titulo: "Tigela (Esquerda)" },
        { chave: "sino", halo: "e5-halo-sino", placa: "e5-btn-sino", titulo: "Sino (Direita)" },
        { chave: "brisa", halo: "e5-halo-brisa", placa: "e5-btn-brisa", titulo: "Brisa (Atrás)" }
      ];

      for (var i = 0; i < mapaFontes.length; i++) {
        var item = mapaFontes[i];
        var ligado = !!ativos[item.chave];
        var haloEl = document.getElementById(item.halo);
        var placaEl = document.getElementById(item.placa);

        if (haloEl) {
          haloEl.setAttribute("visible", ligado);
        }
        if (placaEl) {
          placaEl.setAttribute("placa-texto", {
            titulo: item.titulo,
            subtitulo: ligado ? "Tocando agora (toque para parar)" : "Silenciado (toque para ouvir)",
            corFundo: ligado ? "#256f6d" : "#ffffff",
            corTexto: ligado ? "#ffffff" : "#1d2d2c",
            corSubtitulo: ligado ? "#d9eeec" : "#4a615f",
            corBorda: ligado ? "#164947" : "#256f6d"
          });
        }
      }

      var placaStatus = document.getElementById("e5-placa-status");
      if (placaStatus) {
        placaStatus.setAttribute("placa-texto", {
          titulo: "Estação 5 — Áudio Espacial 3D (HRTF)",
          subtitulo:
            lista.length > 0
              ? "Ativos: " + lista.join(" • ") + " — vire a cabeça para sentir a direção"
              : "Use fones e clique/olhe nas fontes ao redor (esquerda, direita e atrás)"
        });
      }
    }

    function mostrarEstacao(id) {
      if (!estacoes[id] || emTransicao) {
        return;
      }
      emTransicao = true;

      // Ao sair de Estacao 5, silencia o audio para evitar surpresas
      if (estacaoAtual === "estacao-5" && id !== "estacao-5") {
        audioMotor.silenciarTudo();
        atualizarVisualAudio();
      }

      // Ao sair de Estacao 3, retorna o rig para a origem (0, 0, 0)
      if (rigEl && id !== "estacao-3") {
        rigEl.setAttribute("position", "0 0 0");
        pontoLocomocaoAtual = "A";
        atualizarVisualLocomocao();
      }

      estacaoAtual = id;

      Object.keys(estacoes).forEach(function (chave) {
        var grupo = estacoes[chave];
        var ativo = chave === id;
        grupo.setAttribute("visible", ativo);
        grupo.setAttribute("position", ativo ? "0 0 0" : "0 -50 0");
      });

      if (id === "estacao-2") {
        configurarCursorOlhar(false);
        aplicarTemaAmbiente("padrao");
      } else {
        configurarCursorOlhar(true);
        if (id === "estacao-4") {
          aplicarPanorama360(panoramaAtual || "serra");
        } else if (id === "estacao-6") {
          aplicarTemaAmbiente(ambienteRemotoAtual || "padrao");
        } else {
          aplicarTemaAmbiente("padrao");
        }
      }

      atualizarBotoesEstacao(id);
      setTimeout(function () {
        atualizarRaycasters();
        emTransicao = false;
      }, 100);
    }

    // --- ESTACAO 1: OLHAR ---
    function atualizarStatusOlhar(mensagem) {
      var placa = document.getElementById("e1-placa-status");
      if (!placa) {
        return;
      }
      var segundos = (tempoOlharMs / 1000).toFixed(1).replace(".", ",");
      placa.setAttribute("placa-texto", {
        titulo: mensagem,
        subtitulo:
          "Ativações pelo olhar: " +
          contagemOlhar +
          "  •  Tempo configurado: " +
          segundos +
          " s"
      });
    }

    function atualizarTempoOlhar(novoTempoMs) {
      tempoOlharMs = novoTempoMs;
      if (gazeCursorEl) {
        gazeCursorEl.setAttribute("cursor", "fuseTimeout", tempoOlharMs);
      }
      var botoesTempo = [
        { id: "e1-tempo-1000", ms: 1000 },
        { id: "e1-tempo-1500", ms: 1500 },
        { id: "e1-tempo-2000", ms: 2000 }
      ];
      for (var i = 0; i < botoesTempo.length; i++) {
        var item = botoesTempo[i];
        var el = document.getElementById(item.id);
        if (!el) {
          continue;
        }
        var ativo = item.ms === tempoOlharMs;
        el.setAttribute("placa-texto", {
          corFundo: ativo ? "#256f6d" : "#ffffff",
          corTexto: ativo ? "#ffffff" : "#1d2d2c",
          corSubtitulo: ativo ? "#d9eeec" : "#4a615f",
          corBorda: ativo ? "#164947" : "#7fa5a2"
        });
      }
      atualizarStatusOlhar("Tempo de olhar ajustado");
    }

    // --- ESTACAO 2: CONTROLES E MAOS ---
    function registrarEventoEstacao2(origem, detalhe) {
      contagemControles += 1;
      var placa = document.getElementById("e2-placa-status");
      if (placa) {
        placa.setAttribute("placa-texto", {
          titulo: "Última ação: " + detalhe,
          subtitulo: "Origem: " + origem + "  •  Total de testes: " + contagemControles
        });
      }
    }

    function detectarOrigemClique(evt) {
      var cursorEl = evt && evt.detail && evt.detail.cursorEl;
      if (!cursorEl) {
        return "Mouse / Toque";
      }
      if (cursorEl.id === "laser-left") {
        return "Controle Esquerdo";
      }
      if (cursorEl.id === "laser-right") {
        return "Controle Direito";
      }
      if (cursorEl.id === "cursor-olhar") {
        return "Olhar";
      }
      return "Mouse / Computador";
    }

    function aplicarEscultura(chave, origem) {
      var preset = presetsEscultura[chave];
      var escultura = document.getElementById("e2-escultura");
      if (!preset || !escultura) {
        return;
      }
      escultura.setAttribute("geometry", preset.geometria);
      escultura.setAttribute("material", "color", preset.cor);
      escultura.setAttribute(
        "animation",
        "property: rotation; from: 15 0 0; to: 15 360 0; loop: true; dur: " +
          preset.rotacaoDur +
          "; easing: linear"
      );
      registrarEventoEstacao2(origem, preset.nome);
    }

    function acionarEsferaMao(lado, origem) {
      var idEsfera = lado === "esq" ? "e2-esfera-mao-esq" : "e2-esfera-mao-dir";
      var esfera = document.getElementById(idEsfera);
      if (!esfera) {
        return;
      }
      if (lado === "esq") {
        indiceCorMaoEsq = (indiceCorMaoEsq + 1) % coresEsferasMao.length;
        esfera.setAttribute("material", "color", coresEsferasMao[indiceCorMaoEsq]);
        registrarEventoEstacao2(origem, "Esfera próxima (Esquerda)");
      } else {
        indiceCorMaoDir = (indiceCorMaoDir + 1) % coresEsferasMao.length;
        esfera.setAttribute("material", "color", coresEsferasMao[indiceCorMaoDir]);
        registrarEventoEstacao2(origem, "Esfera próxima (Direita)");
      }
    }

    function verificarPincaNasEsferas(posicaoPinca, nomeMao) {
      if (estacaoAtual !== "estacao-2") {
        return;
      }
      if (!posicaoPinca) {
        registrarEventoEstacao2(nomeMao, "Pinça detectada no ar");
        return;
      }

      var alvos = [
        { id: "e2-esfera-mao-esq", lado: "esq" },
        { id: "e2-esfera-mao-dir", lado: "dir" }
      ];
      var posAlvo = new THREE.Vector3();
      var tocouAlguma = false;

      for (var i = 0; i < alvos.length; i++) {
        var el = document.getElementById(alvos[i].id);
        if (!el || !el.object3D) {
          continue;
        }
        el.object3D.getWorldPosition(posAlvo);
        if (posAlvo.distanceTo(posicaoPinca) <= 0.22) {
          acionarEsferaMao(alvos[i].lado, nomeMao + " (Pinça)");
          tocouAlguma = true;
          break;
        }
      }

      if (!tocouAlguma) {
        registrarEventoEstacao2(nomeMao, "Pinça detectada (aproxime das esferas)");
      }
    }

    // --- ESTACAO 3: LOCOMOCAO CONFORTAVEL (TELEPORTE) ---
    function atualizarVisualLocomocao() {
      var ponto = pontosLocomocao[pontoLocomocaoAtual] || pontosLocomocao.A;
      var placaStatus = document.getElementById("e3-placa-status");
      if (placaStatus) {
        placaStatus.setAttribute("placa-texto", {
          titulo: "Posição atual: " + ponto.nome,
          subtitulo:
            "Transição: " +
            (usarPiscadaSuave ? "Piscada suave" : "Corte direto") +
            "  •  Teleportes: " +
            contagemTeleportes
        });
      }

      var mapaPads = {
        A: { disco: "e3-pad-a", placa: "e3-placa-a" },
        B: { disco: "e3-pad-b", placa: "e3-placa-b" },
        C: { disco: "e3-pad-c", placa: "e3-placa-c" }
      };
      Object.keys(mapaPads).forEach(function (chave) {
        var ativo = chave === pontoLocomocaoAtual;
        var discoEl = document.getElementById(mapaPads[chave].disco);
        var placaEl = document.getElementById(mapaPads[chave].placa);
        if (discoEl) {
          discoEl.setAttribute("material", "color", ativo ? "#256f6d" : "#8fb5b1");
        }
        if (placaEl) {
          placaEl.setAttribute("placa-texto", {
            corFundo: ativo ? "#256f6d" : "#ffffff",
            corTexto: ativo ? "#ffffff" : "#1d2d2c",
            corSubtitulo: ativo ? "#d9eeec" : "#4a615f",
            corBorda: ativo ? "#164947" : "#256f6d"
          });
        }
      });

      var btnTransicao = document.getElementById("e3-btn-transicao");
      if (btnTransicao) {
        btnTransicao.setAttribute("placa-texto", {
          titulo: usarPiscadaSuave ? "Piscada suave: LIGADA" : "Piscada suave: DESLIGADA",
          subtitulo: "Toque para comparar conforto visual"
        });
      }
    }

    function teleportarPara(chave) {
      var destino = pontosLocomocao[chave];
      if (!destino || !rigEl || chave === pontoLocomocaoAtual) {
        return;
      }
      executarPiscadaConforto(function () {
        rigEl.setAttribute("position", destino.pos);
        pontoLocomocaoAtual = chave;
        contagemTeleportes += 1;
        atualizarVisualLocomocao();
      });
    }

    // --- ESTACAO 4: MIDIA 360 ---
    function aplicarPanorama360(tipo) {
      if (!cachePanoramas[tipo]) {
        cachePanoramas[tipo] = gerarPanorama360(tipo);
      }
      panoramaAtual = tipo;
      var meshSky = skyEl && skyEl.getObject3D("mesh");
      if (meshSky && meshSky.material) {
        meshSky.material.color.set("#ffffff");
        meshSky.material.map = cachePanoramas[tipo];
        meshSky.material.needsUpdate = true;
      }

      groundEl.setAttribute("visible", mostrarChao360);
      anelChaoEl.setAttribute("visible", mostrarChao360);

      var placaStatus = document.getElementById("e4-placa-status");
      if (placaStatus) {
        placaStatus.setAttribute("placa-texto", {
          titulo: "Mídia 360°: " + (nomesPanorama[tipo] || tipo),
          subtitulo: "Olhe ao redor (360° completos) para avaliar imersão e nitidez"
        });
      }

      var botoes360 = [
        { id: "e4-btn-serra", tipo: "serra" },
        { id: "e4-btn-estrelas", tipo: "estrelas" },
        { id: "e4-btn-calibracao", tipo: "calibracao" }
      ];
      for (var i = 0; i < botoes360.length; i++) {
        var el = document.getElementById(botoes360[i].id);
        if (!el) {
          continue;
        }
        var ativo = botoes360[i].tipo === tipo;
        el.setAttribute("placa-texto", {
          corFundo: ativo ? "#256f6d" : "#ffffff",
          corTexto: ativo ? "#ffffff" : "#1d2d2c",
          corSubtitulo: ativo ? "#d9eeec" : "#4a615f",
          corBorda: ativo ? "#164947" : "#256f6d"
        });
      }

      var btnChao = document.getElementById("e4-btn-chao");
      if (btnChao) {
        btnChao.setAttribute("placa-texto", {
          titulo: mostrarChao360 ? "Chão de referência: VISÍVEL" : "Chão de referência: OCULTO",
          subtitulo: "Toque para testar com ou sem apoio visual no chão"
        });
      }
    }

    // =========================================================================
    // 7. LIGACAO DOS EVENTOS (HUD + HUB + ESTACOES 1 A 5 + CONSOLE VR)
    // =========================================================================
    var botoesHud = document.querySelectorAll("[data-nav-estacao]");
    for (var i = 0; i < botoesHud.length; i++) {
      botoesHud[i].addEventListener("click", function () {
        mostrarEstacao(this.getAttribute("data-nav-estacao"));
      });
    }

    var links3D = [
      { id: "hub-card-e1", destino: "estacao-1" },
      { id: "hub-card-e2", destino: "estacao-2" },
      { id: "hub-card-e3", destino: "estacao-3" },
      { id: "hub-card-e4", destino: "estacao-4" },
      { id: "hub-card-e5", destino: "estacao-5" },
      { id: "hub-card-e6", destino: "estacao-6" },
      { id: "console-hub", destino: "hub" },
      { id: "console-e1", destino: "estacao-1" },
      { id: "console-e2", destino: "estacao-2" },
      { id: "console-e3", destino: "estacao-3" },
      { id: "console-e4", destino: "estacao-4" },
      { id: "console-e5", destino: "estacao-5" },
      { id: "console-e6", destino: "estacao-6" }
    ];
    for (var k = 0; k < links3D.length; k++) {
      (function (item) {
        var el = document.getElementById(item.id);
        if (!el) {
          return;
        }
        el.addEventListener("click", function () {
          if (!podeAcionar()) {
            return;
          }
          mostrarEstacao(item.destino);
        });
      })(links3D[k]);
    }

    // Estacao 1: ambientes e tempo de olhar
    [
      { id: "e1-alvo-manha", tema: "manha" },
      { id: "e1-alvo-tarde", tema: "tarde" },
      { id: "e1-alvo-noite", tema: "noite" }
    ].forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) {
        el.addEventListener("click", function () {
          if (!podeAcionar()) {
            return;
          }
          contagemOlhar += 1;
          var tema = aplicarTemaAmbiente(item.tema);
          atualizarStatusOlhar("Ambiente ativo: " + tema.nome);
        });
      }
    });

    [
      { id: "e1-tempo-1000", ms: 1000 },
      { id: "e1-tempo-1500", ms: 1500 },
      { id: "e1-tempo-2000", ms: 2000 }
    ].forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) {
        el.addEventListener("click", function () {
          if (!podeAcionar()) {
            return;
          }
          atualizarTempoOlhar(item.ms);
        });
      }
    });

    // Estacao 2: botoes laser/mouse + esferas + hand tracking
    [
      { id: "e2-btn-suave", preset: "suave" },
      { id: "e2-btn-equilibrio", preset: "equilibrio" },
      { id: "e2-btn-foco", preset: "foco" }
    ].forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) {
        el.addEventListener("click", function (evt) {
          if (!podeAcionar()) {
            return;
          }
          aplicarEscultura(item.preset, detectarOrigemClique(evt));
        });
      }
    });

    var esferaEsq = document.getElementById("e2-esfera-mao-esq");
    var esferaDir = document.getElementById("e2-esfera-mao-dir");
    if (esferaEsq) {
      esferaEsq.addEventListener("click", function (evt) {
        if (!podeAcionar()) {
          return;
        }
        acionarEsferaMao("esq", detectarOrigemClique(evt));
      });
    }
    if (esferaDir) {
      esferaDir.addEventListener("click", function (evt) {
        if (!podeAcionar()) {
          return;
        }
        acionarEsferaMao("dir", detectarOrigemClique(evt));
      });
    }

    var handLeft = document.getElementById("hand-left");
    var handRight = document.getElementById("hand-right");
    if (handLeft) {
      handLeft.addEventListener("pinchstarted", function (evt) {
        verificarPincaNasEsferas(evt.detail && evt.detail.position, "Mão Esquerda");
      });
    }
    if (handRight) {
      handRight.addEventListener("pinchstarted", function (evt) {
        verificarPincaNasEsferas(evt.detail && evt.detail.position, "Mão Direita");
      });
    }

    // Estacao 3: pontos de teleporte e modo de piscada
    [
      { id: "e3-pad-a", destino: "A" },
      { id: "e3-placa-a", destino: "A" },
      { id: "e3-pad-b", destino: "B" },
      { id: "e3-placa-b", destino: "B" },
      { id: "e3-pad-c", destino: "C" },
      { id: "e3-placa-c", destino: "C" }
    ].forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) {
        el.addEventListener("click", function () {
          if (!podeAcionar()) {
            return;
          }
          teleportarPara(item.destino);
        });
      }
    });

    var btnTransicao = document.getElementById("e3-btn-transicao");
    if (btnTransicao) {
      btnTransicao.addEventListener("click", function () {
        if (!podeAcionar()) {
          return;
        }
        usarPiscadaSuave = !usarPiscadaSuave;
        atualizarVisualLocomocao();
      });
    }

    // Estacao 4: selecao de panoramas 360 e piso de referencia
    [
      { id: "e4-btn-serra", tipo: "serra" },
      { id: "e4-btn-estrelas", tipo: "estrelas" },
      { id: "e4-btn-calibracao", tipo: "calibracao" }
    ].forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) {
        el.addEventListener("click", function () {
          if (!podeAcionar()) {
            return;
          }
          aplicarPanorama360(item.tipo);
        });
      }
    });

    var btnChao360 = document.getElementById("e4-btn-chao");
    if (btnChao360) {
      btnChao360.addEventListener("click", function () {
        if (!podeAcionar()) {
          return;
        }
        mostrarChao360 = !mostrarChao360;
        aplicarPanorama360(panoramaAtual || "serra");
      });
    }

    // Estacao 5: fontes de audio espacial 3D
    [
      { id: "e5-esfera-tigela", som: "tigela" },
      { id: "e5-btn-tigela", som: "tigela" },
      { id: "e5-esfera-sino", som: "sino" },
      { id: "e5-btn-sino", som: "sino" },
      { id: "e5-esfera-brisa", som: "brisa" },
      { id: "e5-btn-brisa", som: "brisa" }
    ].forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) {
        el.addEventListener("click", function () {
          if (!podeAcionar()) {
            return;
          }
          audioMotor.alternar(item.som);
          atualizarVisualAudio();
        });
      }
    });

    var btnSilenciar = document.getElementById("e5-btn-silenciar");
    if (btnSilenciar) {
      btnSilenciar.addEventListener("click", function () {
        if (!podeAcionar()) {
          return;
        }
        audioMotor.silenciarTudo();
        atualizarVisualAudio();
      });
    }

    // Feedback visual do anel de olhar
    if (gazeCursorEl) {
      gazeCursorEl.addEventListener("fusing", function () {
        gazeCursorEl.setAttribute("material", "color", "#e0a94f");
        gazeCursorEl.setAttribute("scale", "1.35 1.35 1.35");
      });
      gazeCursorEl.addEventListener("mouseleave", function () {
        gazeCursorEl.setAttribute("material", "color", "#1f5f5d");
        gazeCursorEl.setAttribute("scale", "1 1 1");
      });
      gazeCursorEl.addEventListener("click", function () {
        gazeCursorEl.setAttribute("material", "color", "#1f5f5d");
        gazeCursorEl.setAttribute("scale", "1 1 1");
      });
    }

    // --- ESTACAO 6: SINCRONIZACAO REMOTA (PAINEL DO FACILITADOR) ---
    function atualizarStatusSync(tipo, texto) {
      if (hudSyncStatusEl) {
        hudSyncStatusEl.textContent = "Sincronização: " + texto;
        hudSyncStatusEl.style.color = tipo === "erro" ? "#9e2a2b" : "#1f6462";
      }
      var placa = document.getElementById("e6-placa-status");
      if (placa) {
        placa.setAttribute("placa-texto", {
          titulo: "Estação 6 — Sincronização Remota",
          subtitulo: texto,
          corBorda: tipo === "erro" ? "#a34343" : "#256f6d"
        });
      }
    }

    function aplicarRespiracaoRemota(modoResp) {
      var esfera = document.getElementById("e6-esfera-respiracao");
      var placaRitmo = document.getElementById("e6-placa-ritmo");
      if (!esfera) {
        return;
      }
      if (modoResp === "lenta") {
        esfera.setAttribute(
          "animation__resp",
          "property: scale; from: 0.88 0.88 0.88; to: 1.28 1.28 1.28; dir: alternate; loop: true; dur: 5000; easing: easeInOutSine"
        );
        if (placaRitmo) {
          placaRitmo.setAttribute("placa-texto", {
            titulo: "Ritmo visual: Respiração lenta",
            subtitulo: "Inspire enquanto expande • Expire enquanto recolhe"
          });
        }
      } else {
        esfera.removeAttribute("animation__resp");
        esfera.setAttribute("scale", "1 1 1");
        if (placaRitmo) {
          placaRitmo.setAttribute("placa-texto", {
            titulo: "Ritmo visual: Esfera parada",
            subtitulo: "Sem menus complexos — o facilitador comanda tudo"
          });
        }
      }
    }

    function aplicarEstadoRemoto(estado) {
      if (!estado || typeof estado !== "object") {
        return;
      }
      if (estado.comandoId && estado.comandoId === ultimoComandoRemotoId) {
        return;
      }
      if (estado.comandoId) {
        ultimoComandoRemotoId = estado.comandoId;
      }

      if (estado.ambiente) {
        ambienteRemotoAtual = estado.ambiente;
        var coresEsfera = {
          padrao: "#2b7a78",
          manha: "#6ca88c",
          tarde: "#d4a36a",
          noite: "#5282a6"
        };
        var esfera = document.getElementById("e6-esfera-respiracao");
        if (esfera && coresEsfera[estado.ambiente]) {
          esfera.setAttribute("material", "color", coresEsfera[estado.ambiente]);
        }
      }

      if (estado.respiracao) {
        aplicarRespiracaoRemota(estado.respiracao);
      }

      if (estado.mensagem) {
        var placaMsg = document.getElementById("e6-placa-mensagem");
        if (placaMsg) {
          placaMsg.setAttribute("placa-texto", {
            titulo: estado.mensagem,
            subtitulo: estado.atualizadoEm
              ? "Comando do facilitador recebido às " + estado.atualizadoEm
              : "Comando recebido do facilitador"
          });
        }
      }

      if (estado.encerrar === true) {
        encerrarSuavemente();
        return;
      }

      if (estado.encerrar === false && overlayEl.classList.contains("active")) {
        overlayEl.classList.remove("active");
        overlayEl.classList.add("hidden");
      }

      if (estado.cena && estacoes[estado.cena] && estado.cena !== estacaoAtual) {
        mostrarEstacao(estado.cena);
      } else if (estacaoAtual === "estacao-6" && estado.ambiente) {
        aplicarTemaAmbiente(estado.ambiente);
      }
    }

    // Encerramento suave
    function encerrarSuavemente() {
      audioMotor.silenciarTudo();
      atualizarVisualAudio();
      aplicarRespiracaoRemota("pausada");

      if (sceneEl && sceneEl.is && sceneEl.is("vr-mode")) {
        sceneEl.exitVR();
      }
      fadeTitleEl.textContent = "Encerramento suave";
      fadeTextEl.textContent =
        "Teste do Sandbox encerrado. Ao usar os óculos, retire-os com calma e permaneça sentado por 2 minutos antes de se levantar.";
      fadeActionsEl.style.display = "flex";
      overlayEl.classList.remove("hidden");
      overlayEl.classList.add("active");
    }

    var btnEncerrar = document.getElementById("btn-encerrar");
    var btnRetornar = document.getElementById("btn-retornar-cena");
    var consoleEncerrar = document.getElementById("console-encerrar");

    if (btnEncerrar) {
      btnEncerrar.addEventListener("click", encerrarSuavemente);
    }
    if (consoleEncerrar) {
      consoleEncerrar.addEventListener("click", function () {
        if (!podeAcionar()) {
          return;
        }
        encerrarSuavemente();
      });
    }
    if (btnRetornar) {
      btnRetornar.addEventListener("click", function () {
        overlayEl.classList.remove("active");
        overlayEl.classList.add("hidden");
      });
    }

    // Entrada e saida do modo VR
    if (sceneEl) {
      sceneEl.addEventListener("enter-vr", function () {
        hudEl.style.display = "none";
      });
      sceneEl.addEventListener("exit-vr", function () {
        hudEl.style.display = "block";
      });
    }

    // Inicializacao
    window.addEventListener("load", function () {
      if (window.AFRAME && AFRAME.version) {
        statusEl.textContent =
          "A-Frame " + AFRAME.version + " pronto • Sandbox completo (6 estações ativas)";
        statusEl.classList.remove("error");
      } else {
        statusEl.textContent =
          "Não foi possível carregar o A-Frame 1.6.0. Verifique a internet.";
        statusEl.classList.add("error");
      }

      atualizarVisualLocomocao();
      atualizarVisualAudio();

      var hashInicial = (window.location.hash || "").replace("#", "");
      mostrarEstacao(estacoes[hashInicial] ? hashInicial : "hub");

      if (window.EvoluirSync) {
        var cfgSync = window.EvoluirSync.carregarConfig();
        window.EvoluirSync.conectar(cfgSync, {
          onStatus: atualizarStatusSync,
          onEstado: aplicarEstadoRemoto
        });
      }

      setTimeout(function () {
        overlayEl.classList.add("hidden");
      }, 450);
    });
  });
})();
