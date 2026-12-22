/* Configuração central compartilhada — Instituto Evoluir VR (D-010)
 *
 * IMPORTANTE (Privacidade e Segurança):
 * - NUNCA coloque senhas, API keys privadas ou dados pessoais aqui.
 * - O campo `firebaseDbUrlPadrao` aceita apenas o endereço público do seu
 *   Firebase Realtime Database (ex.: "https://seu-projeto-default-rtdb.firebaseio.com").
 * - Quando preenchido, todos os 12 óculos Meta Quest 2 conectam com 1 clique
 *   pelos Favoritos usando apenas o código curto da sala (sem digitar URL).
 */
(function (global) {
  "use strict";

  global.EvoluirConfig = {
    instituicao: "Instituto Evoluir",
    salaPadrao: "EVOLUIR01",
    firebaseDbUrlPadrao: "https://evoluir-vr-default-rtdb.firebaseio.com",
    duracaoSugeridaMinutos: 12,
    textoAutonomia:
      "Recurso auxiliar de realidade virtual sob mediação humana. Você pode fechar os olhos ou retirar os óculos a qualquer momento.",
    textoRetornoGradual:
      "Vivência encerrada. Retire os óculos com calma e permaneça sentado por 2 minutos antes de se levantar."
  };
})(window);
