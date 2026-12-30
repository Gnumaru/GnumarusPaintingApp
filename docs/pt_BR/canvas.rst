Tela, camadas e seleções
=========================

Tudo que vive no canvas: selecionar pixels e organizar camadas.

Moldura do canvas
-----------------

Duas sobreposições marcam o próprio canvas. Linhas de eixo X
vermelho (borda superior) e Y verde (borda esquerda) com setas mais
uma borda magenta nas bordas direita/inferior acompanham a textura da
célula ativa (ocultas com a célula vazia). Um contorno permanente
marca os limites do canvas: cinza neutro com as bordas
superior/esquerda em azul marcando a origem. Ambos seguem zoom, pan,
rotação e espelhos, mantendo as transformações legíveis.

Filtragem de exibição com zoom reduzido
---------------------------------------

Em 100% e acima cada texel é desenhado com amostragem nearest-neighbor
exata, mantendo a arte de pixels nítida e alinhada. Em exatamente 100%
de zoom, quando a visualização está girada por um múltiplo exato de 90°
(0°, 90°, 180° ou 270°), independente de espelhamento horizontal e/ou
vertical, as bordas da imagem fazem snap com a grade de pixels física da
tela e o buffer de desenho do canvas é dimensionado e posicionado em
pixels físicos, evitando que o compositor misture cores por reamostragem
subpixel e fazendo cada texel mapear exatamente 1:1. De forma mais geral,
o pan sempre faz snap com a grade de pixels física da tela: em qualquer
zoom com rotações múltiplas de 90° as bordas da imagem se alinham aos
pixels físicos do dispositivo, e em rotações inclinadas a origem do
projeto se alinha à grade de pixels do dispositivo. Assim o pan desloca o
padrão renderizado em passos inteiros de pixels do dispositivo, mantendo
o padrão de amostragem estável independente da posição do pan. O snap
não torna zoom fracionário pixel-exato: em níveis de zoom diferentes de
100%, as larguras dos texels ainda variam com o zoom, rotações inclinadas
ainda usam amostragem nearest-neighbor rotacionada, e somente exatamente
100% com rotações de 90° alinha cada texel 1:1. Abaixo de 100%, o shader
de exibição filtra texturas de camada e máscara em alfa pré-multiplicado
sobre toda a pegada do pixel de tela: bilinear de 4 taps entre 50–100%,
filtro de área de 16 taps com baixa discrepância entre 25–50% e filtro de
área de 64 taps abaixo de 25%. Padrões finos são mediados em vez de virar
moire, as bordas ficam suaves sem halos escuros, e nada nos pixels da
camada, histórico de desfazer, exportações ou texturas (ainda nearest,
sem mipmaps) é alterado.

Aviso de zoom do navegador
--------------------------

O canvas foi projetado para zoom do navegador em 100%. Como o
navegador aplica zoom à página inteira, qualquer outro nível de zoom
altera o mapeamento de pixels CSS para pixels do dispositivo e pode
deixar o canvas borrado. Quando o zoom do navegador muda para um nível
diferente de 100%, o app mostra um toast explicando que níveis
diferentes de 100% podem afetar a qualidade do canvas. Carregar ou
recarregar o app, criar um novo projeto, abrir um projeto existente ou
importar um projeto em camadas com o zoom diferente de 100% mostra um
modal com a mesma mensagem e um único botão de ciência localizado
(``Estou ciente das consequências``). O zoom do navegador é detectado
pela razão entre as larguras externa e interna da janela junto com o
``devicePixelRatio``, separando-o da escala de exibição do sistema
(HiDPI); redimensionar a janela não dispara avisos.

Tamanho do projeto
------------------

O canvas do projeto tem W x H pixels centrados na origem do projeto
(canto superior-esquerdo em ``-W/2, -H/2``, y para baixo). A run action
**Ajustar projeto à textura atual** (paleta ``Ctrl+K``) redimensiona o
canvas para o tamanho da textura da célula ativa sem tocar em textura
ou transform: conteúdo alinhado cobre o canvas exatamente, o resto
mantém a posição de projeto e aparece deslocado na nova janela.
Células vazias ou coincidentes não fazem nada. Desfazível.

.. toctree::
   :maxdepth: 1

   selections
   layers
   destructive
