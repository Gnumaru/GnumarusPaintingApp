Pincéis e predefinições
=======================

Usando predefinições
--------------------

O seletor na barra de opções aplica uma configuração completa de uma
vez (22 embutidas: Pixel Hard, Pixel Hard (Pressure = Size), Pixel Spray, Pixel Spray (Pressure = Size), Pixel Dither, Palette
Shade, Soft Round, Chalk, Ink, Airbrush, Smudge, borrachas dura/suave,
Glaze, Dry Brush, Charcoal, Blender, Spray, Chisel Marker, Velocity
Ink, Tilt Brush, Pencil). Depois ajuste à vontade.

Cada predefinição lembra os próprios parâmetros: todo ajuste da barra
de pincel (tamanho/mínimo, forma/ângulo, ponta/dureza/espaçamento/
fluxo, resposta à pressão e curvas, modos de spray/dither/cor/sombra,
dinâmicas, ajuste duplo, mesclagem, acumular, simetria, repetição,
anti-serrilhado, pixel perfect, origem do pincel e modo de seleção,
estabilizador e comprimento da corda/força da perseguição) é guardado
por predefinição. Trocar de predefinição (dropdown, ``Z`` ou troca de
ferramenta) salva os valores atuais da predefinição que sai e restaura
os valores lembrados da predefinição de destino; uma predefinição nunca
ajustada usa sua definição embutida/personalizada. Esses instantâneos
por predefinição são salvos em ``project.json`` em
``toolOptions.brushPresetStates``, então reabrir o projeto restaura os
parâmetros ajustados de cada predefinição; projetos novos começam com os
padrões limpos. Bitmaps importados de ponta/segunda ponta continuam
globais à sessão; a predefinição embutida **Pencil** guarda ids de
textura que recarregam os assets de ponta empacotados (as texturas
acompanham o aplicativo e nunca ficam na pasta do projeto nem no JSON da
predefinição).

O preset **Airbrush** é ajustado para uma faixa macia e uniforme de
lavagem (wash), em vez de dabs visíveis: ponta totalmente suave (dureza
0), espaçamento denso de 10% do diâmetro, fluxo de 25% como teto por
traço (Acumular desligado, então sobreposições dentro do mesmo traço não
escurecem), pressão da caneta mapeada para opacidade e 120 dabs
temporizados/s (o campo aceita até 240 dabs/s). Ligue Acumular de volta
para construir tinta de propósito ao esfregar ou segurar o ponteiro.

O preset padrão **Soft Round** também é um pincel denso de lavagem
(wash): dureza 50% (halo estreito em tamanhos grandes), espaçamento de
10% do diâmetro, fluxo 100%, pressão da caneta mapeada para opacidade e
Acumular desligado, então sobreposições dentro do mesmo traço mantêm o
tom da pressão em vez de formar manchas escuras. Ligue Acumular para
construir tinta de propósito.

Pressionar ``Z`` alterna entre a predefinição de pincel atual e a
anterior: cada troca de predefinição guarda a que saiu como anterior, e
cada alternância troca as duas. O mesmo comando está no diálogo Run
action como **Alternar última predefinição de pincel**. Projetos novos
começam sem predefinição anterior; escolher uma predefinição tira o foco
do dropdown de predefinições para os atalhos funcionarem na hora, e ``Z``
também funciona com um dropdown ou outro controle não-textual focado.

A predefinição **Pencil** pinta um traço de grafite de 4 px com tamanho
e tamanho mínimo fixos em 4 e pressão da caneta mapeada para opacidade
(curva de alfa suave, curva de tamanho linear). Usa o asset embutido
`PencilTextureA128q100.jxl` (128x128) como ponta de imagem principal e
`CircleMask128.jxl` como máscara dupla circular, com 100% de força e
100% de escala. Os outros parâmetros seguem as predefinições de lápis da
biblioteca padrão do Krita: espaçamento de 20% do diâmetro (Pencil-1/2/4/6),
fluxo de 40% (Pencil-1 Hard), resposta de opacidade à pressão côncava
(curva suave aproximando a curva de opacidade do Krita), dispersão de 9%
nos dois eixos (scatter do Pencil-1/2), rotação da ponta acompanhando a
direção do traço e dabs acumulativos para construir o tom de grafite em
passadas repetidas. O grão do lápis vem da textura embutida, não do
grão procedural de papel.

O preset **Eraser Soft** é uma borracha totalmente suave com perfil
gaussiano, espaçamento de 10% do diâmetro, fluxo 100%, Acumular
desligado e pressão da caneta mapeada para tamanho e opacidade (curva de
tamanho soft, opacidade linear). Um dab a 100% de pressão (mouse) apaga
por completo com queda radial suave, enquanto um único traço leve de
caneta apaga proporcionalmente. Dentro de um mesmo traço, sobreposições
de dabs preenchem os vãos entre dabs espaçados até o teto de pressão do
traço sem ultrapassá-lo, então o traço fica contínuo sem dabs visíveis e
um cruzamento consigo mesmo mantém o mesmo tom, sem acumular nem formar
trama/cruz.

Botão Redefinir
---------------

O botão **Redefinir** fica logo à esquerda do seletor, tanto na barra
de opções quanto no painel lateral do seletor de cor. Ele reaplica os
padrões da predefinição selecionada, descarta os ajustes lembrados
dessa predefinição (trocar e voltar mantém os padrões), descartando
ajustes posteriores — o caminho de volta depois de experimentar.

Gerenciador
-----------

**Predefinições** abre o diálogo: escolha uma para aplicar, nomeie as
configurações atuais e **Salve** como personalizada (persistem no
localStorage; salvar sob um nome personalizado existente substitui em
silêncio), **Exclua** personalizadas (excluir a ativa restaura os padrões
do Soft Round e o seleciona), **Exporte** qualquer uma em
JSON ou **Importe** um arquivo (importar já aplica).

Pincel de seleção
-----------------

**Editar > Criar pincel da seleção** (exige seleção flutuante) captura
a seleção como pincel e troca o pincel para ele:

* **Carimbo**: a captura inteira carimba por ponto (a prévia contorna
  a caixa).
* **Origem**: a captura pinta como padrão com repetição ancorado no
  ponto de cópia — repete a seleção no lugar.
* **Destino**: o padrão se ancora no início do traço.

A ponta geométrica atual (forma/tamanho/ângulo) age como máscara do
padrão, então uma ponta linha pinta caligrafia com a textura. Travas,
mesclagem e repetição valem normalmente.

Pontas duplas e importação
--------------------------

Uma segunda máscara de imagem pode multiplicar o ponto principal
(preto bloqueia, branco passa) com força/tamanho próprios; **Limpar**
remove. **Importar** carrega uma imagem como ponta: qualquer formato de
imagem que o navegador decodifica (``createImageBitmap``, p.ex. PNG, JPEG,
WebP, GIF, BMP) funciona e escolhas inválidas falham, com limiar de
auto-ajuste, limite de 128 px e arquivo em JXL com perdas em
``brushes/`` do OPFS. Logo após escolher a imagem, um diálogo **Como
interpretar a transparência** abre com três opções:

* **Somente alfa**: a cobertura vem apenas do canal alfa, então imagens
  opacas ou sem alfa viram um retângulo sólido cheio.
* **Preto é transparente**: ignora o alfa e transforma pixels mais claros
  em cobertura (branco pinta tudo, preto é transparente).
* **Branco é transparente**: ignora o alfa e transforma pixels mais
  escuros em cobertura (preto pinta tudo, branco é transparente).

A opção padrão é adivinhada pela imagem: imagens com transparência real
(alfa menor que 255) começam em **Somente alfa**; imagens opacas começam
na direção de luminância sugerida pela borda/conteúdo (por exemplo, uma
forma branca sobre preto cai em **Preto é transparente**, uma forma
escura sobre branco em **Branco é transparente**, e uma imagem preta
uniforme vira um carimbo sólido). A escolha vale só para a importação;
resultados totalmente transparentes são rejeitados com o erro de
nenhum pixel. Depois de confirmar, o tamanho do pincel é ajustado
automaticamente para a maior dimensão da imagem escolhida (limitado ao
teto de tamanho do pincel). Pontas de imagem carimbam a máscara em toda a
área quadrada do tamanho do pincel (a imagem define as bordas; não há
queda circular suave nem máscara de forma do pincel, e o controle
Suavidade da ponta fica oculto para pontas de imagem). Não há biblioteca
de pontas: importe o arquivo de novo para reusar.

Seletor de cores e paletas
--------------------------

O seletor próprio edita a cor de frente (o poço de fundo abre o mesmo
seletor para a segunda cor; ``X`` troca). Modelos: HSL (padrão),
OKHSL, HSV, OKHSV, ARD, HWB, YPbPr, LAB, OKLAB, LCH, OKLCH, RGB e CMYK
(LCH e OKLCH são as formas polares dos nossos LAB e OKLAB; YPbPr é
BT.601 faixa completa; HWB segue a semântica CSS ``hwb()``,
normalizando para cinza quando brancura + negrura chegam a 100%) —
cada
eixo mostra a própria barra
de gradiente mais um numérico editável, com eixo de alfa em todo
modelo e campo Hex. Acima do dropdown Modelo, o dropdown Amostrador
troca o amostrador do topo entre ``Triângulo HSV + roda de matiz``
(padrão), ``Círculo RGB + barra de valor`` (matiz como ângulo,
saturação como raio e barra vertical de valor à direita), ``Círculo RYB
+ barra de valor`` (mesmo disco e barra de valor, mas a roda RYB coloca
vermelho no topo, laranja no superior direito, amarelo no inferior
direito onde o RGB mostra verde, verde embaixo e azul no inferior
esquerdo; vermelho→amarelo é expandido e amarelo→azul comprimido,
enquanto o arco azul→vermelho mantém a mesma progressão do RGB e o
gradiente fecha sem emenda no vermelho), ``Quadrado HSV + barra de
matiz`` (branco no superior esquerdo, matiz pura no superior direito,
preto nos dois cantos inferiores e barra vertical de matiz à direita),
``Retângulo HSL + barra de saturação`` (todas as matizes na horizontal,
linha superior branca, linha inferior preta, matizes puras com 50% de
luminosidade no meio e uma barra vertical separada de saturação à
direita) e ``Retângulo HSV + barra de valor`` (todas as matizes na
horizontal, linha superior saturada, linha inferior uniforme
branca/cinza/preta dependendo do valor e uma barra vertical separada de
valor à direita). Entre os dropdowns Amostrador e Modelo, um dropdown
Harmonia oferece Desligada (padrão, oculta as amostras de harmonia),
Complementar, Análoga, Triádica, Complementar dividida, Tetrádica,
Quadrada e Monocromática. Esquemas diferentes de Desligada mostram uma
fileira de quadrados de cor logo acima do dropdown Amostrador contendo
a cor atual e as cores derivadas da harmonia; clicar em um quadrado
aplica a cor, a fileira acompanha a cor atual ao vivo e o alfa é
preservado. Nos amostradores Círculo RGB, Círculo RYB, Retângulo HSL e
Retângulo HSV, as cores derivadas da harmonia também aparecem como
pequenos marcadores em losango não interativos sobre o amostrador,
diferentes do marcador circular da cor atual e ignorados pela entrada
de ponteiro; os amostradores Triângulo HSV e Quadrado HSV não mostram
marcadores de harmonia. O seletor mantém uma cor de trabalho em ponto
flutuante sem quantização e arredonda apenas a cor de saída/hex, então
mover uma barra de Valor mantém matiz e saturação estáveis em cores que
não estão na saturação máxima; no Valor mínimo a saída é preta enquanto
a matiz e a saturação guardadas permanecem fixas e são restauradas
quando o Valor sobe. Com "Sair do preto no seletor de cores" ligado
(padrão), trocar de modelo no preto salta para uma cor viva em vez de
ficar no preto. Separadamente, "Sair do preto ao abrir o seletor de
cores" (desligado por padrão) faz abrir o seletor no preto puro saltar
para uma cor viva (saturação/valor máximos em HSV) em vez de manter o
preto; quando desligado, abrir o seletor não altera a cor atual.

Amostras salvas (até 64: `` +`` adiciona a cor atual, ``×`` remove) e
cores recentes (até 10, uma por gesto concluído) persistem no
navegador; clicar aplica. Uma seta abre o painel lateral de paleta de
imagem: a referência de 120 cores em ordem de folha por padrão,
ordenação de matiz (HSL)/saturação (OKHSL)/brilho (soma RGB)/luminosidade (Rec. 709) nos dois sentidos,
ordem manual por arrastar (uma ordenação personalizada que o
sombreamento do pincel segue ao vivo), e
importação de raster (os mesmos formatos raster suportados pela
importação de imagem; alfa descartado, redução por corte de mediana
além de 256 cores). O popup tem um botão X imediatamente à esquerda da
seta da paleta e só fecha quando o usuário clica nesse X ou pressiona
``Esc``; pintar e clicar em outros lugares mantêm o popup aberto. O
popup pode ser arrastado pelo cabeçalho de título ou por qualquer área
livre fora dos controles (botões, campos, barras, amostradores,
grade de amostras e painéis laterais mantêm o próprio comportamento de
ponteiro), então pode ser movido sem reabri-lo em outra posição do
canvas; ele permanece dentro da janela enquanto é arrastado. Seu
título fica centralizado no cabeçalho do popup em todos os estados dos
painéis, e o popup cresce para caber o conteúdo (amostras, recentes,
painéis laterais) até a altura disponível da janela, só mostrando uma
barra de rolagem vertical interna quando o conteúdo é mais alto que a
janela.
