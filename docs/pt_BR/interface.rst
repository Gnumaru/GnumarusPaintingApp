Interface
=========

Barra de menus
--------------

* **Arquivo**: novo/abrir/salvar/salvar-como projeto, importação de projetos inteiros
  (Aseprite, PSD, XCF, Kra/Krz), importação de SVG/modelo
  3D/imagem, gerenciador de conteúdo, exportação de
  quadros/animação/spritesheet/atlas — mais as variantes de pasta
  (abrir/salvar/salvar-como) no Chromium ou as variantes de
  armazenamento embutido (enviar/abrir/salvar/salvar-como) nos demais,
  nunca as duas ao mesmo tempo.
* **Editar**: desfazer/refazer, recortar/copiar/colar da seleção
  flutuante, Colar especial (``Ctrl+Shift+V``, diálogo de opções de
  imagem para imagens da área de transferência), inverter seleção
  (``Ctrl+Shift+I``, complementa a máscara e confirma o conteúdo
  flutuante antes), copiar fundido, criar pincel da seleção,
  configurações, ajustes de brilho/contraste e matiz/saturação,
  redefinição da transformação do canvas, editor de atalhos. O
  diálogo de inverter cores fica no menu de contexto da célula,
  enquanto Ajustar cores é um filtro em Filtros > Cores e no menu de
  contexto da célula; Fundir abaixo (``Ctrl+E``) é só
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
* **Ajuda**: este manual, a lista de licenças
  de terceiros, a página do código-fonte, uma janela limpa sem o
  navegador, a troca para a versão móvel e — fora da versão do
  GitHub Pages — um atalho para a versão pública no GitHub Pages.
  (A lista de atalhos fica em **Editar > Editar atalhos**.)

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
pincel da barra de opções) e um botão ``⊞`` que alterna a janela da
prévia final.

Painel de camadas e matriz de animação
--------------------------------------

O painel direito lista as camadas (visibilidade, opacidade, modo de
mesclagem, travas de canal vermelho/verde/azul/alfa, renomear, redimensionar,
reordenar, fundir, máscaras) e redimensiona arrastando sua borda
esquerda (140..560 px). Abaixo, a matriz de animação mostra
camadas contra quadros com seletores de conteúdo por célula,
cabeçalhos de quadro (renomear, duração, adicionar/remover) e os
controles de onion skin, reprodução e gerenciador de conteúdo. Clique
com o botão direito nos nomes de camada, cabeçalhos e células para
menus de contexto. Selecionar uma célula destaca todas as outras que
compartilham seu conteúdo, mostrando as células ligadas de relance.

Barra de status e diálogos
--------------------------

A barra inferior informa ferramenta, cor, pixel do cursor, tamanhos do
canvas e da camada, zoom, rotação, espelhamentos e estado do projeto.
Toda operação destrutiva ou estrutural passa por diálogos com prévia
ao vivo e semântica ``OK``/``Aplicar``/``Cancelar``; controles soltos
mostram a prévia no canvas e ``Cancelar`` sempre reverte.

Janelas flutuantes
------------------

Vários painéis vivem em janelas flutuantes arrastáveis (``Esc`` fecha
a focada): a **prévia final** (render achatado fiel do canvas, com zoom
interno e pan com qualquer botão), a janela de **fundo** (mesmas linhas
das Configurações, aplicando ao vivo), a janela de **opções da
ferramenta**, o **histórico de desfazer** (menu **Ver**: cada estado de
desfazer desde o estado inicial do projeto; clicar pula até lá com os
desfazer/refazer necessários) e o **gerenciador de conteúdo** (lista
de cada textura, conteúdo, texto, vetor, modelo 3D, tilemap, camada e
quadro com uso, metadados e tamanhos, renomear por linha, mais
importação por arquivo para arquivos de projeto não referenciados).

Paleta de ações
---------------

``Ctrl+K`` (``Cmd+K`` no macOS) abre o diálogo de ações.
Digite algumas letras — toda ação registrada aparece na lista e
executa com ``Enter``: itens de menu, ferramentas (``tool-brush`` e
outros), filtros (``filter-levels`` e outros) e as operações de
camada/quadro/contexto da paleta. Passar o mouse sobre um item mostra
um tooltip com um resumo explicativo do que a ação faz. ``0`` redefine
a transformação do canvas; ``Tab`` oculta a interface.
