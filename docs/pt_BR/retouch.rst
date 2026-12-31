Ferramentas de retoque
=========================

A gaveta de retoque pinta correções direto na célula ativa:
sombreamento, desfoque, clone, recolorir e misturar usam o motor completo
do pincel (preset, tamanho, ponta, espaçamento, pressão e estabilizador,
com as observações de cada ferramenta abaixo). Cada traço pinta com o
botão esquerdo e confirma uma única entrada desfazível de histórico;
traços comuns de retoque terminam ao soltar o ponteiro (``Esc`` só
cancela ferramentas de gesto como seleções, formas, crop/grow, painel,
regiões, assistentes e pincel de tiles). Todos os cinco respeitam
repetição/simetria/seleção como o pincel em células comuns (em células
de atlas não há repetição nem grão de papel, a fonte pincel-de-seleção é
bloqueada, e Desfoque/Clone/Recolorir/Misturar sempre pintam direto com
amostragem entre azulejos enquanto o Sombreamento mantém a máscara de
união para pontas suaves — veja :doc:`atlas`). Todos respeitam travas
por canal.

* **Sombreamento** (``S``): pinta para clarear em direção a um branco
  quente (matiz deriva para o amarelo 109,8° em OKHSL), escurecer em
  direção a um preto frio (matiz deriva para o azul 264,1° em OKHSL) ou
  mudar o matiz pelo valor configurado. As transições de cor acontecem
  em OKHSL. Clarear e escurecer alteram a luminosidade OKHSL de forma
  aditiva pela quantidade (limitada a 0..100%): o amarelo puro tem
  luminosidade OKHSL de cerca de 96,3%, então um passo normal de 20% de
  clareamento cai direto no branco em vez de rastejar por amarelos
  quase brancos, enquanto o azul puro (cerca de 36,7%) escurece nos
  mesmos 20 pontos percentuais. A saturação interpola até o máximo e
  bases acromáticas pulam direto para o matiz alvo de clarear/escurecer,
  então cinzas ficam quentes ou frios de imediato; o modo matiz preserva
  a luminosidade OKHSL e interpola matiz e saturação em direção à cor de
  pintura. A barra de opções define o modo, o caminho de matiz (Mais
  curto, o padrão, ou Mais longo até o matiz de destino em graus OKHSL)
  e a quantidade de sombra (padrão 0,2). Cada pixel lembra para que lado
  do círculo de matiz começou a viajar, então traços sucessivos de
  sombreamento e dabs suaves acinzentados mantêm essa direção mesmo
  depois de ultrapassar o matiz oposto. Essa direção por pixel é efêmera
  e fica guardada num buffer compactado de 1 bit por pixel que ou está
  inteiramente ausente ou está completamente pré-calculado com uma
  direção definida para cada pixel: o buffer inteiro da textura ativa
  (ou do azulejo do atlas) é preenchido de uma só vez a partir do matiz
  OKHSL de cada pixel na primeira vez que um traço de sombreamento
  precisa dele, o que pode adicionar uma pausa única ao começar depois
  de um reset mas mantém os traços rápidos. Pixels totalmente
  transparentes são ignorados (ficam intocados). A conversão OKHSL usa
  tabelas de matiz pré-calculadas, LUTs de bytes e conversões
  memoizadas para manter os traços opacos rápidos também. O buffer é
  descartado
  ao trocar de ferramenta, modo de sombreamento ou caminho de matiz, ao
  mudar de camada ou quadro, ao desfazer ou refazer e em qualquer edição
  fora do sombreamento. O sombreamento pinta com o motor completo do
  pincel
  (preset, tamanho, ponta incl. suave, espaçamento, pressão,
  estabilizador; mistura ignorada, captura de pincel de seleção cai para
  a ponta). Com a opção Acumular ligada (padrão), dabs sobrepostos
  acumulam, desligada repinta uma vez a partir do instantâneo do início
  do traço.
* **Desfoque** (``I``): pinta para desfocar ou nitidar, com
  transparência total; a barra de opções seleciona o modo desfoque/nitidez. O desfoque pinta com o motor completo do pincel
  (preset, tamanho, ponta incl. suave, espaçamento, pressão,
  estabilizador; mistura ignorada, captura de pincel de seleção cai para
  a ponta). Com a opção Acumular ligada (padrão), dabs sobrepostos
  acumulam, desligada repinta uma vez a partir do instantâneo do início
  do traço.
* **Clone** (``A``): ``Alt`` + clique define a origem (um marcador no
  canvas a mostra), depois pintar carimba os pixels da origem alinhados
  sob o pincel. O clone pinta com o motor completo do pincel (preset,
  tamanho, ponta incl. suave, espaçamento, pressão, estabilizador;
  mistura e acumular ignorados, captura de pincel de seleção cai para a
  ponta) e sempre amostra o instantâneo do início do traço, então os
  traços nunca se borram.
* **Recolorir** (``Q``): repinta pixels dentro da tolerância configurada
  por canal (0..255, padrão 77) em relação à cor de pintura, em direção
  ao matiz e à saturação da tinta, mantendo a luminosidade do pixel. A
  opção Modelo de cor escolhe HSL (padrão, mantendo a lightness HSL) ou
  OKHSL (perceptual, mantendo a lightness OKHSL); pontas suaves misturam
  o alvo recolorido sobre o RGB original pela cobertura/pressão. O
  recolorir pinta com o motor completo do pincel (preset, tamanho, ponta
  incl. suave, espaçamento, pressão, estabilizador; mistura e acumular
  ignorados, captura de pincel de seleção cai para a ponta) e só toca
  pixels cujos canais R, G e B estejam dentro da diferença em bytes da
  tolerância em relação à cor de pintura, então nunca borra.
* **Misturar** (sem atalho): desloca pixels aleatoriamente sob o pincel.
  O misturar pinta com o motor completo do pincel (preset, tamanho, ponta incl.
  suave, espaçamento, pressão, estabilizador; mistura e acumular ignorados,
  captura de pincel de seleção cai para a ponta) e embaralha os pixels
  atuais no lugar.
