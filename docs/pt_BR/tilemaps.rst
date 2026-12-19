Mapas de tiles e o pincel de tiles
===================================

Um **mapa de tiles** (tilemap) é um conteúdo de célula formado por
tiles posicionados numa grade a partir da origem do projeto. Os tiles
referenciam células de um **tileset**, que pode ser qualquer textura do
projeto; as referências de tileset dão wrap módulo às dimensões da
textura, então um retângulo de tile maior que a textura (ou uma borda
parcialmente coberta) repete a textura em vez de recortar. Cada tile
colocado guarda sua posição na grade, sua célula no tileset e seus
próprios espelhamentos horizontal/vertical e rotação de 90 graus.

Ferramenta pincel de tiles
--------------------------

O **pincel de tiles** fica na gaveta de pintura (sem atalho de letra;
também é a ação ``tool-tilebrush``). Sua barra de opções contém:

* **Tileset**: abre o seletor de texturas para escolher uma textura do
  projeto; o tileset efetivo é o da célula de mapa de tiles ativa
  quando a célula já tem um, senão o preparado na ferramenta.
* **Largura do tile** e **Altura do tile**: pixels inteiros de 1 a 1024
  (16 x 16 por padrão). Alterar o tamanho com uma célula de mapa de
  tiles ativa aplica àquele mapa de tiles e o re-renderiza.
* **Tiles**: alterna a janela flutuante seletora de tiles, que divide o
  tileset efetivo em células de tile e mostra a prévia do tile
  selecionado ampliada; clicar numa célula a escolhe.

Clique numa célula vazia para criar um mapa de tiles e colocar o tile
selecionado (é preciso selecionar um tileset antes, senão um aviso pede
um). Clicar numa célula que já tem um mapa de tiles coloca ou substitui
o tile naquela posição da grade; clicar num conteúdo de outro tipo
informa que a célula está ocupada. Arrastar com o botão esquerdo pinta
um traço carimbando cada posição da grade percorrida como uma única
entrada de desfazer (a caminhada não deixa buracos mesmo em arrastos
rápidos); botão direito ou arrastar com o botão direito apaga tiles.
``Shift`` +clique desenha uma linha de tiles a partir do último tile
carimbado com prévia elástica, e ``Ctrl+Shift`` +clique preenche o
retângulo entre cantos opostos com prévia de caixa. Cancelar o gesto
(``Esc``, trocar de ferramenta ou cancelamento de ponteiro) restaura os
tiles anteriores ao traço; um traço concluído empurra uma entrada de
desfazer de mapa de tiles.

Enquanto o pincel de tiles está ativo, ``R`` gira o tile selecionado
90 graus no sentido horário (só tiles quadrados; senão um aviso explica
o requisito) e ``H``/``V`` o espelham horizontal/verticalmente. A dica
da barra de opções repete esses atalhos. Uma prévia ao vivo segue a
grade e mostra o tile (com o flip/rotação atuais) na posição sob o
cursor.

Conteúdo e armazenamento
------------------------

Células de mapa de tiles não podem ser pintadas pelas ferramentas
comuns de pixel/retoque/forma; elas mostram o aviso "células de tilemap
não podem ser pintadas". Mapas de tiles são rasterizados a partir do
tileset com wrap e transforms por tile para renderização, prévia,
exportação e miniaturas. Ficam armazenados inline no arquivo de dados
do projeto (lista ``tilemaps``: id do tileset, largura/altura do tile e
posicionamentos), então sobrevivem a salvar/reabrir sem arquivos
extras. No :doc:`content_manager` aparecem na aba Mapas de tiles com
contagem de tiles e tamanho do tile; como outros conteúdos do acervo,
podem ser renomeados, duplicados ou excluídos, e excluir a textura do
tileset cascateia e remove o mapa de tiles. O menu de contexto da
célula pode limpar o mapa excluindo o conteúdo da célula, e
desvincular/reassociar funcionam como para outros conteúdos. Só uma
textura do projeto pode ser tileset: para editar a arte original, pinte
numa célula de textura normal (por exemplo colocando uma célula que
referencia a textura) e o mapa de tiles se atualiza a partir dela.
