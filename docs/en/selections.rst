Selections
==========

Selection tools
---------------

Five tools share the selection drawer: **rectangular** (``R``) and
**elliptical** (``O``) (drag; ``Shift`` adds, ``Ctrl+Shift`` intersects,
``Alt+Shift`` subtracts, pending shapes show resize handles),
**lasso** (``L``), **polygonal lasso** (``P``; holding ``Shift`` snaps
each edge to 15-degree steps) and **color select** (``W``; threshold plus
contiguous toggle). While tracing, both lasso tools preview the future
selection area with a translucent cyan fill, a high-contrast dark halo
plus white dashed outline and closing edge, and white vertex dots (the
freehand start point follows the live cursor; the polygonal lasso marks
every clicked vertex and closes the rubber band back to the first point
until ``Enter`` or right-click commits).

While a selection exists — pending or floating — the **status bar**
shows the tight bounding box of the selection mask in texture pixels
(``Selection: W x H px``). The readout updates live while a selection
rectangle, ellipse, lasso or polygonal lasso is being dragged, when a
pending selection is resized by its handles, after boolean
add/intersect/subtract combinations, after Select all or Invert
selection and during destructive transforms (rotated, scaled or tilted
boxes report their axis-aligned pixel extent). Clearing, committing or
merging the selection hides it.

Select all
----------

The **Select all** run action (``Ctrl+A``) creates a pending
rectangular selection covering the whole texture of the current cell
without changing its pixels. It works only on texture cells; empty,
text, vector, 3D, tilemap, atlas and comic-panel cells fail with a
toast. Inside text fields and dialogs ``Ctrl+A`` keeps the browser's
native select-all behavior.

Invert selection
----------------

The **Invert selection** run action (``Ctrl+Shift+I`` or
**Edit > Invert selection**) inverts the current selection mask across
the current cell texture: selected pixels become unselected and vice
versa (soft mask values are complemented as well). Any materialized
floating selection content is committed first, then the old mask is
discarded and a new pending mask-only selection holds the inverse mask;
a pending mask-only selection is simply discarded first (its pixels
were never cut). With no active selection, the empty mask inverts to
the whole texture. Atlas cells are supported over their painted content
box; other non-paintable cells fail with a toast, and inside text
fields/dialogs ``Ctrl+Shift+I`` is ignored.

Regions
-------

The same drawer holds the **Regions** tool (no shortcut): drag a box
to name a frame region, drag edges to resize or inside to move, the
``×`` button deletes it, and ``Esc`` cancels an in-progress draw/move;
every edit is undoable. Region names are unique per project (duplicates
and blank names are rejected with a toast). Exported regions crop their own frame and count as
single-frame animations in the spritesheet layout (see
:doc:`import_export`).

Floating selection
------------------

Painting inside a selection, or moving it, lifts the content into a
*floating selection*: the home texture is preserved underneath until
you commit it. ``Enter`` (or the Commit button) merges the floating
content back; ``Esc`` (``edit-cancel``) also commits a materialized
floating selection, while for a pending mask-only selection it simply
clears the selection without touching pixels. Dragging a selection with
no rotation, scale, skew or 3D tilt moves it in whole pixels; any such
transform keeps the free fractional placement. While a floating
selection is visible in the current cell, plain arrow keys nudge it one
texture pixel in the arrow direction (one undoable step per press,
materializing a pending mask-only selection first) instead of switching
layers or frames. With the non-destructive cell transform tool active,
plain arrow keys likewise nudge the active cell transform by one pixel
in the arrow direction instead of switching layers or frames (one
undoable step per press). Every stroke on a floating selection is a single undo
entry. There is no Deselect tool: the absence of a floating selection is
the deselected state.

With a floating selection active, ``Delete`` clears only pixels inside
the selection mask instead of the whole cell: a pending selection
clears the matching home pixels (or atlas tiles) and stays pending; a
materialized selection clears its floating buffer, revealing any
untouched pixels of the layer underneath, and stays active. Each erase
is one undoable history entry (``Erase selection pixels``); clearing or
committing the selection afterwards leaves the erased pixels
transparent. With no selection active, ``Delete`` resets the whole
current cell texture to transparent.

Clipboard
---------

* ``Ctrl+C`` copies the floating selection (pixels + mask) into memory
  and as a PNG onto the OS clipboard (paste it in Aseprite, Krita, GIMP).
* ``Ctrl+Shift+C`` copies the visible composite instead (also to the OS clipboard).
* ``Ctrl+X`` cuts, ``Ctrl+V`` pastes memory back as a floating
  selection — or the first image in the OS clipboard (Print Screen,
  other apps), centered and clipped to the layer. A fresh screenshot
  always wins over an older paste; an unchanged clipboard falls back
  to copy memory. Pasting alpha-blends over the layer and automatically
  activates the **destructive selection transform** tool so the pasted
  floating selection is ready to move, resize, rotate or skew.
* ``Ctrl+Shift+V`` (or **Edit > Paste special**) opens the same
  image-options dialog used for dropped raster images for an image in
  the OS clipboard (or copy memory), with every option available
  instead of pasting directly as a floating selection.

Boolean and reshape operations
------------------------------

Add, intersect and subtract combine the pending shape with the current
selection. With content floating, the destructive transform tools
(``V`` 2D, ``U`` 3D trackball — see :doc:`destructive`) offer
**feather** (softens the merged edge, radius 0..32) and
**grow/shrink** (expands or contracts the masked area by 1..64
pixels) on the mask.

Transforming selections
-----------------------

With content floating, drag anchors to move, resize, rotate, skew and
flip; the center handle resets the transform. The full anchor set is
placed around the floating mask's bounding box for every mask shape —
rectangular, elliptical, freehand lasso, polygonal lasso or color
selection — while non-rectangular masks keep their true masked-boundary
marching ants. Holding ``Ctrl`` while
dragging a corner rotate handle snaps the rotation to 15-degree
steps. The destructive selection 3D tool (``U``) transforms with a
trackball instead of flat handles. Grabbing the pixels cuts
them out of the home layer first ("Cut selection (…)" in
View > Undo history), every drag is one undoable step
("Transform selection (…kinds…)" with the changed aspects, just like
the non-destructive cell transform tools plus a 3D rotation variant),
and proportional resize comes from holding ``Alt`` on any handle.
Committing (``Enter``, the Commit button or ``Esc``) merges the
floating content back as one undoable "Commit transform (…)" step;
undoing it brings the floating selection back, and time-travelling
across the steps never deletes them. **Crop to canvas** trims the home
texture to the canvas bounds.
