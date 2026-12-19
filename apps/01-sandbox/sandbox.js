/* global AFRAME, THREE */

(function () {
  "use strict";

  // =========================================================================
  // 1. COMPONENTE: PLACA DE TEXTO 3D DE ALTA LEGIBILIDADE (CANVAS 2D HD)
  // =========================================================================
  AFRAME.registerComponent("placa-texto", {
    schema: {
      titulo: { type: "string", default: "" },
      subtitulo: { type: "string", default: "" },
      corFundo: { type: "string", default: "#fbfdfc" },
      corBorda: { type: "string", default: "#246a68" },
      corTexto: { type: "string", default: "#172726" },
      corSubtitulo: { type: "string", default: "#435957" },
      largura: { type: "number", default: 1.35 },
      altura: { type: "number", default: 0.56 },
      tamanhoTitulo: { type: "number", default: 58 },
      tamanhoSubtitulo: { type: "number", default: 36 },
      faixaTopo: { type: "boolean", default: true }
    },

    init: function () {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 1280;
      this.canvas.height = Math.max(
        320,
        Math.round((this.data.altura / this.data.largura) * 1280)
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
      var margem = 22;
      var raio = 40;

      ctx.clearRect(0, 0, w, h);

      // Sombra suave para profundidade
      ctx.save();
      ctx.shadowColor = "rgba(18, 34, 33, 0.22)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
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
      ctx.restore();

      // Faixa sutil no topo para acabamento visual refinado
      if (d.faixaTopo) {
        ctx.save();
        this.desenharRetanguloArredondado(
          ctx,
          margem,
          margem,
          w - margem * 2,
          h - margem * 2,
          raio
        );
        ctx.clip();
        ctx.fillStyle = d.corBorda;
        ctx.fillRect(margem, margem, w - margem * 2, 18);
        ctx.restore();
      }

      // Borda nitida
      this.desenharRetanguloArredondado(
        ctx,
        margem,
        margem,
        w - margem * 2,
        h - margem * 2,
        raio
      );
      ctx.lineWidth = 8;
      ctx.strokeStyle = d.corBorda;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      var maxTextWidth = w - 120;
      ctx.font =
        "700 " +
        d.tamanhoTitulo +
        "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      var linhasTitulo = this.quebrarLinhas(ctx, d.titulo, maxTextWidth);

      ctx.font =
        "500 " +
        d.tamanhoSubtitulo +
        "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      var linhasSub = this.quebrarLinhas(ctx, d.subtitulo, maxTextWidth);

      var alturaTitulo = linhasTitulo.length * (d.tamanhoTitulo * 1.24);
      var espacoMeio = linhasSub.length > 0 ? 24 : 0;
      var alturaSub = linhasSub.length * (d.tamanhoSubtitulo * 1.32);
      var alturaTotal = alturaTitulo + espacoMeio + alturaSub;
      var y = (h - alturaTotal) / 2 + (d.faixaTopo ? 6 : 0);

      ctx.fillStyle = d.corTexto;
      ctx.font =
        "700 " +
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
        "500 " +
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
  // 2. COMPONENTE: REALCE SUAVE AO APONTAR MOUSE OU LASER DO CONTROLE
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
        document.body.style.cursor = "pointer";
      });
      el.addEventListener("mouseleave", function () {
        el.setAttribute("scale", { x: 1, y: 1, z: 1 });
        document.body.style.cursor = "default";
      });
      el.addEventListener("click", function () {
        el.setAttribute("scale", { x: 1, y: 1, z: 1 });
      });
    }
  });

  // =========================================================================
  // 3. COMPONENTE: PISO PROCEDURAL ORGANICO (PEDRA TRAVERTINO + ANEIS ZEN)
  // =========================================================================
  AFRAME.registerComponent("piso-santuario", {
    init: function () {
      var size = 1024;
      var canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      var ctx = canvas.getContext("2d");
      var cx = size / 2;
      var cy = size / 2;

      // Base pedra clara aconchegante com gradiente radial
      var grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
      grad.addColorStop(0.0, "#e5e1d8");
      grad.addColorStop(0.45, "#d8d5cc");
      grad.addColorStop(0.82, "#c6c8c1");
      grad.addColorStop(1.0, "#aeb7b2");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Textura mineral sutil (deterministica, sem ruido visual exagerado)
      var seed = 101;
      function rand() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }
      for (var i = 0; i < 3200; i++) {
        var x = rand() * size;
        var y = rand() * size;
        var r = 1 + rand() * 3.5;
        var op = 0.025 + rand() * 0.04;
        ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255," + op + ")" : "rgba(65,75,70," + op + ")";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Aneis arquitetonicos sutis de pedra no chao do pavilhao
      var raios = [110, 210, 315, 420, 485];
      for (var k = 0; k < raios.length; k++) {
        ctx.beginPath();
        ctx.arc(cx, cy, raios[k], 0, Math.PI * 2);
        ctx.strokeStyle = k === 1 ? "rgba(37, 111, 109, 0.24)" : "rgba(92, 106, 100, 0.16)";
        ctx.lineWidth = k === 1 ? 5 : 3;
        ctx.stroke();
      }

      // Divisoes radiais sutis (12 setores harmonicos)
      ctx.strokeStyle = "rgba(92, 106, 100, 0.10)";
      ctx.lineWidth = 2;
      for (var a = 0; a < 12; a++) {
        var ang = (a / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 110, cy + Math.sin(ang) * 110);
        ctx.lineTo(cx + Math.cos(ang) * 485, cy + Math.sin(ang) * 485);
        ctx.stroke();
      }

      this.texture = new THREE.CanvasTexture(canvas);
      if (THREE.SRGBColorSpace) {
        this.texture.colorSpace = THREE.SRGBColorSpace;
      }

      var self = this;
      function aplicar() {
        var mesh = self.el.getObject3D("mesh");
        if (mesh && mesh.material) {
          mesh.material.map = self.texture;
          mesh.material.needsUpdate = true;
        }
      }
      if (this.el.getObject3D("mesh")) {
        aplicar();
      } else {
        this.el.addEventListener("object3dset", aplicar);
      }
    }
  });

  // =========================================================================
  // 4. COMPONENTE: SINCRONIZA POSICAO/ROTACAO DA CAMERA COM AUDIO 3D (HRTF)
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
  // 5. GERADOR DE CEUS ATMOSFERICOS E PANORAMAS 360 DE ALTA QUALIDADE
  // =========================================================================
  function desenharMontanhasContinuas(ctx, w, h, camadas) {
    for (var c = 0; c < camadas.length; c++) {
      var cam = camadas[c];
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (var x = 0; x <= w; x += 6) {
        var ang = (x / w) * Math.PI * 2;
        var yMont =
          h * cam.base -
          Math.sin(ang * cam.f1 + cam.fase) * cam.amp1 -
          Math.cos(ang * cam.f2 - cam.fase * 0.7) * cam.amp2 -
          Math.sin(ang * cam.f3 + cam.fase * 1.4) * (cam.amp3 || 0);
        ctx.lineTo(x, yMont);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = cam.cor;
      ctx.fill();
    }
  }

  function desenharNuvensSuaves(ctx, w, h, corBase, opacidade, yCentro) {
    var seed = 77;
    function rand() {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    }
    for (var i = 0; i < 34; i++) {
      var cx = rand() * w;
      var cy = h * (yCentro - 0.14 + rand() * 0.22);
      var rx = 120 + rand() * 260;
      var ry = 22 + rand() * 44;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      var g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      g.addColorStop(0, "rgba(" + corBase + "," + opacidade + ")");
      g.addColorStop(1, "rgba(" + corBase + ",0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function gerarCeuAtmosferico(tema) {
    var w = 1536;
    var h = 768;
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");

    var grad = ctx.createLinearGradient(0, 0, 0, h);
    if (tema === "manha") {
      grad.addColorStop(0.0, "#5e8fb2");
      grad.addColorStop(0.32, "#9ec3d6");
      grad.addColorStop(0.49, "#efe5d1");
      grad.addColorStop(0.62, "#ccd7d0");
      grad.addColorStop(1.0, "#8ea49c");
    } else if (tema === "tarde") {
      grad.addColorStop(0.0, "#4c688c");
      grad.addColorStop(0.28, "#8e88a3");
      grad.addColorStop(0.46, "#e5aa7a");
      grad.addColorStop(0.54, "#f4d3a4");
      grad.addColorStop(1.0, "#756a66");
    } else if (tema === "noite") {
      grad.addColorStop(0.0, "#0b1421");
      grad.addColorStop(0.38, "#16283d");
      grad.addColorStop(0.52, "#243d52");
      grad.addColorStop(1.0, "#101a24");
    } else {
      // Padrao: santuario sereno ao ar livre
      grad.addColorStop(0.0, "#7097ad");
      grad.addColorStop(0.32, "#adc7cf");
      grad.addColorStop(0.50, "#e6ece8");
      grad.addColorStop(0.62, "#cddad4");
      grad.addColorStop(1.0, "#9ab0a7");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (tema === "noite") {
      var seed = 31;
      function randN() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }
      for (var s = 0; s < 260; s++) {
        var sx = randN() * w;
        var sy = randN() * (h * 0.46);
        var sr = 0.7 + randN() * 1.4;
        ctx.fillStyle = "rgba(235, 245, 255, " + (0.3 + randN() * 0.55).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      desenharMontanhasContinuas(ctx, w, h, [
        { base: 0.54, amp1: 28, amp2: 12, f1: 2, f2: 5, fase: 0.4, cor: "#192a38" },
        { base: 0.57, amp1: 18, amp2: 9, f1: 3, f2: 7, fase: 2.0, cor: "#121f2a" }
      ]);
    } else {
      desenharNuvensSuaves(
        ctx,
        w,
        h,
        tema === "tarde" ? "255,222,190" : "255,255,250",
        tema === "tarde" ? 0.24 : 0.22,
        0.34
      );
      desenharMontanhasContinuas(ctx, w, h, [
        {
          base: 0.53,
          amp1: 34,
          amp2: 14,
          f1: 2,
          f2: 5,
          fase: 0.5,
          cor: tema === "tarde" ? "#8b7f8c" : "#9db6ba"
        },
        {
          base: 0.56,
          amp1: 22,
          amp2: 10,
          f1: 3,
          f2: 7,
          fase: 2.2,
          cor: tema === "tarde" ? "#6d666e" : "#7d9c98"
        }
      ]);
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  function gerarPanorama360(tipo) {
    var w = 2560;
    var h = 1280;
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");

    if (tipo === "serra") {
      var grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0.0, "#467096");
      grad.addColorStop(0.26, "#88b2c7");
      grad.addColorStop(0.45, "#e8d2b8");
      grad.addColorStop(0.51, "#f7e2be");
      grad.addColorStop(0.58, "#b7c9c2");
      grad.addColorStop(0.75, "#74928c");
      grad.addColorStop(1.0, "#48635f");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      desenharNuvensSuaves(ctx, w, h, "255,244,226", 0.30, 0.30);

      // Sol nascente com halo suave
      var solX = w * 0.72;
      var solY = h * 0.455;
      var solGrad = ctx.createRadialGradient(solX, solY, 20, solX, solY, 380);
      solGrad.addColorStop(0, "rgba(255, 252, 238, 0.98)");
      solGrad.addColorStop(0.25, "rgba(255, 232, 186, 0.55)");
      solGrad.addColorStop(0.65, "rgba(255, 214, 165, 0.18)");
      solGrad.addColorStop(1, "rgba(255, 214, 165, 0)");
      ctx.fillStyle = solGrad;
      ctx.fillRect(0, 0, w, h);

      // 5 camadas de serras com perspectiva atmosferica
      desenharMontanhasContinuas(ctx, w, h, [
        { base: 0.495, amp1: 86, amp2: 32, amp3: 14, f1: 2, f2: 5, f3: 11, fase: 0.2, cor: "#9eb4be" },
        { base: 0.520, amp1: 68, amp2: 26, amp3: 12, f1: 3, f2: 6, f3: 13, fase: 1.5, cor: "#7c999f" },
        { base: 0.548, amp1: 52, amp2: 22, amp3: 10, f1: 4, f2: 8, f3: 15, fase: 2.8, cor: "#5c7e7e" },
        { base: 0.578, amp1: 36, amp2: 16, amp3: 8, f1: 5, f2: 9, f3: 17, fase: 4.1, cor: "#3f605d" },
        { base: 0.615, amp1: 20, amp2: 10, amp3: 6, f1: 3, f2: 7, f3: 14, fase: 0.9, cor: "#2d4947" }
      ]);

      // Nevoa luminosa entre os vales + reflexo suave de lago abaixo
      var nevoa = ctx.createLinearGradient(0, h * 0.50, 0, h * 0.72);
      nevoa.addColorStop(0, "rgba(247, 238, 224, 0)");
      nevoa.addColorStop(0.45, "rgba(247, 238, 224, 0.28)");
      nevoa.addColorStop(1, "rgba(116, 146, 140, 0.12)");
      ctx.fillStyle = nevoa;
      ctx.fillRect(0, h * 0.50, w, h * 0.24);
    } else if (tipo === "lago") {
      // Lago Sereno ao Entardecer 360
      var gradLago = ctx.createLinearGradient(0, 0, 0, h);
      gradLago.addColorStop(0.0, "#2f4466");
      gradLago.addColorStop(0.24, "#676a8c");
      gradLago.addColorStop(0.40, "#c88679");
      gradLago.addColorStop(0.49, "#f3be87");
      gradLago.addColorStop(0.53, "#d99d79");
      gradLago.addColorStop(0.68, "#5d687d");
      gradLago.addColorStop(1.0, "#263344");
      ctx.fillStyle = gradLago;
      ctx.fillRect(0, 0, w, h);

      desenharNuvensSuaves(ctx, w, h, "255,204,168", 0.34, 0.33);

      // Sol baixo no horizonte + reflexo dourado na agua
      var sx = w * 0.75;
      var sy = h * 0.485;
      var halo = ctx.createRadialGradient(sx, sy, 18, sx, sy, 340);
      halo.addColorStop(0, "rgba(255, 245, 215, 0.96)");
      halo.addColorStop(0.3, "rgba(255, 198, 134, 0.52)");
      halo.addColorStop(1, "rgba(255, 198, 134, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Margens distantes suaves
      desenharMontanhasContinuas(ctx, w, h, [
        { base: 0.515, amp1: 42, amp2: 18, amp3: 8, f1: 2, f2: 5, f3: 10, fase: 1.1, cor: "#5c576b" },
        { base: 0.532, amp1: 24, amp2: 12, amp3: 5, f1: 3, f2: 7, f3: 13, fase: 2.9, cor: "#3c3d4f" }
      ]);

      // Espelho d'agua com reflexos horizontais calmos abaixo do horizonte
      var aguaGrad = ctx.createLinearGradient(0, h * 0.53, 0, h);
      aguaGrad.addColorStop(0, "rgba(243, 190, 135, 0.42)");
      aguaGrad.addColorStop(0.28, "rgba(116, 112, 136, 0.55)");
      aguaGrad.addColorStop(1, "rgba(28, 39, 54, 0.88)");
      ctx.fillStyle = aguaGrad;
      ctx.fillRect(0, h * 0.53, w, h * 0.47);

      // Brilho vertical difuso do sol refletido no lago
      for (var r = 0; r < 45; r++) {
        var ry = h * 0.54 + r * 9;
        var larguraReflexo = 190 - r * 3.2;
        if (larguraReflexo > 14) {
          ctx.fillStyle = "rgba(255, 224, 174, " + Math.max(0.03, 0.34 - r * 0.007).toFixed(2) + ")";
          ctx.fillRect(sx - larguraReflexo / 2, ry, larguraReflexo, 3);
        }
      }
    } else if (tipo === "estrelas") {
      var gradNoite = ctx.createLinearGradient(0, 0, 0, h);
      gradNoite.addColorStop(0.0, "#070e18");
      gradNoite.addColorStop(0.32, "#101f33");
      gradNoite.addColorStop(0.49, "#1c364b");
      gradNoite.addColorStop(0.56, "#142636");
      gradNoite.addColorStop(1.0, "#091119");
      ctx.fillStyle = gradNoite;
      ctx.fillRect(0, 0, w, h);

      // Faixa suave da Via Lactea
      ctx.save();
      ctx.translate(w * 0.5, h * 0.26);
      ctx.rotate(-0.2);
      var viaGrad = ctx.createLinearGradient(0, -130, 0, 130);
      viaGrad.addColorStop(0, "rgba(155, 198, 238, 0)");
      viaGrad.addColorStop(0.5, "rgba(176, 212, 245, 0.16)");
      viaGrad.addColorStop(1, "rgba(155, 198, 238, 0)");
      ctx.fillStyle = viaGrad;
      ctx.fillRect(-w, -130, w * 2, 260);
      ctx.restore();

      // Estrelas fixas com variacao natural de tom (sem piscar)
      var seed = 42;
      function randE() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }
      var tonsEstrela = ["235,244,255", "255,244,220", "204,228,255"];
      for (var s = 0; s < 850; s++) {
        var ex = randE() * w;
        var ey = randE() * (h * 0.51);
        var er = 0.8 + randE() * 2.1;
        var op = 0.35 + randE() * 0.62;
        var tom = tonsEstrela[Math.floor(randE() * tonsEstrela.length)];
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(" + tom + "," + op.toFixed(2) + ")";
        ctx.fill();
      }

      // Lua cheia suave
      var luaX = w * 0.72;
      var luaY = h * 0.27;
      var haloLua = ctx.createRadialGradient(luaX, luaY, 24, luaX, luaY, 175);
      haloLua.addColorStop(0, "rgba(235, 246, 255, 0.40)");
      haloLua.addColorStop(0.5, "rgba(195, 224, 248, 0.12)");
      haloLua.addColorStop(1, "rgba(195, 224, 248, 0)");
      ctx.fillStyle = haloLua;
      ctx.beginPath();
      ctx.arc(luaX, luaY, 175, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(luaX, luaY, 34, 0, Math.PI * 2);
      ctx.fillStyle = "#f2f7fc";
      ctx.fill();

      desenharMontanhasContinuas(ctx, w, h, [
        { base: 0.535, amp1: 42, amp2: 18, amp3: 8, f1: 2, f2: 5, f3: 11, fase: 0.8, cor: "#11202d" },
        { base: 0.565, amp1: 26, amp2: 12, amp3: 6, f1: 3, f2: 7, f3: 15, fase: 2.3, cor: "#0b141d" }
      ]);
    } else {
      // Grade de Nitidez 360 HD
      ctx.fillStyle = "#1b2d30";
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(182, 218, 214, 0.28)";
      ctx.lineWidth = 2;

      for (var m = 0; m < 24; m++) {
        var mx = (m / 24) * w;
        ctx.beginPath();
        ctx.moveTo(mx, 0);
        ctx.lineTo(mx, h);
        ctx.stroke();
      }
      for (var p = 1; p < 12; p++) {
        var py = (p / 12) * h;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
        ctx.stroke();
      }

      ctx.strokeStyle = "#6cc2bc";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();

      var pontos = [
        { label: "NORTE (Frente)", x: w * 0.75 },
        { label: "LESTE (Direita)", x: w * 0.0 },
        { label: "SUL (Atrás)", x: w * 0.25 },
        { label: "OESTE (Esquerda)", x: w * 0.5 }
      ];
      ctx.font = "700 58px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (var k = 0; k < pontos.length; k++) {
        var pt = pontos[k];
        var posicoesX = pt.x === 0 ? [180, w - 180] : [pt.x];
        for (var q = 0; q < posicoesX.length; q++) {
          ctx.fillStyle = "rgba(15, 29, 31, 0.85)";
          ctx.fillRect(posicoesX[q] - 250, h * 0.42 - 50, 500, 100);
          ctx.strokeStyle = "#6cc2bc";
          ctx.lineWidth = 4;
          ctx.strokeRect(posicoesX[q] - 250, h * 0.42 - 50, 500, 100);
          ctx.fillStyle = "#f2faf9";
          ctx.fillText(pt.label, posicoesX[q], h * 0.42);
        }
      }

      ctx.fillStyle = "#c8e5e2";
      ctx.font = "700 44px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      ctx.fillText("GRADE DE NITIDEZ 360° • INSTITUTO EVOLUIR VR", w * 0.75, h * 0.29);
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  // =========================================================================
  // 6. MOTOR DE AUDIO ESPACIAL 3D (WEB AUDIO API + HRTF — ESTACAO 5)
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
      var panner = criarPanner(-2.4, 1.35, -0.6);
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
      var panner = criarPanner(2.4, 1.35, -0.6);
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
      var panner = criarPanner(0, 1.45, 2.2);
      var masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.4);
      masterGain.connect(panner);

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
  // 7. CONTROLADOR PRINCIPAL DO SANDBOX (VISUAL REFINADO + D-007)
  // =========================================================================
  window.addEventListener("DOMContentLoaded", function () {
    var sceneEl = document.getElementById("cena-sandbox");
    var rigEl = document.getElementById("rig");
    var skyEl = document.getElementById("ceu-ambiente");
    var pavilhaoEl = document.getElementById("arquitetura-pavilhao");
    var groundEl = document.getElementById("chao-ambiente");
    var luzAmbienteEl = document.getElementById("luz-ambiente");
    var gazeCursorEl = document.getElementById("cursor-olhar");
    var vrBlinkEl = document.getElementById("vr-blink-sphere");
    var blinkOverlayEl = document.getElementById("blink-overlay");
    var hudEl = document.getElementById("hud");
    var btnMostrarHudEl = document.getElementById("btn-mostrar-hud");
    var btnOcultarHudEl = document.getElementById("btn-ocultar-hud");
    var statusEl = document.getElementById("status-aframe");
    var hudSyncStatusEl = document.getElementById("hud-sync-status");
    var overlayEl = document.getElementById("fade-overlay");
    var fadeTitleEl = document.getElementById("fade-title");
    var fadeTextEl = document.getElementById("fade-text");
    var fadeActionsEl = document.getElementById("fade-actions");

    var consoleExpandidoEl = document.getElementById("console-expandido");
    var consoleMinimizadoEl = document.getElementById("console-minimizado");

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
    var contagemEstacao1 = 0;
    var contagemControles = 0;
    var contagemTeleportes = 0;
    var tempoOlharMs = 1500;
    // D-007: selecao pelo olhar desativada por padrao; so ativa se o usuario ligar na Estacao 1
    var modoOlharOpcionalAtivo = false;
    var emTransicao = false;
    var usarPiscadaSuave = true;
    var pontoLocomocaoAtual = "A";
    var mostrarPavilhao360 = false;
    var panoramaAtual = null;
    var cacheCeus = {};
    var cachePanoramas = {};
    var audioMotor = criarMotorAudioEspacial();
    var ultimoComandoRemotoId = 0;
    var ambienteRemotoAtual = "padrao";
    var hudOculto = false;
    var consoleVrOculto = false;

    var temasAmbiente = {
      padrao: {
        luzCor: "#f8f7f2",
        luzIntensidade: 0.84,
        nome: "Santuário Neutro"
      },
      manha: {
        luzCor: "#fffdf5",
        luzIntensidade: 0.90,
        nome: "Manhã Serena"
      },
      tarde: {
        luzCor: "#ffe8cc",
        luzIntensidade: 0.78,
        nome: "Tarde Dourada"
      },
      noite: {
        luzCor: "#bed6ef",
        luzIntensidade: 0.56,
        nome: "Noite Calma"
      }
    };

    var presetsEscultura = {
      suave: {
        geometria: "primitive: sphere; radius: 0.36",
        cor: "#358985",
        rotacaoDur: 16000,
        nome: "Suave (Esfera)"
      },
      equilibrio: {
        geometria: "primitive: box; width: 0.54; height: 0.54; depth: 0.54",
        cor: "#5078a1",
        rotacaoDur: 14000,
        nome: "Equilíbrio (Cubo)"
      },
      foco: {
        geometria: "primitive: octahedron; radius: 0.42",
        cor: "#c48e4c",
        rotacaoDur: 12000,
        nome: "Foco (Octaedro)"
      }
    };

    var pontosLocomocao = {
      A: { pos: "0 0 0", nome: "Ponto A — Centro" },
      B: { pos: "-2.5 0 -1.3", nome: "Ponto B — Jardim" },
      C: { pos: "2.5 0 -1.3", nome: "Ponto C — Mirante" }
    };

    var nomesPanorama = {
      serra: "Amanhecer na Serra 360°",
      lago: "Lago ao Entardecer 360°",
      estrelas: "Céu Estrelado 360°",
      calibracao: "Grade de Nitidez 360°"
    };

    var coresEsferasMao = ["#2b7a78", "#5078a1", "#c48e4c", "#7c6599"];
    var indiceCorMaoEsq = 0;
    var indiceCorMaoDir = 1;

    function podeAcionar() {
      var agora = Date.now();
      if (agora - ultimoCliqueMs < 280) {
        return false;
      }
      ultimoCliqueMs = agora;
      return true;
    }

    // --- TELA LIVRE (OCULTAR / MOSTRAR HUD 2D E CONSOLE 3D) ---
    function definirHudOculto(oculto) {
      hudOculto = !!oculto;
      if (hudEl) {
        hudEl.classList.toggle("oculto", hudOculto);
      }
      if (btnMostrarHudEl) {
        btnMostrarHudEl.classList.toggle("visivel", hudOculto);
      }
    }

    function definirConsoleVrOculto(oculto) {
      consoleVrOculto = !!oculto;
      if (consoleExpandidoEl) {
        consoleExpandidoEl.setAttribute("visible", !consoleVrOculto);
        consoleExpandidoEl.setAttribute("position", consoleVrOculto ? "0 -50 0" : "0 0 0");
      }
      if (consoleMinimizadoEl) {
        consoleMinimizadoEl.setAttribute("visible", consoleVrOculto);
        consoleMinimizadoEl.setAttribute("position", consoleVrOculto ? "0 -0.14 0" : "0 -50 0");
      }
      setTimeout(atualizarRaycasters, 60);
    }

    // --- CEU ATMOSFERICO E PAVILHAO ---
    function aplicarTexturaCeu(texture) {
      var meshSky = skyEl && skyEl.getObject3D("mesh");
      if (meshSky && meshSky.material) {
        meshSky.material.color.set("#ffffff");
        meshSky.material.map = texture;
        meshSky.material.needsUpdate = true;
      }
    }

    function aplicarTemaAmbiente(chave) {
      panoramaAtual = null;
      var nomeTema = temasAmbiente[chave] ? chave : "padrao";
      var tema = temasAmbiente[nomeTema];

      if (!cacheCeus[nomeTema]) {
        cacheCeus[nomeTema] = gerarCeuAtmosferico(nomeTema);
      }
      aplicarTexturaCeu(cacheCeus[nomeTema]);

      if (pavilhaoEl) {
        pavilhaoEl.setAttribute("visible", true);
      }
      if (groundEl) {
        groundEl.setAttribute("visible", true);
      }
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
        btn.classList.toggle("active", btn.getAttribute("data-nav-estacao") === id);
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
          corFundo: selecionado ? "#246a68" : "#fbfdfc",
          corTexto: selecionado ? "#ffffff" : "#172726",
          corBorda: selecionado ? "#154745" : "#246a68"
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
        { chave: "tigela", halo: "e5-halo-tigela", placa: "e5-btn-tigela", titulo: "Tigela (Esq.)" },
        { chave: "sino", halo: "e5-halo-sino", placa: "e5-btn-sino", titulo: "Sino (Dir.)" },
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
            subtitulo: ligado ? "Tocando agora" : "Clique para ouvir",
            corFundo: ligado ? "#246a68" : "#fbfdfc",
            corTexto: ligado ? "#ffffff" : "#172726",
            corSubtitulo: ligado ? "#d9eeec" : "#435957",
            corBorda: ligado ? "#154745" : "#246a68"
          });
        }
      }

      var placaStatus = document.getElementById("e5-placa-status");
      if (placaStatus) {
        placaStatus.setAttribute("placa-texto", {
          titulo: "Estação 5 — Áudio Espacial 3D",
          subtitulo:
            lista.length > 0
              ? "Ativos: " + lista.join(" • ") + " — gire para sentir a direção"
              : "Use fones e clique nas fontes ao redor (esquerda, direita e atrás)"
        });
      }
    }

    function mostrarEstacao(id) {
      if (!estacoes[id] || emTransicao) {
        return;
      }
      emTransicao = true;

      if (estacaoAtual === "estacao-5" && id !== "estacao-5") {
        audioMotor.silenciarTudo();
        atualizarVisualAudio();
      }

      if (rigEl && id !== "estacao-3") {
        rigEl.setAttribute("position", "0 0 0");
        pontoLocomocaoAtual = "A";
        atualizarVisualLocomocao();
      }

      // Ao sair da Estacao 1, garante o modo olhar opcional desligado (D-007)
      if (estacaoAtual === "estacao-1" && id !== "estacao-1" && modoOlharOpcionalAtivo) {
        modoOlharOpcionalAtivo = false;
        atualizarBotaoModoOlhar();
      }

      estacaoAtual = id;

      Object.keys(estacoes).forEach(function (chave) {
        var grupo = estacoes[chave];
        var ativo = chave === id;
        grupo.setAttribute("visible", ativo);
        grupo.setAttribute("position", ativo ? "0 0 0" : "0 -50 0");
      });

      // D-007: cursor pelo olhar SO liga se o usuario ativou manualmente dentro da Estacao 1
      configurarCursorOlhar(id === "estacao-1" && modoOlharOpcionalAtivo);

      if (id === "estacao-4") {
        aplicarPanorama360(panoramaAtual || "serra");
      } else if (id === "estacao-6") {
        aplicarTemaAmbiente(ambienteRemotoAtual || "padrao");
      } else {
        aplicarTemaAmbiente("padrao");
      }

      atualizarBotoesEstacao(id);
      setTimeout(function () {
        atualizarRaycasters();
        emTransicao = false;
      }, 100);
    }

    // --- ESTACAO 1: CLIQUE (PADRAO) VS OLHAR (OPCIONAL) ---
    function atualizarStatusEstacao1(mensagem) {
      var placa = document.getElementById("e1-placa-status");
      if (!placa) {
        return;
      }
      var modoTexto = modoOlharOpcionalAtivo
        ? "Olhar automático LIGADO (" + (tempoOlharMs / 1000).toFixed(1).replace(".", ",") + " s)"
        : "Seleção por clique / controle (padrão seguro)";
      placa.setAttribute("placa-texto", {
        titulo: mensagem,
        subtitulo: modoTexto + "  •  Trocas: " + contagemEstacao1
      });
    }

    function atualizarBotaoModoOlhar() {
      var btnModo = document.getElementById("e1-btn-modo-olhar");
      if (btnModo) {
        btnModo.setAttribute("placa-texto", {
          titulo: modoOlharOpcionalAtivo ? "Olhar automático: LIGADO" : "Olhar automático: DESLIGADO",
          subtitulo: modoOlharOpcionalAtivo
            ? "Clique para voltar ao modo seguro"
            : "Clique só se quiser testar olhar",
          corFundo: modoOlharOpcionalAtivo ? "#b87a2c" : "#fbfdfc",
          corTexto: modoOlharOpcionalAtivo ? "#ffffff" : "#172726",
          corSubtitulo: modoOlharOpcionalAtivo ? "#fff3df" : "#435957",
          corBorda: modoOlharOpcionalAtivo ? "#8a5718" : "#246a68"
        });
      }
      configurarCursorOlhar(estacaoAtual === "estacao-1" && modoOlharOpcionalAtivo);
    }

    // --- ESTACAO 2: CONTROLES E MAOS ---
    function registrarEventoEstacao2(origem, detalhe) {
      contagemControles += 1;
      var placa = document.getElementById("e2-placa-status");
      if (placa) {
        placa.setAttribute("placa-texto", {
          titulo: "Última ação: " + detalhe,
          subtitulo: "Origem: " + origem + "  •  Total: " + contagemControles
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
        registrarEventoEstacao2(nomeMao, "Pinça detectada");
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
        registrarEventoEstacao2(nomeMao, "Pinça no ar (aproxime das esferas)");
      }
    }

    // --- ESTACAO 3: LOCOMOCAO CONFORTAVEL (TELEPORTE) ---
    function atualizarVisualLocomocao() {
      var ponto = pontosLocomocao[pontoLocomocaoAtual] || pontosLocomocao.A;
      var placaStatus = document.getElementById("e3-placa-status");
      if (placaStatus) {
        placaStatus.setAttribute("placa-texto", {
          titulo: "Posição: " + ponto.nome,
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
          discoEl.setAttribute("material", "color", ativo ? "#246a68" : "#98b8b3");
        }
        if (placaEl) {
          placaEl.setAttribute("placa-texto", {
            corFundo: ativo ? "#246a68" : "#fbfdfc",
            corTexto: ativo ? "#ffffff" : "#172726",
            corSubtitulo: ativo ? "#d9eeec" : "#435957",
            corBorda: ativo ? "#154745" : "#246a68"
          });
        }
      });

      var btnTransicao = document.getElementById("e3-btn-transicao");
      if (btnTransicao) {
        btnTransicao.setAttribute("placa-texto", {
          titulo: usarPiscadaSuave ? "Piscada suave: LIGADA" : "Piscada suave: DESLIGADA",
          subtitulo: "Clique para comparar conforto"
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

    // --- ESTACAO 4: MIDIA 360 HD ---
    function aplicarPanorama360(tipo) {
      if (!cachePanoramas[tipo]) {
        cachePanoramas[tipo] = gerarPanorama360(tipo);
      }
      panoramaAtual = tipo;
      aplicarTexturaCeu(cachePanoramas[tipo]);

      if (pavilhaoEl) {
        pavilhaoEl.setAttribute("visible", mostrarPavilhao360);
      }
      if (groundEl) {
        groundEl.setAttribute("visible", mostrarPavilhao360);
      }

      var placaStatus = document.getElementById("e4-placa-status");
      if (placaStatus) {
        placaStatus.setAttribute("placa-texto", {
          titulo: nomesPanorama[tipo] || tipo,
          subtitulo: "Arraste ou gire para explorar em 360° • Use 'Ocultar menu' para tela livre"
        });
      }

      var botoes360 = [
        { id: "e4-btn-serra", tipo: "serra" },
        { id: "e4-btn-lago", tipo: "lago" },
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
          corFundo: ativo ? "#246a68" : "#fbfdfc",
          corTexto: ativo ? "#ffffff" : "#172726",
          corSubtitulo: ativo ? "#d9eeec" : "#435957",
          corBorda: ativo ? "#154745" : "#246a68"
        });
      }

      var btnChao = document.getElementById("e4-btn-chao");
      if (btnChao) {
        btnChao.setAttribute("placa-texto", {
          titulo: mostrarPavilhao360 ? "Pavilhão: VISÍVEL" : "Pavilhão: OCULTO (360° livre)",
          subtitulo: "Clique para alternar referência"
        });
      }
    }

    // --- ESTACAO 6: SINCRONIZACAO REMOTA ---
    function atualizarStatusSync(tipo, texto) {
      if (hudSyncStatusEl) {
        hudSyncStatusEl.textContent = "Sincronização: " + texto;
        hudSyncStatusEl.style.color = tipo === "erro" ? "#9e2a2b" : "#1c625f";
      }
      var placa = document.getElementById("e6-placa-status");
      if (placa) {
        placa.setAttribute("placa-texto", {
          titulo: "Estação 6 — Sincronização Remota",
          subtitulo: texto,
          corBorda: tipo === "erro" ? "#a34343" : "#246a68"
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
            subtitulo: "Inspire ao expandir • Expire ao recolher"
          });
        }
      } else {
        esfera.removeAttribute("animation__resp");
        esfera.setAttribute("scale", "1 1 1");
        if (placaRitmo) {
          placaRitmo.setAttribute("placa-texto", {
            titulo: "Ritmo visual: Esfera parada",
            subtitulo: "O facilitador comanda tudo pelo painel"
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
          manha: "#65a387",
          tarde: "#d49a5f",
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
              ? "Facilitador • " + estado.atualizadoEm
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

    // =========================================================================
    // 8. LIGACAO DOS EVENTOS
    // =========================================================================
    if (btnOcultarHudEl) {
      btnOcultarHudEl.addEventListener("click", function () {
        definirHudOculto(true);
      });
    }
    if (btnMostrarHudEl) {
      btnMostrarHudEl.addEventListener("click", function () {
        definirHudOculto(false);
      });
    }
    window.addEventListener("keydown", function (evt) {
      if (evt.target && (evt.target.tagName === "INPUT" || evt.target.tagName === "TEXTAREA")) {
        return;
      }
      if (evt.key === "h" || evt.key === "H") {
        definirHudOculto(!hudOculto);
      }
    });

    var btnOcultarConsole = document.getElementById("console-ocultar");
    var btnMostrarConsole = document.getElementById("console-mostrar");
    if (btnOcultarConsole) {
      btnOcultarConsole.addEventListener("click", function () {
        if (!podeAcionar()) {
          return;
        }
        definirConsoleVrOculto(true);
      });
    }
    if (btnMostrarConsole) {
      btnMostrarConsole.addEventListener("click", function () {
        if (!podeAcionar()) {
          return;
        }
        definirConsoleVrOculto(false);
      });
    }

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

    // Estacao 1: ambientes e botao opcional do olhar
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
          contagemEstacao1 += 1;
          var tema = aplicarTemaAmbiente(item.tema);
          atualizarStatusEstacao1("Ambiente ativo: " + tema.nome);
        });
      }
    });

    var btnModoOlhar = document.getElementById("e1-btn-modo-olhar");
    if (btnModoOlhar) {
      btnModoOlhar.addEventListener("click", function () {
        if (!podeAcionar()) {
          return;
        }
        modoOlharOpcionalAtivo = !modoOlharOpcionalAtivo;
        atualizarBotaoModoOlhar();
        atualizarStatusEstacao1(
          modoOlharOpcionalAtivo
            ? "Teste pelo olhar ativado"
            : "Seleção por clique / controle ativa"
        );
      });
    }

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

    // Estacao 4: selecao de panoramas 360 e pavilhao de referencia
    [
      { id: "e4-btn-serra", tipo: "serra" },
      { id: "e4-btn-lago", tipo: "lago" },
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
        mostrarPavilhao360 = !mostrarPavilhao360;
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

    // Feedback visual do anel de olhar (so aparece se o usuario ligar o teste na Estacao 1)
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

    if (sceneEl) {
      sceneEl.addEventListener("enter-vr", function () {
        hudEl.style.display = "none";
        if (btnMostrarHudEl) {
          btnMostrarHudEl.style.display = "none";
        }
      });
      sceneEl.addEventListener("exit-vr", function () {
        hudEl.style.display = "block";
        if (btnMostrarHudEl) {
          btnMostrarHudEl.style.display = "";
        }
      });
    }

    // Inicializacao
    window.addEventListener("load", function () {
      if (window.AFRAME && AFRAME.version) {
        statusEl.textContent =
          "A-Frame " + AFRAME.version + " pronto • Interação segura por clique / controle";
        statusEl.classList.remove("error");
      } else {
        statusEl.textContent =
          "Não foi possível carregar o A-Frame 1.6.0. Verifique a internet.";
        statusEl.classList.add("error");
      }

      atualizarBotaoModoOlhar();
      atualizarVisualLocomocao();
      atualizarVisualAudio();
      definirConsoleVrOculto(false);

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
