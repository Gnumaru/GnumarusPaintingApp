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
  Quando há atualização pronta, um aviso oferece recarregar com um
  clique; senão, as atualizações se aplicam sozinhas na próxima
  abertura.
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
  botão por camada/quadro, toque seleciona, + adiciona, segurar o botão
  abre ocultar/excluir).
  Uma entrada Configurações no hambúrguer abre as configurações do
  projeto (duração padrão do quadro, o campo ligado de quadros por
  segundo, mais as opções de fundo).
* Um dedo pinta; dois dedos aproximam (pinça) e arrastam, e girar com
  dois dedos rotaciona o canvas. Camadas, quadros, reprodução e
  configurações funcionam; exportar, gerenciar animações nomeadas e os
  demais painéis continuam só no desktop por enquanto.
* **Ajuda > Versão móvel** alterna entre as interfaces de desktop e
  móvel. A escolha é lembrada; a troca nunca recarrega a página e
  nunca perde trabalho. O projeto inicial no móvel já nasce no tamanho
  da tela (pixels da viewport vezes devicePixelRatio, lado maior
  limitado a 4096 px).

Sua primeira pintura
--------------------

1. Abra o aplicativo. Já há um projeto padrão, pronto para pintar.
2. Escolha o **Pincel** (``B``) e uma cor de frente nos potes de tinta.
3. Arraste no canvas. ``Ctrl+Z`` desfaz, ``Ctrl+Y`` refaz.
4. **Arquivo > Salvar projeto** (``Ctrl+S``) grava o projeto de volta
   na pasta. O primeiro salvamento pede um diretório.

Projetos
--------

* **Arquivo > Novo projeto** cria um projeto em branco (largura, altura,
  predefinições de armazenamento das texturas e um par ligado FPS /
  tempo de quadro — 12 fps com o preset padrão — que define a duração
  padrão de quadro da nova animação). O botão Salvar configurações como preset do diálogo guarda
  as configurações atuais sob um nome único; os presets do usuário vêm
  em ordem alfabética após os embutidos e levam prefixo ``*`` na lista.
* **Arquivo > Abrir projeto** lê de volta uma pasta de projeto
  (``project.gpa`` — ou um ``project.json`` simples — mais uma textura
  por célula de camada, com pastas irmãs ``texts/``, ``svgs/``,
  ``3dmodels/`` e ``history/``). Soltar uma pasta
  de projeto sobre o app também a abre (só Chromium): pastas sem
  ``project.json`` nem ``project.gpa`` são recusadas com um aviso, e a
  permissão de escrita é pedida uma vez via um arquivo de prova que é
  apagado em seguida.
* **Arquivo > Enviar projeto** importa um pacote ``.gpp`` para o
  armazenamento do navegador; projetos embutidos também podem ser
  abertos e salvos pelo mesmo menu.
* A barra de título mostra o nome do projeto mais um marcador de
  alterações não salvas.

Onde fica o quê
---------------

* Em cima: a barra de menus (**Arquivo**, **Editar**, **Ver**,
  **Ferramentas**, **Filtros**, **Ajuda**) e, logo abaixo, a barra de opções da
  ferramenta ativa.
* À esquerda: a barra de ferramentas (gavetas de pintura, retoque, preenchimento, visão, forma, seleção, destrutivas, transformação e 3D) e os potes de cor.
* À direita: painel de camadas e, embaixo, a matriz de animação.
* Embaixo: a barra de status (ferramenta, cor, pixel do cursor,
  tamanhos do canvas e da camada, zoom, rotação, espelhamentos, nome do
  projeto).

Pressione ``Ctrl+K`` em qualquer lugar para abrir a paleta de
ações: toda ação registrada — itens de menu, ferramentas, filtros e
operações de camada/quadro/contexto — pode ser invocada pelo nome.
Veja :doc:`interface`.
