Animation
=========

The animation matrix
--------------------

Rows are layers (top-first, like the layers panel), columns are
frames. Frame headers rename inline (double-click, ``Enter`` commits,
``Esc`` blurs out), set per-frame duration, and add/remove frames;
`` +`` appends a frame. Clicking selects; ``Ctrl``-click toggles
discontiguous frames, ``Shift``-click unions the range. ``Shift+Left``/``Shift+Right``
move the current frame (wrapping around); the matrix menu also adds
frames before/after the current one. Frame headers show tooltips with
the frame name, duration and how many animations include the frame.
The matrix's top edge can be dragged vertically to resize its height.

Cells pick the active layer × frame; empty cells materialize a content
on first paint, showing either the last non-empty frame (**hold**, the
default) or nothing, per the empty-cell setting. A plain click selects
one cell and navigates to its layer/frame; ``Ctrl``-click toggles cells
in a multi-selection and ``Shift``-click selects the visual rectangle
between the anchor and the clicked cell. Selecting a cell highlights
every cell that shares its content (teal tint and bold name) so linked
cells are visible at a glance.

The single-cell context menu offers **Select content** (content picker
with No content, New content, New text, New atlas and thumbnail rows),
**Duplicate cell content** (copies the content under an incremented
unique name and points this cell at the copy; an empty cell shows a
toast), **Select text…**, **Edit text**, **Rasterize text**,
**Rasterize comic panel**, **Convert to atlas**, **Unlink cell content**
and **Relink cell content**, plus texture operations (Fit texture to
size, Crop to canvas, Resize to canvas, Adjust Colors, Invert colors)
when the cell has a texture. Right-clicking a member of a multi-cell
selection offers only Unlink/Relink acting on the whole set. Right-click
a layer name for the shared layer menu (or Delete N layers when several
layers are selected). These operations are also available from the
``Ctrl+K`` action palette.

Onion skinning
--------------

Ghosts of neighboring frames flank the current one (past frames blue,
future frames red; configured in **Edit > Settings** with enabled
toggle, past/future counts 0..8, tint toggle, cache resolution scale
0.1..1 and cached frame count 0..1000) and follow canvas pan, zoom and
rotation while staying out of exports. The matrix corner has an onion
toggle button (`Onion skin` tooltip, pressed while enabled); the
settings persist in browser storage.

Playback and duration
---------------------

Transport plays from the current frame, advancing by each frame's
duration: per-frame seconds when set, else the project default
(**0.25 s**, editable in Edit > Settings with a reset arrow, plus a
linked non-stored frames-per-second field; range 0.001..60 s, fps
1..24). The project stores ``defaultFrameDuration`` and per-frame
``frameDurations`` (seconds; version 1 files used milliseconds). The
matrix-corner play/stop button, the **Play/stop current animation** run
action and the ``Ctrl+Enter`` shortcut all toggle the same transport;
the animation dropdown scopes playback to the active named animation
(or all frames). While playing, the status bar turns red; unless the
"Allow changes while playing" setting is on, painting, edits, undo,
layer/frame/cell changes and new/open project are blocked with a toast
explaining why.

Named animations
----------------

A named animation is defined by ``name,loop,ping-pong,reverse,frames``
(three ``true``/``false`` flags: ``loop`` restarts from the first frame,
``ping-pong`` walks back without repeating the turn frame and
``reverse`` plays the list from the last frame back to the first;
legacy ``name,loop[,backward],frames`` strings with
``none``/``forward``/``ping-pong`` still parse). Frame numbers start at
1; commas separate entries, ``A-B`` expands a range and ``:s``
overrides the duration in seconds for one frame or range (for example
``1:0.4, 2-4, 7``). Frame menus offer **New animation** (in addition to
adding/removing frames); the matrix **Manage animations** dialog lists
animations with editable name (duplicates refused), loop/ping-pong/
reverse checkboxes, frame sequence with live validation, tag color and
delete with confirmation. Aseprite frame tags import as named
animations with random colors.

A collapsible tag lane above the matrix shows one bracket per
contiguous frame run (the first run carries the name chip), stacked in
lanes so overlaps never collide. Clicking a chip selects the animation
and scopes playback; right-clicking the chip opens a single-item
context menu **Edit animation** that reopens the same dialog prefilled
with name, frames, flags and color (duplicate names are refused inline,
invalid frame lists block OK). An animation's color can also be edited
in the manage dialog.

Export
------

**File > Export project** has dedicated tabs for still frames, animated
files (GIF, APNG, JXL, WebP, AVIF, WebM/MKV/MP4 video and numbered
still sequences), spritesheets (with JSON sidecar), texture atlases and
the full project package; see :doc:`import_export`. Batch actions
**Fit All Textures to Size**, **Crop All Cells to Canvas**,
**Reload All Textures** and **Reload All Contents Except Textures**
normalize the project or restore externally edited files; the export
dialog remembers its settings in the project.
