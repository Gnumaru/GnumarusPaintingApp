Tilemaps and the tile brush
===========================

A **tilemap** is a cell content made of tiles placed on a grid from
the project origin. Tiles reference cells of a **tileset**, which can
be any project texture; tileset references wrap modulo the texture
dimensions, so a tile rectangle larger than the texture (or a partially
covered edge) repeats the texture instead of clipping. Each placed tile
stores its grid position, its tileset cell and its own horizontal
flip, vertical flip and 90-degree rotation.

Tile brush tool
---------------

The **tile brush** lives in the paint drawer (no letter shortcut; it is
also the ``tool-tilebrush`` run action). Its options bar contains:

* **Tileset**: opens the texture picker to choose a project texture;
  the effective tileset is the active tilemap cell's tileset when the
  cell already holds one, otherwise the one staged in the tool.
* **Tile width** and **Tile height**: integer pixels from 1 to 1024
  (16 x 16 by default). Changing the size on an active tilemap cell
  applies to that tilemap and re-renders it.
* **Tiles**: toggles the floating tile picker window, which splits the
  effective tileset into tile cells and shows the selected tile preview
  scaled up; clicking a cell picks it.

Click an empty cell to create a tilemap and place the selected tile
(a tileset must be selected first, otherwise a toast asks for one).
Clicking a cell that already holds a tilemap places or replaces the tile
at that grid slot; clicking a different content type reports that the
cell is occupied. Left-drag paints a stroke stamping every traversed
grid slot as one undoable entry (the walk is gap-free even for fast
drags); right-click or right-drag erases tiles. ``Shift``-click draws a
tile line from the last stamped tile with a rubber-band preview, and
``Ctrl+Shift``-click fills the rectangle between opposite corners with
a box preview. Canceling the gesture (``Esc``, switching tools or a
pointer cancel) restores the pre-stroke tiles; a completed stroke pushes
one tilemap undo entry.

While the tile brush is active, ``R`` rotates the selected tile 90
degrees clockwise (square tiles only; otherwise a toast explains the
requirement) and ``H``/``V`` flip it horizontally/vertically. The
options bar hint repeats these bindings. A live cursor preview follows
the grid and shows the tile (with its current flip/rotation) at the
hovered slot.

Content and storage
-------------------

Tilemap cells cannot be painted with the ordinary pixel/retouch/shape
tools; those show a "tilemap cells cannot be painted" toast. Tilemaps
are rasterized from the tileset with wrap-around and per-tile
transforms for rendering, preview, export and thumbnails. They are
stored inline in the project data file (``tilemaps`` list: tileset id,
tile width/height and placements), so they survive save/reopen without
extra files. In the :doc:`content_manager` they appear under the
Tilemaps tab with tile count and tile size; like other pooled content
they can be renamed, duplicated or deleted, and deleting the tileset
texture cascades and removes the tilemap. The cell context menu can
clear the tilemap by deleting the cell content, and unlink/relink work
as for other contents. Only a project texture can be a tileset: to
edit the source artwork, paint on a normal texture cell (for example
by placing a cell that links to the texture) and the tilemap refreshes
from it.
