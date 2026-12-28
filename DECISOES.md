# Registro de Decisões

## D-001 — Projeto pessoal separado da Kunumi
- **Data:** 19/12/2026
- **Decisão:** Este projeto é pessoal, desenvolvido no Antigravity com minha conta Google pessoal, totalmente separado dos projetos da Kunumi.
- **Motivo:** Manter total separação entre este projeto pessoal e pastas, contas, dados ou trabalhos da Kunumi.
- **Alternativas descartadas:** Usar conta, pastas ou ambiente da Kunumi para desenvolver o projeto.

## D-002 — Base técnica inicial em WebXR com A-Frame no GitHub Pages
- **Data:** 19/12/2026
- **Decisão:** A base técnica inicial será WebXR com A-Frame 1.6.0, HTML e JavaScript puro, hospedada no GitHub Pages em HTTPS.
- **Motivo:** Atualização imediata nos 12 óculos pelo navegador nativo, sem instalar APK e com custo zero.
- **Alternativas descartadas:** Unity com C# e Godot 4 com OpenXR (nesta etapa).

## D-003 — Estrutura única de fábrica de aplicativos VR
- **Data:** 19/12/2026
- **Decisão:** O repositório funcionará como um projeto único organizado nas pastas `docs`, `shared` e `apps`. Cada novo aplicativo ficará em sua própria subpasta dentro de `apps`, como `apps/01-sandbox` e `apps/02-sala-regulacao`, gerando um endereço próprio no GitHub Pages.
- **Motivo:** Permitir criar vários aplicativos VR do Instituto Evoluir com contexto permanente, organização clara e reaproveitamento de módulos validados.
- **Alternativas descartadas:** Criar um repositório separado para cada aplicativo ou manter todos os aplicativos misturados na mesma pasta.

## D-004 — Desenvolvimento em fases curtas com validação real no Meta Quest 2
- **Data:** 19/12/2026
- **Decisão:** O desenvolvimento seguirá fases curtas com validação real no Meta Quest 2 ao final de cada entrega: Fase 0 (infraestrutura no GitHub Pages e cubo 3D), Fases 1 a 3 (aplicativo Sandbox com 6 estações para testar controles, rastreamento de mãos, seleção pelo olhar, locomoção, mídia 360, áudio espacial e sincronização remota) e Fases 4 a 7 (Sala de Regulação e Imersão Guiada Sincronizada para 12 aparelhos, painel do facilitador, teste de carga na rede local e piloto interno).
- **Motivo:** Validar na prática cada recurso técnico, de conforto visual e de operação em grupo nos óculos antes de avançar para a etapa seguinte.
- **Alternativas descartadas:** Construir a Sala de Regulação completa de uma só vez sem validação gradual de infraestrutura e hardware.

## D-005 — Repositório pessoal no GitHub Pages e trava antes das Fases 4 a 7
- **Data:** 19/12/2026
- **Decisão:** O repositório público pessoal será `https://github.com/jsena89/evoluir-vr` (publicado em HTTPS via GitHub Pages). Enquanto o Meta Quest 2 não estiver disponível, podemos adiantar o Sandbox (Fases 1 a 3) com validação no navegador do computador, mas a validação real no Meta Quest 2 continua obrigatória antes de iniciar a Sala de Regulação (Fases 4 a 7).
- **Motivo:** Aproveitar o tempo sem os óculos para avançar o Sandbox de forma segura, sem correr o risco de construir a aplicação terapêutica principal sem validar conforto visual, interação e desempenho no aparelho real.
- **Alternativas descartadas:** Parar totalmente o desenvolvimento até ter o óculos em mãos; ou avançar até as Fases 4 a 7 sem validação prévia no Meta Quest 2.

## D-006 — Sincronização em tempo real com Firebase Realtime Database (plano gratuito)
- **Data:** 19/12/2026
- **Decisão:** Usar Firebase Realtime Database (Google, plano gratuito Spark, na conta Google pessoal do responsável) para sincronizar o painel do facilitador com os óculos Meta Quest 2 em tempo real, trafegando apenas comandos anônimos de estado da sala (sem dados pessoais, voz ou imagem) e sem gravar senhas ou chaves no código público.
- **Motivo:** Custo zero dentro do limite de 100 conexões simultâneas, não pausa o serviço por inatividade entre sessões do Instituto, funciona direto com GitHub Pages em HTTPS e reconecta óculos automaticamente ao estado atual da sala.
- **Alternativas descartadas:** Supabase Realtime gratuito (pausa após 7 dias sem uso); modo local entre abas isolado (não sincroniza tablet com os óculos); servidor local com HTTPS na sala (maior esforço operacional).

## D-007 — Interação intencional por clique/joystick e padrão visual mais legível e limpo
- **Data:** 19/12/2026
- **Decisão:** Adotar clique intencional (controle/joystick com laser no Meta Quest 2 ou mouse no computador) como forma padrão de seleção quando houver interação do usuário, deixando a seleção automática pelo olhar desativada por padrão (apenas como opção de teste isolado na Estação 1). Adotar fontes maiores nas placas 3D e interfaces, acabamento visual mais imersivo e opção para ocultar os menus e ver a tela 100% livre.
- **Motivo:** Evitar seleções acidentais por pessoas leigas em VR, facilitar a leitura com conforto visual e proporcionar uma experiência mais serena e sem poluição visual.
- **Alternativas descartadas:** Manter seleção automática pelo olhar ativa em todas as estações; manter interface mínima sem opção de ocultar controles.

## D-008 — Ambiente-teste realista em WebXR com boas práticas 3D (Santuário do Riacho)
- **Data:** 19/12/2026
- **Decisão:** Criar um ambiente-teste dedicado em `apps/01b-santuario-realista` aplicando boas práticas de criação 3D otimizadas para WebXR no Meta Quest 2: modelagem orgânica (terreno de vale, deck de madeira, árvores com galhos e pedras de rio), texturização PBR multi-canal (albedo, normal map, roughness e reflexo ambiental), shader de água correndo, animação orgânica de vento e pássaros voando, filtros cinematográficos (ACES Filmic, névoa atmosférica, raios de sol) e sistema de partículas leves.
- **Motivo:** Validar na prática o teto de realismo visual alcançável em WebXR no Meta Quest 2 mantendo taxa de quadros estável, conforto visual sentado e custo zero antes da Sala de Regulação (Fases 4 a 7).
- **Alternativas descartadas:** Migrar para motor nativo instalado via APK (Unity/Unreal) ou depender de vídeos 360° pesados nesta etapa.

## D-009 — Expansão do Santuário Realista como laboratório completo de capacidades do Quest 2
- **Data:** 19/12/2026
- **Decisão:** Acrescentar ao `apps/01b-santuario-realista` as 7 capacidades avançadas do Meta Quest 2 via WebXR: vibração tátil nos controles (haptics), pegar e posicionar objetos 3D, troca suave de pontos de vista (3 bancos com piscada), condução de áudio guiado (voz de teste + carregamento local de MP3/WAV sem envio a servidores), presença silenciosa de grupo (simulada e sincronizada), modo Realidade Mista (Passthrough `immersive-ar` no Quest 2) e reação suave do ambiente à calma do participante (Flor de Lótus 3D reativa à quietude).
- **Motivo:** Testar no Meta Quest 2, em um único ambiente-laboratório realista, todas as mecânicas que fundamentarão a Sala de Regulação e os futuros aplicativos do Instituto Evoluir.
- **Alternativas descartadas:** Criar 7 aplicativos separados só para testar cada recurso isoladamente antes da validação no óculos.

## D-010 — Arquitetura da Fase 4: Sala de Regulação Guiada (`apps/02-sala-regulacao`) e módulos em `shared/`
- **Data:** 21/12/2026
- **Decisão:** Após validação real bem-sucedida da Fase 0, do Sandbox e do Santuário no Meta Quest 2, iniciar a Fase 4 criando a **Sala de Regulação e Imersão Guiada Sincronizada** em `apps/02-sala-regulacao` e extrair módulos compartilhados validados para `shared/` (`config-instituto.js`, `sincronizacao.js`, `conforto-vr.js` e `audio-natureza.js`), com as seguintes definições aprovadas:
  1. **Conexão simplificada dos 12 óculos:** permitir endereço padrão do banco Firebase Realtime Database em `shared/config-instituto.js` (sem senhas ou chaves secretas no código público, apenas o endereço do servidor de salas anônimas protegido pelas Regras do Firebase) somado ao código curto da sala, eliminando a necessidade de digitar URLs longas nos óculos.
  2. **Cenário visual:** baseado no Santuário do Riacho (natureza realista PBR HD, água corrente, horários do dia, vento, 3 pontos de vista sentados e Flor de Lótus 3D com modo reativo à quietude e guia visual de respiração), otimizado para participantes sentados.
  3. **Áudio e condução:** som 3D da natureza nos fones Audio-Technica (com ajuste de volume e modo "voz ao vivo" pelo facilitador), conduzido ao vivo pelo facilitador na sala, com opção de disparar áudio gravado local (MP3/WAV) e sino suave de transição.
  4. **Interação do participante:** zero menus complexos e zero necessidade de controles nos óculos; o participante apenas senta, coloca os óculos e entra em VR, enquanto o facilitador comanda toda a vivência pelo painel web no tablet ou computador.
- **Motivo:** Eliminar o atrito operacional de digitar URLs nos 12 óculos, oferecer uma vivência serena e intuitiva para participantes leigos em VR e reaproveitar a base técnica já validada no Meta Quest 2.
- **Alternativas descartadas:** Exigir digitação manual da URL completa do Firebase em cada óculos; construir sala interna minimalista nesta primeira entrega; exigir uso de controles pelos participantes durante a vivência guiada.

## D-011 — Fases 5 a 7: Gestão da frota de 12 óculos, teste de carga de rede e guia do piloto interno
- **Data:** 22/12/2026
- **Decisão:** Após validação no computador da Fase 4 e definição do endereço padrão do Firebase do Instituto (`https://evoluir-vr-default-rtdb.firebaseio.com`) em `shared/config-instituto.js`, evoluir a Sala de Regulação para operação de frota (Fases 5 a 7):
  1. **Identificação física anônima (`#01` a `#12`):** cada óculos pode ser salvo nos Favoritos com `?oculos=01` a `?oculos=12` e envia apenas telemetria técnica anônima (status VR, áudio ativo, FPS médio e latência), sem qualquer dado pessoal.
  2. **Ferramenta de Teste de Carga (`apps/02-sala-regulacao/teste-carga.html`):** simulador automático de até 12 óculos simultâneos na rede local/Firebase para medir taxa de entrega e tempo de resposta antes de sessões reais.
  3. **Guia e Checklist do Piloto Interno (`docs/GUIA_PILOTO_SALA_REGULACAO.md`):** roteiro operacional de preparo dos 12 óculos, triagem, condução de 12 minutos, plano de contingência de rede e ficha anônima de avaliação do piloto.
- **Motivo:** Garantir previsibilidade técnica, conforto visual estável e operação tranquila com 12 participantes simultâneos no Instituto Evoluir antes de abrir para turmas reais.
- **Alternativas descartadas:** Testar a carga de rede apenas no dia do primeiro grupo real; identificar óculos por nome de participante (vedado por LGPD).

## D-012 — Aplicativo 03: Campo Sistêmico 3D (`apps/03-campo-sistemico`)
- **Data:** 22/12/2026
- **Decisão:** Construir o terceiro aplicativo da fábrica VR do Instituto Evoluir em `apps/03-campo-sistemico`, voltado a **cursos, workshops e vivências sistêmicas** (Constelação Familiar e Psicodrama sob mediação humana, sem caráter de psicoterapia clínica nem gravação de dados pessoais), com as 3 definições aprovadas:
  1. **Formato visual:** sala circular serena em tamanho real com representantes em escala humana, oferecendo troca suave de ponto de vista (com piscada, para participante sentado) entre **Observador na borda**, **Vista Aérea** (visão de cima como tabuleiro) e **"Olhar pelos olhos" de qualquer representante**.
  2. **Interação bidirecional:** o participante move e gira os representantes nos óculos usando o laser dos controles (ou mouse no computador), enquanto o facilitador acompanha ao vivo em um **mapa 2D interativo** no painel web e também pode mover, girar, adicionar/remover representantes ou trocar a perspectiva dos óculos (com opção de travar/destravar edição nos óculos).
  3. **Identificação 100% anônima (LGPD):** representantes identificados apenas por **8 cores distintas, números `1` a `8` e seta clara de direção do olhar**, sem palavras nem nomes reais.
- **Motivo:** Permitir vivências fenomenológicas ricas em perspectiva 3D e troca de papéis com total privacidade (LGPD), conforto visual sentado e sincronização em tempo real reaproveitando `shared/`.
- **Alternativas descartadas:** Usar nomes ou rótulos de texto sobre os representantes; restringir apenas a mesa pequena ou apenas controle unilateral do facilitador.

## D-013 — Identidade Visual Oficial do Instituto Evoluir e Redesign UX para Operadores Leigos
- **Data:** 22/12/2026
- **Decisão:** Adotar a identidade visual oficial do Instituto Evoluir em todo o ecossistema VR (Portal, Sala de Regulação, Painel do Facilitador, Teste de Carga e Campo Sistêmico 3D) por meio de `shared/tema-evoluir.css` e dos ativos oficiais do logo com transparência (`shared/assets/logo-evoluir.png` e `shared/assets/logo-evoluir-branco.png`), utilizando a paleta da marca (Roxo Evoluir `#612272`, Ciano Instituto `#089EC2`, Esmeralda `#1F8A6B` e Âmbar `#D88A29`) e redesign completo de UX focado em facilitadores leigos em tecnologia:
  1. **Linguagem humana e acolhedora:** substituir jargões técnicos na interface principal por frases claras de ação, mantendo configurações técnicas recolhidas no rodapé.
  2. **Operação em 1 toque no tablet:** cabeçalho fixo com logo, status imediato e encerramento acessível; etapas numeradas com ícones claros; feedback instantâneo (toast de confirmação) a cada comando enviado.
  3. **Separação clara no Portal:** destacar no topo os aplicativos prontos para vivências e cursos (*Sala de Regulação* e *Campo Sistêmico 3D*) separados dos ambientes de laboratório/testes.
- **Motivo:** Tornar o uso diário das aplicações VR intuitivo, acolhedor e confiável para qualquer profissional da equipe do Instituto Evoluir sem conhecimento técnico, reforçando a identidade visual da marca.
- **Alternativas descartadas:** Manter visual genérico cinza/verde sem o logo oficial; expor parâmetros técnicos de servidor na tela principal do facilitador.

## D-014 — Salto gráfico 3D do Santuário (modelos `.glb` + luz fotográfica HDRI) e App 04 (Abertura Assinatura Evoluir)
- **Data:** 22/12/2026
- **Decisão:** Elevar o nível gráfico mantendo WebXR em 1 clique no Meta Quest 2 (custo zero):
  1. **Santuário Fotorealista (`apps/02-sala-regulacao`):** substituir os elementos geométricos básicos do Santuário por **modelos 3D profissionais em `.glb` (licença pública CC0 — Poly Haven)** de árvores, pedras, samambaias e elementos naturais, combinados com **céus fotográficos 360° (HDRI/equiretangular)** e iluminação real baseada em imagem (`PMREMGenerator`), mantendo taxa de quadros estável para 12 Meta Quest 2.
  2. **App 04 — Abertura Assinatura Instituto Evoluir (`apps/04-abertura-evoluir`):** criar experiência coletiva sincronizada de 3 a 5 minutos para abertura/fechamento de cursos e workshops nos 12 óculos simultaneamente, com coreografia 3D de partículas que formam a **Espiral Luminosa do Instituto Evoluir**, trilha sonora espacial harmônica e painel do facilitador com modo automático de 1 clique ou manual.
- **Motivo:** Aumentar drasticamente o realismo visual e o impacto emocional da imersão para a apresentação e uso no Instituto Evoluir sem exigir instalação de APK nos 12 óculos.
- **Alternativas descartadas:** Migrar imediatamente para Unity/Godot com instalação manual de APK nos 12 aparelhos; manter apenas primitivas geométricas no Santuário.

## D-015 — Blindagem de Segurança, Offline-First e Melhorias de UX/UI (Auditoria Completa)
- **Data:** 27/12/2026
- **Decisão:** Aplicar integralmente os 12 ajustes aprovados na auditoria de Segurança e UX/UI:
  1. **Segurança e Validação:** criar regras rígidas com `.validate` de tipos/faixas/tamanhos em `docs/FIREBASE_REGRAS_SEGURAS.json`, gerador de código privado de sessão (`EV-XXXXXX`) nos painéis, sanitização estrita de todos os dados recebidos nos óculos, bloqueio de sobrescrita de servidor via `?db=` na URL quando houver servidor padrão configurado, `.gitignore` na raiz e remoção do e-mail pessoal do documento público `DECISOES.md`.
  2. **Offline-First e Independência de CDN:** hospedar cópia local do A-Frame 1.6.0 em `shared/vendor/aframe-1.6.0.min.js`, adicionar `manifest.json` e Service Worker (`sw.js`) com cache leve para funcionamento resiliente mesmo se o Wi-Fi oscilar.
  3. **Erros Amigáveis e Monitoramento:** substituir códigos técnicos HTTP na tela principal por avisos calmos em português + banner destacado quando a internet cair, guardando detalhes técnicos apenas em diagnóstico recolhido.
  4. **Ergonomia Mobile, Foco e Simplicidade:** recolher o Passo 3 (ajustes avançados) na Sala de Regulação (Lei de Hick), ocultar console 3D fora do VR no Campo Sistêmico, garantir botões >= 44px e barra inferior na zona do polegar no celular (Lei de Fitts), confirmação em 2 toques no botão de encerrar, progresso real de carregamento dos modelos 3D no Santuário e eliminação de `innerHTML` dinâmico.
- **Motivo:** Garantir operação segura, estável, intuitiva e sem acidentes em turmas reais no Instituto Evoluir, tanto em tablet quanto em celular e Meta Quest 2.
- **Alternativas descartadas:** Depender de CDN externo para o motor 3D; manter 42 botões abertos na tela principal; permitir encerramento acidental em 1 toque sem confirmação.

## D-016 — Diretriz de linguagem limpa (sem adjetivação excessiva) em todas as telas
- **Data:** 27/12/2026
- **Decisão:** Remover adjetivos repetitivos e verborragia ("suave", "com calma", "tranquilo", "sereno", "confortavelmente", "cristalino", "sem pressa") de todas as interfaces, botões, frases e avisos do Portal, Sala de Regulação, Campo Sistêmico 3D, Abertura Instituto Evoluir e módulos compartilhados (`shared/config-instituto.js`, `shared/conforto-vr.js`), adotando essa diretriz permanentemente no `AGENTS.md`.
- **Motivo:** Transmitir presença e clareza pela própria experiência visual, sonora e espacial, evitando textos artificiais, pedantes ou maçantes.
- **Alternativas descartadas:** Manter descrições longas e adjetivadas nos botões e telas de entrada.

## D-017 — Salto Gráfico v2 no Santuário (6 técnicas 3D otimizadas para Quest 2)
- **Data:** 28/12/2026
- **Decisão:** Aplicar na Sala de Regulação (`apps/02-sala-regulacao/cena-regulacao.js`) o pacote de 6 melhorias gráficas otimizadas para WebXR a 72 FPS no Meta Quest 2:
  1. **Instance Scattering (`InstancedMesh`):** ~1.900 tufos de grama com animação de vento em shader + 420 seixos nas margens e no leito submerso do riacho (apenas 2 draw calls).
  2. **Ambient Occlusion de contato (`InstancedMesh`):** sombras de contato no chão sob o deck, lanternas, árvores, arbustos, samambaias e rochas (1 draw call) + mapa de umidade (`roughnessMap`) na borda do deck.
  3. **Água translúcida nas margens com caustics:** transparência progressiva nas bordas revelando o leito real de seixos sob a água rasa.
  4. **Translucidez solar (SSS leve) + feixes volumétricos falsos + halos nas lanternas:** luz atravessando pontas da grama/folhagens, feixes solares diagonais entre as árvores no Amanhecer/Pôr do Sol e halo aditivo nas lanternas (substituto leve de Bloom em VR).
  5. **Anel de floresta distante em Billboard:** horizonte 360° em camadas de mata contínua atrás dos muros (1 draw call), adaptado aos 4 horários.
  6. **Batching estático:** fusão das malhas de muros, capitéis e estrutura de madeira do deck em apenas 3 draw calls.
- **Motivo:** Elevar o realismo visual e a profundidade espacial do Santuário mantendo custo de GPU compatível com 72 FPS nos 12 Meta Quest 2 e evitando técnicas que geram enjoo em VR (Motion Blur e Depth of Field).
- **Alternativas descartadas:** Pós-processamento pesado (Bloom real, SSAO, Planar Reflection, DoF e Motion Blur) incompatíveis com conforto visual e desempenho em WebXR móvel.

## D-018 — Reforma de Realismo v3 do Santuário (Vale Aberto, Deck com Tábuas, Lanternas Reais e 10 Modelos Quantizados)
- **Data:** 28/12/2026
- **Decisão:** Aplicar na Sala de Regulação (`apps/02-sala-regulacao/cena-regulacao.js`) e em `shared/assets/3d/` a reforma completa aprovada após revisão visual:
  1. **Vegetação enxuta, variada e sem invasão do deck:** remover a grama instanciada, reduzir pela metade a quantidade de árvores e arbustos repetidos, aplicar trava de exclusão ao redor do deck e incluir 5 novos modelos 3D reais CC0 da Poly Haven (`shrub_02`, `shrub_04`, `calathea_orbifolia_01`, `tree_stump_01` e `wooden_lantern_01`), totalizando 10 modelos variados.
  2. **Vale aberto sem muro reto:** substituir o muro cinza retilíneo por terreno amplo (54×54 m) com encostas naturais, mistura de solo (terra úmida, musgo, cascalho e manchas de folhas secas) e 360 folhas secas caídas em `InstancedMesh`.
  3. **Primeiro plano real:** refazer o deck com 22 tábuas individuais com frestas e vigas estruturais (unidos via Batching), remover o guarda-corpo que cortava a linha de visão e apoiar as 2 lanternas de madeira reais escaneadas (`wooden_lantern_01`) com luz quente e halo.
  4. **Atmosfera e vida em movimento:** adicionar névoa baixa deslizando sobre o riacho, anéis de espuma ao redor das rochas na margem, 42 folhas soltas caindo no vento (*Object Pooling*), 3 libélulas perto da Flor de Lótus de dia e 115 vaga-lumes concentrados sobre o riacho no Crepúsculo.
  5. **Quantização e compressão:** comprimir texturas dos novos modelos (768 px JPEG) e quantizar todos os 10 `.gltf` com `KHR_mesh_quantization` (reduzindo o pacote total de 18 MB para 8,5 MB).
- **Motivo:** Corrigir excesso de repetição e invasão do deck, eliminar o aspecto artificial do muro reto e do guarda-corpo em primeiro plano e elevar a naturalidade do ambiente mantendo desempenho estável para 12 Meta Quest 2.
- **Alternativas descartadas:** Manter grama pontuda em shader, muro cinza retilíneo e 12 cópias idênticas da mesma árvore e arbusto.

## D-019 — Revisão Física do Santuário e Caminhada com Barreiras e Sons por Terreno
- **Data:** 28/12/2026
- **Decisão:** Revisar a coerência física de todos os elementos em `apps/02-sala-regulacao/cena-regulacao.js` e `shared/audio-natureza.js`, além de reativar a caminhada opcional pelo vale:
  1. **1 único Sol físico em arco real (Leste → Meio-Dia → Oeste):** remover as esferas/sprites artificiais de sol e lua que duplicavam o astro do HDRI; usar cúpula 360° rotacionada por horário (Amanhecer a Leste `+X`, Meio-Dia alto, Pôr do Sol 180° oposto a Oeste `-X`, Crepúsculo noturno real com lua do HDRI, sem pássaros/libélulas à noite).
  2. **Desmembramento dos kits `.gltf` + pivô exato na raiz:** separar as variantes individuais de `pachira_aquatica_01`, `shrub_02`, `shrub_03`, `calathea_orbifolia_01`, `fern_02` e `rock_moss_set_01`, normalizando cada peça com pivô na base `(0,0,0)` — eliminando árvores invadindo o deck/rio e o movimento vertical ("gangorra") no vento.
  3. **Assentamento real e folhas sob copas:** amostrar 5 pontos de altura sob cada peça para assentar rochas/troncos nas encostas sem flutuar, e vincular as folhas caindo às copas reais das árvores na direção do vento.
  4. **Caminhada opcional (WASD/Setas + analógico Quest 2 com giro 30°):** velocidade natural (`1,35 m/s`), acompanhamento de altura entre deck e vale, barreiras físicas reais (riacho, troncos, rochas, tocos, lanternas e limites do vale) e síntese acústica de passos diferente por terreno (`madeira`, `cascalho` e `terra/folhas`).
- **Motivo:** Garantir coerência física com o mundo real (iluminação, vento, posicionamento e colisão) e permitir explorar o cenário de novas perspectivas mantendo conforto em VR.
- **Alternativas descartadas:** Manter kits multi-árvore sem separação de variantes; manter dois sóis ou Sol nascendo e se pondo no mesmo quadrante; permitir atravessar troncos/pedras/rio ao caminhar.
