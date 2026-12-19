/* global AFRAME, THREE */

(function () {
  "use strict";

  // =========================================================================
  // MODULO DE CAPACIDADES AVANCADAS DO META QUEST 2 (D-009)
  // 1. Haptica (vibracao tatil)
  // 2. Pegar / mover / posicionar objetos 3D
  // 3. Troca suave de ponto de vista (3 bancos com piscada)
  // 4. Audio guiado (voz de teste pt-BR + carregar MP3/WAV local)
  // 5. Presenca silenciosa de grupo (5 colegas simulados + abas ao vivo)
  // 6. Modo Realidade Mista / Passthrough (immersive-ar no Quest 2)
  // 7. Flor de Lotus 3D reativa a calma / quietude (sem sensor medico)
  // =========================================================================

  AFRAME.registerComponent("recursos-quest2", {
    init: function () {
      var self = this;
      this.ctx = null;
      this.ultimoPulsoBarreiraMs = 0;
      this.pecaSegurada = null;
      this.pecas = [];
      this.mesaPos = { x: 1.35, y: 0.56, z: -1.35, halfW: 0.52, halfD: 0.30 };
      this.presencaGrupo = null;
      this.silhuetasSimuladas = [];
      this.silhuetasRemotas = {};
      this.grupoVisivel = false;
      this.canalPresenca = null;
      this.idAnonimo = "p-" + Math.random().toString(36).slice(2, 8);
      this.ultimoEnvioPresencaMs = 0;

      // Lotus reativa a calma
      this.petalasExternas = [];
      this.petalasInternas = [];
      this.mioloLotus = null;
      this.indiceCalma = 0.25;
      this.ultimaQuat = new THREE.Quaternion();
      this.quatTemp = new THREE.Quaternion();
      this.temQuatAnterior = false;
      this.ultimoHudCalmaMs = 0;

      // Audio guiado
      this.audioCustom = null;
      this.audioCustomUrl = null;
      this.guiaAtivo = false;
      this.passoFala = 0;
      this.timerFala = null;

      // Modo Realidade Mista / Flutuante
      this.modoARAtivo = false;
      this.esferaAR = null;
      this.suportaAR = false;

      // Vetores reutilizaveis (zero garbage collection por frame)
      this.vPosCam = new THREE.Vector3();
      this.vDirCam = new THREE.Vector3();
      this.vPosAlvo = new THREE.Vector3();
      this.vEulerTemp = new THREE.Euler(0, 0, 0, "YXZ");

      // Aguarda SantuarioContext inicializar
      this.el.addEventListener("loaded", function () {
        self.inicializarComContexto();
      });
      setTimeout(function () {
        if (!self.ctx && window.SantuarioContext) {
          self.inicializarComContexto();
        }
      }, 250);
    },

    inicializarComContexto: function () {
      if (this.ctx || !window.SantuarioContext) {
        return;
      }
      var self = this;
      this.ctx = window.SantuarioContext;
      this.grupoExtra = new THREE.Group();
      this.el.object3D.add(this.grupoExtra);

      // Liga pulso tatil suave ao encostar em qualquer barreira fisica
      this.ctx.onColisaoBarreira = function () {
        var agora = Date.now();
        if (agora - self.ultimoPulsoBarreiraMs > 420) {
          self.ultimoPulsoBarreiraMs = agora;
          self.pulsarHaptica(0.24, 45, "barreira física");
        }
      };

      this.criarBancosDePerspectiva();
      this.criarMesaEPecasInterativas();
      this.criarFlorDeLotusReativa();
      this.criarGrupoSilencioso();
      this.criarEsferaFlutuanteAR();
      this.verificarSuporteAR();
      this.iniciarPresencaLocalEntreAbas();
      this.ligarInterface();
    },

    // =======================================================================
    // 1. HAPTICA (VIBRACAO TATIL NOS CONTROLES DO META QUEST 2)
    // =======================================================================
    pulsarHaptica: function (intensidade, duracaoMs, motivo) {
      var pulsouReal = false;
      try {
        var xrSession = this.el.xrSession || (this.el.renderer && this.el.renderer.xr && this.el.renderer.xr.getSession && this.el.renderer.xr.getSession());
        if (xrSession && xrSession.inputSources) {
          for (var i = 0; i < xrSession.inputSources.length; i++) {
            var gp = xrSession.inputSources[i].gamepad;
            if (gp && gp.hapticActuators && gp.hapticActuators.length > 0) {
              gp.hapticActuators[0].pulse(intensidade, duracaoMs);
              pulsouReal = true;
            } else if (gp && gp.vibrationActuator && gp.vibrationActuator.playEffect) {
              gp.vibrationActuator.playEffect("dual-rumble", {
                duration: duracaoMs,
                strongMagnitude: intensidade,
                weakMagnitude: intensidade * 0.6
              });
              pulsouReal = true;
            }
          }
        }
      } catch (e) {}

      var badge = document.getElementById("hud-haptica");
      if (badge) {
        badge.textContent = (pulsouReal ? "Tátil Quest 2: " : "Tátil (pronto p/ Quest 2): ") + motivo;
        badge.classList.add("pulso");
        clearTimeout(this._timerBadgeHaptica);
        this._timerBadgeHaptica = setTimeout(function () {
          badge.classList.remove("pulso");
        }, 650);
      }
    },

    // =======================================================================
    // 2. MESA ZEN E 3 PECAS 3D INTERATIVAS (PEGAR, MOVER E POSICIONAR)
    // =======================================================================
    criarMesaEPecasInterativas: function () {
      var self = this;
      var matMadeira = new THREE.MeshStandardMaterial({
        map: this.ctx.pbrMadeira.map,
        normalMap: this.ctx.pbrMadeira.normalMap,
        roughness: 0.68
      });

      // Mesinha baixa de cedro no deck (alcancavel sentado ou em pe)
      var mesa = new THREE.Group();
      mesa.position.set(this.mesaPos.x, 0, this.mesaPos.z);

      var tampo = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 0.58), matMadeira);
      tampo.position.y = 0.53;
      tampo.castShadow = true;
      tampo.receiveShadow = true;
      mesa.add(tampo);

      [
        [-0.44, -0.22],
        [0.44, -0.22],
        [-0.44, 0.22],
        [0.44, 0.22]
      ].forEach(function (p) {
        var perna = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.50, 0.06), matMadeira);
        perna.position.set(p[0], 0.25, p[1]);
        perna.castShadow = true;
        mesa.add(perna);
      });
      this.ctx.mundo.add(mesa);

      // 3 pecas simbolicas em entidades A-Frame interativas (clicaveis via mouse e laser Quest 2)
      var configs = [
        {
          id: "peca-zen-calma",
          nome: "Pedra Calma",
          x: this.mesaPos.x - 0.30,
          y: 0.63,
          z: this.mesaPos.z,
          geo: "primitive: sphere; radius: 0.095",
          scale: "1.15 0.72 1.15",
          cor: "#2d8a84"
        },
        {
          id: "peca-zen-foco",
          nome: "Cristal Foco",
          x: this.mesaPos.x,
          y: 0.66,
          z: this.mesaPos.z,
          geo: "primitive: octahedron; radius: 0.105",
          scale: "1 1.15 1",
          cor: "#d4984a"
        },
        {
          id: "peca-zen-equilibrio",
          nome: "Bloco Equilíbrio",
          x: this.mesaPos.x + 0.30,
          y: 0.64,
          z: this.mesaPos.z,
          geo: "primitive: box; width: 0.15; height: 0.15; depth: 0.15",
          scale: "1 1 1",
          cor: "#4d77a3"
        }
      ];

      configs.forEach(function (cfg) {
        var el = document.createElement("a-entity");
        el.setAttribute("id", cfg.id);
        el.setAttribute("class", "interativo");
        el.setAttribute("geometry", cfg.geo);
        el.setAttribute("scale", cfg.scale);
        el.setAttribute("position", cfg.x + " " + cfg.y + " " + cfg.z);
        el.setAttribute("material", "color: " + cfg.cor + "; roughness: 0.32; metalness: 0.12");
        el.setAttribute("shadow", "cast: true; receive: true");
        self.el.appendChild(el);

        var registro = {
          el: el,
          nome: cfg.nome,
          cor: cfg.cor,
          origem: { x: cfg.x, y: cfg.y, z: cfg.z }
        };
        self.pecas.push(registro);

        el.addEventListener("click", function () {
          self.alternarPegarPeca(registro);
        });
      });

      this.atualizarRaycasters();
    },

    alternarPegarPeca: function (registro) {
      if (this.pecaSegurada === registro) {
        this.soltarPecaAtual();
        return;
      }
      if (this.pecaSegurada) {
        this.soltarPecaAtual();
      }
      this.pecaSegurada = registro;
      registro.el.setAttribute("material", "emissive", "#e8c474");
      registro.el.setAttribute("material", "emissiveIntensity", 0.45);
      this.pulsarHaptica(0.35, 55, "pegou " + registro.nome);
      this.atualizarStatusObjeto("Segurando: " + registro.nome + " (aperte E ou clique nela para pousar)");
    },

    soltarPecaAtual: function () {
      if (!this.pecaSegurada) {
        return;
      }
      var reg = this.pecaSegurada;
      var pos = reg.el.object3D.position;

      // Calcula altura exata de apoio: se estiver sobre a mesinha Zen, apoia no tampo; senao no deck/solo
      var sobreMesa =
        Math.abs(pos.x - this.mesaPos.x) <= this.mesaPos.halfW &&
        Math.abs(pos.z - this.mesaPos.z) <= this.mesaPos.halfD;

      var yApoio = 0.08;
      if (sobreMesa) {
        yApoio = this.mesaPos.y + 0.08;
      } else if (this.ctx && this.ctx.obterInfoSuperficie) {
        var info = this.ctx.obterInfoSuperficie(pos.x, pos.z);
        yApoio = info.altura + 0.08;
      }

      pos.y = yApoio;
      reg.el.setAttribute("material", "emissive", "#000000");
      reg.el.setAttribute("material", "emissiveIntensity", 0);
      this.pulsarHaptica(0.30, 50, "pousou " + reg.nome);
      this.pecaSegurada = null;
      this.atualizarStatusObjeto("Clique em uma das 3 peças na mesinha para pegar e mover.");
    },

    reposicionarPecas: function () {
      if (this.pecaSegurada) {
        this.soltarPecaAtual();
      }
      for (var i = 0; i < this.pecas.length; i++) {
        var p = this.pecas[i];
        p.el.object3D.position.set(p.origem.x, p.origem.y, p.origem.z);
      }
      this.pulsarHaptica(0.22, 40, "peças devolvidas à mesa");
      this.atualizarStatusObjeto("Peças recolocadas na mesinha do deck.");
    },

    atualizarStatusObjeto: function (txt) {
      var el = document.getElementById("hud-objeto-status");
      if (el) {
        el.textContent = txt;
      }
    },

    // =======================================================================
    // 3. TROCA SUAVE DE PONTO DE VISTA (3 BANCOS COM PISCADA CONFORTAVEL)
    // =======================================================================
    criarBancosDePerspectiva: function () {
      var matMadeira = new THREE.MeshStandardMaterial({
        map: this.ctx.pbrMadeira.map,
        normalMap: this.ctx.pbrMadeira.normalMap,
        roughness: 0.72
      });

      this.perspectivas = {
        deck: { nome: "Deck Central", x: 0, z: 0, rotY: 0 },
        margem: { nome: "Banco da Margem", x: 6.4, z: -2.8, rotY: 65 },
        mirante: { nome: "Mirante da Árvore", x: -7.8, z: -6.8, rotY: -45 }
      };

      // Cria 2 bancos fisicos de madeira nos pontos da Margem e do Mirante
      [
        { x: 6.8, z: -2.8, rotY: Math.PI / 2 },
        { x: -8.2, z: -7.2, rotY: -Math.PI / 4 }
      ].forEach(function (b) {
        var banco = new THREE.Group();
        var ySolo = this.ctx.obterInfoSuperficie(b.x, b.z).altura;
        banco.position.set(b.x, ySolo, b.z);
        banco.rotation.y = b.rotY;

        var assento = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.48), matMadeira);
        assento.position.y = 0.44;
        assento.castShadow = true;
        assento.receiveShadow = true;
        banco.add(assento);

        [-0.58, 0.58].forEach(function (px) {
          var pe = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.44, 0.42), matMadeira);
          pe.position.set(px, 0.22, 0);
          pe.castShadow = true;
          banco.add(pe);
        });
        this.ctx.mundo.add(banco);
      }, this);
    },

    trocarPerspectiva: function (chave) {
      var destino = this.perspectivas[chave];
      if (!destino || !this.ctx || !this.ctx.rigEl) {
        return;
      }
      var self = this;
      var blink2d = document.getElementById("blink-overlay");
      var blinkVr = document.getElementById("vr-blink-sphere");

      if (blink2d) {
        blink2d.classList.add("ativa");
      }
      if (blinkVr) {
        blinkVr.setAttribute("visible", true);
        blinkVr.setAttribute("material", "opacity", 0.96);
      }

      setTimeout(function () {
        var info = self.ctx.obterInfoSuperficie(destino.x, destino.z);
        self.ctx.rigEl.object3D.position.set(destino.x, info.altura, destino.z);
        self.ctx.rigEl.object3D.rotation.y = THREE.MathUtils.degToRad(destino.rotY);

        var btns = document.querySelectorAll("[data-perspectiva]");
        for (var i = 0; i < btns.length; i++) {
          btns[i].classList.toggle("active", btns[i].getAttribute("data-perspectiva") === chave);
        }
        self.pulsarHaptica(0.22, 40, "vista: " + destino.nome);

        setTimeout(function () {
          if (blink2d) {
            blink2d.classList.remove("ativa");
          }
          if (blinkVr) {
            blinkVr.setAttribute("material", "opacity", 0);
            blinkVr.setAttribute("visible", false);
          }
        }, 120);
      }, 210);
    },

    // =======================================================================
    // 4. AUDIO GUIADO (VOZ DE TESTE PT-BR + CARREGAR MP3/WAV LOCAL LGPD)
    // =======================================================================
    frasesConducao: [
      "Acomode-se com tranquilidade e sinta o apoio firme do seu corpo.",
      "Observe a luz no horizonte, o movimento suave das árvores e o fluxo contínuo do riacho.",
      "Permita que sua respiração encontre um ritmo mais calmo, sem pressa e sem esforço.",
      "Perceba a quietude ao redor. Note como a flor de lótus sobre a água se abre quando você desacelera.",
      "Lembre-se de que você tem total autonomia e pode fechar os olhos ou encerrar quando desejar."
    ],

    alternarConducaoGuiada: function () {
      if (this.guiaAtivo) {
        this.pararConducaoGuiada();
        return false;
      }

      this.guiaAtivo = true;
      var self = this;

      // Se o usuario carregou um MP3/WAV proprio no navegador, toca o arquivo dele!
      if (this.audioCustom) {
        this.audioCustom.currentTime = 0;
        this.audioCustom.play().catch(function () {});
        this.atualizarUIGuia(true, "Tocando áudio gravado local");
        return true;
      }

      // Caso contrario, usa conducao vocal de teste em portugues (Web Speech API)
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        this.passoFala = 0;
        var falarProxima = function () {
          if (!self.guiaAtivo) {
            return;
          }
          if (self.passoFala >= self.frasesConducao.length) {
            self.pararConducaoGuiada();
            return;
          }
          var utter = new SpeechSynthesisUtterance(self.frasesConducao[self.passoFala]);
          utter.lang = "pt-BR";
          utter.rate = 0.84;
          utter.pitch = 0.96;
          utter.onend = function () {
            if (!self.guiaAtivo) {
              return;
            }
            self.passoFala += 1;
            self.timerFala = setTimeout(falarProxima, 2800);
          };
          window.speechSynthesis.speak(utter);
        };
        falarProxima();
        this.atualizarUIGuia(true, "Condução de teste em português");
        return true;
      }

      this.guiaAtivo = false;
      this.atualizarUIGuia(false, "Carregue um arquivo MP3/WAV local");
      return false;
    },

    pararConducaoGuiada: function () {
      this.guiaAtivo = false;
      clearTimeout(this.timerFala);
      if (this.audioCustom) {
        this.audioCustom.pause();
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      this.atualizarUIGuia(false, "");
    },

    carregarArquivoAudioLocal: function (arquivo) {
      if (!arquivo) {
        return;
      }
      this.pararConducaoGuiada();
      if (this.audioCustomUrl) {
        URL.revokeObjectURL(this.audioCustomUrl);
      }
      this.audioCustomUrl = URL.createObjectURL(arquivo);
      this.audioCustom = new Audio(this.audioCustomUrl);
      var self = this;
      this.audioCustom.addEventListener("ended", function () {
        self.pararConducaoGuiada();
      });
      var label = document.getElementById("hud-audio-arquivo");
      if (label) {
        label.textContent = "Áudio local pronto: " + arquivo.name + " (fica só neste aparelho)";
      }
    },

    atualizarUIGuia: function (ativo, detalhe) {
      var btn = document.getElementById("btn-guia-audio");
      if (btn) {
        btn.textContent = ativo ? "Pausar condução guiada" : "Ouvir condução guiada";
        btn.classList.toggle("active", ativo);
      }
      var label = document.getElementById("hud-audio-arquivo");
      if (label && detalhe) {
        label.textContent = detalhe;
      }
    },

    // =======================================================================
    // 5. PRESENCA SILENCIOSA DO GRUPO (5 COLEGAS SIMULADOS + ABAS AO VIVO)
    // =======================================================================
    criarSilhuetaLuminosa: function (corAura) {
      var grupo = new THREE.Group();
      var matAura = new THREE.MeshStandardMaterial({
        color: corAura,
        emissive: corAura,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.52,
        roughness: 0.3
      });

      // Silhueta abstrata serena (sem rosto, 100% anonima)
      var torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 8, 16), matAura);
      torso.position.y = 0.72;
      grupo.add(torso);

      var cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), matAura);
      cabeca.position.y = 1.24;
      grupo.add(cabeca);

      var anel = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.40, 24),
        new THREE.MeshBasicMaterial({
          color: corAura,
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide
        })
      );
      anel.rotation.x = -Math.PI / 2;
      anel.position.y = 0.03;
      grupo.add(anel);

      return grupo;
    },

    criarGrupoSilencioso: function () {
      this.presencaGrupo = new THREE.Group();
      this.presencaGrupo.visible = false;

      // 5 presencas calmas formando um circulo acolhedor ao redor do deck e bancos
      var posicoes = [
        { x: -1.65, z: -1.35, cor: "#79c7be" },
        { x: -1.70, z: 1.15, cor: "#88b7d9" },
        { x: 1.65, z: 1.15, cor: "#e0be86" },
        { x: 6.40, z: -2.80, cor: "#9bc9a8" },
        { x: -7.80, z: -6.80, cor: "#b5a6d9" }
      ];

      for (var i = 0; i < posicoes.length; i++) {
        var p = posicoes[i];
        var sil = this.criarSilhuetaLuminosa(p.cor);
        var yBase = this.ctx.obterInfoSuperficie(p.x, p.z).altura;
        sil.position.set(p.x, yBase, p.z);
        sil.lookAt(0, yBase + 0.8, 0);
        this.presencaGrupo.add(sil);
        this.silhuetasSimuladas.push({ obj: sil, fase: i * 1.1, yBase: yBase });
      }

      this.ctx.mundo.add(this.presencaGrupo);
    },

    iniciarPresencaLocalEntreAbas: function () {
      if (typeof window.BroadcastChannel !== "function") {
        return;
      }
      var self = this;
      this.canalPresenca = new window.BroadcastChannel("evoluir_santuario_presenca_v1");
      this.canalPresenca.onmessage = function (evt) {
        var d = evt && evt.data;
        if (!d || d.id === self.idAnonimo) {
          return;
        }
        var sil = self.silhuetasRemotas[d.id];
        if (!sil) {
          sil = self.criarSilhuetaLuminosa("#7fd6cb");
          self.ctx.mundo.add(sil);
          self.silhuetasRemotas[d.id] = sil;
        }
        sil.visible = true;
        sil.position.set(d.x, d.y, d.z);
        sil.rotation.y = d.rotY || 0;
        sil.userData.ultimoMs = Date.now();
      };
    },

    alternarGrupoSilencioso: function () {
      this.grupoVisivel = !this.grupoVisivel;
      if (this.presencaGrupo) {
        this.presencaGrupo.visible = this.grupoVisivel;
      }
      var btn = document.getElementById("btn-presenca-grupo");
      if (btn) {
        btn.textContent = this.grupoVisivel ? "Presença do grupo: VISÍVEL" : "Simular presença do grupo (5)";
        btn.classList.toggle("active", this.grupoVisivel);
      }
      this.pulsarHaptica(0.20, 35, this.grupoVisivel ? "grupo visível" : "grupo oculto");
    },

    // =======================================================================
    // 6. REALIDADE MISTA / PASSTHROUGH (IMMERSIVE-AR NO QUEST 2)
    // =======================================================================
    criarEsferaFlutuanteAR: function () {
      // Elemento sereno que flutua na sala real quando em Modo Realidade Mista
      var g = new THREE.Group();
      g.position.set(0, 1.38, -1.75);
      g.visible = false;

      var esfera = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 28, 28),
        new THREE.MeshStandardMaterial({
          color: "#3d9c95",
          emissive: "#246a68",
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.88,
          roughness: 0.25
        })
      );
      g.add(esfera);

      var anel = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.015, 12, 48),
        new THREE.MeshBasicMaterial({ color: "#e8c474", transparent: true, opacity: 0.72 })
      );
      g.add(anel);

      this.el.object3D.add(g);
      this.esferaAR = g;
    },

    verificarSuporteAR: function () {
      var self = this;
      var btn = document.getElementById("btn-realidade-mista");
      if (navigator.xr && navigator.xr.isSessionSupported) {
        navigator.xr.isSessionSupported("immersive-ar").then(function (ok) {
          self.suportaAR = !!ok;
          if (btn) {
            btn.textContent = ok
              ? "Entrar em Realidade Mista (Passthrough)"
              : "Prévia Realidade Mista (Passthrough no Quest 2)";
          }
        }).catch(function () {});
      }
    },

    alternarRealidadeMista: function () {
      var self = this;
      if (this.suportaAR && !this.modoARAtivo && this.el.enterVR) {
        // No Quest 2 com suporte immersive-ar, entra em sessao AR real
        this.ativarVisualAR(true);
        navigator.xr
          .requestSession("immersive-ar", { optionalFeatures: ["local-floor", "hand-tracking"] })
          .then(function (session) {
            self.el.renderer.xr.setSession(session);
            session.addEventListener("end", function () {
              self.ativarVisualAR(false);
            });
          })
          .catch(function () {
            // Fallback seguro para previa visual flutuante
            self.ativarVisualAR(true);
          });
        return;
      }

      // No computador (ou para sair da previa), alterna a previa visual do modo flutuante
      this.ativarVisualAR(!this.modoARAtivo);
    },

    ativarVisualAR: function (ativo) {
      this.modoARAtivo = !!ativo;
      if (this.ctx && this.ctx.definirModoFlutuanteAR) {
        this.ctx.definirModoFlutuanteAR(this.modoARAtivo);
      }
      if (this.esferaAR) {
        this.esferaAR.visible = this.modoARAtivo;
      }
      var btn = document.getElementById("btn-realidade-mista");
      if (btn) {
        btn.classList.toggle("active", this.modoARAtivo);
        if (this.modoARAtivo) {
          btn.textContent = "Sair da Realidade Mista";
        } else {
          btn.textContent = this.suportaAR
            ? "Entrar em Realidade Mista (Passthrough)"
            : "Prévia Realidade Mista (Passthrough no Quest 2)";
        }
      }
    },

    // =======================================================================
    // 7. FLOR DE LOTUS 3D REATIVA A CALMA / QUIETUDE DO PARTICIPANTE
    // =======================================================================
    criarFlorDeLotusReativa: function () {
      var lotus = new THREE.Group();
      // Flutua na agua cristalina bem visivel a frente e ligeiramente a direita do deck
      lotus.position.set(1.65, this.ctx.nivelAgua + 0.025, -3.55);

      // Vitoria-regia / folha flutuante de base
      var folhaGeo = new THREE.CircleGeometry(0.46, 28, 0.25, Math.PI * 1.9);
      folhaGeo.rotateX(-Math.PI / 2);
      var folha = new THREE.Mesh(
        folhaGeo,
        new THREE.MeshStandardMaterial({ color: "#3b6e47", roughness: 0.72, side: THREE.DoubleSide })
      );
      lotus.add(folha);

      // Geometria esculpida de petala curvada
      var geoPetala = new THREE.SphereGeometry(0.16, 10, 10, 0, Math.PI, 0, Math.PI);
      geoPetala.scale(0.65, 1.55, 0.28);
      geoPetala.translate(0, 0.20, 0);

      var matPetalaExt = new THREE.MeshStandardMaterial({
        color: "#f2c6d4",
        emissive: "#d47d99",
        emissiveIntensity: 0.14,
        roughness: 0.42,
        side: THREE.DoubleSide
      });
      var matPetalaInt = new THREE.MeshStandardMaterial({
        color: "#fff0f5",
        emissive: "#f5b8cb",
        emissiveIntensity: 0.22,
        roughness: 0.36,
        side: THREE.DoubleSide
      });

      // Anel externo (8 petalas) + anel interno (8 petalas)
      for (var i = 0; i < 8; i++) {
        var angExt = (i / 8) * Math.PI * 2;
        var pivExt = new THREE.Group();
        pivExt.rotation.y = angExt;
        var petExt = new THREE.Mesh(geoPetala, matPetalaExt);
        petExt.rotation.x = 0.45;
        pivExt.add(petExt);
        lotus.add(pivExt);
        this.petalasExternas.push(petExt);

        var angInt = angExt + Math.PI / 8;
        var pivInt = new THREE.Group();
        pivInt.rotation.y = angInt;
        var petInt = new THREE.Mesh(geoPetala, matPetalaInt);
        petInt.scale.set(0.76, 0.80, 0.76);
        petInt.rotation.x = 0.25;
        pivInt.add(petInt);
        lotus.add(pivInt);
        this.petalasInternas.push(petInt);
      }

      // Miolo dourado luminoso que aquece conforme a quietude cresce
      this.mioloLotusMat = new THREE.MeshStandardMaterial({
        color: "#ffd970",
        emissive: "#ffba3b",
        emissiveIntensity: 0.35,
        roughness: 0.3
      });
      this.mioloLotus = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), this.mioloLotusMat);
      this.mioloLotus.position.y = 0.10;
      lotus.add(this.mioloLotus);

      this.lotusLuz = new THREE.PointLight("#ffd075", 0.15, 3.8, 2);
      this.lotusLuz.position.set(0, 0.28, 0);
      lotus.add(this.lotusLuz);

      this.lotusGrupo = lotus;
      this.ctx.mundo.add(lotus);
    },

    // =======================================================================
    // LIGACAO DOS BOTOES DA INTERFACE E ATUALIZACAO POR FRAME
    // =======================================================================
    atualizarRaycasters: function () {
      var lista = [this.el, document.getElementById("laser-left"), document.getElementById("laser-right")];
      for (var i = 0; i < lista.length; i++) {
        if (lista[i] && lista[i].components && lista[i].components.raycaster) {
          lista[i].components.raycaster.refreshObjects();
        }
      }
    },

    ligarInterface: function () {
      var self = this;

      var btnsPersp = document.querySelectorAll("[data-perspectiva]");
      for (var i = 0; i < btnsPersp.length; i++) {
        btnsPersp[i].addEventListener("click", function () {
          self.trocarPerspectiva(this.getAttribute("data-perspectiva"));
        });
      }

      var btnSoltar = document.getElementById("btn-soltar-peca");
      if (btnSoltar) {
        btnSoltar.addEventListener("click", function () {
          self.soltarPecaAtual();
        });
      }

      var btnResetPecas = document.getElementById("btn-reset-pecas");
      if (btnResetPecas) {
        btnResetPecas.addEventListener("click", function () {
          self.reposicionarPecas();
        });
      }

      var btnGuia = document.getElementById("btn-guia-audio");
      if (btnGuia) {
        btnGuia.addEventListener("click", function () {
          self.alternarConducaoGuiada();
        });
      }

      var inputAudio = document.getElementById("input-audio-local");
      if (inputAudio) {
        inputAudio.addEventListener("change", function () {
          if (this.files && this.files[0]) {
            self.carregarArquivoAudioLocal(this.files[0]);
          }
        });
      }

      var btnGrupo = document.getElementById("btn-presenca-grupo");
      if (btnGrupo) {
        btnGrupo.addEventListener("click", function () {
          self.alternarGrupoSilencioso();
        });
      }

      var btnAR = document.getElementById("btn-realidade-mista");
      if (btnAR) {
        btnAR.addEventListener("click", function () {
          self.alternarRealidadeMista();
        });
      }

      // Atalho tecla E para soltar peca segurada
      window.addEventListener("keydown", function (evt) {
        if (evt.key === "e" || evt.key === "E") {
          self.soltarPecaAtual();
        }
      });

      // Para audio guiado ao clicar em Encerramento suave
      var btnEnc = document.getElementById("btn-encerrar");
      var vrEnc = document.getElementById("vr-btn-encerrar");
      if (btnEnc) {
        btnEnc.addEventListener("click", function () {
          self.pararConducaoGuiada();
        });
      }
      if (vrEnc) {
        vrEnc.addEventListener("click", function () {
          self.pararConducaoGuiada();
        });
      }
    },

    tick: function (time, deltaMs) {
      if (!this.ctx || !deltaMs) {
        return;
      }
      var t = time * 0.001;
      var dt = Math.min(deltaMs / 1000, 0.05);

      // 1. Peca segurada acompanha suavemente a frente do olhar/mao
      if (this.pecaSegurada && this.ctx.camEl && this.ctx.camEl.object3D) {
        this.ctx.camEl.object3D.getWorldPosition(this.vPosCam);
        this.ctx.camEl.object3D.getWorldQuaternion(this.quatTemp);
        this.vDirCam.set(0, 0, -1).applyQuaternion(this.quatTemp).normalize();
        this.vPosAlvo.copy(this.vPosCam).addScaledVector(this.vDirCam, 1.05);
        this.vPosAlvo.y -= 0.14;
        this.pecaSegurada.el.object3D.position.lerp(this.vPosAlvo, Math.min(1, dt * 12));
        this.pecaSegurada.el.object3D.rotation.y += dt * 0.8;
      }

      // 2. Respiracao suave das silhuetas do grupo + envio de presenca local entre abas
      if (this.grupoVisivel) {
        for (var i = 0; i < this.silhuetasSimuladas.length; i++) {
          var s = this.silhuetasSimuladas[i];
          var resp = 1.0 + Math.sin(t * 0.65 + s.fase) * 0.035;
          s.obj.scale.set(resp, 1.0 + (resp - 1.0) * 0.7, resp);
        }
      }

      var agoraMs = Date.now();
      if (this.canalPresenca && agoraMs - this.ultimoEnvioPresencaMs > 180 && this.ctx.rigEl) {
        this.ultimoEnvioPresencaMs = agoraMs;
        var pRig = this.ctx.rigEl.object3D.position;
        this.canalPresenca.postMessage({
          id: this.idAnonimo,
          x: pRig.x,
          y: pRig.y,
          z: pRig.z,
          rotY: this.ctx.rigEl.object3D.rotation.y
        });
      }

      // 3. Reacao suave da Flor de Lotus a quietude do participante (biofeedback sem sensor)
      if (this.ctx.camEl && this.ctx.camEl.object3D) {
        this.ctx.camEl.object3D.getWorldQuaternion(this.quatTemp);
        if (this.temQuatAnterior) {
          var anguloMov = this.ultimaQuat.angleTo(this.quatTemp);
          var velAngular = anguloMov / Math.max(dt, 0.016);
          // Olhar sereno (< 0.18 rad/s) abre a flor gradualmente; giro rapido relaxa suavemente
          if (velAngular < 0.18) {
            this.indiceCalma = Math.min(1.0, this.indiceCalma + dt * 0.095);
          } else {
            this.indiceCalma = Math.max(0.15, this.indiceCalma - dt * Math.min(0.45, velAngular * 0.18));
          }
        }
        this.ultimaQuat.copy(this.quatTemp);
        this.temQuatAnterior = true;

        var abertura = this.indiceCalma;
        for (var e = 0; e < this.petalasExternas.length; e++) {
          this.petalasExternas[e].rotation.x = 0.35 + abertura * 0.92;
        }
        for (var n = 0; n < this.petalasInternas.length; n++) {
          this.petalasInternas[n].rotation.x = 0.18 + abertura * 0.62;
        }
        if (this.mioloLotusMat && this.lotusLuz) {
          this.mioloLotusMat.emissiveIntensity = 0.25 + abertura * 1.15;
          this.lotusLuz.intensity = 0.10 + abertura * 0.85;
        }
        if (this.lotusGrupo) {
          this.lotusGrupo.position.y = this.ctx.nivelAgua + 0.025 + Math.sin(t * 1.3) * 0.014;
          this.lotusGrupo.rotation.y = Math.sin(t * 0.22) * 0.12;
        }

        if (agoraMs - this.ultimoHudCalmaMs > 300) {
          this.ultimoHudCalmaMs = agoraMs;
          var elCalma = document.getElementById("hud-calma");
          if (elCalma) {
            elCalma.textContent = "Quietude / Lótus: " + Math.round(abertura * 100) + "%";
          }
        }
      }

      // 4. Animacao calma da esfera flutuante em Realidade Mista
      if (this.modoARAtivo && this.esferaAR) {
        var escAR = 0.92 + Math.sin(t * 0.62) * 0.18;
        this.esferaAR.scale.set(escAR, escAR, escAR);
        this.esferaAR.rotation.y = t * 0.25;
      }
    }
  });
})();
