/* Módulo Compartilhado de Áudio Espacial 3D da Natureza — Instituto Evoluir VR (D-010)
 *
 * Otimizado para os fones Audio-Technica no Meta Quest 2:
 * - Som 3D HRTF de riacho, brisa nas copas e fauna conforme o horário do dia.
 * - Controle suave de volume + Modo "Voz ao Vivo" (reduz suavemente para 25%
 *   quando o facilitador conduz falando ao vivo na sala).
 * - Sino tibetano suave para marcar transições sem susto.
 * - Suporte a reprodução de áudio local MP3/WAV (fica apenas no aparelho, LGPD).
 */
(function (global) {
  "use strict";

  var audioListenerState = { ctx: null };

  if (global.AFRAME && !global.AFRAME.components["ouvinte-natureza"]) {
    global.AFRAME.registerComponent("ouvinte-natureza", {
      init: function () {
        this.pos = new global.THREE.Vector3();
        this.quat = new global.THREE.Quaternion();
        this.frente = new global.THREE.Vector3();
        this.cima = new global.THREE.Vector3();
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
  }

  function criarMotor() {
    var ctx = null;
    var masterGain = null;
    var ambienteAtivo = false;
    var periodoAtual = "amanhecer";
    var volumeBase = 0.7;
    var modoVozAoVivo = false;
    var bufferRuido = null;
    var nosBase = [];
    var timers = [];

    var panPassaroEsq = null;
    var panPassaroDir = null;
    var panGriloEsq = null;
    var panGriloDir = null;
    var panCoruja = null;
    var gainCigarra = null;

    var audioLocalEl = null;
    var audioLocalUrl = null;

    function calcularGanhoAlvo() {
      var fatorVoz = modoVozAoVivo ? 0.28 : 1.0;
      return Math.max(0.0001, Math.min(1.0, volumeBase * fatorVoz));
    }

    function aplicarGanhoSuave(tempoConstante) {
      if (!ctx || !masterGain) {
        return;
      }
      var alvo = ambienteAtivo ? calcularGanhoAlvo() : 0.0001;
      masterGain.gain.setTargetAtTime(alvo, ctx.currentTime, tempoConstante || 0.35);
    }

    function garantirContexto() {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      if (!ctx) {
        ctx = new AudioCtx();
        audioListenerState.ctx = ctx;
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(function () {});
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
      p.connect(masterGain);
      return p;
    }

    function tocarPassaro(panner, estilo) {
      if (!ambienteAtivo || !ctx || !panner) {
        return;
      }
      var t = ctx.currentTime;
      var notas =
        estilo === "tarde"
          ? [1520, 1340]
          : [2050 + Math.random() * 450, 2450 + Math.random() * 350, 1920 + Math.random() * 250];
      for (var i = 0; i < notas.length; i++) {
        var inicio = t + i * 0.16;
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(notas[i], inicio);
        osc.frequency.exponentialRampToValueAtTime(
          notas[i] * (i % 2 === 0 ? 1.12 : 0.93),
          inicio + 0.13
        );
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
        g.gain.linearRampToValueAtTime(0.014, ini + 0.014);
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
        g.gain.linearRampToValueAtTime(0.026, ini + 0.08);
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
      periodoAtual = periodo || "amanhecer";
      limparTimersFauna();
      if (!ambienteAtivo || !ctx) {
        return;
      }

      if (gainCigarra) {
        var alvoCig = periodoAtual === "meiodia" ? 0.013 : 0.0001;
        gainCigarra.gain.setTargetAtTime(alvoCig, ctx.currentTime, 0.5);
      }

      if (periodoAtual === "amanhecer") {
        setTimeout(function () {
          tocarPassaro(panPassaroEsq, "manha");
        }, 700);
        timers.push(
          setInterval(function () {
            tocarPassaro(panPassaroEsq, "manha");
          }, 4800)
        );
        timers.push(
          setInterval(function () {
            tocarPassaro(panPassaroDir, "manha");
          }, 6800)
        );
      } else if (periodoAtual === "meiodia") {
        timers.push(
          setInterval(function () {
            tocarPassaro(panPassaroDir, "manha");
          }, 8800)
        );
      } else if (periodoAtual === "pordosol") {
        setTimeout(function () {
          tocarPassaro(panPassaroEsq, "tarde");
        }, 900);
        timers.push(
          setInterval(function () {
            tocarPassaro(panPassaroEsq, "tarde");
          }, 7400)
        );
        timers.push(
          setInterval(function () {
            tocarGrilo(panGriloDir, 4150);
          }, 3100)
        );
      } else if (periodoAtual === "crepusculo") {
        setTimeout(function () {
          tocarGrilo(panGriloEsq, 4280);
        }, 500);
        setTimeout(function () {
          tocarGrilo(panGriloDir, 4520);
        }, 1350);
        timers.push(
          setInterval(function () {
            tocarGrilo(panGriloEsq, 4280);
          }, 2250)
        );
        timers.push(
          setInterval(function () {
            tocarGrilo(panGriloDir, 4520);
          }, 2850)
        );
        timers.push(setInterval(tocarCoruja, 18000));
      }
    }

    function iniciarAmbiente() {
      if (!garantirContexto()) {
        return false;
      }
      if (ambienteAtivo) {
        aplicarGanhoSuave(0.35);
        return true;
      }
      var agora = ctx.currentTime;

      var panRio = criarPanner(3.0, 0.1, -3.5);
      var srcRio = ctx.createBufferSource();
      srcRio.buffer = bufferRuido;
      srcRio.loop = true;
      var filtRio = ctx.createBiquadFilter();
      filtRio.type = "bandpass";
      filtRio.frequency.value = 940;
      filtRio.Q.value = 0.65;
      var gainRio = ctx.createGain();
      gainRio.gain.setValueAtTime(0.15, agora);

      var lfoRio = ctx.createOscillator();
      var lfoRioG = ctx.createGain();
      lfoRio.frequency.value = 0.35;
      lfoRioG.gain.value = 175;
      lfoRio.connect(lfoRioG);
      lfoRioG.connect(filtRio.frequency);
      lfoRio.start();

      srcRio.connect(filtRio);
      filtRio.connect(gainRio);
      gainRio.connect(panRio);
      srcRio.start();

      var panBrisa = criarPanner(-4.5, 3.2, -4.5);
      var srcBrisa = ctx.createBufferSource();
      srcBrisa.buffer = bufferRuido;
      srcBrisa.loop = true;
      var filtBrisa = ctx.createBiquadFilter();
      filtBrisa.type = "lowpass";
      filtBrisa.frequency.value = 420;
      var gainBrisa = ctx.createGain();
      gainBrisa.gain.setValueAtTime(0.095, agora);
      srcBrisa.connect(filtBrisa);
      filtBrisa.connect(gainBrisa);
      gainBrisa.connect(panBrisa);
      srcBrisa.start();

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

      panPassaroEsq = criarPanner(-6.5, 4.5, -5.5);
      panPassaroDir = criarPanner(7.0, 5.0, -4.5);
      panGriloEsq = criarPanner(-5.0, 0.5, -3.5);
      panGriloDir = criarPanner(5.8, 0.5, -3.2);
      panCoruja = criarPanner(-9.0, 6.5, -10.0);

      nosBase = [srcRio, lfoRio, srcBrisa, srcCig];
      ambienteAtivo = true;
      aplicarGanhoSuave(0.6);
      aplicarFaunaPeriodo(periodoAtual);
      return true;
    }

    function pararAmbienteImediato() {
      limparTimersFauna();
      for (var i = 0; i < nosBase.length; i++) {
        try {
          nosBase[i].stop();
        } catch (e) {}
      }
      nosBase = [];
      gainCigarra = null;
      ambienteAtivo = false;
    }

    function fadeOutEParar(duracaoSegundos) {
      var seg = duracaoSegundos || 1.8;
      if (!ambienteAtivo) {
        return;
      }
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, seg * 0.35);
      }
      setTimeout(function () {
        pararAmbienteImediato();
      }, Math.round(seg * 1000));
    }

    function tocarSinoSuave() {
      if (!garantirContexto()) {
        return false;
      }
      var t = ctx.currentTime;
      // Harmonicos suaves de tigela tibetana
      var harmonicos = [
        { freq: 256, ganho: 0.14, decay: 4.2 },
        { freq: 512.8, ganho: 0.05, decay: 3.1 },
        { freq: 769.5, ganho: 0.025, decay: 2.2 }
      ];
      harmonicos.forEach(function (h) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(h.freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(h.ganho, t + 0.045);
        g.gain.exponentialRampToValueAtTime(0.0001, t + h.decay);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + h.decay + 0.08);
      });
      return true;
    }

    // Sintese acustica de passos conforme o terreno real (madeira, cascalho ou terra/folhas)
    function tocarPasso(terreno) {
      if (!garantirContexto()) {
        return false;
      }
      var t = ctx.currentTime;
      var varPitch = 0.9 + Math.random() * 0.22;

      if (terreno === "madeira") {
        // Batida oca de tabua de madeira (ressonancia grave curta + toque da sola)
        var osc = ctx.createOscillator();
        var gOsc = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(175 * varPitch, t);
        osc.frequency.exponentialRampToValueAtTime(72 * varPitch, t + 0.085);
        gOsc.gain.setValueAtTime(0.0001, t);
        gOsc.gain.linearRampToValueAtTime(0.11, t + 0.008);
        gOsc.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
        osc.connect(gOsc);
        gOsc.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.11);

        var srcM = ctx.createBufferSource();
        srcM.buffer = bufferRuido;
        var fM = ctx.createBiquadFilter();
        fM.type = "bandpass";
        fM.frequency.value = 880 * varPitch;
        fM.Q.value = 2.6;
        var gM = ctx.createGain();
        gM.gain.setValueAtTime(0.0001, t);
        gM.gain.linearRampToValueAtTime(0.055, t + 0.006);
        gM.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        srcM.connect(fM);
        fM.connect(gM);
        gM.connect(ctx.destination);
        srcM.start(t, Math.random() * 1.5, 0.08);
      } else if (terreno === "cascalho") {
        // Micro-estalos de pedrinhas se acomodando na margem
        for (var k = 0; k < 3; k++) {
          var atraso = k * 0.028 + Math.random() * 0.012;
          var srcC = ctx.createBufferSource();
          srcC.buffer = bufferRuido;
          var fC = ctx.createBiquadFilter();
          fC.type = "bandpass";
          fC.frequency.value = (2200 + k * 550) * varPitch;
          fC.Q.value = 2.2;
          var gC = ctx.createGain();
          gC.gain.setValueAtTime(0.0001, t + atraso);
          gC.gain.linearRampToValueAtTime(0.048 - k * 0.01, t + atraso + 0.007);
          gC.gain.exponentialRampToValueAtTime(0.0001, t + atraso + 0.055);
          srcC.connect(fC);
          fC.connect(gC);
          gC.connect(ctx.destination);
          srcC.start(t + atraso, Math.random() * 1.5, 0.07);
        }
      } else {
        // Terra + leve farfalhar de folhas secas
        var srcT = ctx.createBufferSource();
        srcT.buffer = bufferRuido;
        var fT = ctx.createBiquadFilter();
        fT.type = "lowpass";
        fT.frequency.value = 460 * varPitch;
        var gT = ctx.createGain();
        gT.gain.setValueAtTime(0.0001, t);
        gT.gain.linearRampToValueAtTime(0.075, t + 0.014);
        gT.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        srcT.connect(fT);
        fT.connect(gT);
        gT.connect(ctx.destination);
        srcT.start(t, Math.random() * 1.5, 0.13);

        var srcF = ctx.createBufferSource();
        srcF.buffer = bufferRuido;
        var fF = ctx.createBiquadFilter();
        fF.type = "bandpass";
        fF.frequency.value = 1750 * varPitch;
        fF.Q.value = 1.6;
        var gF = ctx.createGain();
        gF.gain.setValueAtTime(0.0001, t + 0.01);
        gF.gain.linearRampToValueAtTime(0.028, t + 0.028);
        gF.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        srcF.connect(fF);
        fF.connect(gF);
        gF.connect(ctx.destination);
        srcF.start(t + 0.01, Math.random() * 1.5, 0.14);
      }
      return true;
    }

    function definirVolume(nivel) {
      volumeBase = Math.max(0, Math.min(1, Number(nivel)));
      aplicarGanhoSuave(0.3);
    }

    function definirModoVozAoVivo(ativo) {
      modoVozAoVivo = !!ativo;
      aplicarGanhoSuave(0.35);
    }

    function carregarArquivoLocal(arquivo) {
      if (!arquivo) {
        return null;
      }
      if (audioLocalEl) {
        audioLocalEl.pause();
      }
      if (audioLocalUrl) {
        URL.revokeObjectURL(audioLocalUrl);
      }
      audioLocalUrl = URL.createObjectURL(arquivo);
      audioLocalEl = new Audio(audioLocalUrl);
      return arquivo.name;
    }

    function tocarAudioLocal() {
      if (!audioLocalEl) {
        return false;
      }
      audioLocalEl.play().catch(function () {});
      return true;
    }

    function pausarAudioLocal() {
      if (audioLocalEl) {
        audioLocalEl.pause();
      }
    }

    function pararAudioLocal() {
      if (audioLocalEl) {
        audioLocalEl.pause();
        audioLocalEl.currentTime = 0;
      }
    }

    return {
      destravarAudio: garantirContexto,
      iniciarAmbiente: iniciarAmbiente,
      pararAmbiente: pararAmbienteImediato,
      fadeOutEParar: fadeOutEParar,
      definirPeriodo: aplicarFaunaPeriodo,
      definirVolume: definirVolume,
      definirModoVozAoVivo: definirModoVozAoVivo,
      tocarSinoSuave: tocarSinoSuave,
      tocarPasso: tocarPasso,
      carregarArquivoLocal: carregarArquivoLocal,
      tocarAudioLocal: tocarAudioLocal,
      pausarAudioLocal: pausarAudioLocal,
      pararAudioLocal: pararAudioLocal,
      estaAtivo: function () {
        return ambienteAtivo;
      }
    };
  }

  global.EvoluirAudioNatureza = {
    criarMotor: criarMotor
  };
})(window);
