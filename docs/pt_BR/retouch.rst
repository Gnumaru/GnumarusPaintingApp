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
  quente (matiz deriva para o amarelo 60), escurecer em direção a um
  preto frio (matiz deriva para o azul 240) ou mudar o matiz pelo valor
  configurado. A barra de opções define o modo, o caminho de matiz
  (Mais curto, o padrão, ou Mais longo até o matiz de destino) e a
  quantidade de sombra (padrão 0,2). Cada pixel lembra para que lado do
  círculo de matiz começou a viajar, então traços sucessivos de
  sombreamento e dabs suaves acinzentados mantêm essa direção mesmo
  depois de ultrapassar o matiz oposto. Essa direção por pixel é efêmera
  e fica guardada num buffer compactado de 1 bit por pixel que ou está
  inteiramente ausente ou está completamente pré-calculado com uma
  direção definida para cada pixel: o buffer inteiro da textura ativa
  (ou do azulejo do atlas) é preenchido de uma só vez na primeira vez que
  um traço de sombreamento precisa dele, o que pode adicionar uma pausa
  única ao começar depois de um reset mas mantém os traços rápidos.
  Pixels totalmente transparentes são ignorados (ficam intocados). O
  buffer é descartado ao trocar de ferramenta, modo de sombreamento ou
  caminho de matiz, ao mudar de camada ou quadro, ao desfazer ou refazer
  e em qualquer edição fora do sombreamento. O sombreamento pinta com o
  motor completo do pincel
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
* **Recolorir** (``Q``): repinta cores similares dentro da
  tolerância configurada (0..100) em direção ao matiz da tinta. O recolorir pinta com o motor
  completo do pincel (preset, tamanho, ponta incl. suave, espaçamento,
  pressão, estabilizador; mistura e acumular ignorados, captura de pincel
  de seleção cai para a ponta) e só toca pixels dentro da tolerância.
* **Misturar** (sem atalho): desloca pixels aleatoriamente sob o pincel.
  O misturar pinta com o motor completo do pincel (preset, tamanho, ponta incl.
  suave, espaçamento, pressão, estabilizador; mistura e acumular ignorados,
  captura de pincel de seleção cai para a ponta) e embaralha os pixels
  atuais no lugar.
