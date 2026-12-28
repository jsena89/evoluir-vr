/* Service Worker — Cache Offline-First Leve (Instituto Evoluir VR — D-015)
 *
 * Estratégia:
 * - Rede primeiro (Network-First) para páginas e scripts, mantendo tudo sempre atualizado;
 * - Se o Wi-Fi cair ou oscilar, entrega instantaneamente do cache local;
 * - Nunca intercepta nem armazena tráfego ao vivo do Firebase Realtime Database.
 */
var CACHE_NAME = "evoluir-vr-cache-v2";

var RECURSOS_ESSENCIAIS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./shared/tema-evoluir.css",
  "./shared/config-instituto.js",
  "./shared/sincronizacao.js",
  "./shared/audio-natureza.js",
  "./shared/conforto-vr.js",
  "./shared/pwa-register.js",
  "./shared/vendor/aframe-1.6.0.min.js",
  "./shared/assets/logo-evoluir.png",
  "./shared/assets/logo-evoluir-branco.png",
  "./apps/02-sala-regulacao/index.html",
  "./apps/02-sala-regulacao/painel.html",
  "./apps/02-sala-regulacao/cena-regulacao.js",
  "./apps/02-sala-regulacao/teste-carga.html",
  "./apps/03-campo-sistemico/index.html",
  "./apps/03-campo-sistemico/painel.html",
  "./apps/03-campo-sistemico/campo.js",
  "./apps/04-abertura-evoluir/index.html",
  "./apps/04-abertura-evoluir/painel.html",
  "./apps/04-abertura-evoluir/abertura.js"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(RECURSOS_ESSENCIAIS);
      })
      .catch(function () {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (chaves) {
      return Promise.all(
        chaves
          .filter(function (c) {
            return c !== CACHE_NAME;
          })
          .map(function (c) {
            return caches.delete(c);
          })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") {
    return;
  }
  var url = new URL(req.url);

  // Nunca intercepta o trafego em tempo real do Firebase
  if (
    url.hostname.endsWith(".firebaseio.com") ||
    url.hostname.endsWith(".firebasedatabase.app")
  ) {
    return;
  }

  // Apenas recursos da propria origem (GitHub Pages / localhost)
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then(function (resp) {
        if (resp && resp.status === 200) {
          var copia = resp.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copia).catch(function () {});
          });
        }
        return resp;
      })
      .catch(function () {
        return caches.match(req, { ignoreSearch: true });
      })
  );
});
