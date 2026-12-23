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

Zoomed-out display filtering
----------------------------

Above 100% every texel is drawn with exact nearest-neighbor sampling so
pixel art stays crisp and aligned. Below 100%, the display shader samples
layer and mask textures with premultiplied-alpha bilinear filtering,
giving smooth antialiased edges without dark fringes and without touching
the layer pixels, undo history or exports.

Project size
------------

The project canvas is W x H pixels centered on the project origin
(top-left at ``-W/2, -H/2``, y down). The **Fit Project to Current
Texture** run action (``Ctrl+K`` palette) resizes the canvas to the
active cell's texture size without touching any texture or transform:
aligned content covers the canvas exactly, anything else keeps its
project position and appears offset against the new window. Empty or
already-matching cells are a no-op. Undoable.

.. toctree::
   :maxdepth: 1

   selections
   layers
   destructive
