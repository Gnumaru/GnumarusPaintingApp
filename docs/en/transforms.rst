Transforms and utility tools
==============================

Cell transform (T)
-------------------

The non-destructive cell transform moves, resizes, rotates, skews and
flips the active cell around draggable anchors (center resets);
holding ``Alt`` on a handle resizes proportionally. Holding ``Ctrl``
while dragging a corner rotate handle snaps the rotation to
15-degree steps. Dragging an untransformed cell moves it in whole
pixels; any rotation, scale, skew or 3D tilt keeps the free
fractional placement. Every drag is one
undoable step (``Ctrl+Z``/``Ctrl+Y``, listed as "Transform cell" in
View > Undo history) and persists across save/reopen; ``Esc`` cancels
the in-progress drag without pushing history. Committing merges
the result; growing rotations expand the home texture to fit.

Cell 3D rotation (Y) and destructive selection 3D (U)
-----------------------------------------------------

Tilt the layer with a trackball gizmo (rings rotate one axis); the
destructive selection variants transform the floating content instead.
Every 3D drag is one undoable step just like the 2D tool (``Ctrl+Z``/
``Ctrl+Y``, "Transform cell" in View > Undo history).
``Esc`` cancels, ``Enter`` commits.

3D model transform and fly camera
----------------------------------

The model drawer (both tools need an active 3D model cell, neither has
a shortcut) shares one toolbar button: click activates the front tool,
right-click opens the flyout. **3D model transform** orbits the model
in place — drag to orbit, wheel to zoom, right-drag to pan, ``R``
resets to the classic 3/4 view, ``Enter`` commits, ``Esc`` cancels.
The **fly camera** flies freely instead: drag to look around, ``WASD``
to move, ``QE`` down and up, ``ZC`` orbit, ``JL`` turn, ``IK`` pitch,
``R`` resets, ``Esc`` exits.

Loupe (Z), pan, rotate canvas, eyedropper, tile brush
-----------------------------------------------------

The loupe pans (any-button drag), zooms (wheel), rotates and flips the
view without touching pixels. The pan tool only pans: dragging with
any mouse button moves the canvas even with ``Ctrl``, ``Alt``,
``Shift`` or the space bar held (holding ``Ctrl`` never summons the
temporary eyedropper while it is active). The rotate canvas tool only
rotates: dragging with any mouse button turns the view like
``Shift``+``Space``+drag, ignoring every modifier and the space bar.
The three share one toolbar drawer (right-click the front tool for the
flyout) and need no shortcut.
The eyedropper picks the
composited color, including transformed layer content moved outside
the project bounds; outside the project it only picks when a visible
texture covers the point. Holding ``Ctrl`` makes any other tool a
temporary eyedropper.
The tile brush paints tilemap cells from any project texture as
tileset (rectangular tiles, per-tile flip and 90° rotations — rotation
needs square tiles — ``Shift``-click lines, ``Ctrl+Shift``-click rectangles, right-click
erases).
