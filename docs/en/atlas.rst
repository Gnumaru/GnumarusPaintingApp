Texture atlases
================

A **texture atlas** cell is a paintable grid of 512-pixel tiles on an
absolute canvas grid: tiles only exist where you painted, and the
canvas behaves as if it were infinite — tiles render even far outside
the project bounds (painted changes refresh the rendered tile live even
when the tile lies completely outside the project raster), while exports
still clip to the canvas window.

Convert an empty cell with **Convert to atlas** in the cell menu (or
pick **New atlas** in the content picker). Paint with the brush or the
eraser: every tip works, strokes crossing tile borders paint all
touched tiles at once, and blanked-out tiles delete themselves. Each
stroke is a single undo step. The retouch tools (Shading, Blur,
Clone, Recolor, Jumble) and brush smudge also paint on atlas cells:
Alt+click sets the clone source even outside the project, and strokes
stay direct on the tiles. All other paint tools show a toast and
refuse the cell, as do the non-destructive transform gestures.

Selections work across tiles: rectangular, elliptical, lasso,
polygonal-lasso and color selections cut a normal floating selection
out of the atlas, the destructive transform tool moves it, brush
painting clips to it while it is active, and Enter merges it back
(repartido across the touched tiles). Copy and paste round-trip
through the same floating buffer.

Limits: no wrap mode on atlas cells, no paper grain (it would seam at
tile borders), no layer masks on the tile planes yet, color selections
refuse atlases spanning more than 4096 pixels per side, and the
texture-direction axes stay hidden (only the canvas border shows).
Retouch note: Blur, Clone, Recolor and Jumble ignore the accumulate
toggle on atlas (always direct, cross-tile sampling); Shading keeps
its union-mask path for soft tips.

Exporting an atlas
------------------

**File > Export project > Export atlas** exports one selected atlas
(the dropdown lists the project's atlases) into a new subdirectory of
a folder chosen through the File System Access API. First the app asks
for the subdirectory name, then it writes one
``tile_<tx>_<ty>.<ext>`` image per painted tile plus a standalone
``atlas.html`` placing them at their exact canvas positions (including
negative and sparse tiles). Texture format can be PNG, WebP, AVIF or
JPEG with the same lossless/quality compression controls as the other
export tabs. The HTML viewer zooms with the mouse wheel or `` +``/``-``
(main and numeric keypad) and pans by dragging with the left mouse
button. Its top-left hamburger button opens viewer options: **Out of
tile color** (default pure white ``#ffffff``), **In-tile bg mode** (solid
color by default, or checkerboard), **In-tile bg color** (default pure
white; used in solid mode) and **Texture filtering** (on by default for
bilinear filtering; off for crisp nearest-neighbor pixels). The viewer
labels follow the interface language active when the atlas was
exported.
