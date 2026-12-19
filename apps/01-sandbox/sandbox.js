/* global AFRAME, THREE */

(function () {
  "use strict";

  // Componente de placa 3D desenhada em Canvas 2D:
  // garante acentos em portugues nitidos no Quest 2 sem baixar fontes externas.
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
      ctx.font = "600 " + d.tamanhoTitulo + "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      var linhasTitulo = this.quebrarLinhas(ctx, d.titulo, maxTextWidth);

      ctx.font = "400 " + d.tamanhoSubtitulo + "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      var linhasSub = this.quebrarLinhas(ctx, d.subtitulo, maxTextWidth);

      var alturaTitulo = linhasTitulo.length * (d.tamanhoTitulo * 1.24);
      var espacoMeio = linhasSub.length > 0 ? 18 : 0;
      var alturaSub = linhasSub.length * (d.tamanhoSubtitulo * 1.32);
      var alturaTotal = alturaTitulo + espacoMeio + alturaSub;
      var y = (h - alturaTotal) / 2;

      ctx.fillStyle = d.corTexto;
      ctx.font = "600 " + d.tamanhoTitulo + "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      for (var i = 0; i < linhasTitulo.length; i++) {
        y += (d.tamanhoTitulo * 1.24) / 2;
        ctx.fillText(linhasTitulo[i], w / 2, y);
        y += (d.tamanhoTitulo * 1.24) / 2;
      }

      y += espacoMeio;

      ctx.fillStyle = d.corSubtitulo;
      ctx.font = "400 " + d.tamanhoSubtitulo + "px -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
      for (var j = 0; j < linhasSub.length; j++) {
        y += (d.tamanhoSubtitulo * 1.32) / 2;
        ctx.fillText(linhasSub[j], w / 2, y);
        y += (d.tamanhoSubtitulo * 1.32) / 2;
      }

      this.texture.needsUpdate = true;
    }
  });

  // Realce visual sutil ao passar olhar, mouse ou laser sobre um alvo interativo.
  AFRAME.registerComponent("realce-suave", {
    schema: {
      escala: { type: "number", default: 1.05 }
    },
    init: function () {
      var el = this.el;
      var s = this.data.escala;
      this.escalaBase = el.getAttribute("scale") || { x: 1, y: 1, z: 1 };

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

  // Controlador principal do Sandbox (Fase 1)
  window.addEventListener("DOMContentLoaded", function () {
    var sceneEl = document.getElementById("cena-sandbox");
    var skyEl = document.getElementById("ceu-ambiente");
    var groundEl = document.getElementById("chao-ambiente");
    var luzAmbienteEl = document.getElementById("luz-ambiente");
    var gazeCursorEl = document.getElementById("cursor-olhar");
    var hudEl = document.getElementById("hud");
    var statusEl = document.getElementById("status-aframe");
    var overlayEl = document.getElementById("fade-overlay");
    var fadeTitleEl = document.getElementById("fade-title");
    var fadeTextEl = document.getElementById("fade-text");
    var fadeActionsEl = document.getElementById("fade-actions");

    var estacoes = {
      hub: document.getElementById("estacao-hub"),
      "estacao-1": document.getElementById("estacao-1"),
      "estacao-2": document.getElementById("estacao-2")
    };

    var estacaoAtual = "hub";
    var ultimoCliqueMs = 0;
    var contagemOlhar = 0;
    var contagemControles = 0;
    var tempoOlharMs = 1500;
    var emTransicao = false;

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

    function aplicarTemaAmbiente(chave) {
      var tema = temasAmbiente[chave] || temasAmbiente.padrao;
      skyEl.setAttribute("color", tema.ceu);
      groundEl.setAttribute("material", "color", tema.chao);
      luzAmbienteEl.setAttribute("light", "color", tema.luzCor);
      luzAmbienteEl.setAttribute("light", "intensity", tema.luzIntensidade);
      return tema;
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
        "estacao-2": "console-e2"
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

    function mostrarEstacao(id) {
      if (!estacoes[id] || emTransicao) {
        return;
      }
      emTransicao = true;
      estacaoAtual = id;

      Object.keys(estacoes).forEach(function (chave) {
        var grupo = estacoes[chave];
        var ativo = chave === id;
        grupo.setAttribute("visible", ativo);
        grupo.setAttribute("position", ativo ? "0 0 0" : "0 -50 0");
      });

      // Na Estacao 2 desativamos o cursor pelo olhar para testar controles/maos sem interferencia
      if (id === "estacao-2") {
        configurarCursorOlhar(false);
        aplicarTemaAmbiente("padrao");
      } else {
        configurarCursorOlhar(true);
        if (id === "hub") {
          aplicarTemaAmbiente("padrao");
        }
      }

      atualizarBotoesEstacao(id);
      setTimeout(function () {
        atualizarRaycasters();
        emTransicao = false;
      }, 100);
    }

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
        var distancia = posAlvo.distanceTo(posicaoPinca);
        if (distancia <= 0.22) {
          acionarEsferaMao(alvos[i].lado, nomeMao + " (Pinça)");
          tocouAlguma = true;
          break;
        }
      }

      if (!tocouAlguma) {
        registrarEventoEstacao2(nomeMao, "Pinça detectada (aproxime das esferas)");
      }
    }

    // Navegacao pelo HUD 2D
    var botoesHud = document.querySelectorAll("[data-nav-estacao]");
    for (var i = 0; i < botoesHud.length; i++) {
      botoesHud[i].addEventListener("click", function () {
        mostrarEstacao(this.getAttribute("data-nav-estacao"));
      });
    }

    // Navegacao 3D (Hub e Console inferior)
    var links3D = [
      { id: "hub-card-e1", destino: "estacao-1" },
      { id: "hub-card-e2", destino: "estacao-2" },
      { id: "console-hub", destino: "hub" },
      { id: "console-e1", destino: "estacao-1" },
      { id: "console-e2", destino: "estacao-2" }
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

    // Estacao 1: alvos pelo olhar (ambientes)
    var alvosAmbiente = [
      { id: "e1-alvo-manha", tema: "manha" },
      { id: "e1-alvo-tarde", tema: "tarde" },
      { id: "e1-alvo-noite", tema: "noite" }
    ];
    for (var a = 0; a < alvosAmbiente.length; a++) {
      (function (item) {
        var el = document.getElementById(item.id);
        if (!el) {
          return;
        }
        el.addEventListener("click", function () {
          if (!podeAcionar()) {
            return;
          }
          contagemOlhar += 1;
          var tema = aplicarTemaAmbiente(item.tema);
          atualizarStatusOlhar("Ambiente ativo: " + tema.nome);
        });
      })(alvosAmbiente[a]);
    }

    // Estacao 1: ajuste de tempo do olhar (1,0s / 1,5s / 2,0s)
    var ajustesTempo = [
      { id: "e1-tempo-1000", ms: 1000 },
      { id: "e1-tempo-1500", ms: 1500 },
      { id: "e1-tempo-2000", ms: 2000 }
    ];
    for (var t = 0; t < ajustesTempo.length; t++) {
      (function (item) {
        var el = document.getElementById(item.id);
        if (!el) {
          return;
        }
        el.addEventListener("click", function () {
          if (!podeAcionar()) {
            return;
          }
          atualizarTempoOlhar(item.ms);
        });
      })(ajustesTempo[t]);
    }

    // Estacao 2: botoes de laser/mouse
    var botoesEscultura = [
      { id: "e2-btn-suave", preset: "suave" },
      { id: "e2-btn-equilibrio", preset: "equilibrio" },
      { id: "e2-btn-foco", preset: "foco" }
    ];
    for (var b = 0; b < botoesEscultura.length; b++) {
      (function (item) {
        var el = document.getElementById(item.id);
        if (!el) {
          return;
        }
        el.addEventListener("click", function (evt) {
          if (!podeAcionar()) {
            return;
          }
          aplicarEscultura(item.preset, detectarOrigemClique(evt));
        });
      })(botoesEscultura[b]);
    }

    // Estacao 2: esferas proximas (clique no computador ou pinca no Quest 2)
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

    // Rastreamento de maos no Meta Quest 2 (pinchstarted)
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

    // Feedback visual do anel de foco pelo olhar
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

    // Encerramento suave (HUD e botao 3D no console)
    function encerrarSuavemente() {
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
          "A-Frame " + AFRAME.version + " pronto • Sandbox Fase 1 (Estações 1 e 2)";
        statusEl.classList.remove("error");
      } else {
        statusEl.textContent =
          "Não foi possível carregar o A-Frame 1.6.0. Verifique a internet.";
        statusEl.classList.add("error");
      }

      mostrarEstacao("hub");
      setTimeout(function () {
        overlayEl.classList.add("hidden");
      }, 450);
    });
  });
})();
