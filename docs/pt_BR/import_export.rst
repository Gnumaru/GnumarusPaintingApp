Importar e exportar
===================

Formato do projeto
------------------

Um projeto em pasta é ``project.gpa`` (JSON zipado; ``project.json``
simples quando esse modo é selecionado) com camadas, transformações,
travas, células, animações, uma seção ``storage`` com as
configurações de formato de textura usadas ao salvar (incluindo o
esforço de codificação JXL 1..10, padrão 7, velocidade de codificação
AVIF 0..10, padrão 6, e método de compressão WebP 0..6 padrão 4, nível
de esforço 0..9 padrão 6, quase sem perdas 0..100 padrão 100 =
desligado), um
instantâneo ``toolOptions`` com o preset do pincel e todas as
configurações de ferramenta, um instantâneo do diálogo de
exportação, assistentes e (quando ativo) o histórico de desfazer,
mais uma textura por célula em ``textures/`` (WebP por padrão;
JXL/AVIF/JPEG/PNG conforme a configuração; texturas JPEG levam um
companheiro ``.alpha.jpg`` em tons de cinza; células PNG legadas
ainda abrem por migração automática). Cada save também cria as
pastas irmãs ``texts/``, ``svgs/``, ``3dmodels/`` e ``history/``
(mesmo vazias), apaga arquivos orfãos de uma troca de formato e nunca
toca em arquivos avulsos (o gerenciador de conteúdo pode importar
cada um). Texturas inalteradas (mesmos pixels e dimensões desde o
último load/save, com as mesmas configurações de storage específicas
do formato) não são recodificadas nem regravadas; mudar o formato ou
os parâmetros de storage regrava todas as texturas, e Salvar como /
exportar projeto completo sempre grava todos os arquivos. Aberturas nativas nunca alteram as texturas guardadas,
exceto que abrir um projeto cujos arquivos de textura discordem da
seção ``storage`` (ou, em projetos legados sem ela, do formato
majoritário farejado) marca o projeto como alterado para que o
próximo save as recodifique. Um pacote ``.gpp`` é outra coisa: um
zip com exatamente uma pasta dessas para enviar o projeto inteiro ao
armazenamento do navegador (fluxo Firefox/Safari). Reabrir um projeto
salvo restaura as opções de ferramenta salvas e adota sua seção
``storage`` para os próximos saves. Importações de projetos
inteiros rodam a configuração de **limpeza de textura** (nenhuma,
ajustar bordas transparentes, cortar no canvas, ou cortar+ajustar,
padrão cortar+ajustar) com aviso por resultado; aberturas nativas
nunca limpam.

Quadros e folhas
----------------

Exportar grava PNG, JPEG, WebP e spritesheets (linhas/colunas,
pintura por quadro). Marque **Exportar fundo** para assar um fundo
sob a imagem (igual ao projeto, cor sólida ou quadriculado
personalizado); desmarcado mantém a transparência onde o formato
suporta. O menu **Origem** (padrão animações) substitui o antigo
checkbox de todos os quadros: todos exporta cada quadro do projeto,
animações exporta as animações selecionadas mais a lista extra de
quadros, regiões exporta só as regiões nomeadas selecionadas desenhadas com a
ferramenta Regiões (cada região recorta seu próprio quadro e conta como uma animação de um único
quadro para o layout), e ambos exporta animações e regiões juntas. As
animações do spritesheet são escolhidas numa lista de
seleção múltipla (mais listas extras de quadros); o layout packed segue
a configuração
"Pacotes largos de spritesheet" (colunas arredondadas para cima em
pacotes largos, para baixo nos altos). Marque **Somente camadas visíveis** (marcado por padrão) para pular camadas ocultas; desmarque para compor todas as camadas, visíveis ou não. Marque **Exportar dados de
animação** (marcado por padrão, oculto em quadros individuais) para
salvar um JSON auxiliar junto da folha: após informar o nome do
arquivo (padrão é o nome do projeto) e escolher um diretório, a
textura da folha e um ``.json`` de mesmo nome com o tamanho da
textura, o caminho da textura da folha (``sheet``, relativo ao
arquivo JSON), o tempo padrão dos quadros do projeto
(``default_frame_time``), os valores ``fw``/``fh`` por quadro com o tamanho
do item antes do corte (todo deslocamento ``ox``/``oy`` é relativo ao
canto superior esquerdo dessa caixa, então as margens cortadas podem
ser restauradas), os retângulos dos quadros (incluindo o deslocamento de corte
``ox``/``oy`` de cada quadro em relação ao canto superior esquerdo do
quadro inteiro e sua duração efetiva em ``frame_time`` — a duração própria
do quadro, senão o padrão do projeto),
uma seção ``regions`` com uma entrada de mesmo formato
por nome de região exportada, e a ordem dos quadros mais os
segundos por quadro das animações selecionadas (valor da animação,
senão o do próprio quadro, senão o padrão do projeto) e as flags
booleanas ``loop``/``pingpong``/``reverse`` (a lista de quadros
desenrolada já codifica direção e repetições) são gravados nesse
diretório. Os campos **Prefixo do nome da animação exportada** e
**Sufixo do nome da animação exportada** (ambos vazios por padrão,
ocultos em quadros individuais) são antepostos e pospostos a cada nome
de animação no JSON auxiliar (tanto a chave de ``animations`` quanto o
``name`` interno). O menu **Aparar** (padrão nenhum, oculto em quadros
individuais) remove os pixels transparentes antes de organizar:
uniforme corta todos os quadros na menor caixa que contém todos eles
(mesmo tamanho e deslocamentos para todos), individual corta cada
quadro na sua própria caixa e empacota os recortes na menor textura
encontrada em até 2 segundos (cada quadro guarda seu próprio
deslocamento). No recorte individual, **Permitir rotação** (marcado por
padrão) também deixa o empacotador girar recortes não-quadrados 90 graus
no sentido horário para uma textura ainda menor; os quadros girados vêm
marcados com ``"rotated": true`` no JSON (``w``/``h`` são as dimensões na
textura), então quem lê precisa girá-los de volta no sentido
anti-horário. Quatro opções de calha valem para todos os leiautes exceto arquivos por quadro: **Extrusão** duplica 1px das bordas de cada fragmento para fora (na diagonal nas quinas) para a filtragem nunca amostrar o vizinho, **Preenchimento externo** insere 1px transparente entre os fragmentos (nunca na borda da folha), **Preenchimento interno** adiciona 1px transparente dentro de cada fragmento (conta como parte do fragmento), e **Borda** adiciona uma borda final de 1px totalmente transparente ao redor da folha montada. **Cantos de depuração** (desmarcado por padrão) pinta um
pixel sólido em cada quina de cada quadro exportado — superior direita
vermelha, inferior esquerda verde, superior esquerda azul, inferior
direita amarela — para conferir posição e orientação dos quadros de um
relance; quadros empacotados ou girados levam suas quinas junto.
Nota: capturas feitas pelo sistema operacional (Print Screen,
ferramentas de screenshot) passam pelo perfil de cor do monitor no
Wayland/X11 e podem diferir dos bytes do arquivo exportado em ~1 LSB
por canal (ex.: ``#949494`` no arquivo vs ``#939393`` na captura,
sombras escuras deslocando um pouco mais). A exportação sempre contém
os valores verdadeiros dos pixels; o próprio canvas renderiza esses
mesmos bytes (verificado pixel-exato em zoom 100%).
Um script importador para Godot 4
(``godot/ToolGnumarusPaintAnimationPlayerImporterTool.gd``) monta
animações de ``AnimationPlayer`` a partir do JSON auxiliar: uma track
discreta de ``AtlasTexture`` por animação na propriedade ``texture`` do
sprite, tempos das chaves vindos de ``secs``, com renomeação por
prefixo/posfixo, loop opcional, autoplay, limpeza e geração de enum com
os nomes das animações de três jeitos — ou keys discretas de ``AtlasTexture`` na propriedade ``texture`` do sprite
(com keys de reset desligando ``region_enabled`` e zerando
``region_rect``/``offset``), ou,
com o botão de região, o sprite mantém a textura da folha inteira
enquanto tracks de ``region_enabled``/``region_rect``/``offset``
selecionam cada quadro (valores de ``offset`` duplicados em sequência
colapsam para uma única chave, já que tracks discretas mantêm o valor) — os dois modos com keys de reset zerando
o estado de grade fixa (``frame``, ``frame_coords``) e restaurando
célula única (``hframes``, ``vframes``), para que um sprite antes
animado por spritesheet de geometria fixa não continue fatiando — nos dois modos quadros girados são
compensados com uma track discreta de ``rotation`` (-PI/2 nos quadros girados, 0.0 nos demais) mais um
``offset`` por quadro girado, então tocam na vertical (ciente de snap: com "Snap 2D Transforms to Pixel"
ligado no projeto, o offset gira o centro não-girado já arredondado, alinhando exatamente com os vizinhos) — além de um terceiro botão que importa direto
para um ``AnimatedSprite2D`` (``SpriteFrames`` com duração por quadro,
loop e autoplay, sem precisar de player ou sprite), todos com tempos de
chave vindos de ``secs``; renomeação com prefixo (padrão ``fba_``) e
posfixo (padrão ``_fba``), loop opcional, autoplay e limpeza,
animações de um quadro só estendidas ao mínimo de 0,1 s, mais um
botão que grava o enum de nomes de animação
(``<Sheet>AnimationNamesEnum.gd``). Todos os três leem
o JSON do seletor ``m_sidecar_json_path`` quando preenchido, então uma
textura velha no sprite nunca vaza para as chaves.
Quadros cortados mantêm a âncora: quando
``ox``/``oy`` são diferentes de zero, o importador define a margem do
``AtlasTexture`` da chave a partir do ``fw``/``fh`` do quadro, então todo
quadro desenha centralizado na mesma caixa em vez de pular (quadros sem
``fw``/``fh`` importam o recorte como está, com um aviso por quadro). A importação por região, em vez disso,
anima ``offset`` por quadro como ``ox + w/2 - fw/2`` (idem para ``oy``),
o que pressupõe desenho não-espelhado: o Godot espelha cada recorte em
torno do próprio retângulo e não espelha ``offset``, então um sprite
estaticamente virado (``flip_h``/``flip_v``) desloca os quadros cortados
com offsets diferentes (o importador avisa quando o sprite alvo está
virado e a folha tem corte — vire o pai para trocar a direção; as
importações atlas/SpriteFrames preenchem todo quadro em tamanho cheio
e não são afetadas). As ações em massa de ajustar/cortar normalizam
antes; recarregar texturas restaura edições externas, pulando
texturas novas (desfazível).

Exportar atlas
--------------

A aba **Exportar atlas** em **Arquivo > Exportar projeto** exporta um
atlas de texturas selecionado (o menu lista os atlas do projeto) como
diretório em vez de uma imagem gigante. Escolha PNG, WebP, AVIF ou
JPEG e seus controles de compressão (sem perda para WebP/AVIF,
qualidade 1..100 para formatos com perda, igual às outras abas). Ao
exportar, o app pede primeiro o nome da subpasta num diálogo próprio,
depois abre o seletor de diretório pela File System Access API e cria
essa subpasta dentro da pasta escolhida. Ela recebe uma imagem
``tile_<tx>_<ty>.<ext>`` por tile pintado mais um ``atlas.html``
independente que os monta nas posições exatas do canvas (incluindo
coordenadas negativas/esparsas). O visualizador HTML dá zoom com a
roda do mouse ou ``+``/``-`` (teclado principal e numérico) e desloca
arrastando com o botão esquerdo do mouse. Seu botão hambúrguer no canto
superior esquerdo abre as opções de visualização: Out of tile color
(padrão ``#ffffff``), In-tile bg mode (cor sólida por padrão ou
quadriculado), In-tile bg color (padrão ``#ffffff``, usado no modo
sólido) e Texture filtering (desmarcado = pixels nítidos em nearest por
padrão; marcado = bilinear).

Arquivos animados
-----------------

JXL (parado/com-perdas/animado/folha), WebP, AVIF (parado/com-perdas/
animado), APNG (sem perda, o primeiro quadro serve também como imagem
estática) e GIF respeitam as durações dos quadros; o diálogo de
duração total divide igualmente pelo intervalo. WebM e MKV exportam
vídeo VP9 e MP4 exporta vídeo H.264 (todos pelo codificador da
plataforma, com o controle de qualidade definindo a taxa de bits);
opções cujo codec o navegador não codifica ficam desativadas com o
motivo. Todo vídeo termina com uma cópia invisível de 1 ms
do último quadro para o VLC exibir o verdadeiro último quadro.

Vetores, 3D e azulejos
----------------------

SVG importa renderizado na camada (recursos inválidos avisam;
``.svgz`` funciona); imagens raster decodificam o primeiro quadro
(PNG/APNG, JPEG/JFIF, WebP, GIF, BMP, AVIF e JPEG XL; JPEG XL usa o
codec libjxl empacotado, e AVIF/WebP caem para os codecs empacotados
quando o navegador não os decodifica).
Formatos 3D suportados: ``.glb``, ``.obj``, ``.stl``, ``.ply``,
``.fbx``, ``.dae``, ``.3mf``, ``.amf`` e ``.blend`` (texturas
embutidas inclusas; ``.blend`` comprimidos são recusados com
mensagem). Modelos importados renderizam com iluminação orbital e
respeitam o padrão de iluminação 3D (cores chapadas sem luz salvo se
as luzes da cena estiverem ativas). Qualquer
textura vira tileset para o pincel de azulejo; tilemaps ficam inline
no ``project.json``.
Soltar arquivos de vetor, modelo 3D e texto rico é rígido: eles só caem
em célula vazia, senão um erro pede uma — enquanto os importadores do
menu **Arquivo** inserem uma camada acima quando a célula atual está
ocupada em vez de errar.

Projetos de terceiros
---------------------

**Arquivo > Importar** lê Aseprite (tags viram animações nomeadas),
PSD/XCF em camadas (mesclagens do PSD mapeadas quando o modo é suportado,
senão normal; mesclagens do XCF, máscaras e grupos ignorados) e Kra/Krz, com
tratamento de ocupação, corrupção e cancelamento — importação falha
nunca toca o projeto atual. Soltar um arquivo de imagem raster em
qualquer lugar do app abre um diálogo com oito opções: **Abrir imagem
como novo projeto** (fecha o projeto atual, cria um novo projeto com as
dimensões da imagem, storage de textura WebP sem perdas e a imagem na
única célula), **Inserir como conteúdo da seleção flutuante** (cria uma
seleção flutuante materializada com as dimensões e pixels exatos da
imagem, centralizada na célula atual, e muda para a ferramenta de
transformação destrutiva de seleção), **Substituir conteúdo da célula
atual** (troca a célula atual por um novo conteúdo de textura; o
conteúdo anterior é mantido no projeto e fica órfão quando nenhuma outra
célula o usa), **Inserir como
nova camada acima da atual**, **Inserir como nova camada abaixo da
atual**, **Inserir como novo quadro antes do atual**, **Inserir como
novo quadro depois do atual** (cada opção cria a camada/quadro, muda
para ele, coloca a imagem lá e seleciona a ferramenta de transformação
não destrutiva de célula) e **Cancelar** (ignora a imagem solta
sem alterar o projeto). O mesmo diálogo é reutilizado por **Editar > Colar especial**
(``Ctrl+Shift+V``, também a ação ``paste-special``) para uma imagem da
área de transferência do sistema (com fallback para a memória interna
de cópia): título e confirmação se referem a uma imagem colada, as oito
opções são idênticas e nada é inserido até escolher uma opção; área de
transferência vazia avisa que não há nada para colar.
Soltar um arquivo de vetor (.svg/.svgz), modelo 3D
(qualquer formato carregável incluindo .blend) ou texto rico
(.html/.htm) importa ele como conteúdo de vetor, modelo ou texto da
célula atual, somente se ela estiver vazia. Soltar um arquivo de
projeto (.psd/.xcf/.kra/.krz/.ase/.aseprite) abre uma confirmação:
cancelar não faz nada, importar descarta o projeto atual e carrega o
arquivo.
