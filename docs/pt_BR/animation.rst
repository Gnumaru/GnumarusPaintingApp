Animação
========

A matriz de animação
--------------------

Linhas são camadas (de cima para baixo, como no painel), colunas são
quadros. Cabeçalhos de quadro renomeiam inline (duplo clique, ``Enter``
confirma, ``Esc`` sai), definem duração por quadro e adicionam/removem
quadros; `` +`` anexa um quadro. Clique seleciona, ``Ctrl+clique``
alterna quadros descontínuos e ``Shift+clique`` une o intervalo.
``Shift+Left``/``Shift+Right`` movem o quadro atual (dando a volta); o
menu da matriz também adiciona quadros antes/depois do atual.
Cabeçalhos de quadro mostram dicas com nome, duração e em quantas
animações o quadro está incluído. A borda superior da matriz pode ser
arrastada verticalmente para redimensionar sua altura.

Células escolhem camada × quadro ativos; células vazias materializam um
conteúdo na primeira pintura, mostrando o último quadro não vazio
(**segurar**, o padrão) ou nada, conforme a configuração de célula
vazia. Um clique simples seleciona uma célula e navega para sua
camada/quadro; ``Ctrl+clique`` alterna células numa multisseleção e
``Shift+clique`` seleciona o retângulo visual entre a âncora e a célula
clicada. Selecionar uma célula destaca todas as células que
compartilham seu conteúdo (tom teal e nome em negrito), deixando as
células ligadas visíveis de relance.

O menu de contexto da célula única oferece **Selecionar conteúdo**
(seletor com Sem conteúdo, Novo conteúdo, Novo texto, Novo atlas e
linhas com miniatura), **Duplicar conteúdo da célula** (copia o conteúdo
sob um nome único incrementado e aponta esta célula para a cópia; célula
vazia mostra um aviso), **Selecionar texto…**, **Editar texto**,
**Rasterizar texto**, **Rasterizar painel de quadrinhos**, **Converter
em atlas**, **Desvincular conteúdo da célula** e **Reassociar conteúdo
da célula**, mais operações de textura (Ajustar textura ao tamanho,
Cortar para o canvas, Redimensionar para o canvas, Ajustar cores,
Inverter cores) quando a célula tem textura. Clicar com o botão direito
num membro de uma multisseleção de células oferece só
Desvincular/Reassociar agindo no conjunto inteiro. Botão direito num
nome de camada abre o menu compartilhado de camadas (ou Excluir N
camadas com várias selecionadas). Essas operações também estão na
paleta ``Ctrl+K``.

Onion skin
----------

Fantasmas dos quadros vizinhos ladeiam o atual (quadros passados em
azul, futuros em vermelho; configurado em **Editar > Configurações** com
alternância ligada, contagens passado/futuro 0..8, alternância de matiz,
escala de resolução do cache 0.1..1 e quantidade de quadros em cache
0..1000) e seguem pan, zoom e rotação do canvas, ficando fora das
exportações. O canto da matriz tem um botão de onion (dica "Casca de
cebola", pressionado enquanto ligado); as configurações persistem no
armazenamento do navegador.

Reprodução e duração
--------------------

O transporte toca do quadro atual, avançando pela duração de cada
quadro: segundos próprios quando definidos, senão o padrão do projeto
(**0,25 s**, editável em Editar > Configurações com seta de redefinir,
mais um campo ligado não salvo de quadros por segundo; faixa 0,001..60
s, fps 1..24). O projeto guarda ``defaultFrameDuration`` e
``frameDurations`` por quadro (segundos; arquivos versão 1 usavam
milissegundos). O botão tocar/parar no canto da matriz, a ação
**Reproduzir/parar animação atual** e o atalho ``Ctrl+Enter`` alternam o
mesmo transporte; a lista de animação restringe a reprodução à animação
nomeada ativa (ou todos os quadros). Durante a reprodução, a barra de
status fica vermelha; a menos que a configuração "Permitir alterações
tocando" esteja ativa, pintura, edições, desfazer, mudanças de
camada/quadro/célula e novo/abrir projeto ficam bloqueados com um aviso
explicando o motivo.

Animações nomeadas
------------------

Uma animação nomeada é definida por
``nome,loop,ping-pong,reverse,quadros`` (três flags ``true``/``false``:
``loop`` recomeça do primeiro quadro, ``ping-pong`` volta sem repetir o
quadro de virada e ``reverse`` toca a lista do último quadro de volta ao
primeiro; strings legadas ``nome,loop[,backward],quadros`` com
``none``/``forward``/``ping-pong`` continuam valendo). Os números de
quadro começam em 1; vírgulas separam entradas, ``A-B`` expande um
intervalo e ``:s`` substitui a duração em segundos de um quadro ou
intervalo (por exemplo ``1:0.4, 2-4, 7``). Menus de quadro oferecem
**Nova animação** (além de adicionar/remover quadros); o diálogo
**Gerenciar animações** da matriz lista animações com nome editável
(duplicados recusados), caixas loop/ping-pong/reverse, sequência de
quadros com validação ao vivo, cor da etiqueta e exclusão com
confirmação. Tags de quadro do Aseprite importam como animações nomeadas
com cores aleatórias.

Uma faixa colapsável de etiquetas acima da matriz mostra um colchete
por sequência contínua de quadros (a primeira sequência leva o chip com
o nome), empilhados em fileiras para sobreposições nunca colidirem.
Clicar num chip seleciona a animação e restringe a reprodução; clicar
com o botão direito no chip abre um menu de contexto de item único
**Editar animação** que reabre o mesmo diálogo preenchido com nome,
quadros, flags e cor (nomes duplicados são recusados inline, listas de
quadros inválidas bloqueiam o OK). A cor de uma animação também pode ser
editada no diálogo de gerenciamento.

Exportação
----------

**Arquivo > Exportar projeto** tem abas dedicadas para quadros
parados, arquivos animados (GIF, APNG, JXL, WebP, AVIF, vídeo
WebM/MKV/MP4 e sequências numeradas de imagens), spritesheets (com JSON
auxiliar), atlas de texturas e o pacote completo do projeto; veja
:doc:`import_export`. As ações em massa **Ajustar todas as texturas ao
tamanho**, **Cortar todas as células para o canvas**, **Recarregar
todas as texturas** e **Recarregar todos os conteúdos exceto texturas**
normalizam o projeto ou restauram arquivos editados externamente; o
diálogo de exportação lembra suas configurações no projeto.
