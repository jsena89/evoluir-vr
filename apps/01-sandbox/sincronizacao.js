(function (global) {
  "use strict";

  var STORAGE_CONFIG_KEY = "evoluir_vr_sync_config_v1";

  function normalizarSala(valor) {
    var limpo = String(valor || "")
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "")
      .slice(0, 24);
    return limpo;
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
      var normalizada = "https://" + host;
      return { valido: true, urlNormalizada: normalizada, erro: "" };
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
    } catch (e) {}
    return null;
  }

  function salvarConfig(cfg) {
    var atual = lerConfigSalva() || {};
    var nova = {
      modo: cfg.modo === "firebase" ? "firebase" : "local",
      sala: normalizarSala(cfg.sala || atual.sala || "EVOLUIR01") || "EVOLUIR01",
      dbUrl: String(cfg.dbUrl !== undefined ? cfg.dbUrl : atual.dbUrl || "").trim()
    };
    try {
      global.localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(nova));
    } catch (e) {}
    return nova;
  }

  function carregarConfig() {
    var salva = lerConfigSalva() || {
      modo: "local",
      sala: "EVOLUIR01",
      dbUrl: ""
    };

    var params = new URLSearchParams(global.location.search || "");
    var paramModo = params.get("modo");
    var paramSala = params.get("sala");
    var paramDb = params.get("db");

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

    if (alterou) {
      salvarConfig(salva);
    }
    return salva;
  }

  function gerarLinkOculos(cfg) {
    var base = new URL("./index.html", global.location.href);
    base.searchParams.set("modo", cfg.modo === "firebase" ? "firebase" : "local");
    base.searchParams.set("sala", normalizarSala(cfg.sala || "EVOLUIR01") || "EVOLUIR01");
    if (cfg.modo === "firebase" && cfg.dbUrl) {
      var v = validarDbUrl(cfg.dbUrl);
      if (v.valido) {
        base.searchParams.set("db", v.urlNormalizada);
      }
    }
    base.hash = "estacao-6";
    return base.toString();
  }

  function conectar(cfg, callbacks) {
    var onStatus = (callbacks && callbacks.onStatus) || function () {};
    var onEstado = (callbacks && callbacks.onEstado) || function () {};

    var vSala = validarSala(cfg.sala);
    if (!vSala.valido) {
      onStatus("erro", vSala.erro);
      return null;
    }
    var sala = vSala.salaNormalizada;

    // -----------------------------------------------------------------------
    // MODO LOCAL: BroadcastChannel + localStorage (mesmo computador)
    // -----------------------------------------------------------------------
    if (cfg.modo !== "firebase") {
      var chaveEstado = "evoluir_vr_estado_" + sala;
      var canal = null;
      if (typeof global.BroadcastChannel === "function") {
        canal = new global.BroadcastChannel("evoluir_vr_sala_" + sala);
        canal.onmessage = function (evt) {
          if (evt && evt.data) {
            onEstado(evt.data);
          }
        };
      }

      function onStorage(evt) {
        if (evt.key === chaveEstado && evt.newValue) {
          try {
            onEstado(JSON.parse(evt.newValue));
          } catch (e) {}
        }
      }
      global.addEventListener("storage", onStorage);

      onStatus("conectado", "Modo Local ativo • Sala " + sala + " (entre abas deste navegador)");

      // Le ultimo estado salvo localmente, se houver
      try {
        var existente = global.localStorage.getItem(chaveEstado);
        if (existente) {
          onEstado(JSON.parse(existente));
        }
      } catch (e) {}

      return {
        modo: "local",
        sala: sala,
        testarConexao: function () {
          return Promise.resolve({
            ok: true,
            mensagem: "Modo Local pronto para testar entre abas deste computador."
          });
        },
        enviarEstado: function (estado) {
          try {
            global.localStorage.setItem(chaveEstado, JSON.stringify(estado));
          } catch (e) {}
          if (canal) {
            canal.postMessage(estado);
          }
          return Promise.resolve({ ok: true });
        },
        desconectar: function () {
          global.removeEventListener("storage", onStorage);
          if (canal) {
            canal.close();
            canal = null;
          }
        }
      };
    }

    // -----------------------------------------------------------------------
    // MODO FIREBASE: Realtime Database REST + Server-Sent Events (SSE)
    // Sem API key no codigo; apenas o endereco publico do banco + codigo da sala.
    // -----------------------------------------------------------------------
    var vDb = validarDbUrl(cfg.dbUrl);
    if (!vDb.valido) {
      onStatus("erro", vDb.erro);
      return null;
    }

    var endpoint = vDb.urlNormalizada + "/salas/" + encodeURIComponent(sala) + ".json";
    var eventSource = null;
    var estadoCache = {};
    var fechado = false;

    onStatus("conectando", "Conectando ao Firebase • Sala " + sala + "...");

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

    if (typeof global.EventSource === "function") {
      eventSource = new global.EventSource(endpoint);

      eventSource.addEventListener("open", function () {
        if (!fechado) {
          onStatus("conectado", "Conectado ao Firebase • Sala " + sala);
        }
      });

      eventSource.addEventListener("put", function (evt) {
        if (fechado || !evt.data) {
          return;
        }
        try {
          var payload = JSON.parse(evt.data);
          onStatus("conectado", "Conectado ao Firebase • Sala " + sala);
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
            "Conexão recusada pelas Regras do Firebase. Verifique se o código da sala tem 6+ caracteres e se as Regras foram publicadas."
          );
        }
      });

      eventSource.onerror = function () {
        if (!fechado) {
          onStatus(
            "aviso",
            "Tentando reconectar ao Firebase (verifique internet, URL e Regras do banco)..."
          );
        }
      };
    } else {
      onStatus("erro", "Este navegador não suporta sincronização em tempo real (EventSource).");
    }

    function testarConexao() {
      return global
        .fetch(endpoint, { method: "GET" })
        .then(function (resp) {
          if (!resp.ok) {
            return { ok: false, mensagem: interpretarErroHttp(resp.status) };
          }
          onStatus("conectado", "Conectado ao Firebase • Sala " + sala);
          return {
            ok: true,
            mensagem: "Conexão com Firebase validada com sucesso na sala " + sala + "!"
          };
        })
        .catch(function () {
          return {
            ok: false,
            mensagem:
              "Não foi possível alcançar o Firebase. Confira sua conexão com a internet e o endereço colado."
          };
        });
    }

    function enviarEstado(estado) {
      return global
        .fetch(endpoint, {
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
          onStatus("conectado", "Conectado ao Firebase • Sala " + sala);
          return { ok: true };
        })
        .catch(function () {
          var msg = "Sem conexão com o Firebase ao enviar comando.";
          onStatus("erro", msg);
          return { ok: false, mensagem: msg };
        });
    }

    function desconectar() {
      fechado = true;
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    }

    global.addEventListener("beforeunload", desconectar);

    return {
      modo: "firebase",
      sala: sala,
      testarConexao: testarConexao,
      enviarEstado: enviarEstado,
      desconectar: desconectar
    };
  }

  global.EvoluirSync = {
    normalizarSala: normalizarSala,
    validarSala: validarSala,
    validarDbUrl: validarDbUrl,
    carregarConfig: carregarConfig,
    salvarConfig: salvarConfig,
    gerarLinkOculos: gerarLinkOculos,
    conectar: conectar
  };
})(window);
