Ferramentas de pintura
======================

Pincel (B)
----------

O pincel de pixel. O tamanho é uma faixa mín–máx: a pressão da caneta
interpola entre eles pela curva de tamanho; sem resposta à pressão, o
máximo sempre pinta. Os campos Tamanho e Tamanho mínimo exibem valores
com uma casa decimal. Pontas: ``quadrada``, ``circular`` (teste de
disco) ou ``linha`` (traço reto estilo Aseprite girado pelo ângulo do
pincel, sempre serrilhado — feito para quem usa mouse). Círculos
ignoram o ângulo (``-180..180``). Duas caixas afinam a ponta:
**anti-serrilhado** (desligado pinta pontos arredondados em inteiros) e
**pixel perfect** (trava a faixa de tamanho em 1; só pontas de 1 px
sem anti-serrilhado e sem repetição pintam exatamente um pixel por
passo).

Pressão, inclinação e velocidade
--------------------------------

Modos de resposta: ``nenhuma``, ``tamanho``, ``opacidade``,
``tamanho+opacidade`` (o mouse sempre lê pressão máxima). Curvas de
tamanho e alfa (``linear``/``suave``/``firme``) remodelam o sinal da
caneta; alargamento por inclinação e esmaecimento por velocidade
(traços rápidos perdem fluxo) modulam o ponto. Em traços sem acúmulo
com pontas suaves/imagem, a pressão->opacidade é gravada na cobertura
da máscara de cada dab, então repassar por pixels já pintados ou o toque
final leve de pen-up nunca sobrescreve a cobertura anterior com um bloco
retangular de tom. Traços de borracha (wash) usam acumulação saturada na
máscara: dabs repetidos preenchem vãos até o teto de pressão sem
ultrapassá-lo, mantendo o traço contínuo e cruzamentos planos sem
estourar o teto. Uma caneta que já reportou pressão real
ignora leituras zero/fora de faixa seguintes até o fim do traço
(tipicamente a cauda de pen-up), evitando um dab opaco espúrio ao
levantar a caneta; canetas e toques que sempre reportam zero continuam
pintando com pressão total. O estabilizador
(``nenhum``/``corda`` com comprimento/``perseguição`` com força)
suaviza o traço com um ponto de foco.

Dinâmicas de pixel
------------------

* **Spray de pixel**: mantém uma fração determinística de pixels (para
  pontas suaves/imagem, o ponto inteiro é descartado).
* **Dithering** (Bayer 4x4): o pixel só pinta quando o limiar da matriz
  supera o alfa efetivo. Com caneta, pressione leve para padrões
  ralos; com mouse, baixe o **Fluxo** — ele aparece para todas as
  pontas e ralenta o padrão como a pressão faria. Os pixels pintados
  mantêm sempre opacidade total: só a densidade do padrão varia.
* **Sombra por paleta**: avança cada pixel pintado pela paleta de
  sombreamento em vez de cor chapada.

Pontas suaves e de imagem
-------------------------

A **redonda suave** adiciona queda de dureza (somente a ponta redonda
suave usa o controle Suavidade da ponta): dureza 0 (totalmente
suave) usa uma campana gaussiana normalizada que desvanece por todo o
raio em qualquer tamanho, enquanto durezas médias/altas mantêm o halo
limitado calibrado para pincéis grandes (borda estreita no tamanho 200)
e tamanhos até 48 ficam exatamente como antes; pontas de **imagem** carimbam uma máscara
importada como alfa tingível em toda a área quadrada do pincel (a
própria máscara define as bordas, sem queda circular suave). Depois de escolher a imagem, um modal
pergunta como interpretar a transparência: **Somente alfa** (canal alfa;
sem alfa vira retângulo sólido), **Preto é transparente** (luminância) ou
**Branco é transparente** (luminância invertida); o padrão é adivinhado
pelo conteúdo e o modo escolhido ignora o outro canal. Confirmar uma
ponta importada também ajusta o tamanho do pincel para a maior dimensão
da imagem escolhida. As pontas são recortadas e arquivadas como JXL com
perdas em ``brushes/`` do OPFS. O preset padrão **Soft Round** usa 10% de
espaçamento, fluxo 100%, pressão->opacidade e Acumular desligado
(lavagem/wash), então traços grandes com caneta sensível à pressão ficam
homogêneos em vez de construir dabs visíveis; ligue Acumular para
construir tinta de propósito. Sobre qualquer ponta: espaçamento com resto
fracionário, fluxo por ponto, granulação de papel ancorada
(escala/força), jitter determinístico, rotação da ponta (nenhuma,
seguindo o traço ou ângulo fixo), aerógrafo temporizado e esfuminho
coletor (taxa + umidade). O preset **Airbrush** é um pincel macio de
lavagem (wash): espaçamento de 10% do diâmetro, fluxo de 25% como teto
por traço sem acúmulo de sobreposições no mesmo traço, pressão da
caneta mapeada para opacidade e 120 dabs temporizados/s (o campo aceita
até 240 dabs/s; o temporizador roda a cada 16 ms).

Dinâmicas da ponta
-------------------

Todo preset também guarda dinâmicas por ponto, todas desligadas por
padrão para presets antigos pintarem exatamente como antes. As barras
de pincel, linha, curva e formas editam tudo — mesmas linhas no painel
lateral do seletor e na janela flutuante de opções (valores em % salvo
nota; Reset reaplica a definição do preset e limpa os ajustes lembrados
dele):

* **Espalhamento** (0..4 diâmetros) desloca cada ponto da trajetória —
  perpendicular ao traço por padrão, preenchendo um disco uniforme com
  Ambos os eixos ligado.
* **Contagem** (1..32, mais jitter de contagem) carimba vários pontos
  por passo de espaçamento, cada um com seu próprio sorteio de
  espalhamento/tamanho/cor.
* **Jitter de tamanho** escala cada ponto entre o tamanho cheio e o
  diâmetro mínimo; **ângulo** soma um ângulo fixo mais até ±180° de
  jitter; **arredondamento** achata pontas suaves/de imagem até uma
  fatia de 5% (pontas de pixel mantêm a forma nesta versão).
* **Dinâmicas de cor** deslocam matiz (±180°, com volta), saturação e
  brilho (±100%, com limite) por ponto em HSL; pontos de borracha nunca
  variam, e traços sem acumulação caem para pintura ponto a ponto quando
  a cor varia (uma máscara de união só repinta uma cor).
* Arredondamento ignora pontas de pixel nesta versão, mistura de
  frente/fundo espera uma segunda cor no motor, e traços pixel-perfect
  e de sombra por paleta pulam as dinâmicas novas. Todo sorteio é por
  hash, então desfazer + repintar repete os mesmos pontos.

Mesclagem, acumulação, simetria, repetição
------------------------------------------

Modos: normal, cópia, borracha (``E`` alterna a borracha, lembrando o
modo anterior; tamanho e tamanho mínimo lembram separadamente os
valores usados com borracha e com os demais blend modes, restaurando o
intervalo de cada lado ao trocar). **Acumular** uniformiza pontos sobrepostos; a simetria
do canvas (esquerda-direita/cima-baixo/quatro vias, eixos
arrastáveis com snap em bordas ou centros de pixel) espelha os
traços; os modos de repetição repetem a textura ao infinito
enquanto pinta.

Linha, curva, formas, balde
---------------------------

**Linha** (segmentos encadeados) e **curva** (quatro cliques por
segmento Bézier cúbico: ponto inicial, ponto final, ponto de controle
inicial e ponto de controle final) pintam com o preset ativo do pincel —
tamanho, ponta, texturas, dinâmicas, cola e simetria valem; a pressão
final vem do clique que confirma. Cada clique da linha pinta o segmento
anterior e já arma o próximo; depois que um segmento de curva é
confirmado, um novo segmento começa automaticamente no ponto final
anterior. Na linha, ``Enter`` encerra a cadeia. Nas curvas,
cada pressão de ``Enter``/``Return`` age como um clique com padrões e
avança a máquina de estados uma etapa: esperando o ponto final, ele usa a
posição atual do mouse e passa para a alça inicial; esperando a alça
inicial, ela fica igual ao ponto inicial e passa para a alça final;
esperando a alça final, ela fica igual ao ponto final, confirma o
segmento e inicia o próximo segmento encadeado. ``Esc`` cancela/encerra qualquer uma das
cadeias (segmentos pintados já confirmaram seus próprios desfazer, então
encerrar nunca descarta tinta). Segurar ``Shift`` no próximo clique de
linha fixa o segmento em passos de 15 graus ao redor da âncora (a
elástica e a confirmação concordam; com um segmento de linha armado,
``Shift`` significa cola, não redimensionar o pincel). Nas curvas,
``Shift`` também fixa o ponto final pendente ao redor do ponto inicial
e cada alça ao redor da sua âncora (a primeira alça ao redor do ponto
inicial, a segunda ao redor do ponto final) em passos de 15 graus, com a
prévia ao vivo e a confirmação do clique concordando; enquanto uma
cadeia de curva estiver ativa, ``Shift`` significa cola, não
redimensionar o pincel. As barras delas mostram as mesmas opções de
pincel (menos o estabilizador).
Os contornos de **retângulo/elipse/polígono** também pintam com o
preset ativo do pincel (mesmas linhas menos o estabilizador, mais um
interruptor de preenchimento; formas preenchidas somam o
preenchimento sólido sob o contorno do pincel). Enquanto um retângulo
ou elipse é arrastado, a **barra de status** mostra seu bounding box em
pixels (``Retângulo: L x A px`` / ``Elipse: L x A px``), atualizando ao
vivo com o arraste e permanecendo visível após soltar enquanto essa
ferramenta de forma estiver ativa. As formas de
**gradiente** somam um menu de modo (linear/radial) e um interruptor
de dithering; o **balde** (mesclagem e fechar vãos 0..16, que emenda
vãos na borda em vez de vazar por eles) completa a gaveta de
pintura. A gaveta de preenchimento tem ainda o **conta-gotas** (veja
:doc:`transforms`), a ferramenta de **painel** de quadrinhos (veja
:doc:`panel`) e a ferramenta de **texto** (veja :doc:`text`) — e o
pincel de azulejo ganha seção própria abaixo.

Pincel de azulejo
-------------------

O **pincel de azulejo** pinta células de tilemap a partir de qualquer
textura do projeto como tileset: escolha o tileset, defina o tamanho
do azulejo (1..1024) e abra a janela de azulejos para escolher a
célula. Clique carimba um azulejo, ``Shift``-clique desenha uma
linha com prévia, ``Ctrl+Shift``-clique preenche um retângulo e o
botão direito apaga. Espelho por azulejo e rotações de 90° valem
(rotação só em azulejos quadrados). Cada traço é uma entrada de
desfazer.

Resposta ao vivo
----------------

A prévia da ponta segue o mouse, as prévias de forma são pixel a pixel
iguais ao resultado, e ``Shift+arrastar esquerdo`` redimensiona a
ferramenta ativa ao vivo para ferramentas de pintura/retoque/forma
baseadas no pincel (exceção: com um segmento de linha armado ou uma
cadeia de curva ativa, ``Shift`` fixa em passos de 15 graus em vez de
redimensionar). ``Esc``
cancela/encerra gestos em andamento — cadeias armadas de linha/curva,
caminhos de laço poligonal/polígono, arrastos de forma, corte, caixa de
expandir-ou-cortar, buracos/faca de painel, regiões, assistentes, traço/
âncora do pincel de tiles e vistas não confirmadas de modelo. Traços
comuns de pincel, linha, curva, forma e retoque confirmam ao soltar o
ponteiro e não são cancelados por ``Esc``. Botão direito em ferramentas
que não o consomem abre o seletor de cor de pintura; ``Ctrl`` +roda
redimensiona o pincel.

Assistentes
-----------

**Assistentes** (gaveta visão, ``◭``) são guias no espaço do canvas
para as quais ferramentas baseadas no pincel (pincel, linha, curva,
retoque, formas) grudam: régua (segmento com traço preso dentro
das pontas inicial/final), régua paralela (nunca
gruda nela mesma: o início do traço fixa uma régua temporária infinita
paralela à base, o traço trava nela sem corte por distância, e a
temporária some ao soltar), ponto de fuga (clique para plantar um rig de 5 alças —
centro mais meio/ponta por braço, com os braços desenhados sobre o
leque; o raio VP→cursor ao vivo mira, o traço trava no raio VP→início
na mesma reta infinita, lado oposto incluído; arrastar um meio gira o
braço em volta do centro, arrastar uma ponta alavanca o centro para o
cruzamento dos braços, arrastar o centro re-estende as duas pontas,
agarrar um braço move o rig inteiro), elipse (ponto mais próximo da curva rotacionada), régua infinita
(reta infinita com marcas nas alças, gruda além do segmento), elipse
concêntrica (nunca gruda na base: o início do traço fixa uma elipse temporária concêntrica de mesmo formato, o traço trava nela sem corte por distância, e a temporária some ao soltar), spline (ponto mais próximo da
curva de Catmull-Rom pelos quatro pontos do arrasto), perspectiva
(grade 8x8 em perspectiva, família mais próxima desde o início do traço; linhas convergem para os pontos de fuga, o canto oposto cresce sob perspectiva forte; quad côncavo ilegal desenha o
triângulo externo mais raios e não gruda), dois pontos
(três cliques: dois pontos de fuga mais centro de visão; mais próximo entre os dois raios ou a vertical pelo início do traço, travado no traço todo; grade de teto/chão em perspectiva),
elipse em perspectiva (só o quad; elipse inscrita sempre toca cada lado,
mais diâmetros e meios em perspectiva; quad côncavo ilegal desenha o
triângulo externo mais raios e não gruda) e
ponto fisheye (três cliques como elipse; temporária compartilha o
diâmetro da base, faixa central e depois vizinhas). Arraste no
canvas para desenhar a guia selecionada (guias de elipse/fisheye/dois pontos usam três cliques: dois pontos mais um terceiro completando a forma), arraste uma alça para movê-la, arraste a guia para mover o
assistente inteiro. ``Delete`` apaga o assistente selecionado, ``Esc``
cancela o gesto (incluindo elipse/dois pontos pela metade). Guias novas ganham nome automático do tipo com contador
próprio (``Ruler 1``, ``Ruler 2``, ``Ellipse 1``, ...). As guias ignoram quadros e camadas — ficam visíveis em
todos os quadros e sempre por cima de tudo — e nunca tocam nos pixels
nem nas exportações. As opções da ferramenta listam todos os
assistentes com visibilidade, trava, magnetismo e solo (★/☆) por guia, mais um
número de distância do ímã, além de apagar; a caixa do magnetismo ativa a cola para o pincel (a guia mais
próxima dentro da distância do ímã vence — padrão 200 pixels de tela,
configurável 0..1000, exceto os travados por
direção — ponto de fuga/régua paralela/elipse concêntrica/perspectiva/dois pontos/fisheye — que travam no
raio/temporária do início do traço sem corte por distância). O solo é exclusivo
(marcar limpa todas as outras) e de guia única: com um solo, nenhuma
outra guia gruda — e com o magnetismo do próprio solo off, nada gruda,
então traços longos nunca pulam de guia.
