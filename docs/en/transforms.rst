Transforms and utility tools
==============================

Cell transform (T)
-------------------

The non-destructive cell transform moves, resizes, rotates, skews and
flips the active cell around draggable anchors (the center resets);
holding ``Alt`` on a handle resizes proportionally. Holding ``Ctrl``
while dragging a corner rotate handle snaps the rotation to 15-degree
steps. Dragging an untransformed cell moves it in whole pixels; any
rotation, scale, skew or 3D tilt keeps the free fractional placement.
Every drag is one undoable step (``Ctrl+Z``/``Ctrl+Y``, listed as
"Transform cell" in View > Undo history) and persists across
save/reopen. Plain arrow keys nudge the active cell's transform one
project pixel in the arrow direction (one undoable step per press)
instead of switching layers or frames. The transform is stored on the
cell content and applied
live while rendering; there is no Enter/Esc commit or cancel step and
rotating never grows the home texture. With the transform tool active,
middle-click flips the layer horizontally (``Shift`` +middle-click
flips vertically) and ``Alt`` +middle-click resets its transform on the
default bindings. Texture resizing/cropping uses the dedicated cell
texture operations instead (see :doc:`layers`).

Cell 3D rotation (Y) and destructive selection 3D (U)
-----------------------------------------------------

``Y`` tilts the active cell with a trackball gizmo (rings rotate one
axis, the center resets rotations); ``U`` applies the same trackball to
a floating selection instead. Each 3D drag is one undoable step just
like the 2D tool (``Ctrl+Z``/``Ctrl+Y``, "Transform cell" in View >
Undo history). Like the 2D cell transform, the cell 3D rotation is
non-destructive and applies live; there is no Enter/Esc confirmation
for cell rotation. For a floating selection, ``Enter``/the Commit
button merges it and ``Esc`` also commits a materialized floating
selection (clearing a pending mask-only selection).

3D model transform and fly camera
----------------------------------

The model drawer (both tools need an active 3D model cell, neither has
a shortcut) shares one toolbar button: click activates the front tool,
right-click opens the flyout. **3D model transform** orbits the model
in place — drag to orbit, wheel to zoom, right-drag to pan, ``R``
resets to the classic 3/4 view, ``Enter`` commits, ``Esc`` cancels the
uncommitted view (the options bar also has Reset/OK/Cancel buttons).
Committed views are undoable and persisted per model; see
:doc:`models`. The **fly camera** flies freely instead: drag to look
around, ``WASD`` to move, ``QE`` down and up, ``ZC`` orbit, ``JL``
turn, ``IK`` pitch, ``R`` resets, ``Esc`` exits, and held keys keep
moving until released.

Loupe (Shift+Z), pan, rotate canvas, eyedropper, tile brush
-----------------------------------------------------------

The **loupe** (``Shift+Z``) zooms with any mouse-button drag and the wheel;
``Space`` +drag pans instead. **Pan** only pans: dragging with any mouse
button moves the canvas even with ``Ctrl``, ``Alt``, ``Shift`` or the
space bar held (holding ``Ctrl`` never summons the temporary
eyedropper while it is active). **Rotate canvas** (no shortcut) only
rotates: dragging with any mouse button turns the view like
``Shift`` +``Space`` +drag, ignoring every modifier except that
``Space`` +drag still pans. The view drawer contains loupe, pan, rotate
canvas and assistants (right-click the front tool for the flyout); the
eyedropper lives in the fill drawer (no shortcut). ``Ctrl`` +``Space`` +
left-drag zooms like the loupe and ``Shift`` +``Space`` +left-drag
rotates the view (both configurable in Edit > Edit shortcuts).

The **eyedropper** picks the composited color, including transformed
layer content moved outside the project bounds; outside the project it
only picks when a visible texture covers the point. Holding ``Ctrl``
makes other tools a temporary eyedropper on press except selection
tools, transform, destructive transform, tile brush, fly camera, pan
and rotate canvas.

The **tile brush** paints tilemap cells from any project texture as a
tileset; see :doc:`tilemaps` for its grid placement, line/rectangle
helpers, flips and 90-degree rotations.
