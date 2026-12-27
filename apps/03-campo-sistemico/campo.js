/* global AFRAME, THREE, EvoluirConfig, EvoluirSync, EvoluirAudioNatureza, EvoluirConforto */
/* 03 — Campo Sistêmico 3D (D-012)
 *
 * Laboratório 3D para cursos, workshops e vivências sistêmicas (Constelação Familiar
 * e Psicodrama) sob mediação humana.
 * - Representantes anônimos (apenas 8 cores distintas + números 1 a 8 + direção do olhar)
 * - Sala circular em tamanho real + Vista Aérea + "Olhar pelos olhos" de qualquer representante
 * - Interação por laser nos óculos (ou mouse no PC) sincronizada ao vivo com o Painel 2D
 */
(function () {
  "use strict";

  var RAIO_CAMPO = 4.4;

  var PALETA_REPS = [
    { id: 1, cor: "#2d7a78", nomeCor: "Verde-Petróleo" },
    { id: 2, cor: "#c77442", nomeCor: "Terracota" },
    { id: 3, cor: "#4b6fa8", nomeCor: "Azul Índigo" },
    { id: 4, cor: "#b89336", nomeCor: "Ocre Dourado" },
    { id: 5, cor: "#7c5c99", nomeCor: "Lavanda" },
    { id: 6, cor: "#5a8756", nomeCor: "Verde Sálvia" },
    { id: 7, cor: "#b5566c", nomeCor: "Rosa Antigo" },
    { id: 8, cor: "#566873", nomeCor: "Ardósia" }
  ];

  function criarEstadoInicial() {
    var reps = {};
    var posIniciais = {
      1: { ativo: true, x: -1.4, z: 0.6, rotY: 145 },
      2: { ativo: true, x: 1.4, z: 0.6, rotY: -145 },
      3: { ativo: true, x: 0.0, z: -1.6, rotY: 0 },
      4: { ativo: false, x: -2.2, z: -1.4, rotY: 45 },
      5: { ativo: false, x: 2.2, z: -1.4, rotY: -45 },
      6: { ativo: false, x: -2.4, z: 1.6, rotY: 120 },
      7: { ativo: false, x: 2.4, z: 1.6, rotY: -120 },
      8: { ativo: false, x: 0.0, z: 2.3, rotY: 180 }
    };
    for (var i = 1; i <= 8; i++) {
      reps[String(i)] = {
        id: i,
        ativo: posIniciais[i].ativo,
        x: posIniciais[i].x,
        z: posIniciais[i].z,
        rotY: posIniciais[i].rotY
      };
    }
    return {
      representantes: reps,
      selecionado: 1,
      vista: "observador", // "observador" | "aerea" | "rep-1".."rep-8"
      mostrarLinhasOlhar: true,
      permitirEdicaoOculos: true,
      sinoId: 0,
      encerrada: false,
      atualizadoEm: Date.now(),
      autorId: ""
    };
  }

  function limitarNoCirculo(x, z) {
    var r = Math.hypot(x, z);
    var maxR = RAIO_CAMPO - 0.35;
    if (r > maxR && r > 0) {
      var fator = maxR / r;
      return { x: Number((x * fator).toFixed(2)), z: Number((z * fator).toFixed(2)) };
    }
    return { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) };
  }

  // =========================================================================
  // 1. GERADOR PROCEDURAL DE PISO DE MADEIRA COM ANEIS DO CAMPO
  // =========================================================================
  function criarTexturaPisoCampo() {
    var size = 1024;
    var canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext("2d");

    // Fundo de madeira clara acolhedora
    var grad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "#e6d8c3");
    grad.addColorStop(0.7, "#d9c6ab");
    grad.addColorStop(1, "#c7b194");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Tabuas sutis
    ctx.strokeStyle = "rgba(110, 82, 52, 0.13)";
    ctx.lineWidth = 2;
    for (var y = 0; y < size; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    // Aneis concentricos do campo sistemico
    var cx = size / 2;
    var cy = size / 2;
    [0.14, 0.32, 0.56, 0.80, 0.96].forEach(function (fator, idx) {
      ctx.beginPath();
      ctx.arc(cx, cy, (size / 2) * fator, 0, Math.PI * 2);
      ctx.strokeStyle = idx === 3 ? "rgba(36, 106, 104, 0.42)" : "rgba(70, 95, 92, 0.22)";
      ctx.lineWidth = idx === 3 ? 5 : 3;
      ctx.stroke();
    });

    // Cruz sutil de referencia espacial
    ctx.strokeStyle = "rgba(70, 95, 92, 0.15)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, size * 0.04);
    ctx.lineTo(cx, size * 0.96);
    ctx.moveTo(size * 0.04, cy);
    ctx.lineTo(size * 0.96, cy);
    ctx.stroke();

    // Ponto central suave
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(36, 106, 104, 0.36)";
    ctx.fill();

    var tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  function criarTexturaNumero(numero, corHex) {
    var canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext("2d");

    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 18;
    ctx.strokeStyle = corHex;
    ctx.stroke();

    ctx.fillStyle = "#172726";
    ctx.font = "800 132px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(numero), 128, 134);

    var tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  // =========================================================================
  // 2. COMPONENTE DE PLACA VR LEGIVEL
  // =========================================================================
  AFRAME.registerComponent("placa-vr-campo", {
    schema: {
      titulo: { type: "string", default: "" },
      subtitulo: { type: "string", default: "" },
      corFundo: { type: "string", default: "#fbfdfc" },
      corBorda: { type: "string", default: "#246a68" },
      corTexto: { type: "string", default: "#172726" },
      largura: { type: "number", default: 0.6 },
      altura: { type: "number", default: 0.22 }
    },
    init: function () {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 768;
      this.canvas.height = 256;
      this.tex = new THREE.CanvasTexture(this.canvas);
      if (THREE.SRGBColorSpace) {
        this.tex.colorSpace = THREE.SRGBColorSpace;
      }
      var geo = new THREE.PlaneGeometry(this.data.largura, this.data.altura);
      var mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, opacity: 0.96 });
      this.mesh = new THREE.Mesh(geo, mat);
      this.mesh.renderOrder = 15;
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
      ctx.lineWidth = 9;
      ctx.strokeStyle = this.data.corBorda;
      ctx.stroke();

      ctx.fillStyle = this.data.corTexto;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      if (this.data.subtitulo) {
        ctx.font = "700 44px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillText(this.data.titulo, w / 2, h * 0.34, w - 70);
        ctx.font = "500 30px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillText(this.data.subtitulo, w / 2, h * 0.68, w - 70);
      } else {
        ctx.font = "700 60px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillText(this.data.titulo, w / 2, h / 2, w - 60);
      }
      this.tex.needsUpdate = true;
    }
  });

  // =========================================================================
  // 3. COMPONENTE 3D DA SALA E DOS 8 REPRESENTANTES ANONIMOS
  // =========================================================================
  AFRAME.registerComponent("campo-sistemico-vr", {
    init: function () {
      var self = this;
      var sceneEl = this.el;
      this.repsObj = {};
      this.alvosAnim = {};
      this.estadoAtual = criarEstadoInicial();
      this.onRepClick = null;
      this.onPisoClick = null;

      var renderer = sceneEl.renderer;
      if (renderer) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.04;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      sceneEl.object3D.background = new THREE.Color("#dbe6e4");
      sceneEl.object3D.fog = new THREE.FogExp2("#dbe6e4", 0.018);

      this.mundo = new THREE.Group();
      sceneEl.object3D.add(this.mundo);

      this.criarIluminacao();
      this.criarSalaCircular();
      this.criarRepresentantes();

      window.CampoSistemicoAPI = {
        PALETA_REPS: PALETA_REPS,
        criarEstadoInicial: criarEstadoInicial,
        limitarNoCirculo: limitarNoCirculo,
        aplicarEstadoVisual: function (estado, controladorConforto, onPosMudar) {
          self.aplicarEstadoVisual(estado, controladorConforto, onPosMudar);
        },
        definirHandlersInteracao: function (onRep, onPiso) {
          self.onRepClick = onRep;
          self.onPisoClick = onPiso;
        },
        atualizarRaycasters: function () {
          var lista = [
            sceneEl,
            document.getElementById("laser-left"),
            document.getElementById("laser-right")
          ];
          for (var i = 0; i < lista.length; i++) {
            if (lista[i] && lista[i].components && lista[i].components.raycaster) {
              lista[i].components.raycaster.refreshObjects();
            }
          }
        }
      };
    },

    criarIluminacao: function () {
      var sol = new THREE.DirectionalLight("#fff5e6", 1.55);
      sol.position.set(6, 12, 7);
      sol.castShadow = true;
      sol.shadow.mapSize.width = 1024;
      sol.shadow.mapSize.height = 1024;
      sol.shadow.camera.near = 1;
      sol.shadow.camera.far = 35;
      sol.shadow.camera.left = -9;
      sol.shadow.camera.right = 9;
      sol.shadow.camera.top = 9;
      sol.shadow.camera.bottom = -9;
      this.mundo.add(sol);

      this.mundo.add(new THREE.AmbientLight("#f5f0e8", 0.72));
      this.mundo.add(new THREE.HemisphereLight("#eef6f8", "#8d7c68", 0.55));
    },

    criarSalaCircular: function () {
      var self = this;

      // Piso circular principal (interativo para mover o representante selecionado!)
      var texPiso = criarTexturaPisoCampo();
      var pisoEl = document.createElement("a-entity");
      pisoEl.setAttribute("id", "piso-campo-clicavel");
      pisoEl.setAttribute("class", "piso-clicavel");
      var geoPiso = new THREE.CylinderGeometry(RAIO_CAMPO + 1.2, RAIO_CAMPO + 1.2, 0.16, 64);
      var matPiso = new THREE.MeshStandardMaterial({
        map: texPiso,
        roughness: 0.78,
        metalness: 0.03
      });
      var meshPiso = new THREE.Mesh(geoPiso, matPiso);
      meshPiso.position.y = -0.08;
      meshPiso.receiveShadow = true;
      pisoEl.setObject3D("mesh", meshPiso);
      pisoEl.addEventListener("click", function (evt) {
        if (!self.onPisoClick || !evt.detail || !evt.detail.intersection) {
          return;
        }
        var pt = evt.detail.intersection.point;
        self.onPisoClick(pt.x, pt.z);
      });
      this.el.appendChild(pisoEl);

      // Base externa serena ao redor da sala circular
      var soloExterno = new THREE.Mesh(
        new THREE.CylinderGeometry(16, 16, 0.1, 48),
        new THREE.MeshStandardMaterial({ color: "#c9d4d0", roughness: 0.92 })
      );
      soloExterno.position.y = -0.14;
      this.mundo.add(soloExterno);

      // Pavilhao circular aberto e sereno (12 colunas de madeira clara + anel superior)
      var matColuna = new THREE.MeshStandardMaterial({ color: "#c8b294", roughness: 0.72 });
      var matParede = new THREE.MeshStandardMaterial({
        color: "#efe9df",
        roughness: 0.88,
        side: THREE.DoubleSide
      });

      var raioSala = 6.2;
      for (var c = 0; c < 12; c++) {
        var ang = (c / 12) * Math.PI * 2;
        var col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 4.2, 12), matColuna);
        col.position.set(Math.cos(ang) * raioSala, 2.1, Math.sin(ang) * raioSala);
        col.castShadow = true;
        this.mundo.add(col);
      }

      // Mureta baixa ao redor (mantem sensacao de sala protegida com vista clara e arejada)
      var mureta = new THREE.Mesh(
        new THREE.CylinderGeometry(raioSala + 0.05, raioSala + 0.05, 1.05, 48, 1, true),
        matParede
      );
      mureta.position.y = 0.52;
      this.mundo.add(mureta);

      // Aro superior arquitetonico
      var aroTopo = new THREE.Mesh(
        new THREE.TorusGeometry(raioSala, 0.14, 12, 64),
        matColuna
      );
      aroTopo.rotation.x = Math.PI / 2;
      aroTopo.position.y = 4.2;
      this.mundo.add(aroTopo);

      // Marcador discreto no chao indicando a direcao de movimento selecionado
      this.anelSelecao = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.52, 32),
        new THREE.MeshBasicMaterial({
          color: "#246a68",
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88
        })
      );
      this.anelSelecao.rotation.x = -Math.PI / 2;
      this.anelSelecao.position.y = 0.025;
      this.anelSelecao.visible = false;
      this.mundo.add(this.anelSelecao);
    },

    criarRepresentantes: function () {
      var self = this;
      PALETA_REPS.forEach(function (info) {
        var ent = document.createElement("a-entity");
        ent.setAttribute("id", "rep-" + info.id);
        ent.setAttribute("class", "interativo");

        var grupo = new THREE.Group();
        var matCorpo = new THREE.MeshStandardMaterial({
          color: info.cor,
          roughness: 0.45,
          metalness: 0.06
        });
        var matClaro = new THREE.MeshStandardMaterial({
          color: "#f7f3ec",
          roughness: 0.5
        });

        // Base solida circular (altura humana ~1.68m)
        var base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 24), matCorpo);
        base.position.y = 0.04;
        base.castShadow = true;
        base.receiveShadow = true;
        grupo.add(base);

        // Seta clara na base indicando a direcao do olhar (+Z local)
        var setaBase = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.30, 4), matClaro);
        setaBase.rotation.x = Math.PI / 2;
        setaBase.position.set(0, 0.07, 0.46);
        grupo.add(setaBase);

        // Corpo estilizado em madeira/escultura humana serena
        var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.28, 1.18, 20), matCorpo);
        torso.position.y = 0.67;
        torso.castShadow = true;
        grupo.add(torso);

        // Ombros suaves
        var ombros = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), matCorpo);
        ombros.scale.set(1.22, 0.55, 0.82);
        ombros.position.y = 1.24;
        ombros.castShadow = true;
        grupo.add(ombros);

        // Cabeca serena
        var cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.175, 20, 18), matClaro);
        cabeca.position.y = 1.54;
        cabeca.castShadow = true;
        grupo.add(cabeca);

        // Visor/faixa frontal minimalista indicando claramente para onde o rosto aponta (+Z)
        var visor = new THREE.Mesh(
          new THREE.BoxGeometry(0.20, 0.045, 0.06),
          new THREE.MeshStandardMaterial({
            color: info.cor,
            emissive: info.cor,
            emissiveIntensity: 0.35
          })
        );
        visor.position.set(0, 1.56, 0.155);
        grupo.add(visor);

        // Medalhao com o numero (1 a 8) visivel na frente, atras e no topo (para Vista Aerea!)
        var texNum = criarTexturaNumero(info.id, info.cor);
        var matNum = new THREE.MeshBasicMaterial({ map: texNum, transparent: true });
        var placaFrente = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), matNum);
        placaFrente.position.set(0, 0.96, 0.235);
        grupo.add(placaFrente);

        var placaTras = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), matNum);
        placaTras.position.set(0, 0.96, -0.235);
        placaTras.rotation.y = Math.PI;
        grupo.add(placaTras);

        var placaTopo = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), matNum);
        placaTopo.position.set(0, 1.78, 0);
        placaTopo.rotation.x = -Math.PI / 2;
        grupo.add(placaTopo);

        // Linha sutil de direcao do olhar no chao (+Z local)
        var linhaOlhar = new THREE.Mesh(
          new THREE.PlaneGeometry(0.06, 2.35),
          new THREE.MeshBasicMaterial({
            color: info.cor,
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide
          })
        );
        linhaOlhar.rotation.x = -Math.PI / 2;
        linhaOlhar.position.set(0, 0.02, 1.72);
        grupo.add(linhaOlhar);

        ent.setObject3D("mesh", grupo);
        ent.addEventListener("click", function (evt) {
          evt.stopPropagation();
          if (self.onRepClick) {
            self.onRepClick(info.id);
          }
        });

        self.el.appendChild(ent);
        self.repsObj[info.id] = {
          el: ent,
          grupo: grupo,
          linhaOlhar: linhaOlhar
        };
        self.alvosAnim[info.id] = { x: 0, z: 0, rotY: 0 };
      });
    },

    aplicarEstadoVisual: function (estado, controladorConforto) {
      var self = this;
      var vistaAnterior = this.estadoAtual ? this.estadoAtual.vista : "observador";
      this.estadoAtual = estado;

      var repOcultoPorVista = 0;
      if (estado.vista && estado.vista.indexOf("rep-") === 0) {
        repOcultoPorVista = parseInt(estado.vista.replace("rep-", ""), 10) || 0;
      }

      for (var i = 1; i <= 8; i++) {
        var r = estado.representantes && estado.representantes[String(i)];
        var obj = this.repsObj[i];
        if (!r || !obj) {
          continue;
        }
        var visivel = !!r.ativo && i !== repOcultoPorVista;
        obj.el.setAttribute("visible", visivel);
        obj.linhaOlhar.visible = !!estado.mostrarLinhasOlhar && visivel;
        this.alvosAnim[i] = {
          x: Number(r.x || 0),
          z: Number(r.z || 0),
          rotY: THREE.MathUtils.degToRad(Number(r.rotY || 0))
        };
        // Se estava fora do campo, posiciona imediatamente sem voar de longe
        if (!visivel) {
          obj.el.object3D.position.set(r.x, 0, r.z);
          obj.el.object3D.rotation.y = this.alvosAnim[i].rotY;
        }
      }

      // Atualiza anel de selecao
      var selId = Number(estado.selecionado || 0);
      var selRep = selId && estado.representantes && estado.representantes[String(selId)];
      if (selRep && selRep.ativo && selId !== repOcultoPorVista) {
        this.anelSelecao.visible = true;
        this.anelSelecao.position.set(selRep.x, 0.025, selRep.z);
      } else {
        this.anelSelecao.visible = false;
      }

      // Atualiza ponto de vista sentado (com piscada suave quando muda de vista!)
      var aplicarPosicaoRig = function () {
        var rigEl = document.getElementById("rig");
        if (!rigEl) {
          return;
        }
        if (estado.vista === "aerea") {
          rigEl.object3D.position.set(0, 6.2, 5.4);
          rigEl.object3D.rotation.set(THREE.MathUtils.degToRad(-42), 0, 0);
        } else if (repOcultoPorVista >= 1 && repOcultoPorVista <= 8) {
          var alvoRep = estado.representantes[String(repOcultoPorVista)];
          if (alvoRep && alvoRep.ativo) {
            rigEl.object3D.position.set(alvoRep.x, 0.08, alvoRep.z);
            // Camera olha para -Z por padrao; representante olha para +Z -> soma 180 graus
            rigEl.object3D.rotation.set(0, THREE.MathUtils.degToRad(Number(alvoRep.rotY || 0) + 180), 0);
          } else {
            rigEl.object3D.position.set(0, 0, 4.6);
            rigEl.object3D.rotation.set(0, 0, 0);
          }
        } else {
          rigEl.object3D.position.set(0, 0, 4.6);
          rigEl.object3D.rotation.set(0, 0, 0);
        }
      };

      if (estado.vista !== vistaAnterior && controladorConforto && controladorConforto.piscarTrocaVista) {
        controladorConforto.piscarTrocaVista(aplicarPosicaoRig);
      } else {
        aplicarPosicaoRig();
      }
    },

    tick: function (time, delta) {
      var dt = Math.min(0.06, (delta || 16) * 0.001);
      var fator = Math.min(1, dt * 8.5);

      for (var i = 1; i <= 8; i++) {
        var obj = this.repsObj[i];
        var alvo = this.alvosAnim[i];
        if (!obj || !alvo) {
          continue;
        }
        var p = obj.el.object3D.position;
        p.x += (alvo.x - p.x) * fator;
        p.z += (alvo.z - p.z) * fator;

        // Interpolacao suave do angulo mais curto
        var atualY = obj.el.object3D.rotation.y;
        var diff = Math.atan2(Math.sin(alvo.rotY - atualY), Math.cos(alvo.rotY - atualY));
        obj.el.object3D.rotation.y = atualY + diff * fator;
      }

      if (this.anelSelecao && this.anelSelecao.visible) {
        var selId = Number((this.estadoAtual && this.estadoAtual.selecionado) || 0);
        if (selId && this.repsObj[selId]) {
          var rp = this.repsObj[selId].el.object3D.position;
          this.anelSelecao.position.set(rp.x, 0.025, rp.z);
        }
        var pulso = 1.0 + Math.sin(time * 0.004) * 0.05;
        this.anelSelecao.scale.set(pulso, pulso, 1);
      }
    }
  });

  // =========================================================================
  // 4. ORQUESTRACAO DA INTERFACE E SINCRONIZACAO BIDIRECIONAL
  // =========================================================================
  window.addEventListener("DOMContentLoaded", function () {
    var sceneEl = document.getElementById("cena-campo");
    var hudEl = document.getElementById("hud");
    var btnMostrarHud = document.getElementById("btn-mostrar-hud");
    var btnOcultarHud = document.getElementById("btn-ocultar-hud");
    var badgeConexao = document.getElementById("badge-conexao");
    var badgeSelecao = document.getElementById("badge-selecao");
    var badgeVista = document.getElementById("badge-vista");
    var listaRepsEl = document.getElementById("hud-lista-reps");
    var btnLinhas = document.getElementById("btn-linhas-olhar");
    var btnVistaSel = document.getElementById("btn-vista-selecionado");

    var consoleVrRaiz = document.getElementById("console-vr");
    var consoleExp = document.getElementById("console-vr-expandido");
    var consoleMin = document.getElementById("console-vr-minimizado");

    var motorSom = EvoluirAudioNatureza.criarMotor();
    var conforto = EvoluirConforto.criarControlador({ sceneEl: sceneEl });

    var meuAutorId = "oc-" + Math.random().toString(36).slice(2, 8);
    var estado = criarEstadoInicial();
    var ultimoSinoId = 0;
    var conexao = null;
    var hudOculto = false;
    var emModoVr = false;

    function pulsarHapticaSuave() {
      try {
        var xrSession = sceneEl && sceneEl.xrSession;
        if (xrSession && xrSession.inputSources) {
          for (var i = 0; i < xrSession.inputSources.length; i++) {
            var gp = xrSession.inputSources[i].gamepad;
            if (gp && gp.hapticActuators && gp.hapticActuators[0]) {
              gp.hapticActuators[0].pulse(0.28, 45);
            }
          }
        }
      } catch (e) {}
    }

    function atualizarHudUI() {
      // Botoes 1 a 8 (criacao segura de DOM, sem innerHTML)
      listaRepsEl.textContent = "";
      PALETA_REPS.forEach(function (info) {
        var r = estado.representantes[String(info.id)];
        var ativo = !!(r && r.ativo);
        var selecionado = Number(estado.selecionado) === info.id;

        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hud-btn" + (selecionado ? " active" : "");
        btn.style.opacity = ativo ? "1" : "0.52";
        var dot = document.createElement("span");
        dot.className = "cor-bolinha";
        dot.style.background = info.cor;
        btn.appendChild(dot);
        btn.appendChild(document.createTextNode(" #" + info.id + (ativo ? "" : " (+)")));
        btn.addEventListener("click", function () {
          if (!estado.permitirEdicaoOculos) {
            return;
          }
          if (!ativo) {
            estado.representantes[String(info.id)].ativo = true;
          }
          estado.selecionado = info.id;
          publicarMudancaLocal();
        });
        listaRepsEl.appendChild(btn);
      });

      var selId = Number(estado.selecionado || 0);
      badgeSelecao.textContent = selId
        ? "Selecionado: #" + selId + (estado.permitirEdicaoOculos ? "" : " (somente visualização)")
        : "Selecionado: nenhum";

      var nomeVista =
        estado.vista === "aerea"
          ? "Vista Aérea"
          : estado.vista && estado.vista.indexOf("rep-") === 0
            ? "Olhos de #" + estado.vista.replace("rep-", "")
            : "Observador";
      badgeVista.textContent = "Vista: " + nomeVista;

      document.querySelectorAll("[data-vista]").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-vista") === estado.vista);
      });
      btnVistaSel.classList.toggle("active", estado.vista === "rep-" + selId);
      btnVistaSel.textContent = selId ? "Olhar pelos olhos de #" + selId : "Olhar pelos olhos do selecionado";

      btnLinhas.classList.toggle("active", !!estado.mostrarLinhasOlhar);
      btnLinhas.textContent = estado.mostrarLinhasOlhar ? "Linhas de olhar: ON" : "Linhas de olhar: OFF";

      var vrOlhos = document.getElementById("vr-btn-olhos");
      if (vrOlhos) {
        vrOlhos.setAttribute("placa-vr-campo", { titulo: selId ? "Olhos #" + selId : "Olhos #Sel" });
      }
      var vrLinhas = document.getElementById("vr-btn-linhas");
      if (vrLinhas) {
        vrLinhas.setAttribute("placa-vr-campo", {
          titulo: estado.mostrarLinhasOlhar ? "Olhar: ON" : "Olhar: OFF"
        });
      }
    }

    function aplicarEstadoCompleto(novoEstado) {
      var limpo = EvoluirSync.sanitizarEstadoCampo
        ? EvoluirSync.sanitizarEstadoCampo(novoEstado)
        : novoEstado;
      if (!limpo || typeof limpo !== "object") {
        return;
      }
      var base = criarEstadoInicial();
      var mesclado = Object.assign({}, base, limpo);
      if (limpo.representantes) {
        mesclado.representantes = Object.assign({}, base.representantes, limpo.representantes);
      }
      estado = mesclado;

      if (window.CampoSistemicoAPI) {
        CampoSistemicoAPI.aplicarEstadoVisual(estado, conforto);
      }
      atualizarHudUI();

      if (estado.sinoId && estado.sinoId !== ultimoSinoId) {
        ultimoSinoId = estado.sinoId;
        motorSom.tocarSinoSuave();
      }

      if (estado.encerrada) {
        conforto.encerrarSuavemente({
          onAudioFade: function () {
            motorSom.fadeOutEParar(1.8);
          }
        });
      } else if (conforto.estaEncerrado()) {
        conforto.retomarCena();
      }
    }

    function publicarMudancaLocal() {
      estado.atualizadoEm = Date.now();
      estado.autorId = meuAutorId;
      if (window.CampoSistemicoAPI) {
        CampoSistemicoAPI.aplicarEstadoVisual(estado, conforto);
      }
      atualizarHudUI();
      if (conexao) {
        conexao.enviarEstado(JSON.parse(JSON.stringify(estado)));
      }
    }

    function conectarHandlersCena() {
      if (!window.CampoSistemicoAPI) {
        setTimeout(conectarHandlersCena, 150);
        return;
      }
      CampoSistemicoAPI.definirHandlersInteracao(
        function aoClicarRepresentante(id) {
          if (!estado.permitirEdicaoOculos) {
            return;
          }
          estado.selecionado = id;
          pulsarHapticaSuave();
          publicarMudancaLocal();
        },
        function aoClicarPiso(x, z) {
          if (!estado.permitirEdicaoOculos) {
            return;
          }
          var selId = Number(estado.selecionado || 0);
          if (!selId || !estado.representantes[String(selId)]) {
            return;
          }
          var pt = limitarNoCirculo(x, z);
          estado.representantes[String(selId)].ativo = true;
          estado.representantes[String(selId)].x = pt.x;
          estado.representantes[String(selId)].z = pt.z;
          pulsarHapticaSuave();
          publicarMudancaLocal();
        }
      );
      CampoSistemicoAPI.aplicarEstadoVisual(estado, conforto);
      CampoSistemicoAPI.atualizarRaycasters();
    }

    function girarSelecionado(deltaGraus) {
      if (!estado.permitirEdicaoOculos) {
        return;
      }
      var selId = Number(estado.selecionado || 0);
      var r = selId && estado.representantes[String(selId)];
      if (!r || !r.ativo) {
        return;
      }
      r.rotY = (Number(r.rotY || 0) + deltaGraus + 360) % 360;
      pulsarHapticaSuave();
      publicarMudancaLocal();
    }

    function olharParaCentro() {
      if (!estado.permitirEdicaoOculos) {
        return;
      }
      var selId = Number(estado.selecionado || 0);
      var r = selId && estado.representantes[String(selId)];
      if (!r || !r.ativo) {
        return;
      }
      var angRad = Math.atan2(-r.x, -r.z);
      r.rotY = Math.round((THREE.MathUtils.radToDeg(angRad) + 360) % 360);
      pulsarHapticaSuave();
      publicarMudancaLocal();
    }

    function definirHudOculto(oculto) {
      hudOculto = !!oculto;
      hudEl.classList.toggle("oculto", hudOculto);
      btnMostrarHud.classList.toggle("visivel", hudOculto);
    }

    function definirConsoleVrOculto(oculto) {
      if (consoleExp) {
        consoleExp.setAttribute("visible", !oculto);
        consoleExp.setAttribute("position", oculto ? "0 -50 0" : "0 0 0");
      }
      if (consoleMin) {
        consoleMin.setAttribute("visible", oculto);
        consoleMin.setAttribute("position", oculto ? "0 -0.05 0" : "0 -50 0");
      }
    }

    // Eventos HUD 2D
    btnOcultarHud.addEventListener("click", function () {
      definirHudOculto(true);
    });
    btnMostrarHud.addEventListener("click", function () {
      definirHudOculto(false);
    });
    document.getElementById("btn-entrar-vr").addEventListener("click", function () {
      motorSom.destravarAudio();
      if (sceneEl && sceneEl.enterVR) {
        sceneEl.enterVR();
      }
    });
    document.getElementById("btn-girar-esq").addEventListener("click", function () {
      girarSelecionado(-45);
    });
    document.getElementById("btn-girar-dir").addEventListener("click", function () {
      girarSelecionado(45);
    });
    document.getElementById("btn-olhar-centro").addEventListener("click", olharParaCentro);
    btnLinhas.addEventListener("click", function () {
      estado.mostrarLinhasOlhar = !estado.mostrarLinhasOlhar;
      publicarMudancaLocal();
    });

    document.querySelectorAll("[data-vista]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        estado.vista = this.getAttribute("data-vista");
        publicarMudancaLocal();
      });
    });

    btnVistaSel.addEventListener("click", function () {
      var selId = Number(estado.selecionado || 0);
      if (selId && estado.representantes[String(selId)] && estado.representantes[String(selId)].ativo) {
        estado.vista = "rep-" + selId;
        publicarMudancaLocal();
      }
    });

    document.getElementById("btn-encerrar").addEventListener("click", function () {
      estado.encerrada = true;
      publicarMudancaLocal();
    });
    document.getElementById("btn-retornar-campo").addEventListener("click", function () {
      estado.encerrada = false;
      conforto.retomarCena();
      publicarMudancaLocal();
    });

    // Atalhos de teclado no computador
    window.addEventListener("keydown", function (evt) {
      if (evt.key === "h" || evt.key === "H") {
        definirHudOculto(!hudOculto);
      } else if (evt.key === "q" || evt.key === "Q") {
        girarSelecionado(-45);
      } else if (evt.key === "e" || evt.key === "E") {
        girarSelecionado(45);
      }
    });

    // Botoes do console VR
    var ligacoesVr = {
      "vr-btn-obs": function () {
        estado.vista = "observador";
        publicarMudancaLocal();
      },
      "vr-btn-aerea": function () {
        estado.vista = "aerea";
        publicarMudancaLocal();
      },
      "vr-btn-olhos": function () {
        var selId = Number(estado.selecionado || 0);
        if (selId && estado.representantes[String(selId)] && estado.representantes[String(selId)].ativo) {
          estado.vista = "rep-" + selId;
          publicarMudancaLocal();
        }
      },
      "vr-btn-linhas": function () {
        estado.mostrarLinhasOlhar = !estado.mostrarLinhasOlhar;
        publicarMudancaLocal();
      },
      "vr-btn-girar-e": function () {
        girarSelecionado(-45);
      },
      "vr-btn-girar-d": function () {
        girarSelecionado(45);
      },
      "vr-btn-ocultar": function () {
        definirConsoleVrOculto(true);
      },
      "vr-btn-mostrar": function () {
        definirConsoleVrOculto(false);
      },
      "vr-btn-encerrar": function () {
        estado.encerrada = true;
        publicarMudancaLocal();
      }
    };
    Object.keys(ligacoesVr).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener("click", function (evt) {
          evt.stopPropagation();
          ligacoesVr[id]();
        });
      }
    });

    if (sceneEl) {
      sceneEl.addEventListener("enter-vr", function () {
        emModoVr = true;
        hudEl.style.display = "none";
        btnMostrarHud.style.display = "none";
        if (consoleVrRaiz) {
          consoleVrRaiz.setAttribute("visible", true);
          consoleVrRaiz.setAttribute("position", "0 0.52 -1.65");
        }
      });
      sceneEl.addEventListener("exit-vr", function () {
        emModoVr = false;
        hudEl.style.display = "";
        btnMostrarHud.style.display = "";
        if (consoleVrRaiz) {
          consoleVrRaiz.setAttribute("visible", false);
          consoleVrRaiz.setAttribute("position", "0 -50 0");
        }
      });
    }

    // Sincronizacao em tempo real (reaproveita shared/sincronizacao.js)
    var cfg = EvoluirSync.carregarConfig();
    conexao = EvoluirSync.conectar(cfg, {
      subcaminhoEstado: "campo",
      onStatus: function (tipo, msg) {
        badgeConexao.classList.toggle("warn", tipo !== "conectado");
        badgeConexao.textContent = msg;
      },
      onEstado: function (recebido) {
        if (recebido && recebido.autorId === meuAutorId) {
          return;
        }
        aplicarEstadoCompleto(recebido);
      }
    });
    if (conexao && conexao.iniciarPulsoOculos) {
      conexao.iniciarPulsoOculos(function () {
        return { numeroOculos: cfg.numeroOculos || 0, vr: emModoVr, audioAtivo: false };
      });
    }

    atualizarHudUI();
    conectarHandlersCena();

    window.addEventListener("load", function () {
      setTimeout(function () {
        conforto.ocultarTelaCarregamento();
      }, 500);
    });
  });
})();
