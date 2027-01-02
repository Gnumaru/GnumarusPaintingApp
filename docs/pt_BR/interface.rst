Interface
=========

Barra de menus
--------------

* **Arquivo**: novo/abrir/salvar/salvar-como projeto, importação de projetos inteiros
  (Aseprite, PSD, XCF, Kra/Krz), importação de SVG/modelo
  3D/imagem, gerenciador de conteúdo, exportação de
  quadros/animação/spritesheet/atlas/projeto completo — mais as
  variantes de pasta (abrir/salvar/salvar-como) no Chromium ou as
  variantes de armazenamento embutido (enviar/abrir/salvar/salvar-como)
  nos demais, nunca as duas ao mesmo tempo. **Exportar projeto** abre o
  diálogo de exportação com abas; **Exportar projeto completo** baixa um
  pacote ``.gpp`` para backup ou transferência.
* **Editar**: desfazer/refazer, recortar/copiar/colar da seleção
  flutuante, Colar especial (``Ctrl+Shift+V``, diálogo de opções de
  imagem para imagens da área de transferência), inverter seleção
  (``Ctrl+Shift+I``, complementa a máscara e confirma o conteúdo
  flutuante antes), copiar fundido, criar pincel da seleção,
  configurações, ajustes de brilho/contraste e matiz/saturação,
  redefinição da transformação do canvas, editor de atalhos.
  Operações de célula como Inverter cores (sem diálogo) e Ajustar cores
  (também filtro em Filtros > Cores) ficam no menu de contexto da
  célula e na paleta; Fundir abaixo (``Ctrl+E``) é só
  paleta/atalho/contexto.
* **Ver**: a janela de histórico de desfazer.
* **Ferramentas**: todas as ferramentas de pintura, preenchimento,
  forma, visão, retoque, seleção, destrutivas, transformação e 3D,
  agrupadas em submenus de gaveta (preenchimento soma
  balde/conta-gotas/painel/texto; visão soma
  lupa/pan/girar/assistentes).
* **Filtros**: todos os filtros destrutivos agrupados por tema
  (desfoque, realce, artístico, bordas, ruído, cores, decoração,
  distorção).
* **Ajuda**: este manual, **Sobre** (uma modal com o número
  sequencial do commit, hash curto do commit e hash longo do commit da
  compilação), a lista de licenças de terceiros, a página do
  código-fonte, **Abrir nova janela limpa**
  (abre ou reusa um popup mínimo de 1280x720 da página atual sem o
  navegador; a interface do app continua igual), a troca para a versão
  móvel e — fora da versão do GitHub Pages — um atalho para a versão
  pública no GitHub Pages. (A lista de atalhos fica em **Editar >
  Editar atalhos**.)

Barra de opções da ferramenta
-----------------------------

Logo abaixo da barra de menus, ela segue a ferramenta ativa: o pincel
mostra tamanho, forma, tipo de ponta, dinâmicas, estabilizador e modo
de mesclagem; linha, curva e contornos de forma mostram as mesmas
linhas do pincel (menos o estabilizador; formas adicionam um interruptor
de preenchimento), balde e as demais mostram suas próprias
configurações. Ferramentas sem nada a configurar dizem isso
explicitamente. O botão **Opções da ferramenta** à extrema esquerda
abre as mesmas configurações numa janela flutuante arrastável,
empilhadas na vertical; edições valem na hora na barra. A barra geral
acima tem repetição, simetria, **Iluminação 3D**, prévia em tons de
cinza, sensibilidade à pressão e um botão **Fundo** que abre o fundo
do canvas numa janela flutuante.

Todo campo numérico do app também abre um controle deslizante flutuante
abaixo dele enquanto focado, cobrindo o mínimo..máximo do campo e
sincronizado nos dois sentidos com o valor digitado. ``PageUp``/
``PageDown`` alteram o valor em dez unidades (repetível, suprimindo o
passo nativo); ``Enter`` alterna o popup do controle.

Barra de ferramentas
--------------------

Botões de gaveta agrupam ferramentas relacionadas — pintura (pincel,
linha, curva, pincel de azulejo), retoque, preenchimento (balde,
conta-gotas, painel de quadrinhos, texto), visão (lupa, pan, girar,
assistentes), formas, seleção (incl. regiões), destrutivas,
transformação e modelos 3D — a
ferramenta da frente pinta, o botão direito abre o menu. Não há botões
avulsos de ferramenta. Abaixo ficam os potes
de cor de frente/fundo (clique para editar, ``X`` troca), o seletor
de cor do pincel (cujo painel lateral traz as mesmas configurações de
pincel da barra de opções; seu popup é arrastável pelo cabeçalho ou
por áreas livres) e um botão ``⊞`` que alterna a janela da
prévia final.

Painel de camadas e matriz de animação
--------------------------------------

O painel direito lista as camadas (visibilidade, opacidade, modo de
mesclagem, travas de canal vermelho/verde/azul/alfa, renomear, redimensionar,
reordenar, fundir, máscaras) e redimensiona arrastando sua borda
esquerda (140..560 px). Abaixo, a matriz de animação mostra
camadas contra quadros com seletores de conteúdo por célula,
cabeçalhos de quadro (renomear, duração, adicionar/remover), o botão da
faixa de etiquetas, o diálogo de gerenciar animações, o transporte
tocar/parar, a alternância de onion skin e a lista de animação ativa.
Clique com o botão direito nos nomes de camada, cabeçalhos e células
para menus de contexto. Selecionar uma célula destaca todas as outras
que compartilham seu conteúdo, mostrando as células ligadas de relance;
``Ctrl``/``Shift`` fazem multisseleção de células, e o menu da célula
pode duplicar o conteúdo da célula ou abrir seu seletor de conteúdo.
Trocar de quadro ou camada rola automaticamente a lista de camadas e a
matriz para manter a célula ativa visível, longe dos cabeçalhos fixos e
das barras de rolagem, inclusive sob zoom da UI. Veja :doc:`animation` e
:doc:`content_manager`.

Barra de status e diálogos
--------------------------

A barra inferior informa ferramenta, cor, pixel do cursor, tamanho do
canvas, tamanho do bounding box da seleção ativa (enquanto houver
seleção), tamanho da camada, indicador de quadro, zoom, rotação,
espelhamentos, nome do projeto e a mensagem de status transitória. Janelas de filtro e
ajuste ao vivo oferecem prévia mais semântica ``OK``/``Aplicar``/
``Cancelar`` (controles soltos mostram a prévia no canvas e ``Cancelar``
sempre reverte); muitas outras operações destrutivas ou estruturais
(Inverter cores, apagar seleção ou reset da célula com Delete, Fundir
abaixo, excluir camada, expandir célula, reset de transformação etc.)
são imediatas e desfazíveis em vez de abrir diálogo.

Janelas flutuantes
------------------

Vários painéis vivem em janelas flutuantes arrastáveis (``Esc`` fecha
a focada): a **prévia final** (render achatado fiel do canvas, com zoom
interno e pan com qualquer botão), a janela de **fundo** (as linhas de
fundo e grade de pixels de Editar > Configurações, aplicando ao vivo), a
janela de **opções da ferramenta**, o **histórico de desfazer** (menu
**Ver**: cada estado de desfazer desde o estado inicial do projeto mais
linhas de refazer abaixo do estado atual; clicar pula até lá com os
desfazer/refazer necessários; **Limpar histórico de desfazer** esvazia
as duas pilhas), os **diálogos de filtro/ajuste** e o seletor flutuante
de **tiles** do pincel de tiles. O **gerenciador de
conteúdo** é um diálogo modal, não uma janela flutuante: abas
pesquisáveis por tipo de recurso, metadados/uso/tamanhos por linha,
ações Renomear/Excluir/Duplicar e a importação de arquivos não
referenciados — veja :doc:`content_manager`.

Paleta de ações
---------------

No shell desktop, ``Ctrl+K`` (``Cmd+K`` no macOS) abre o diálogo de
ações. Digite algumas letras — toda ação registrada aparece na lista e
executa com ``Enter``: itens de menu, ferramentas, filtros e as
operações de camada/quadro/contexto. A busca casa com os nomes visíveis
das ações (os ids internos como ``tool-brush`` ou ``filter-levels`` não
aparecem nem são pesquisados). Setas Cima/Baixo movem a seleção; passar
o mouse sobre um item mostra um tooltip com um resumo explicativo do que
a ação faz. A paleta não abre com um diálogo modal ou janela de ajuste
ao vivo aberta, e ``Ctrl+K`` é ignorado ao digitar num campo de texto ou
dentro do seletor de cores a menos que a paleta já esteja aberta. O
shell móvel não tem paleta de ações. ``0`` redefine a transformação do
canvas; ``Tab`` oculta a interface, mantendo visíveis as janelas
flutuantes, os diálogos modais e o seletor de cores.
