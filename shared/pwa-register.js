/* Registro automático do Service Worker (PWA / Offline-First) — Instituto Evoluir VR */
(function (global) {
  "use strict";
  if ("serviceWorker" in global.navigator) {
    global.addEventListener("load", function () {
      var swUrl = new URL("../../sw.js", global.location.href);
      // No portal raiz (index.html), o caminho e ./sw.js
      if (!/\/apps\//.test(global.location.pathname)) {
        swUrl = new URL("./sw.js", global.location.href);
      }
      global.navigator.serviceWorker.register(swUrl.href).catch(function () {});
    });
  }
})(window);
