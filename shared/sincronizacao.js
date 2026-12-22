/* Módulo Compartilhado de Sincronização em Tempo Real — Instituto Evoluir VR (D-006 / D-010 / D-011)
 *
 * Recursos:
 * - Suporte a Modo Firebase (tablet/computador <-> até 12 óculos Meta Quest 2)
 *   e Modo Local (teste rápido entre abas no mesmo computador).
 * - Usa automaticamente `EvoluirConfig.firebaseDbUrlPadrao` quando configurado,
 *   eliminando a necessidade de digitar URLs longas nos óculos.
 * - Identificação física opcional por etiqueta (#01 a #12 via ?oculos=01) e
 *   telemetria técnica 100% anônima (VR, áudio, FPS médio e latência).
 */
(function (global) {
  "use strict";

  var STORAGE_CONFIG_KEY = "evoluir_vr_sync_config_v2";
  var PRESENCA_TIMEOUT_MS = 28000;

  function obterConfigPadraoInstituto() {
    var cfg = global.EvoluirConfig || {};
    var salaPadrao = normalizarSala(cfg.salaPadrao || "EVOLUIR01") || "EVOLUIR01";
    var dbPadrao = "";
    if (cfg.firebaseDbUrlPadrao) {
      var v = validarDbUrl(cfg.firebaseDbUrlPadrao);
      if (v.valido) {
        dbPadrao = v.urlNormalizada;
      }
    }
    return {
      salaPadrao: salaPadrao,
      firebaseDbUrlPadrao: dbPadrao
    };
  }

  function normalizarSala(valor) {
    return String(valor || "")
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "")
      .slice(0, 24);
  }

  function normalizarNumeroOculos(valor) {
    var n = parseInt(String(valor || "").replace(/[^0-9]/g, ""), 10);
    if (!isNaN(n) && n >= 1 && n <= 24) {
      return n;
    }
    return 0;
  }

  function formatarEtiquetaOculos(num) {
    var n = normalizarNumeroOculos(num);
    if (!n) {
      return "";
    }
    return n < 10 ? "0" + n : String(n);
  }

  function validarSala(valor) {
    var sala = normalizarSala(valor);
    if (sala.length < 6) {
      return {
        valido: false,
        salaNormalizada: sala,
        erro: "O código da sala precisa ter pelo menos 6 letras ou números (ex.: EVOLUIR01)."
      };
    }
    return { valido: true, salaNormalizada: sala, erro: "" };
  }

  function validarDbUrl(valor) {
    var bruto = String(valor || "").trim();
    if (!bruto) {
      return {
        valido: false,
        urlNormalizada: "",
        erro: "Informe o endereço do seu Firebase Realtime Database."
      };
    }
    if (!/^https?:\/\//i.test(bruto)) {
      bruto = "https://" + bruto;
    }
    try {
      var parsed = new URL(bruto);
      var host = parsed.hostname.toLowerCase();
      var dominioValido =
        host.endsWith(".firebaseio.com") || host.endsWith(".firebasedatabase.app");
      if (!dominioValido) {
        return {
          valido: false,
          urlNormalizada: "",
          erro:
            "O endereço deve terminar em .firebaseio.com ou .firebasedatabase.app (copie da aba Realtime Database do Firebase)."
        };
      }
      return { valido: true, urlNormalizada: "https://" + host, erro: "" };
    } catch (e) {
      return {
        valido: false,
        urlNormalizada: "",
        erro: "Endereço inválido. Exemplo: https://seu-projeto-default-rtdb.firebaseio.com"
      };
    }
  }

  function lerConfigSalva() {
    try {
      var raw = global.localStorage.getItem(STORAGE_CONFIG_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
      var rawV1 = global.localStorage.getItem("evoluir_vr_sync_config_v1");
      if (rawV1) {
        return JSON.parse(rawV1);
      }
    } catch (e) {}
    return null;
  }

  function salvarConfig(cfg) {
    var padrao = obterConfigPadraoInstituto();
    var atual = lerConfigSalva() || {};
    var dbUrl = String(
      cfg.dbUrl !== undefined ? cfg.dbUrl : atual.dbUrl || padrao.firebaseDbUrlPadrao || ""
    ).trim();
    var modo =
      cfg.modo === "firebase"
        ? "firebase"
        : cfg.modo === "local"
          ? "local"
          : dbUrl
            ? "firebase"
            : "local";
    var numeroOculos =
      cfg.numeroOculos !== undefined
        ? normalizarNumeroOculos(cfg.numeroOculos)
        : normalizarNumeroOculos(atual.numeroOculos);

    var nova = {
      modo: modo,
      sala: normalizarSala(cfg.sala || atual.sala || padrao.salaPadrao) || padrao.salaPadrao,
      dbUrl: dbUrl,
      numeroOculos: numeroOculos
    };
    try {
      global.localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(nova));
    } catch (e) {}
    return nova;
  }

  function carregarConfig() {
    var padrao = obterConfigPadraoInstituto();
    var salva = lerConfigSalva();

    if (!salva) {
      salva = {
        modo: padrao.firebaseDbUrlPadrao ? "firebase" : "local",
        sala: padrao.salaPadrao,
        dbUrl: padrao.firebaseDbUrlPadrao,
        numeroOculos: 0
      };
    } else {
      if (!salva.dbUrl && padrao.firebaseDbUrlPadrao) {
        salva.dbUrl = padrao.firebaseDbUrlPadrao;
        salva.modo = "firebase";
      }
      if (!salva.sala) {
        salva.sala = padrao.salaPadrao;
      }
      salva.numeroOculos = normalizarNumeroOculos(salva.numeroOculos);
    }

    var params = new URLSearchParams(global.location.search || "");
    var paramModo = params.get("modo");
    var paramSala = params.get("sala");
    var paramDb = params.get("db");
    var paramOculos = params.get("oculos");

    var alterou = false;
    if (paramSala) {
      var s = normalizarSala(paramSala);
      if (s.length >= 6) {
        salva.sala = s;
        alterou = true;
      }
    }
    if (paramDb) {
      var v = validarDbUrl(paramDb);
      if (v.valido) {
        salva.dbUrl = v.urlNormalizada;
        salva.modo = "firebase";
        alterou = true;
      }
    }
    if (paramModo === "local" || paramModo === "firebase") {
      salva.modo = paramModo;
      alterou = true;
    }
    if (paramOculos !== null) {
      salva.numeroOculos = normalizarNumeroOculos(paramOculos);
      alterou = true;
    }

    if (alterou) {
      salvarConfig(salva);
    }

    return salva;
  }

  function gerarLinkOculos(cfg, caminhoRelativo, numeroOculos) {
    var padrao = obterConfigPadraoInstituto();
    var destino = caminhoRelativo || "./index.html";
    var base = new URL(destino, global.location.href);
    var sala = normalizarSala(cfg.sala || padrao.salaPadrao) || padrao.salaPadrao;
    var modo = cfg.modo === "firebase" ? "firebase" : "local";

    var usandoPadrao =
      modo === "firebase" &&
      padrao.firebaseDbUrlPadrao &&
      cfg.dbUrl &&
      validarDbUrl(cfg.dbUrl).urlNormalizada === padrao.firebaseDbUrlPadrao;

    if (usandoPadrao) {
      if (sala !== padrao.salaPadrao) {
        base.searchParams.set("sala", sala);
      }
    } else {
      base.searchParams.set("modo", modo);
      base.searchParams.set("sala", sala);
      if (modo === "firebase" && cfg.dbUrl) {
        var v = validarDbUrl(cfg.dbUrl);
        if (v.valido) {
          base.searchParams.set("db", v.urlNormalizada);
        }
      }
    }

    var etiq = formatarEtiquetaOculos(numeroOculos);
    if (etiq) {
      base.searchParams.set("oculos", etiq);
    }
    return base.toString();
  }

  function gerarLinksFrota12(cfg, caminhoRelativo) {
    var lista = [];
    for (var i = 1; i <= 12; i++) {
      lista.push({
        numero: i,
        etiqueta: "#" + formatarEtiquetaOculos(i),
        url: gerarLinkOculos(cfg, caminhoRelativo || "./index.html", i)
      });
    }
    return lista;
  }

  function filtrarPresencaAtiva(mapa) {
    var agora = Date.now();
    var ativos = [];
    if (!mapa || typeof mapa !== "object") {
      return ativos;
    }
    Object.keys(mapa).forEach(function (chave) {
      var item = mapa[chave];
      if (!item || typeof item !== "object") {
        return;
      }
      var ts = Number(item.ts || 0);
      if (agora - ts <= PRESENCA_TIMEOUT_MS) {
        ativos.push({
          id: chave,
          numeroOculos: normalizarNumeroOculos(item.numeroOculos),
          vr: !!item.vr,
          audioAtivo: !!item.audioAtivo,
          fps: Number(item.fps || 0),
          latenciaMs: item.latenciaMs !== undefined ? Number(item.latenciaMs) : null,
          ts: ts
        });
      }
    });
    ativos.sort(function (a, b) {
      if (a.numeroOculos && b.numeroOculos) {
        return a.numeroOculos - b.numeroOculos;
      }
      if (a.numeroOculos) {
        return -1;
      }
      if (b.numeroOculos) {
        return 1;
      }
      return a.id.localeCompare(b.id);
    });
    return ativos;
  }

  function gerarIdAnonimo(numeroOculos, idForcado) {
    if (idForcado) {
      return String(idForcado).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
    }
    var etiq = formatarEtiquetaOculos(numeroOculos);
    if (etiq) {
      return "oculos-" + etiq;
    }
    var key = "evoluir_vr_anon_headset_id";
    try {
      var existente = global.sessionStorage.getItem(key);
      if (existente) {
        return existente;
      }
      var novo = "oc-" + Math.random().toString(36).slice(2, 8);
      global.sessionStorage.setItem(key, novo);
      return novo;
    } catch (e) {
      return "oc-" + Math.random().toString(36).slice(2, 8);
    }
  }

  function sanitizarPresenca(info, numeroFallback) {
    var dados = info || {};
    var payload = {
      numeroOculos: normalizarNumeroOculos(
        dados.numeroOculos !== undefined ? dados.numeroOculos : numeroFallback
      ),
      vr: !!dados.vr,
      audioAtivo: !!dados.audioAtivo,
      fps: dados.fps ? Math.round(Number(dados.fps)) : 0,
      ts: Date.now()
    };
    if (dados.latenciaMs !== undefined && dados.latenciaMs !== null && !isNaN(dados.latenciaMs)) {
      payload.latenciaMs = Math.max(0, Math.min(15000, Math.round(Number(dados.latenciaMs))));
    }
    return payload;
  }

  function conectar(cfg, callbacks) {
    var opts = callbacks || {};
    var onStatus = opts.onStatus || function () {};
    var onEstado = opts.onEstado || function () {};
    var onPresenca = opts.onPresenca || function () {};
    var subcaminhoEstado = opts.subcaminhoEstado || "regulacao";

    var vSala = validarSala(cfg.sala);
    if (!vSala.valido) {
      onStatus("erro", vSala.erro);
      return null;
    }
    var sala = vSala.salaNormalizada;
    var numeroOculos = normalizarNumeroOculos(cfg.numeroOculos);
    var idAnonimo = gerarIdAnonimo(numeroOculos, opts.idForcado);
    var fechado = false;
    var timerPresencaEnvio = null;
    var timerPresencaLeitura = null;

    // -----------------------------------------------------------------------
    // MODO LOCAL: BroadcastChannel + localStorage (entre abas no mesmo PC)
    // -----------------------------------------------------------------------
    if (cfg.modo !== "firebase") {
      var chaveEstado = "evoluir_vr_" + subcaminhoEstado + "_estado_" + sala;
      var chavePresenca = "evoluir_vr_" + subcaminhoEstado + "_oculos_" + sala;
      var canal = null;

      function lerMapaPresencaLocal() {
        try {
          var raw = global.localStorage.getItem(chavePresenca);
          return raw ? JSON.parse(raw) : {};
        } catch (e) {
          return {};
        }
      }

      function salvarMapaPresencaLocal(mapa) {
        try {
          global.localStorage.setItem(chavePresenca, JSON.stringify(mapa));
        } catch (e) {}
      }

      function notificarPresencaLocal() {
        onPresenca(filtrarPresencaAtiva(lerMapaPresencaLocal()));
      }

      if (typeof global.BroadcastChannel === "function") {
        canal = new global.BroadcastChannel("evoluir_vr_" + subcaminhoEstado + "_" + sala);
        canal.onmessage = function (evt) {
          if (!evt || !evt.data) {
            return;
          }
          if (evt.data.tipo === "estado" && evt.data.payload) {
            onEstado(evt.data.payload);
          } else if (evt.data.tipo === "presenca") {
            notificarPresencaLocal();
          }
        };
      }

      function onStorage(evt) {
        if (evt.key === chaveEstado && evt.newValue) {
          try {
            onEstado(JSON.parse(evt.newValue));
          } catch (e) {}
        } else if (evt.key === chavePresenca) {
          notificarPresencaLocal();
        }
      }
      global.addEventListener("storage", onStorage);

      onStatus("conectado", "Modo Local ativo • Sala " + sala + " (abas deste computador)");

      try {
        var existente = global.localStorage.getItem(chaveEstado);
        if (existente) {
          onEstado(JSON.parse(existente));
        }
      } catch (e) {}

      if (typeof opts.onPresenca === "function") {
        notificarPresencaLocal();
        timerPresencaLeitura = setInterval(notificarPresencaLocal, 5000);
      }

      function enviarPresencaLocal(info) {
        var mapa = lerMapaPresencaLocal();
        mapa[idAnonimo] = sanitizarPresenca(info, numeroOculos);
        salvarMapaPresencaLocal(mapa);
        if (canal) {
          canal.postMessage({ tipo: "presenca" });
        }
        if (typeof opts.onPresenca === "function") {
          notificarPresencaLocal();
        }
      }

      function removerPresencaLocal() {
        var mapa = lerMapaPresencaLocal();
        if (mapa[idAnonimo]) {
          delete mapa[idAnonimo];
          salvarMapaPresencaLocal(mapa);
          if (canal) {
            canal.postMessage({ tipo: "presenca" });
          }
        }
      }

      function iniciarPulsoOculosLocal(obterInfo) {
        clearInterval(timerPresencaEnvio);
        enviarPresencaLocal(obterInfo());
        timerPresencaEnvio = setInterval(function () {
          if (!fechado) {
            enviarPresencaLocal(obterInfo());
          }
        }, 7000);
        global.addEventListener("beforeunload", removerPresencaLocal);
      }

      return {
        modo: "local",
        sala: sala,
        idAnonimo: idAnonimo,
        testarConexao: function () {
          return Promise.resolve({
            ok: true,
            mensagem: "Modo Local pronto para testar entre abas deste computador (Sala " + sala + ")."
          });
        },
        enviarEstado: function (estado) {
          try {
            global.localStorage.setItem(chaveEstado, JSON.stringify(estado));
          } catch (e) {}
          if (canal) {
            canal.postMessage({ tipo: "estado", payload: estado });
          }
          return Promise.resolve({ ok: true });
        },
        atualizarPresencaOculos: enviarPresencaLocal,
        iniciarPulsoOculos: iniciarPulsoOculosLocal,
        desconectar: function () {
          fechado = true;
          clearInterval(timerPresencaEnvio);
          clearInterval(timerPresencaLeitura);
          removerPresencaLocal();
          global.removeEventListener("storage", onStorage);
          global.removeEventListener("beforeunload", removerPresencaLocal);
          if (canal) {
            canal.close();
            canal = null;
          }
        }
      };
    }

    // -----------------------------------------------------------------------
    // MODO FIREBASE: Realtime Database REST + Server-Sent Events (SSE)
    // -----------------------------------------------------------------------
    var vDb = validarDbUrl(cfg.dbUrl);
    if (!vDb.valido) {
      onStatus("erro", vDb.erro);
      return null;
    }

    var baseSalaUrl = vDb.urlNormalizada + "/salas/" + encodeURIComponent(sala);
    var endpointEstado = baseSalaUrl + "/" + encodeURIComponent(subcaminhoEstado) + ".json";
    var endpointOculosTodos = baseSalaUrl + "/oculos.json";
    var endpointOculosEste = baseSalaUrl + "/oculos/" + encodeURIComponent(idAnonimo) + ".json";
    var eventSource = null;
    var estadoCache = {};

    onStatus("conectando", "Conectando ao servidor da sala • " + sala + "...");

    function interpretarErroHttp(status) {
      if (status === 401 || status === 403) {
        return "Permissão negada no Firebase (HTTP " + status + "). Confira as Regras do Realtime Database.";
      }
      if (status === 404) {
        return "Banco Firebase não encontrado (HTTP 404). Confira se o endereço foi copiado corretamente.";
      }
      return "Erro de comunicação com o Firebase (HTTP " + status + ").";
    }

    function aplicarPatch(path, dados) {
      if (!path || path === "/") {
        estadoCache = dados && typeof dados === "object" ? dados : {};
      } else {
        var chave = path.replace(/^\//, "");
        if (chave) {
          estadoCache[chave] = dados;
        }
      }
      if (estadoCache && Object.keys(estadoCache).length > 0) {
        onEstado(Object.assign({}, estadoCache));
      }
    }

    if (opts.apenasEscrita) {
      onStatus("conectado", "Conectado ao vivo • Sala " + sala);
    } else if (typeof global.EventSource === "function") {
      eventSource = new global.EventSource(endpointEstado);

      eventSource.addEventListener("open", function () {
        if (!fechado) {
          onStatus("conectado", "Conectado ao vivo • Sala " + sala);
        }
      });

      eventSource.addEventListener("put", function (evt) {
        if (fechado || !evt.data) {
          return;
        }
        try {
          var payload = JSON.parse(evt.data);
          onStatus("conectado", "Conectado ao vivo • Sala " + sala);
          aplicarPatch(payload.path, payload.data);
        } catch (e) {}
      });

      eventSource.addEventListener("patch", function (evt) {
        if (fechado || !evt.data) {
          return;
        }
        try {
          var payload = JSON.parse(evt.data);
          if (payload && payload.data && typeof payload.data === "object") {
            estadoCache = Object.assign({}, estadoCache, payload.data);
            onEstado(Object.assign({}, estadoCache));
          }
        } catch (e) {}
      });

      eventSource.addEventListener("cancel", function () {
        if (!fechado) {
          onStatus(
            "erro",
            "Conexão recusada pelas Regras do Firebase. Verifique se o código da sala tem 6+ caracteres."
          );
        }
      });

      eventSource.onerror = function () {
        if (!fechado) {
          onStatus("aviso", "Reconectando à sala " + sala + " (verifique Wi-Fi)...");
        }
      };
    } else {
      onStatus("erro", "Este navegador não suporta sincronização em tempo real.");
    }

    function buscarPresencaFirebase() {
      if (fechado) {
        return;
      }
      global
        .fetch(endpointOculosTodos, { method: "GET" })
        .then(function (resp) {
          if (!resp.ok) {
            return null;
          }
          return resp.json();
        })
        .then(function (dados) {
          if (!fechado) {
            onPresenca(filtrarPresencaAtiva(dados || {}));
          }
        })
        .catch(function () {});
    }

    if (typeof opts.onPresenca === "function") {
      buscarPresencaFirebase();
      timerPresencaLeitura = setInterval(buscarPresencaFirebase, 7000);
    }

    function atualizarPresencaFirebase(info) {
      if (fechado) {
        return Promise.resolve();
      }
      return global
        .fetch(endpointOculosEste, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sanitizarPresenca(info, numeroOculos))
        })
        .catch(function () {});
    }

    function removerPresencaFirebase() {
      try {
        global.fetch(endpointOculosEste, { method: "DELETE", keepalive: true }).catch(function () {});
      } catch (e) {}
    }

    function iniciarPulsoOculosFirebase(obterInfo) {
      clearInterval(timerPresencaEnvio);
      atualizarPresencaFirebase(obterInfo());
      timerPresencaEnvio = setInterval(function () {
        if (!fechado) {
          atualizarPresencaFirebase(obterInfo());
        }
      }, 9000);
      global.addEventListener("beforeunload", removerPresencaFirebase);
    }

    function testarConexao() {
      return global
        .fetch(endpointEstado, { method: "GET" })
        .then(function (resp) {
          if (!resp.ok) {
            return { ok: false, mensagem: interpretarErroHttp(resp.status) };
          }
          onStatus("conectado", "Conectado ao vivo • Sala " + sala);
          if (typeof opts.onPresenca === "function") {
            buscarPresencaFirebase();
          }
          return {
            ok: true,
            mensagem: "Conexão validada na sala " + sala + "!"
          };
        })
        .catch(function () {
          return {
            ok: false,
            mensagem: "Não foi possível alcançar o Firebase. Confira o Wi-Fi e o endereço do servidor."
          };
        });
    }

    function enviarEstado(estado) {
      return global
        .fetch(endpointEstado, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(estado)
        })
        .then(function (resp) {
          if (!resp.ok) {
            var msg = interpretarErroHttp(resp.status);
            onStatus("erro", msg);
            return { ok: false, mensagem: msg };
          }
          onStatus("conectado", "Conectado ao vivo • Sala " + sala);
          return { ok: true };
        })
        .catch(function () {
          var msg = "Sem conexão com o servidor ao enviar comando.";
          onStatus("erro", msg);
          return { ok: false, mensagem: msg };
        });
    }

    function desconectar() {
      fechado = true;
      clearInterval(timerPresencaEnvio);
      clearInterval(timerPresencaLeitura);
      removerPresencaFirebase();
      global.removeEventListener("beforeunload", removerPresencaFirebase);
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    }

    global.addEventListener("beforeunload", desconectar);

    return {
      modo: "firebase",
      sala: sala,
      idAnonimo: idAnonimo,
      testarConexao: testarConexao,
      enviarEstado: enviarEstado,
      atualizarPresencaOculos: atualizarPresencaFirebase,
      iniciarPulsoOculos: iniciarPulsoOculosFirebase,
      desconectar: desconectar
    };
  }

  global.EvoluirSync = {
    obterConfigPadraoInstituto: obterConfigPadraoInstituto,
    normalizarSala: normalizarSala,
    normalizarNumeroOculos: normalizarNumeroOculos,
    formatarEtiquetaOculos: formatarEtiquetaOculos,
    validarSala: validarSala,
    validarDbUrl: validarDbUrl,
    carregarConfig: carregarConfig,
    salvarConfig: salvarConfig,
    gerarLinkOculos: gerarLinkOculos,
    gerarLinksFrota12: gerarLinksFrota12,
    conectar: conectar
  };
})(window);
