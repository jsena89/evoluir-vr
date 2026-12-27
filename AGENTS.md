# Regras deste projeto

## Sobre mim
- Não sou desenvolvedor. Explique em linguagem simples. Quem decide sou eu.

## Este ambiente
- Este ambiente é só para projetos pessoais. Nunca abra, leia ou use pastas, contas ou dados da Kunumi.

## Sempre
- Leia DECISOES.md antes de sugerir ou mudar algo. Registre lá toda decisão que eu aprovar, com data e motivo.
- Antes de cada mudança, salve a versão atual no Git. Depois que eu confirmar que funcionou, salve de novo com uma descrição simples.
- Se o projeto tiver uma versão usada por outras pessoas, toda mudança passa antes por uma versão de teste.
- Ao dizer que algo está pronto, diga como verificou: só leu o código ou testou de verdade. Comece pelo que não foi verificado.
- Se duas tentativas falharem, pare e diga "não sei", explicando o que falta.

## Nunca
- Usar dados reais de pessoas em exemplos ou testes. Só dados fictícios.
- Colocar senhas ou chaves no código.
- Gastar dinheiro, criar contas, publicar ou apagar arquivos sem eu pedir naquele momento.

## Regras permanentes para aplicativos VR do Instituto Evoluir
- **Hardware alvo:** frota de 12 óculos Meta Quest 2 com fones Audio-Technica, rodando no navegador nativo via WebXR em HTTPS.
- **Arquitetura:** criar cada novo aplicativo em uma subpasta própria dentro de `apps` e reaproveitar módulos já validados na pasta `shared`, como sincronização em tempo real, áudio espacial e controles de conforto visual.
- **Conforto visual e segurança:** projetar as experiências para participantes sentados, com duração prevista de 10 a 15 minutos, taxa de quadros estável e sem movimentos automáticos de câmera que provoquem enjoo virtual. Sempre incluir encerramento visual suave.
- **Operação em grupo:** nas aplicações voltadas a clientes e alunos, evitar menus complexos ou uso obrigatório de controles para o participante. O facilitador comanda tudo por um painel web simples no tablet ou computador.
- **Privacidade e LGPD:** nunca gravar voz, imagem ou dados identificáveis dos participantes em servidores externos, nem exigir login pessoal nos óculos.
- **Ética e linguagem:** separar com clareza o que é psicoterapia clínica conduzida por psicólogo, seguindo as normas do CFP, do que é curso, workshop ou terapia integrativa. Nunca incluir promessas de cura ou resultados garantidos nos textos das interfaces.
- **Tom de texto (sem adjetivação excessiva):** evitar adjetivos repetitivos ou forçados nas interfaces e descrições (como "suave", "com calma", "sereno", "acolhedor", "tranquilo", "gentil"). O ambiente, o som e o ritmo entregam a sensação — os textos devem ser curtos, objetivos e funcionais.
- **Regra para novas conversas:** sempre ler `AGENTS.md`, `DECISOES.md` e `docs/CONTEXTO_EVOLUIR.md` antes de propor ou construir qualquer aplicativo novo.
