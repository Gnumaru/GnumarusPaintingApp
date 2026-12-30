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
subpixel resampling and every texel maps exactly 1:1. More generally, the
pan always snaps to the physical screen pixel grid: at any zoom with
90°-multiple rotations the image edges align to physical device pixels,
and at tilted rotations the project origin aligns to the device pixel
grid. Panning therefore moves the rendered pattern in whole device-pixel
steps, keeping the sampling pattern stable independent of the pan
position. Snapping does not make fractional zoom pixel-exact: at zoom
levels other than 100%, texel widths still vary with the zoom, tilted
rotations still use rotated nearest-neighbor sampling, and only exactly
100% with 90° rotations aligns every texel 1:1. Below 100%, the display
shader filters layer and mask textures in premultiplied alpha over the
whole screen-pixel footprint: 4-tap bilinear from 50–100%, a 16-tap
low-discrepancy area filter from 25–50% and a 64-tap area filter below
25%. Fine patterns average instead of breaking into moire, edges stay
smooth without dark fringes, and no layer pixels, undo history, exports
or textures (still nearest, no mipmaps) are modified.

Browser zoom warning
--------------------

The canvas is designed for browser zoom at 100%. Because the browser
zooms the whole page, any other zoom level changes the CSS-to-device
pixel mapping and can make the canvas look soft. When browser zoom
changes to a level other than 100%, the app shows a toast explaining
that zoom levels other than 100% can affect canvas quality. Loading or
reloading the app, creating a new project, opening an existing project,
or importing a layered project at a zoom other than 100% shows a modal
with the same message and a single localized acknowledgment button
(``I'm aware of the consequences``). Browser zoom is detected from the
window's outer/inner width ratio together with ``devicePixelRatio``, so
OS display scaling (HiDPI) and plain window resizes do not trigger
warnings.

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
