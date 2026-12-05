Ferramentas de retoque
=========================

A gaveta de retoque pinta correções direto na célula ativa: cada
traço compartilha um tamanho de pincel, pinta com o botão esquerdo,
confirma uma única entrada desfazível de histórico, e ``Esc`` cancela
o traço restaurando o instantâneo. O retoque lê recorte nas bordas da
textura (sem repetição) e respeita travas por canal.

* **Sombreamento** (``S``): pinta para clarear, escurecer ou mudar o
  matiz pelo valor configurado. Os traços usam o motor espaçado de
  dabs compartilhado; com a opção Acumular ligada (padrão), dabs
  sobrepostos acumulam, desligada repinta uma vez a partir do
  instantâneo do início do traço.
* **Desfoque** (``I``): pinta para desfocar ou nitidar, com
  transparência total.
* **Clone** (``A``): ``Alt`` + clique define a origem (um marcador no
  canvas a mostra), depois pintar carimba os pixels da origem
  alinhados sob o pincel. O carimbo amostra os pixels de antes do
  traço, então os traços nunca se borram.
* **Recolorir** (``Q``): repinta cores similares dentro de uma
  tolerância em direção ao matiz da tinta.
* **Misturar** (sem atalho): desloca pixels aleatoriamente sob o
  pincel.
