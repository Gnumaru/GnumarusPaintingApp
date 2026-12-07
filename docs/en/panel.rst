Comic panels
============

The **panel** tool drops a comic-panel content onto the active cell: a
solid paper color with polygonal holes ("windows" showing the layers
below), each hole with an optional centered frame. The panel covers
the whole canvas, so the gaps between holes read as gutters in the
paper color. Everything is non-destructive: no texture is ever
touched, and every gesture is undoable.

Draw holes with the rectangle or polygon sub-modes (polygon commits on
right-click, cancels on Esc), pick them with the select sub-mode (a
click inside a hole selects it, Delete hole removes it), and split the
selected hole with the knife sub-mode: drag a line across it and the
hole divides in two, opening a gutter along the cut (both halves keep
the frame; holding ``Shift`` snaps the cut to 15-degree steps keeping
the drag length). Only the selected hole is ever cut.

The options bar holds the sub-mode, the paper color, the default frame
width/color for new holes (editing a selected hole restyles it
instead), and the knife gutter width. Painting tools refuse panel
cells with a rasterize-first hint; **Rasterize comic panel** in the
cell menu bakes paper plus holes into plain pixels.
