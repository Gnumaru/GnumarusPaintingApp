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

At 100% and above every texel is drawn with exact nearest-neighbor
sampling so pixel art stays crisp and aligned. At exactly 100% zoom,
when the view is rotated by an exact multiple of 90° (0°, 90°, 180° or
270°), regardless of horizontal/vertical flips, the image edges snap to
the physical screen pixel grid and the canvas backing store is sized and
positioned on device pixels, so screen colors never get blended by
subpixel resampling. Other zoom levels and tilted rotations keep the free
pan position. Below 100%, the display shader filters layer and mask
textures in premultiplied alpha over the whole screen-pixel footprint:
4-tap bilinear from 50–100%, a 16-tap low-discrepancy area filter from
25–50% and a 64-tap area filter below 25%. Fine patterns average instead
of breaking into moire, edges stay smooth without dark fringes, and no
layer pixels, undo history, exports or textures (still nearest, no
mipmaps) are modified.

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
