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

Acima de 100% cada texel é desenhado com amostragem nearest-neighbor exata,
mantendo a arte de pixels nítida e alinhada. Abaixo de 100%, o shader de
exibição amostra texturas de camada e máscara com filtragem bilinear
pré-multiplicada por alfa, produzindo bordas suaves sem halos escuros e
sem tocar nos pixels da camada, no histórico de desfazer ou nas
exportações.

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
