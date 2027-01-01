Primeiros passos
================

Requisitos
----------

* Um navegador baseado em Chromium (Chrome, Edge, Opera, Brave).
  Projetos em pasta usam a File System Access API, que exige Chromium.
  Abrir e salvar no armazenamento do navegador funciona em qualquer
  lugar onde o aplicativo carregue.
* Uma GPU com WebGL2. Sem ele, o aplicativo se recusa a iniciar e
  mostra uma mensagem explícita em vez de um canvas quebrado.

Instalando o aplicativo
-----------------------

* O aplicativo é instalável como PWA: no Chrome/Edge, abra a página e
  use Instalar (ícone da barra de endereço ou menu do navegador) para
  ter uma janela própria com ícone; em celulares, "Adicionar à tela
  inicial" faz o mesmo. O service worker pré-carrega a interface e os
  codecs embutidos, então a cópia instalada continua abrindo offline.
  Atualizações do service worker se aplicam sozinhas na próxima
  abertura. O fallback de navegação do service worker cobre apenas a
  interface do app: páginas em ``manual/`` (nos dois idiomas) são sempre
  carregadas da rede, então Ajuda > Manual e seus links internos abrem
  normalmente mesmo com o app controlado ou instalado. Em builds
  publicados, o shell desktop também consulta a
  página publicada a cada ~10 segundos e mostra um aviso **Atualização
  disponível — clique para recarregar** quando detecta uma publicação
  mais nova; clicar recarrega com uma query que fura o cache. A
  verificação é pulada em localhost e em builds com commit desconhecido;
  o shell móvel não tem esse aviso.
* O pacote zip autônomo extrai para uma única pasta
  ``GnumarusPaintingAndAnimationApp`` que pode ser servida por qualquer
  servidor web estático. O script ``serve.sh`` (Linux/macOS) usa
  ``python3 -m http.server 8000`` quando o Python 3 está disponível,
  senão ``php -S localhost:8000 -t ./``, e termina com erro quando
  nenhum dos dois existe; o ``serve.ps1`` (PowerShell no Windows) tenta
  Python ou PHP no PATH e, se não houver, usa um servidor
  ``HttpListener`` puro em PowerShell com tipos MIME corretos. A
  variável de ambiente ``PORT`` altera a porta (padrão 8000).

Interface móvel
---------------

* Em celulares (tablets mantêm a interface de desktop), o aplicativo
  abre um shell otimizado para toque: canvas em tela cheia e uma única
  barra inferior (ferramentas roláveis — pincel, borracha, desfazer,
  refazer, painel de cor/tamanho, balde, conta-gotas, camadas, quadros —
  mais um botão de menu fixo com Abrir, Salvar, Configurações e a troca
  para versão desktop, além de um botão ▶/■ de reprodução). Camadas/Quadros abrem uma faixa horizontal fina acima da barra (um
  botão por camada/quadro, toque seleciona, + adiciona; segurar um chip
  de camada abre mostrar/ocultar ou excluir, segurar um chip de quadro
  exclui, com a exclusão da última camada/quadro desabilitada).
  Uma entrada Configurações no hambúrguer abre as configurações do
  projeto (duração padrão do quadro, o campo ligado de quadros por
  segundo e as opções de fundo; configurações de grade de pixels ficam
  só no desktop).
* Um dedo pinta; dois dedos aproximam (pinça) e arrastam, e girar com
  dois dedos rotaciona o canvas. O duplo toque e a pinça do navegador são
  bloqueados sobre o shell móvel e sua barra de ferramentas (o canvas
  mantém seus próprios gestos de dois dedos). Camadas, quadros,
  reprodução e configurações funcionam; o menu móvel contém só Abrir, Salvar,
  Configurações e a troca para desktop — não há Novo projeto, Salvar
  como, importar/exportar, gerenciador de conteúdo, paleta de ações nem
  janela de opções da ferramenta, e gerenciar animações nomeadas e os
  demais painéis continuam só no desktop por enquanto.
* No desktop, **Ajuda > Versão móvel** troca a interface para móvel; no
  menu hambúrguer móvel, **Versão desktop** volta (ou execute a ação
  ``switch-to-desktop``). A escolha é lembrada; a troca nunca recarrega
  a página e nunca perde trabalho. O projeto inicial no móvel já nasce
  no tamanho da tela (pixels da viewport vezes devicePixelRatio, lado
  maior limitado a 4096 px).

Sua primeira pintura
--------------------

1. Abra o aplicativo. Já há um projeto padrão, pronto para pintar.
2. Escolha o **Pincel** (``B``) e uma cor de frente nos potes de tinta.
3. Arraste no canvas. ``Ctrl+Z`` desfaz, ``Ctrl+Y`` refaz.
4. **Arquivo > Salvar projeto** (``Ctrl+S``) grava o projeto de volta
   na pasta. O primeiro salvamento pede um diretório; tanto o primeiro
   salvamento quanto os re-salvamentos mostram um toast no estilo
   **Projeto salvo (0.4 s)** com o tempo de gravação em segundos com
   uma casa decimal. Quando o projeto está ligado a uma pasta, o título
   da aba do navegador fica
   ``<nome da pasta> - Gnumaru's Painting and Animation App`` (apenas o
   nome da pasta, nunca o caminho completo); abrir um projeto de uma
   pasta e Salvar como também definem o prefixo com o nome da pasta,
   enquanto um projeto novo/sem título ou um arquivo importado mantém o
   título simples do aplicativo.

Projetos
--------

* **Arquivo > Novo projeto** cria um projeto em branco (largura, altura,
  predefinições de armazenamento das texturas e um par ligado FPS /
  tempo de quadro — 12 fps com o preset padrão — que define a duração
  padrão de quadro da nova animação). O botão Salvar configurações como preset do diálogo guarda
  as configurações atuais sob um nome único; os presets do usuário vêm
  em ordem alfabética após os embutidos e levam prefixo ``*`` na lista.
  Cada preset também traz um preset de pincel padrão e um fundo de canvas
  padrão aplicados ao criar o projeto: presets ``pixel*`` selecionam
  Pixel Hard (Pressure = Size) com quadriculado em espaço de imagem,
  ``digital painting*`` selecionam Soft Round com fundo sólido branco e
  ``notes*``/``sketches*`` selecionam Soft Round com fundo de textura
  Papel B; outros nomes usam Soft Round com o quadriculado padrão em
  espaço de imagem. Criar um novo projeto sempre devolve a ferramenta
  atual para o pincel.
* **Arquivo > Abrir projeto** lê de volta uma pasta de projeto
  (``project.gpa`` — ou um ``project.json`` simples — mais uma textura
  por entrada do acervo compartilhado de texturas em ``textures/``, com
  pastas irmãs de conteúdo ``texts/``, ``svgs/`` e ``3dmodels/`` e uma
  pasta ``history/`` quando o histórico de desfazer foi salvo com o
  projeto). Soltar uma pasta de projeto sobre o app também a abre (só
  Chromium): pastas sem ``project.json`` nem ``project.gpa`` são
  recusadas com um aviso, e a permissão de escrita é pedida uma vez via
  um arquivo de prova que é apagado em seguida. Enquanto um projeto
  carrega — Arquivo > Abrir, aberturas/envios de projetos embutidos e
  pastas de projeto soltas — uma sobreposição centralizada com spinner
  e "Abrindo diretório..." cobre o canvas e some quando o carregamento
  termina ou falha. Soltar um arquivo de imagem raster exibe a mesma
  sobreposição centralizada imediatamente com o rótulo "Importando..."
  enquanto a imagem é lida e decodificada, antes de abrir o diálogo de
  opções da imagem solta (ou de a leitura falhar).
* **Arquivo > Enviar projeto**, **Abrir projeto embutido**, **Salvar
  projeto embutido** e **Salvar projeto embutido como** aparecem no menu
  Arquivo só quando a File System Access API não está disponível
  (Firefox, Safari e similares); no desktop Chromium a ação de envio
  continua disponível como a ação ``upload-project`` na paleta
  ``Ctrl+K``. Enviar importa um pacote ``.gpp`` para o armazenamento do
  navegador; **Abrir projeto embutido** mostra uma lista de projetos
  salvos no OPFS para abrir, **Salvar projeto embutido** sobrescreve o
  projeto embutido atual (ou pede um nome se ainda não houver) e
  **Salvar projeto embutido como** pede um nome único de 1..64
  caracteres sem barras e recusa duplicados. Não há diálogo de exclusão
  de projeto embutido. **Arquivo > Exportar projeto > Exportar projeto
  completo** salva o projeto atual como pacote ``.gpp`` para backup ou
  para levar entre máquinas, em qualquer backend de projeto.
* O cabeçalho mostra o nome do app mais um marcador de alterações não
  salvas; o nome do projeto aparece na barra de status no desktop.

Onde fica o quê
---------------

* Em cima: a barra de menus (**Arquivo**, **Editar**, **Ver**,
  **Ferramentas**, **Filtros**, **Ajuda**), a barra geral de opções do
  editor (idioma, Opções da ferramenta, repetição, simetria, Iluminação
  3D, prévia em tons de cinza, sensibilidade à pressão e Fundo) e, logo
  abaixo, a barra de opções da ferramenta ativa.
* À esquerda: a barra de ferramentas (gavetas de pintura, retoque,
  preenchimento, visão, forma, modelos 3D, seleção, destrutivas e
  transformação) e os potes de cor mais o botão de prévia.
* À direita: painel de camadas.
* Embaixo: a matriz de animação acima da barra de status; a barra de
  status informa ferramenta, cor, pixel do cursor, tamanhos de
  canvas/camada/quadro, zoom, rotação, espelhamentos, nome do projeto e
  a mensagem de status transitória.
* No shell desktop, ``Ctrl+K`` (``Cmd+K`` no macOS) abre a paleta de
  ações: toda ação registrada — itens de menu, ferramentas, filtros e
  operações de camada/quadro/contexto — pode ser invocada pelo nome
  visível (ids internos como ``tool-brush`` não são pesquisados). A
  paleta não abre com um diálogo modal ou janela de ajuste ao vivo em
  foco, e o atalho é ignorado ao digitar num campo de texto ou dentro do
  seletor de cores a menos que a paleta já esteja aberta. Setas
  Cima/Baixo movem a seleção. Veja :doc:`interface`.
