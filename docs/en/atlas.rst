Texture atlases
================

A **texture atlas** cell is a paintable grid of 512-pixel tiles on an
absolute canvas grid: tiles only exist where you painted, and the
canvas behaves as if it were infinite — tiles render even far outside
the project bounds, while exports still clip to the canvas window.

Convert an empty cell with **Convert to atlas** in the cell menu (or
pick **New atlas** in the content picker). Paint with the brush or the
eraser: every tip works, strokes crossing tile borders paint all
touched tiles at once, and blanked-out tiles delete themselves. Each
stroke is a single undo step. All other paint tools show a toast and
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
