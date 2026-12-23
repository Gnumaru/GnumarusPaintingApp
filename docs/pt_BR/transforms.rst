Transformações e utilidades
===========================

Transformar célula (T)
----------------------

A transformação não destrutiva move, redimensiona, gira, inclina e
espelha a célula ativa por âncoras arrastáveis (o centro redefine);
segurar ``Alt`` numa alça proporcionaliza. Segurar ``Ctrl`` ao arrastar
a alça de giro do canto trava a rotação em passos de 15 graus. Arrastar
uma célula sem transformação move em pixels inteiros; qualquer rotação,
escala, inclinação ou tilt 3D mantém o posicionamento fracionário
livre. Cada arrasto é um passo desfazível (``Ctrl+Z``/``Ctrl+Y``,
"Transformar célula" em Exibir > Histórico de desfazer) e persiste ao
salvar/reabrir. As setas puras do teclado deslocam a transformação da
célula ativa em um pixel do projeto na direção da seta (um passo
desfazível por pressionada) em vez de trocar de camada ou quadro. A
transformação é guardada no conteúdo da célula e
aplicada ao vivo na renderização; não há passo de confirmar/cancelar com
Enter/Esc e girar nunca aumenta a textura original. Com a ferramenta de
transformação ativa, o clique do meio espelha a camada horizontalmente
(``Shift`` +clique do meio espelha verticalmente) e ``Alt`` +clique do
meio redefine a transformação nas combinações padrão.
Redimensionar/cortar a textura usa as operações dedicadas de textura de
célula (veja :doc:`layers`).

Rotação 3D da célula (Y) e 3D destrutivo de seleção (U)
-------------------------------------------------------

``Y`` inclina a célula ativa com um gizmo trackball (anéis giram um
eixo, o centro redefine as rotações); ``U`` aplica o mesmo trackball a
uma seleção flutuante. Cada arrasto 3D é um passo desfazível como na
ferramenta 2D (``Ctrl+Z``/``Ctrl+Y``, "Transformar célula" no
histórico). Como a transformação 2D de célula, a rotação 3D de célula é
não destrutiva e aplica ao vivo; não há confirmação Enter/Esc para
rotação de célula. Numa seleção flutuante, ``Enter``/botão Confirmar
mescla e ``Esc`` também confirma uma seleção flutuante materializada
(limpando uma seleção pendente só de máscara).

Transformar modelo 3D e câmera livre
------------------------------------

A gaveta de modelos (ambas as ferramentas exigem célula de modelo 3D
ativa, nenhuma tem atalho) divide um botão: clique ativa a da frente,
botão direito abre o flyout. **Transformar modelo 3D** orbita o modelo
no lugar — arraste para orbitar, roda para zoom, botão direito para
pan, ``R`` volta à vista 3/4 clássica, ``Enter`` confirma, ``Esc``
cancela a vista não confirmada (a barra de opções também tem botões
Resetar/OK/Cancelar). Vistas confirmadas são desfazíveis e persistidas
por modelo; veja :doc:`models`. A **câmera de voo** voa livremente:
arraste para olhar, ``WASD`` move, ``QE`` desce/sobe, ``ZC`` orbita,
``JL`` gira, ``IK`` inclina, ``R`` redefine, ``Esc`` sai, e teclas
seguradas continuam movendo até soltar.

Lupa (Shift+Z), pan, girar canvas, conta-gotas, pincel de tiles
---------------------------------------------------------------

A **lupa** (``Shift+Z``) dá zoom com arrasto de qualquer botão do mouse e com
a roda; ``Espaço`` +arrasto faz pan. **Pan** só desloca: arrastar com
qualquer botão move o canvas mesmo com ``Ctrl``, ``Alt``, ``Shift`` ou
espaço pressionados (segurar ``Ctrl`` nunca invoca o conta-gotas
temporário enquanto ela está ativa). **Girar canvas** (sem atalho) só
gira: arrastar com qualquer botão gira a vista como
``Shift`` +``Espaço`` +arrasto, ignorando todo modificador exceto que
``Espaço`` +arrasto ainda faz pan. A gaveta de visão contém lupa, pan,
girar canvas e assistentes (botão direito na ferramenta da frente abre o
flyout); o conta-gotas fica na gaveta de preenchimento (sem atalho).
``Ctrl`` +``Espaço`` +arrasto esquerdo dá zoom como a lupa e
``Shift`` +``Espaço`` +arrasto esquerdo gira a vista (ambos configuráveis
em Editar > Editar atalhos).

O **conta-gotas** pega a cor composta, incluindo conteúdo de camadas
transformadas movido para fora dos limites do projeto; fora do projeto
ele só copia quando uma textura visível cobre o ponto. Segurar ``Ctrl``
torna outras ferramentas um conta-gotas temporário ao pressionar,
exceto ferramentas de seleção, transformação, transformação destrutiva,
pincel de tiles, câmera de voo, pan e girar canvas.

O **pincel de tiles** pinta células de mapa de tiles usando qualquer
textura do projeto como tileset; veja :doc:`tilemaps` para posição na
grade, auxiliares de linha/retângulo, espelhamentos e rotações de 90
graus.
