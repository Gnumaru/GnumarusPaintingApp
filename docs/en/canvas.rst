Canvas, layers and selections
===============================

Everything that lives on the canvas: selecting pixels and organizing
layers.

Canvas frame
------------

Two overlays mark the canvas itself. Red X (top edge) and green Y
(left edge) axis lines with arrowheads plus a magenta border on the
right/bottom edges track the active cell texture (hidden when the
cell is empty). A permanent outline marks the canvas limits instead:
neutral gray with the top/left edges in blue marking the origin. Both
follow zoom, pan, rotation and flips, so transforms stay readable.

.. toctree::
   :maxdepth: 1

   selections
   layers
   destructive
