/* Módulo Compartilhado de Conforto Visual e Encerramento Suave — Instituto Evoluir VR
 *
 * Responsabilidades:
 * - Piscada suave (2D + esfera VR) ao trocar de ponto de vista sentado (evita enjoo virtual).
 * - Encerramento visual gradual dentro do VR e fora dele, com aviso obrigatório de
 *   retorno gradual (pausa de 2 minutos sentado sem os óculos).
 */
(function (global) {
  "use strict";

  function criarControlador(opcoes) {
    var opts = opcoes || {};
    var sceneEl = opts.sceneEl || null;
    var blink2dEl = opts.blink2dEl || document.getElementById("blink-overlay");
    var blinkVrEl = opts.blinkVrEl || document.getElementById("vr-blink-sphere");
    var fadeOverlayEl = opts.fadeOverlayEl || document.getElementById("fade-overlay");
    var fadeTitleEl = opts.fadeTitleEl || document.getElementById("fade-title");
    var fadeTextEl = opts.fadeTextEl || document.getElementById("fade-text");
    var fadeActionsEl = opts.fadeActionsEl || document.getElementById("fade-actions");
    var vrEncerramentoEl = opts.vrEncerramentoEl || document.getElementById("vr-encerramento-grupo");

    var encerrado = false;
    var timerSaidaVr = null;
    var timerPiscada1 = null;
    var timerPiscada2 = null;

    function piscarTrocaVista(onMeio) {
      clearTimeout(timerPiscada1);
      clearTimeout(timerPiscada2);

      if (blink2dEl) {
        blink2dEl.classList.add("ativa");
      }
      if (blinkVrEl) {
        blinkVrEl.setAttribute("visible", true);
        blinkVrEl.setAttribute("material", "opacity", 0.96);
      }

      timerPiscada1 = setTimeout(function () {
        if (typeof onMeio === "function") {
          onMeio();
        }
        timerPiscada2 = setTimeout(function () {
          if (blink2dEl) {
            blink2dEl.classList.remove("ativa");
          }
          if (blinkVrEl) {
            blinkVrEl.setAttribute("material", "opacity", 0);
            blinkVrEl.setAttribute("visible", false);
          }
        }, 140);
      }, 220);
    }

    function ocultarTelaCarregamento() {
      if (fadeOverlayEl && !encerrado) {
        fadeOverlayEl.classList.add("hidden");
        fadeOverlayEl.classList.remove("active");
      }
    }

    function encerrarSuavemente(detalhes) {
      if (encerrado) {
        return;
      }
      encerrado = true;
      var info = detalhes || {};
      var cfg = global.EvoluirConfig || {};
      var titulo = info.titulo || "Encerramento suave";
      var texto =
        info.texto ||
        cfg.textoRetornoGradual ||
        "Vivência encerrada. Retire os óculos com calma e permaneça sentado por 2 minutos antes de se levantar.";

      if (typeof info.onAudioFade === "function") {
        info.onAudioFade();
      }

      // Escurece suavemente dentro do VR com orientacao serena antes de sair
      if (blinkVrEl) {
        blinkVrEl.setAttribute("visible", true);
        blinkVrEl.setAttribute("material", "opacity", 0.92);
      }
      if (vrEncerramentoEl) {
        vrEncerramentoEl.setAttribute("visible", true);
      }

      if (fadeTitleEl) {
        fadeTitleEl.textContent = titulo;
      }
      if (fadeTextEl) {
        fadeTextEl.textContent = texto;
      }
      if (fadeActionsEl) {
        fadeActionsEl.style.display = "flex";
      }
      if (fadeOverlayEl) {
        fadeOverlayEl.classList.remove("hidden");
        fadeOverlayEl.classList.add("active");
      }

      clearTimeout(timerSaidaVr);
      timerSaidaVr = setTimeout(function () {
        if (sceneEl && sceneEl.is && sceneEl.is("vr-mode") && sceneEl.exitVR) {
          try {
            sceneEl.exitVR();
          } catch (e) {}
        }
      }, 4200);
    }

    function retomarCena() {
      encerrado = false;
      clearTimeout(timerSaidaVr);

      if (blinkVrEl) {
        blinkVrEl.setAttribute("material", "opacity", 0);
        blinkVrEl.setAttribute("visible", false);
      }
      if (vrEncerramentoEl) {
        vrEncerramentoEl.setAttribute("visible", false);
      }
      if (fadeOverlayEl) {
        fadeOverlayEl.classList.remove("active");
        fadeOverlayEl.classList.add("hidden");
      }
    }

    return {
      piscarTrocaVista: piscarTrocaVista,
      ocultarTelaCarregamento: ocultarTelaCarregamento,
      encerrarSuavemente: encerrarSuavemente,
      retomarCena: retomarCena,
      estaEncerrado: function () {
        return encerrado;
      }
    };
  }

  global.EvoluirConforto = {
    criarControlador: criarControlador
  };
})(window);
