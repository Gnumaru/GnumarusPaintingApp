Atlas de texturas
==================

Uma célula **atlas de texturas** é uma grade pintável de tiles de 512
pixels na grade absoluta do canvas: tiles só existem onde você
pintou, e o canvas se comporta como se fosse infinito — os tiles
renderizam mesmo longe para fora dos limites do projeto (as mudanças
pintadas atualizam o tile renderizado ao vivo mesmo quando ele está
totalmente fora do raster do projeto), enquanto as exportações
continuam recortadas na janela do canvas.

Converta uma célula vazia com **Converter em atlas** no menu da
célula (ou escolha **Novo atlas** no seletor de conteúdo). Pinte com o
pincel ou a borracha: todas as pontas funcionam, traços que cruzam a
borda do tile pintam todos os tiles tocados de uma vez, e tiles
apagados até o transparente se auto-deletam. Cada traço é um passo de
desfazer. As ferramentas de retoque (Sombrear, Desfocar, Clonar,
Recolorir, Misturar) e o smudge do pincel também pintam em atlas:
Alt+clique define a origem do clone mesmo fora do projeto, e os traços
continuam diretos nos tiles. As demais ferramentas de pintura mostram
um aviso e recusam a célula, assim como os gestos de transform
não-destrutiva.

Seleções funcionam entre tiles: seleções retangulares, elípticas,
lasso, polilasso e por cor recortam uma seleção flutuante normal do
atlas, a ferramenta de transformação destrutiva a move, a pintura do
pincel fica recortada a ela enquanto ativa, e Enter mescla de volta
(dividido entre os tiles tocados). Copiar e colar passam pelo mesmo
buffer flutuante.

Limites: sem modo wrap nas células de atlas, sem grão de papel (daria
costura nas bordas dos tiles), ainda sem máscaras de layer nos planos
dos tiles, seleções por cor recusam atlas com mais de 4096 pixels por
lado, e os eixos de direção da textura ficam escondidos (só a borda
do canvas aparece).
Nota de retoque: Desfocar, Clonar, Recolorir e Misturar ignoram o
toggle de acumular no atlas (sempre direto, amostragem entre tiles);
Sombrear mantém o caminho de máscara de união para pontas suaves.

Exportar um atlas
-----------------

**Arquivo > Exportar projeto > Exportar atlas** exporta um atlas
selecionado (o menu lista os atlas do projeto) para uma nova subpasta
de uma pasta escolhida pela File System Access API. Primeiro o app pede
o nome da subpasta, depois grava uma imagem ``tile_<tx>_<ty>.<ext>``
por tile pintado mais um ``atlas.html`` independente colocando-os nas
posições exatas do canvas (incluindo tiles negativos e esparsos). O
formato pode ser PNG, WebP, AVIF ou JPEG com os mesmos controles de
compressão sem perda/qualidade das outras abas de exportação. O
visualizador HTML dá zoom com a roda do mouse ou `` +``/``-`` (teclado
principal e numérico) e desloca arrastando com o botão esquerdo do
mouse. Seu botão hambúrguer no canto superior esquerdo abre as opções
de visualização: **Cor fora dos tiles** (padrão branco puro
``#ffffff``), **Modo de fundo do tile** (cor sólida por padrão, ou
quadriculado), **Cor de fundo do tile** (padrão branco puro; usado no
modo sólido) e **Filtragem de textura** (ligado por padrão para
filtragem bilinear; desligado para pixels nítidos em nearest-neighbor).
Os rótulos do visualizador seguem o idioma ativo da interface quando o
atlas foi exportado.
