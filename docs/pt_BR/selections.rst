Seleções
========

Ferramentas
-----------

Cinco ferramentas dividem a gaveta: **retangular** e **elíptica**
(arraste; ``Shift`` soma, ``Ctrl+Shift`` intersecta, ``Alt+Shift``
subtrai, formas pendentes mostram alças), **laço**, **laço poligonal**
e **seleção por cor** (limiar mais contíguo). ``R``/``V`` pulam para
as ferramentas de seleção.

Regiões
-------

A mesma gaveta tem a ferramenta **Regiões** (sem atalho): arraste uma
caixa para nomear uma região do quadro, arraste as bordas para
redimensionar ou dentro para mover, ``Esc`` cancela; cada edição é
desfazível. Nomes de região são únicos por projeto. Regiões exportadas
recortam o próprio quadro e contam como animações de um quadro no
layout da folha de sprites (veja :doc:`import_export`).

Seleção flutuante
-----------------

Pintar dentro de uma seleção, ou movê-la, eleva o conteúdo para uma
*seleção flutuante*: a textura original fica preservada embaixo até
confirmar (``Enter``) ou cancelar (``Esc``, restaurando). Cada traço
sobre ela é uma entrada de desfazer. Sem seleção flutuante, não há
seleção.

Área de transferência
---------------------

* ``Ctrl+C`` copia a seleção flutuante (pixels + máscara) para a memória
  e como PNG para a área do sistema (cole no Aseprite, Krita, GIMP).
* ``Ctrl+Shift+C`` copia o composto visível (também para a área do sistema).
* ``Ctrl+X`` recorta, ``Ctrl+V`` cola de volta como flutuante — ou a
  primeira imagem da área de transferência do sistema (Print Screen,
  outros apps), centralizada e recortada na camada. Um print novo
  sempre vence uma colagem anterior; com a área inalterada, vale a
  memória interna. Colar mescla o alfa sobre a camada.

Operações booleanas
-------------------

Somar, intersectar e subtrair combinam a forma pendente com a seleção
atual; **suavizar borda** amacia a margem, **expandir/encolher** cresce
ou contrai a área em pixels, e inverter troca tudo.

Transformando seleções
-----------------------

Com conteúdo flutuante, arraste âncoras para mover, redimensionar,
girar, inclinar e espelhar; a alça central redefine. Cada arrasto é um
passo desfazível (``Ctrl+Z``/``Ctrl+Y``, "Transformar seleção (…tipos…)"
com os aspectos alterados em Exibir > Histórico de desfazer), como nas
ferramentas não destrutivas de célula (mais variante de rotação 3D),
e segurar ``Alt`` proporcionaliza. **Cortar para o
canvas** apara a textura nos limites.
