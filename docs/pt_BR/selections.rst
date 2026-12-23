Seleções
========

Ferramentas
-----------

Cinco ferramentas dividem a gaveta: **retangular** (``R``) e
**elíptica** (``O``) (arraste; ``Shift`` soma, ``Ctrl+Shift``
intersecta, ``Alt+Shift`` subtrai, formas pendentes mostram alças),
**laço** (``L``), **laço poligonal** (``P``; segurar ``Shift`` fixa
cada aresta em passos de 15 graus)
e **seleção por cor** (``W``; limiar mais contíguo). Ao traçar, as duas
ferramentas de laço mostram a área futura da seleção com preenchimento
ciano translúcido, contorno e aresta de fechamento tracejados em branco
com halo escuro de alto contraste, e pontos brancos nos vértices (o
ponto inicial do laço livre acompanha o cursor; o laço poligonal marca
cada vértice clicado e fecha a borracha de volta ao primeiro ponto até
``Enter`` ou clique direito confirmar).

Enquanto uma seleção existe — pendente ou flutuante — a **barra de
status** mostra o bounding box justo da máscara de seleção em pixels da
textura (``Seleção: L x A px``). O valor atualiza ao vivo enquanto um
retângulo, elipse, laço ou laço poligonal de seleção está sendo
arrastado, quando uma seleção pendente é redimensionada pelas alças,
após combinações booleanas de soma/interseção/subtração, após Selecionar
tudo ou Inverter seleção e durante transformações destrutivas (caixas
rotacionadas, escaladas ou inclinadas relatam sua extensão alinhada aos
eixos em pixels). Limpar, confirmar ou mesclar a seleção esconde o
indicador.

Selecionar tudo
----------------

A ação **Selecionar tudo** (``Ctrl+A``) cria uma seleção retangular
pendente cobrindo toda a textura da célula atual sem alterar os pixels.
Funciona apenas em células do tipo textura; células vazias, de texto,
vetor, 3D, tilemap, atlas ou painel de quadrinhos falham com um toast.
Dentro de campos de texto e diálogos, ``Ctrl+A`` mantém o selecionar
tudo nativo do navegador.

Inverter seleção
----------------

A ação **Inverter seleção** (``Ctrl+Shift+I`` ou **Editar > Inverter
seleção**) inverte a máscara de seleção atual em toda a textura da
célula atual: pixels selecionados ficam não selecionados e vice-versa
(valores suaves da máscara também são complementados). Qualquer
conteúdo materializado da seleção flutuante é confirmado primeiro,
depois a máscara antiga é descartada e uma nova seleção pendente só de
máscara recebe a máscara invertida; uma seleção pendente só de máscara
é descartada primeiro (seus pixels nunca foram recortados). Sem seleção
ativa, a máscara vazia inverte para a textura inteira. Células de atlas
são suportadas sobre sua caixa de conteúdo pintado; outras células não
pintáveis falham com um toast, e dentro de campos de texto/diálogos
``Ctrl+Shift+I`` é ignorado.

Regiões
-------

A mesma gaveta tem a ferramenta **Regiões** (sem atalho): arraste uma
caixa para nomear uma região do quadro, arraste as bordas para
redimensionar ou dentro para mover, o botão ``×`` a exclui, e ``Esc``
cancela um desenho/movimento em andamento; cada edição é desfazível.
Nomes de região são únicos por projeto (nomes duplicados e vazios são
recusados com um toast). Regiões exportadas
recortam o próprio quadro e contam como animações de um quadro no
layout da folha de sprites (veja :doc:`import_export`).

Seleção flutuante
-----------------

Pintar dentro de uma seleção, ou movê-la, eleva o conteúdo para uma
*seleção flutuante*: a textura original fica preservada embaixo até
você confirmar. ``Enter`` (ou o botão Confirmar) mescla o conteúdo
flutuante de volta; ``Esc`` (``edit-cancel``) também confirma uma
seleção flutuante materializada, enquanto numa seleção pendente só de
máscara ele simplesmente limpa a seleção sem tocar pixels. Arrastar uma
seleção sem rotação, escala, inclinação ou tilt 3D a move em pixels
inteiros; qualquer uma dessas transformações mantém o posicionamento
fracionário livre. Com uma seleção flutuante visível na célula atual, as
setas puras do teclado a deslocam em um pixel da textura na direção da
seta (um passo desfazível por pressionada, materializando primeiro uma
seleção pendente só de máscara) em vez de trocar de camada ou quadro.
Com a ferramenta de transformação não destrutiva de célula ativa, as
setas puras também deslocam a transformação da célula ativa em um pixel
na direção da seta em vez de trocar de camada ou quadro (um passo
desfazível por pressionada). Cada traço sobre ela é uma entrada de desfazer. Sem seleção flutuante,
não há seleção.

Com uma seleção flutuante ativa, ``Delete`` apaga apenas os pixels dentro
da máscara de seleção em vez da célula inteira: uma seleção pendente
apaga os pixels correspondentes da textura original (ou dos tiles do
atlas) e continua pendente; uma seleção materializada apaga seu buffer
flutuante, revelando os pixels intactos da camada por baixo, e continua
ativa. Cada apagamento é uma entrada desfazível do histórico
(``Apagar pixels da seleção``); limpar ou confirmar a seleção depois
mantém os pixels apagados transparentes. Sem seleção ativa, ``Delete``
redefine toda a textura da célula atual para transparente.

Área de transferência
---------------------

* ``Ctrl+C`` copia a seleção flutuante (pixels + máscara) para a memória
  e como PNG para a área do sistema (cole no Aseprite, Krita, GIMP).
* ``Ctrl+Shift+C`` copia o composto visível (também para a área do sistema).
* ``Ctrl+X`` recorta, ``Ctrl+V`` cola de volta como flutuante — ou a
  primeira imagem da área de transferência do sistema (Print Screen,
  outros apps), centralizada e recortada na camada. Um print novo
  sempre vence uma colagem anterior; com a área inalterada, vale a
  memória interna. Colar mescla o alfa sobre a camada e ativa
  automaticamente a ferramenta de **transformação destrutiva de
  seleção**, deixando a seleção flutuante colada pronta para mover,
  redimensionar, rotacionar ou inclinar.
* ``Ctrl+Shift+V`` (ou **Editar > Colar especial**) abre o mesmo
  diálogo de opções de imagem usado para imagens raster soltas, para
  uma imagem da área de transferência do sistema (ou da memória de
  cópia), com todas as opções disponíveis em vez de colar diretamente
  como seleção flutuante.

Operações booleanas
-------------------

Somar, intersectar e subtrair combinam a forma pendente com a seleção
atual. Com conteúdo flutuante, as ferramentas destrutivas de
transformação (``V`` 2D, ``U`` trackball 3D — veja
:doc:`destructive`) oferecem **suavizar borda** (amacia a margem, raio
0..32) e **expandir/encolher** (cresce ou contrai a área em 1..64
pixels) na máscara.

Transformando seleções
-----------------------

Com conteúdo flutuante, arraste âncoras para mover, redimensionar,
girar, inclinar e espelhar; a alça central redefine. O conjunto
completo de alças aparece ao redor do bounding box da máscara flutuante
para qualquer formato — retangular, elíptico, laço livre, laço
poligonal ou seleção por cor — enquanto máscaras não retangulares
mantêm as formigas marchantes no contorno real da máscara. Segurar ``Ctrl``
ao arrastar a alça de giro do canto trava a rotação em passos de 15
graus. A ferramenta destrutiva 3D de seleção (``U``) transforma com
trackball em vez de alças planas. Agarrar os pixels
recorta-os da camada primeiro ("Recortar seleção (…)" em
Exibir > Histórico de desfazer), cada arrasto é um passo desfazível
("Transformar seleção (…tipos…)" com os aspectos alterados, como nas
ferramentas não destrutivas de célula mais variante de rotação 3D),
e segurar ``Alt`` proporcionaliza. Confirmar (``Enter``, o botão Confirmar ou ``Esc``) mescla de volta
num passo "Confirmar transformação (…)" desfazível; desfazê-lo traz a
seleção flutuante de volta, e passear pelos passos nunca os apaga.
**Cortar para o canvas** apara a textura nos limites.
