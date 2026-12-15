Animation
=========

The animation matrix
--------------------

Rows are layers (top-first, like the layers panel), columns are
frames. Frame headers rename inline (double-click, ``Enter`` commits,
``Esc`` blurs out), set per-frame duration, and add/remove frames;
``+`` appends a frame. Clicking selects; ``Ctrl``-click toggles
discontiguous frames, ``Shift``-click unions the range. ``Shift+Left``/``Shift+Right``
move the current frame (wrapping around); the matrix menu also adds
frames before/after the current one. Cells pick the
active layer × frame; empty cells materialize on first paint, showing
either the last non-empty frame (**hold**, the default) or nothing,
per the empty-cell setting.

Onion skinning
--------------

Ghosts of neighboring frames flank the current one (count per side,
default 1 past and 1 future with blue-past/red-future tint; the toggle
and cache settings persist) so in-betweens stay on
model.

Playback and duration
---------------------

Transport plays from the current frame, advancing by each frame's
duration: per-frame seconds when set, else the project default
(**0.25 s**, editable in Edit > Settings with a reset arrow, plus a
linked non-stored frames-per-second field; range 0.001..60 s, fps
1..24). The project stores `defaultFrameDuration` and per-frame
`frameDurations` (seconds; version 1 files used milliseconds). The matrix-corner
button, the ``Play/stop current animation`` run action and the
``Ctrl+Enter`` shortcut all toggle the same transport. While playing,
the status bar turns red; unless the "Allow changes while playing"
setting is on, painting, edits, undo and new projects are blocked with
a toast explaining why. Frame headers
show tooltips naming every animation that includes the frame.

Named animations
----------------

Define ``name,loop,ping-pong,reverse,frames`` strings (three ``true``/``false``
flags: ``loop`` restarts from the first frame, ``ping-pong`` walks back
without repeating the turn frame, ``reverse`` plays the list from the
last frame back to the first; legacy ``name,loop[,backward],frames``
strings with ``none``/``forward``/``ping-pong`` still parse;
dropdown + highlight + scoped playback, Aseprite tag import) and delete
with confirmation. A collapsible tag lane above the matrix shows one
bracket per contiguous frame run (first run carries the name chip;
clicking selects the animation), stacked in lanes, each animation with
a random color editable in the manage dialog — where each row also edits
the name (duplicates refused), the loop/ping-pong/reverse checkboxes
and the frame/duration sequence. The
action palette offers frame/layer menus, arrows navigation and the
matrix context menus for bulk delete, per-range duration and total
duration (evenly split).

Export
------

**File > Export** writes stills, lossy/lossless animated files and
spritesheets (JXL still/lossy/animated/sheet, WebP, AVIF, PNG, JPEG, GIF),
with fit-all and crop-all batch actions and reload-all-textures for
external edits.
