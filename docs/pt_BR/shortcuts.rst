Atalhos de teclado
==================

Pintura
-------

* ``B`` pincel, ``N`` linha, ``C`` curva, ``G`` balde, ``D`` retângulo,
  ``H`` elipse, ``J`` polígono, ``K`` gradiente, ``T``
  transformação, ``Y`` rotação 3D da célula, ``V`` transformação
  destrutiva, ``U`` 3D destrutivo de seleção
* ``R`` seleção retangular, ``O`` elipse, ``L`` laço, ``P`` laço
  poligonal, ``W`` seleção por cor
* ``S`` sombreamento, ``I`` desfoque, ``A`` clone, ``Q`` recolorir
  (misturar, cortar, expandir-ou-cortar, regiões, transformar modelo,
  câmera livre, texto, pincel de azulejo, painel, assistentes, pan,
  girar canvas e conta-gotas não têm atalho de troca de ferramenta —
  use barra, menus ou paleta; com essas ferramentas ativas, o pincel
  de azulejo responde ``R`` girar (só azulejos quadrados), ``H``/``V``
  espelhar, a vista do modelo responde ``R`` redefinir e a câmera
  livre responde ``WASD`` mover, ``QE`` descer/subir, ``ZC`` orbitar,
  ``JL`` virar, ``IK`` inclinar, ``R`` redefinir)
* ``Z`` alternar última predefinição de pincel (troca a predefinição
  atual pela anterior, guardando a atual como nova anterior),
  ``Shift+Z`` lupa
* ``X`` trocar cores, ``E`` borracha, segurar ``Ctrl`` conta-gotas
  temporário (exceto ferramentas de seleção, transformação,
  transformação destrutiva, pincel de tiles, câmera de voo, pan e girar
  canvas), segurar ``Ctrl+Espaço`` +arrastar esquerdo para zoom como a
  lupa, ``Shift+Espaço`` +arrastar esquerdo para girar o canvas
* ``Enter`` confirma seleção flutuante/transformação; ``Esc`` confirma
  uma seleção flutuante materializada (ou limpa uma seleção pendente só
  de máscara) e cancela ferramentas de gesto (cadeias armadas de
  linha/curva, laço poligonal/polígono, formas, corte,
  expandir-ou-cortar, painel, regiões, assistentes, pincel de tiles,
  transformar modelo)
* ``Shift+arrastar esquerdo`` redimensiona ao vivo ferramentas de
  pintura, retoque e forma baseadas no pincel (exceto um segmento de
  linha armado, onde Shift fixa 15 graus); ``Ctrl`` +roda redimensiona o
  pincel; botão direito em ferramentas que não o consomem abre o seletor
  de cor de pintura; ``Shift``/``Ctrl+Shift``/``Alt+Shift``
  modificadores de seleção
* ``Delete`` apaga só os pixels dentro da seleção flutuante ativa
  (mantendo a seleção ativa), ou redefine toda a textura da célula atual
  para transparente quando não há seleção (ou apaga o assistente
  selecionado com a ferramenta Assistentes ativa); na ferramenta de
  transformação, clique do meio espelha a camada (``Shift`` vertical) e
  ``Alt`` +clique do meio reseta a transformação

Camadas
-------

* ``ArrowUp``/``ArrowDown`` selecionam a camada acima/abaixo (com uma
  seleção flutuante visível na célula atual, ou com a ferramenta de
  transformação não destrutiva de célula ativa, movem a seleção ou a
  transformação da célula ativa um pixel para cima/baixo),
  ``Shift+ArrowUp``/``Shift+ArrowDown`` movem a camada,
  ``Alt+ArrowLeft``/``Alt+ArrowRight`` aninham fora/dentro,
  ``Insert`` nova camada, ``Ctrl+Shift+ArrowUp``/
  ``Ctrl+Shift+ArrowDown`` nova camada acima/abaixo,
  ``Ctrl+Shift+L`` alterna a visibilidade da camada atual, setas
  ``Ctrl+Alt`` expandem a textura da célula atual para aquele lado
  (desfazível)

Quadros
-------

* ``ArrowLeft``/``ArrowRight`` puras selecionam o quadro
  anterior/próximo (com uma seleção flutuante visível na célula atual,
  ou com a ferramenta de transformação não destrutiva de célula ativa,
  movem a seleção ou a transformação da célula ativa um pixel para
  esquerda/direita); com ``Shift`` segurado, o
  quadro se move (dando a volta); com ``Ctrl+Shift`` segurado, um quadro
  é inserido antes/depois

Canvas
------

* ``1`` zoom 100%, ``2`` ajustar girado, ``0`` redefinir
  transformação, ``5`` redefinir rotação, ``4``/``6`` girar,
  ``M``/``Shift+M`` espelhos
* ``Ctrl+Alt+=``/``Ctrl+Alt+-`` zoom, roda amplia no cursor,
  arrasto com espaço ou botão do meio desloca; a lupa dá zoom com
  arrasto de qualquer botão, e ``Ctrl+Espaço``/``Shift+Espaço`` +arrasto
  esquerdo ampliam/giram a vista

Ações
-----

* ``Ctrl+Z``/``Ctrl+Y`` desfazer/refazer, ``Ctrl+X/C/V``
  recortar/copiar/colar, ``Ctrl+Shift+V`` colar especial (diálogo de
  opções de imagem), ``Ctrl+A`` selecionar toda a textura da célula
  atual (somente células de textura), ``Ctrl+Shift+I`` inverter a
  máscara de seleção (confirma o conteúdo flutuante antes; células de
  textura e caixas de conteúdo de atlas), ``Ctrl+Shift+C`` copiar fundido,
  ``Ctrl+E`` fundir abaixo
* ``Ctrl+Shift+E`` abre o diálogo Exportar projeto,
  ``Ctrl+Alt+Shift+E`` executa Repetir última exportação (mesmo tipo e
  parâmetros da última exportação concluída)
* ``Ctrl+S`` salvar, ``Ctrl+Alt+N``/``Ctrl+Alt+O`` novo/abrir
  projeto, ``Ctrl+G`` tons de cinza, ``Ctrl+Enter`` tocar/parar a
  animação atual, ``Ctrl+K`` paleta de ações (desktop), ``Tab`` ocultar
  interface (janelas flutuantes, modais e o seletor de cores continuam
  visíveis), ``Z`` alternar última predefinição de pincel, ``Shift+Z`` lupa

Todas as combinações acima são o padrão de fábrica, e cada ação tem
exatamente um atalho de teclado: abra **Editar > Editar atalhos** (ou
execute a ação ``edit shortcuts``) para remapear a parte do teclado de
qualquer entrada. O editor lista todos os atalhos de
menu/ferramenta/ação com filtro de busca dinâmico, menu de predefinições
(Gnumaru's Paint, Photoshop, Krita, Gimp, MyPaint, Aseprite, Procreate,
MediBang Paint, ibis Paint X, Paint Tool SAI, FireAlpaca), diálogos de
**Alterar** por linha (caixas Ctrl/Alt/Shift/Super/Espaço mais um símbolo
de tecla; botões do mouse, direção da roda e interpretação do arrasto
permanecem fixos e são apenas descritos), botão **Redefinir tudo para o
padrão**, destaque vermelho para duplicatas conflitantes e desativação
automática de atalhos conflitantes até serem alterados. A lista completa
está em **Editar > Editar atalhos** no aplicativo.
