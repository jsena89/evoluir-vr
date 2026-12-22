# Módulos Compartilhados (`shared/`)

Esta pasta guarda módulos já validados no Meta Quest 2 e reaproveitados entre os aplicativos VR do Instituto Evoluir (conforme `AGENTS.md` e `D-010`):

- **`config-instituto.js`** (`window.EvoluirConfig`): configuração institucional central (código padrão de sala, textos de autonomia e retorno gradual, e campo opcional para o endereço público do Firebase Realtime Database — sem senhas nem chaves).
- **`sincronizacao.js`** (`window.EvoluirSync`): sincronização em tempo real entre o Painel do Facilitador e até 12 óculos Meta Quest 2 (Modo Firebase ou Modo Local entre abas), incluindo contagem anônima de óculos conectados.
- **`audio-natureza.js`** (`window.EvoluirAudioNatureza` + componente A-Frame `ouvinte-natureza`): áudio espacial 3D HRTF da natureza (riacho, brisa, pássaros, grilos e coruja conforme horário do dia), modo "Voz ao Vivo" (redução suave de volume para condução falada), sino tibetano suave e reprodução local de MP3/WAV (zero envio à nuvem).
- **`conforto-vr.js`** (`window.EvoluirConforto`): piscada suave para troca de ponto de vista sentado (sem enjoo virtual) e encerramento visual gradual em VR/2D com aviso dos 2 minutos sentado.
- **`tema-evoluir.css`** e **`assets/`** (`logo-evoluir.png`, `logo-evoluir-branco.png`): identidade visual oficial do Instituto Evoluir (D-013) com paleta da marca (Roxo Evoluir, Ciano Instituto, Esmeralda e Âmbar) e componentes amigáveis para operadores leigos em tablet e computador.
