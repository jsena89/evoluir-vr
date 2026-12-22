# Aplicativos VR (`apps/`)

Esta pasta guarda cada aplicativo de realidade virtual do Instituto Evoluir em sua própria subpasta, gerando um endereço próprio no GitHub Pages.

Aplicativos e etapas:
- `apps/00-fase0-cubo`: **Fase 0** — cena inicial com cubo 3D em A-Frame 1.6.0 para validar HTTPS, conforto sentado e modo VR no Meta Quest 2.
- `apps/01-sandbox`: **Fases 1 a 3 (pronto para validação no Quest 2)** — aplicativo Sandbox completo com Hub, 6 estações (Clima e Seleção, Controles/Mãos, Teleporte Confortável, Mídia 360°, Áudio Espacial 3D e Sincronização Remota via Firebase/Local) e Painel do Facilitador (`painel.html`).
- `apps/01b-santuario-realista`: **Laboratório Realista 3D (D-008 e D-009)** — santuário murado com PBR HD, água corrente caminhável no leito, barreiras físicas, passos por superfície, sons por período do dia, vibração tátil (haptics), manipulação de objetos 3D, 3 pontos de vista, condução de áudio guiado, presença de grupo, Realidade Mista (Passthrough Quest 2) e Flor de Lótus reativa à calma.
- `apps/02-sala-regulacao`: **Fases 4 a 7 (pronta para validação no Quest 2 e piloto interno)** — Sala de Regulação e Imersão Guiada Sincronizada para até 12 óculos Meta Quest 2 (`index.html`), Painel do Facilitador com mapa físico da frota `#01` a `#12` (`painel.html`) e ferramenta de Teste de Carga de rede (`teste-carga.html`), reaproveitando os módulos compartilhados de `shared/`.
- `apps/03-campo-sistemico`: **Aplicativo 03 (D-012)** — Campo Sistêmico 3D para cursos, workshops e vivências de Constelação Familiar e Psicodrama sob mediação humana, com 8 representantes anônimos (cores + números 1–8 + direção do olhar), troca de perspectiva (Observador, Vista Aérea e "olhar pelos olhos" de qualquer representante) e sincronização bidirecional ao vivo com Painel Mapa 2D (`painel.html`).
