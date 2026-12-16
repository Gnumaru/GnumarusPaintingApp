Transformações e utilidades
===========================

Transformar célula (T)
----------------------

A transformação não destrutiva move, redimensiona, gira, inclina e
espelha a célula ativa por âncoras arrastáveis (o centro redefine);
segurar ``Alt`` proporcionaliza. Segurar ``Ctrl`` ao arrastar a alça
de giro do canto trava a rotação em passos de 15 graus. Arrastar uma
célula sem transformação move em pixels inteiros; qualquer rotação,
escala, inclinação ou tilt 3D mantém o posicionamento fracionário
livre. Cada arrasto é um passo desfazível
(``Ctrl+Z``/``Ctrl+Y``, "Transformar célula" em Exibir > Histórico de
desfazer) e persiste ao salvar/reabrir; ``Esc`` cancela o arrasto sem
empilhar histórico. Confirmar funde o resultado; giros
que crescem expandem a textura para caber.

Rotação 3D da célula (Y) e 3D destrutivo de seleção (U)
-------------------------------------------------------

Incline a camada com o gizmo trackball (anéis giram um eixo); as
variantes destrutivas transformam o conteúdo flutuante. Cada arrasto 3D
é um passo desfazível como na ferramenta 2D (``Ctrl+Z``/``Ctrl+Y``,
"Transformar célula" no histórico). ``Esc``
cancela, ``Enter`` confirma.

Transformar modelo 3D e câmera livre
------------------------------------

A gaveta de modelo (ambas as ferramentas exigem célula de modelo 3D
ativa, nenhuma tem atalho) divide um botão: clique ativa a da frente,
botão direito abre as opções. **Transformar modelo 3D** orbita o
modelo no lugar — arraste para orbitar, roda para zoom, botão direito
para deslocar, ``R`` volta à vista 3/4 clássica, ``Enter`` confirma,
``Esc`` cancela. A **câmera livre** voa em vez disso: arraste para
olhar, ``WASD`` move, ``QE`` desce e sobe, ``ZC`` orbita, ``JL`` gira,
``IK`` inclina, ``R`` redefine, ``Esc`` sai.

Lupa (Z), pan, girar canvas, conta-gotas, pincel de azulejo
------------------------------------------------------------

A lupa desloca (arrasto com qualquer botão), amplia (roda), gira e
espelha a vista sem tocar pixels. A ferramenta pan só desloca:
arrastar com qualquer botão do mouse move o canvas mesmo com
``Ctrl``, ``Alt``, ``Shift`` ou espaço pressionados (segurar
``Ctrl`` nunca invoca o conta-gotas temporário enquanto ela está
ativa). A ferramenta girar canvas só gira: arrastar com qualquer
botão do mouse gira a vista como ``Shift``+``Espaço``+arrasto,
ignorando todos os modificadores e o espaço.
As três dividem uma gaveta na barra de ferramentas (botão direito
na ferramenta da frente abre as opções) e não têm atalho.
O conta-gotas pega a cor composta, incluindo conteúdo de camadas
transformadas movido para fora dos limites do projeto; fora do projeto
ele só copia quando uma textura visível cobre o ponto. Segurar ``Ctrl``
torna qualquer outra ferramenta um conta-gotas temporário.
O pincel de azulejo pinta células de tilemap usando qualquer textura
como tileset (azulejos retangulares, espelho e giros de 90° por
azulejo — giro só em azulejos quadrados —, ``Shift`` + clique traça linhas, ``Ctrl+Shift`` + clique
retângulos, botão direito apaga).
