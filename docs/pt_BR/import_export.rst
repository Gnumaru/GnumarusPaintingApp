Importar e exportar
===================

Formato do projeto
------------------

Um projeto em pasta é ``project.gpa`` (JSON zipado; ``project.json``
simples quando esse modo é selecionado) com camadas, transformações,
travas, células, acervos de conteúdo de célula e dados de animação
(animações nomeadas, nomes/durações de quadro, regiões, mapas de tiles,
atlas de texturas, painéis de quadrinhos, textos, vetores, modelos 3D
e HDRIs brutos), uma seção ``storage`` com as configurações de formato de textura
usadas ao salvar (incluindo o esforço de codificação JXL 1..10, padrão
7, velocidade de codificação AVIF 0..10, padrão 6, e método de
compressão WebP 0..6 padrão 4, nível de esforço 0..9 padrão 6, quase
sem perdas 0..100 padrão 100 = desligado), um instantâneo
``toolOptions`` com o preset do pincel, todos os conjuntos de
parâmetros de pincel lembrados por predefinição
(``brushPresetStates``) e todas as configurações de ferramenta, um
instantâneo do diálogo de exportação, instantâneos de
``background`` (modo de fundo do canvas, cor sólida, cor fora do canvas
e textura de papel integrada escolhida), ``checker``
(modo/largura/altura/cores do quadriculado) e
``grid`` (zoom mínimo e opacidade da grade de pixels), assistentes e
(quando ativo) o histórico de desfazer, mais uma textura por entrada do
acervo compartilhado de texturas em ``textures/`` (conteúdos de célula
referenciam essas texturas, então várias células podem compartilhar
uma; WebP por padrão; JXL/AVIF/JPEG/PNG conforme a configuração;
texturas JPEG levam um companheiro ``.alpha.jpg`` em tons de cinza;
células PNG legadas ainda abrem por migração automática). Cada save cria
as pastas irmãs de conteúdo ``texts/``, ``svgs/``, ``3dmodels/`` e
``hdri/`` (mesmo vazias) e cria ``history/`` só quando o histórico foi salvo com o
projeto; salvar apaga arquivos orfãos de uma troca de formato e nunca
toca em arquivos avulsos (o gerenciador de conteúdo pode importar cada
um). Texturas inalteradas (mesmos pixels e dimensões desde o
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
salvo restaura as configurações salvas de fundo, quadriculado e grade
de pixels, além das opções de ferramenta (incluindo os parâmetros de
pincel lembrados de cada predefinição), e adota sua seção
``storage`` para os próximos saves; projetos legados sem essas seções
de configurações mantêm as configurações atuais. Importações de projetos
inteiros rodam a configuração de **limpeza de textura** (nenhuma,
ajustar bordas transparentes, cortar no canvas, ou cortar+ajustar,
padrão cortar+ajustar) com aviso por resultado; aberturas nativas
nunca limpam.

Diálogo de exportação
---------------------

Exportações bem-sucedidas mostram um toast com o tempo decorrido entre
parênteses, p.ex. ``drawing-frame-1.png exportado (0.3 s)`` ou
``4 arquivos exportados para pack (0.8 s)``.

Toda exportação sempre pergunta onde salvar: exportações de arquivo único
abrem o diálogo nativo de salvar do navegador, enquanto exportações de
sequência, quadros individuais, atlas e spritesheet com JSON auxiliar
abrem o seletor de diretório; onde esses seletores não estão disponíveis,
os mesmos arquivos são baixados. O seletor de destino abre assim que você
confirma a exportação, antes de os quadros serem compostos ou codificados,
atendendo ao requisito de gesto do usuário do navegador mesmo em
animações longas. Depois de escolher o destino, toda exportação (quadro
estático, animação GIF/APNG/WebP/AVIF/JXL, vídeo WebM/MKV/MP4, sequência
numerada de imagens, spritesheet, spritesheet com JSON auxiliar, atlas e
projeto completo ``.gpp``) exibe um spinner centralizado
"Exportando..." enquanto os quadros são compostos, codificados e
gravados, e só o esconde quando a exportação termina (inclusive em
falhas); cancelar o seletor de destino não mostra o spinner.
Exportações nunca gravam na pasta do projeto (projetos importados de
``.clip`` ou do armazenamento do navegador são exportados do mesmo
jeito).

Para exportações WebP, JPEG XL e AVIF, cada aba também expõe as opções
extras do codec além de qualidade/sem perdas (exibidas apenas quando o
formato selecionado corresponde, lembradas por aba no instantâneo de
exportação do projeto e reutilizadas por **Repetir última exportação**):
**WebP** método de compressão de 0 (mais rápido/maior) a 6 (mais
lento/menor), nível de esforço sem perdas 0..9 e quase sem perdas 0..100
(100 desliga); **JPEG XL** esforço de codificação de 1 (mais rápido) a 10
(mais lento/menor); **AVIF** velocidade de codificação de 0 (mais
lento/menor) a 10 (mais rápido/maior). Esses controles aparecem em todas
as abas que produzem o formato (Exportar quadro, Exportar animação em
WebP/JXL/AVIF em arquivo único e sequências de imagens, Exportar
spritesheet e Exportar atlas WebP/AVIF).

**Arquivo > Exportar projeto** (ou ``Ctrl+Shift+E``) abre um diálogo
com cinco abas:

* **Exportar quadro**: exporta um quadro selecionado como imagem parada.
* **Exportar animação**: exporta a animação nomeada selecionada (ou
  todos os quadros quando o campo de animação está vazio) como arquivo
  animado, vídeo ou sequência numerada de imagens.
* **Exportar spritesheet**: organiza quadros, animações ou regiões
  nomeadas numa folha, opcionalmente com um JSON auxiliar.
* **Exportar atlas**: exporta um atlas de texturas selecionado como
  diretório de imagens de tile mais um visualizador HTML (veja
  :doc:`atlas`).
* **Exportar projeto completo**: baixa o projeto inteiro como pacote
  ``.gpp`` (um zip com exatamente uma pasta raiz contendo todos os
  arquivos do projeto, montado com os mesmos bytes do salvamento;
  reimportável com **Enviar projeto** em navegadores com armazenamento
  do navegador ou navegadores sem a File System Access API — todos os
  navegadores não baseados em Chromium, como Firefox, Safari e Ladybird
  — ou pela paleta de ações). O diálogo lembra sua aba ativa
  e todos os campos de cada aba ao fechar e reabrir e no instantâneo
  ``exportDialog`` do projeto, restaurando-os na próxima abertura (campos
  cujo formato/animação/atlas sumiu caem para um valor seguro).

**Repetir última exportação** é uma ação da paleta de ações
(``Ctrl+Alt+Shift+E``) que repete a última exportação concluída com
sucesso, com o mesmo tipo e os mesmos parâmetros, exatamente como se
aquela aba tivesse sido aberta com essas opções e o botão de exportar
tivesse sido clicado (incluindo o diálogo de nome da spritesheet e o de
pasta do atlas quando aplicável). Exportações canceladas ou com falha
não substituem a última exportação bem-sucedida; executar a ação antes
de qualquer exportação mostra um aviso.

Quadros e folhas
----------------

**Exportar quadro** grava o quadro selecionado (número começando em 1,
padrão quadro atual) como PNG, JPEG, WebP, AVIF ou JPEG XL. WebP, AVIF e
JPEG XL usam os codecs WASM empacotados para que saída sem perdas e
controles de qualidade funcionem de forma consistente; HEIC/HEIF só
aparecem quando o navegador realmente os codifica. JPEG é sempre com
perdas; WebP, AVIF e JPEG XL oferecem uma caixa **Sem perdas** e um
campo de qualidade 1..100 quando com perdas; PNG não tem controle de
qualidade. Marque **Exportar fundo** (compartilhado com as abas
Animação e Spritesheet) para assar um fundo sob a imagem — igual ao
projeto, cor sólida, quadriculado personalizado ou uma das texturas de
papel integradas (**Papel A** / **Papel B**, repetidas por toda a área do
projeto); desmarcado mantém a transparência onde o formato suporta.

A aba **Exportar spritesheet** organiza quadros, animações ou regiões
numa folha. O menu **Layout** oferece **Linha única**, **Coluna única**,
**Uma animação por linha**, **Uma animação por coluna**, **Pacote**
(segue a configuração "Pacotes largos de spritesheet": colunas
arredondadas para cima em pacotes largos, para baixo nos altos),
**Linhas fixas** e **Colunas fixas** (com campo de contagem de
linhas/colunas e **Garantir tamanho cheio** para manter a grade fixa
inteira com células vazias transparentes), além de **Quadros
individuais** (exporta uma imagem numerada por quadro para um diretório
escolhido ou como downloads individuais; aparar, calhas e o JSON
auxiliar ficam ocultos nesse modo). O menu **Origem** (padrão
animações) escolhe o que vai na folha: **Todos os quadros** exporta
cada quadro do projeto, **Animações** exporta as animações selecionadas
mais a lista extra de quadros, **Regiões** exporta só as regiões
nomeadas selecionadas desenhadas com a ferramenta Regiões (cada região
recorta seu próprio quadro e conta como uma animação de um único quadro
para o layout), e **Animações e regiões** mistura os dois. As animações
do spritesheet são escolhidas numa lista de seleção múltipla (mais
listas extras de quadros). Marque **Somente camadas visíveis** (marcado por padrão) para pular camadas ocultas; desmarque para compor todas as camadas, visíveis ou não. Marque **Exportar dados de
animação** (marcado por padrão, oculto quando o Layout é **Quadros individuais**) para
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
roda do mouse ou `` +``/``-`` (teclado principal e numérico) e desloca
arrastando com o botão esquerdo do mouse. Seu botão hambúrguer no canto
superior esquerdo abre as opções de visualização: **Cor fora dos
tiles** (padrão ``#ffffff``), **Modo de fundo do tile** (cor sólida por
padrão ou quadriculado), **Cor de fundo do tile** (padrão ``#ffffff``,
usado no modo sólido) e **Filtragem de textura** (marcado = bilinear
por padrão; desmarcado = pixels nítidos em nearest). O visualizador
segue o idioma ativo da interface quando o atlas foi exportado.

Arquivos animados
-----------------

**Exportar animação** exporta o nome de animação selecionado na lista,
ou todos os quadros do projeto quando vazio (padrão: animação ativa),
respeitando a duração própria de cada quadro ou o padrão do projeto; o
diálogo Definir duração total divide igualmente pelo intervalo. Formatos:

* **GIF** (em loop conforme o estado loop/ping-pong da animação) e
  **APNG** (sem perda; o primeiro quadro serve também como imagem
  estática).
* **JPEG XL**, **WebP** e **AVIF**: animações em arquivo único com os
  controles sem perdas/qualidade (caixa Sem perdas para JPEG
  XL/WebP/AVIF, qualidade 1..100 caso contrário); codificação sem
  perdas/baixa perda coloca todos os quadros num contêiner de animação.
* **WebM** e **MKV** (vídeo VP9) e **MP4** (vídeo H.264) pelo
  codificador WebCodecs da plataforma, com o controle de qualidade
  definindo a taxa de bits; opções cujo codec o navegador não codifica
  ficam desativadas com o motivo, e dimensões de vídeo são preenchidas
  até tamanhos pares quando o codificador exige. Todo vídeo termina com
  uma cópia invisível de 1 ms do último quadro para players como o VLC
  exibirem o verdadeiro último quadro.
* **Sequências de imagens**: uma entrada por formato parado (por
  exemplo ``sequência PNG``) exporta arquivos de imagem numerados para
  um diretório escolhido ou como downloads individuais.

**Exportar fundo** vale para todo formato animado.

Vetores, 3D e azulejos
----------------------

Importações SVG criam conteúdos vetoriais de célula (veja
:doc:`vectors`); imagens raster decodificam o primeiro quadro
(PNG/APNG, JPEG/JFIF, WebP, GIF, BMP, AVIF e JPEG XL; JPEG XL usa o
codec libjxl empacotado, e AVIF/WebP caem para os codecs empacotados
quando o navegador não os decodifica).
Formatos 3D suportados: ``.glb``, ``.gltf``, ``.obj``, ``.stl``,
``.ply``, ``.fbx``, ``.dae``, ``.3mf``, ``.amf`` e ``.blend`` (texturas
embutidas inclusas; ``.blend`` comprimidos são recusados com
mensagem); veja :doc:`models`. Imagens de alta faixa dinâmica brutas
``.hdr`` e ``.exr`` importam como conteúdos de célula HDRI (veja
:doc:`hdri`). Qualquer textura vira tileset para o
pincel de tiles; mapas de tiles ficam inline no arquivo de dados do
projeto (veja :doc:`tilemaps`).
Soltar arquivos de vetor, modelo 3D, HDRI e texto rico (e importar pelo
menu) é rígido: eles só caem em célula vazia, senão um erro pede uma —
enquanto os importadores de raster/SVG/modelo 3D do menu **Arquivo**
inserem uma camada acima quando a célula atual está ocupada em vez de
errar. **Importar imagem HDRI** também é rígido e recusa células
ocupadas com um aviso.

Projetos de terceiros
---------------------

**Arquivo > Importar projeto completo** lê Aseprite (tags viram animações nomeadas;
importar um arquivo `.ase`/`.aseprite` seleciona automaticamente o preset de
pincel **Pixel Hard (Pressure = Size)**), PSD/XCF em camadas (mesclagens do PSD
mapeadas quando o modo é suportado,
senão normal; mesclagens do XCF, máscaras e grupos ignorados), Kra/Krz e
Clip Studio Paint (`.clip`). A importação do Clip Studio traz camadas raster/
papel com nomes, visibilidade, opacidade, modos de mesclagem, deslocamentos e
pixels com alfa reto aparados, achata pastas (máscaras, recorte e camadas não
suportadas de vetor/texto/gradiente/filtro/história/câmera são ignoradas) e lê
a linha do tempo de animação: os cels raster de pastas de animação seguem suas
curvas `ImageCelName`, compartilhando quadros segurados, com o intervalo da
linha do tempo como quadros e sua taxa como duração padrão de quadro. Camadas
não suportadas ou vazias são ignoradas; arquivos sem camadas importáveis
falham com uma mensagem clara. Todas as importações tratam ocupação, corrupção
e cancelamento — importação falha nunca toca o projeto atual. Importações de
projetos e conteúdos mostram o mesmo spinner centralizado "Importando..."
desde o momento em que o arquivo é escolhido ou o botão **Importar** do
projeto solto é clicado até a decodificação e a substituição do projeto
terminarem (inclusive em falhas); uploads ``.gpp`` do armazenamento do
navegador mostram o spinner enquanto o pacote é lido e descompactado.
Arrastar e soltar aceita apenas um item por vez: soltar vários arquivos ou
pastas mostra um aviso e não altera nada. Soltar um arquivo de imagem raster
em qualquer lugar do app mostra imediatamente o spinner enquanto a imagem é
lida e decodificada, e depois abre um diálogo com oito opções: **Abrir imagem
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
opções são idênticas e nada é inserido até escolher uma opção; quando
não há imagem na área de transferência do sistema nem na memória de
cópia, um aviso informa que não é possível colar aqui.
Soltar um arquivo de vetor (.svg/.svgz), modelo 3D
(qualquer formato carregável incluindo .blend) ou texto rico
(.html/.htm) importa ele como conteúdo de vetor, modelo ou texto da
célula atual, somente se ela estiver vazia. Soltar um arquivo de
projeto (.psd/.xcf/.kra/.krz/.ase/.aseprite/.clip) abre uma confirmação:
cancelar não faz nada, importar descarta o projeto atual e carrega o
arquivo.
