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
Nota de retoque: Desfocar, Clonar e Misturar ignoram o toggle de
acumular no atlas (sempre direto, amostragem entre tiles); Sombrear
mantém o caminho de máscara de união para pontas suaves.
