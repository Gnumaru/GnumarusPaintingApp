Ferramentas de retoque
=========================

A gaveta de retoque pinta correções direto na célula ativa:
recolorir/misturar compartilham um tamanho de pincel, sombreamento,
desfoque e clone usam o tamanho do pincel; cada traço pinta com o botão
esquerdo, confirma uma única entrada desfazível de histórico, e ``Esc``
cancela o traço restaurando o instantâneo. Recolorir/misturar leem
recorte nas bordas da textura (sem repetição); sombreamento, desfoque e
clone respeitam repetição/simetria/seleção como o pincel. Todos
respeitam travas por canal.

* **Sombreamento** (``S``): pinta para clarear em direção a um branco
  quente (matiz deriva para o amarelo 60), escurecer em direção a um
  preto frio (matiz deriva para o azul 240) ou mudar o matiz pelo valor
  configurado. O sombreamento pinta com o motor completo do pincel
  (preset, tamanho, ponta incl. suave, espaçamento, pressão,
  estabilizador; mistura ignorada, captura de pincel de seleção cai para
  a ponta). Com a opção Acumular ligada (padrão), dabs sobrepostos
  acumulam, desligada repinta uma vez a partir do instantâneo do início
  do traço.
* **Desfoque** (``I``): pinta para desfocar ou nitidar, com
  transparência total. O desfoque pinta com o motor completo do pincel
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
* **Recolorir** (``Q``): repinta cores similares dentro de uma
  tolerância em direção ao matiz da tinta.
* **Misturar** (sem atalho): desloca pixels aleatoriamente sob o
  pincel.
