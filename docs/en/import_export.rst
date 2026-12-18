Import and export
==================

Project format
--------------

A folder project is ``project.gpa`` (zipped JSON; plain
``project.json`` when that project-file mode is selected) holding
layers, transforms, locks, cells, animations, a ``storage`` section
with the texture format settings used at save time (including the JXL
encoding effort 1..10, default 7, AVIF encoding speed 0..10, default 6,
and WebP compression method 0..6 default 4, effort level 0..9 default 6,
near lossless 0..100 default 100 = off), a ``toolOptions``
snapshot with the brush preset and every tool setting, an export
dialog snapshot, assistants and (when enabled) the undo history, plus
one texture per cell under ``textures/`` (WebP by default; JXL/AVIF/JPEG/PNG per the
storage setting; JPEG textures carry a grayscale ``.alpha.jpg``
companion; legacy PNG cells still open via automatic migration).
Every save also creates the sibling ``texts/``, ``svgs/``,
``3dmodels/`` and ``history/`` folders (even empty), deletes files
orphaned by a format change, and never touches unreferenced drop-ins
(the content manager can import those per file). Unchanged textures
(same pixels and dimensions as the last load/save, with the same
format-specific storage settings) are neither re-encoded nor rewritten;
changing the storage format or its parameters rewrites every texture,
and Save As / full-project export always write all files. Native
opens never alter stored textures, except that opening a project
whose texture files disagree with its ``storage`` section (or, for
legacy projects without one, with the sniffed majority format) marks
the project dirty so the next save re-encodes them. A ``.gpp``
package is a different thing: a zip holding exactly one such folder
for uploading the whole project into browser storage (Firefox/Safari
flow). Reopening a saved project restores the saved tool options and adopts
its ``storage`` section for future saves.
Full-project imports run the **texture cleanup** setting (none, fit
transparent borders, crop to canvas, or crop+fit, default crop+fit)
with a per-outcome toast; native opens never clean.

Stills and sheets
-----------------

Export writes PNG, JPEG, WebP stills and spritesheets (rows/columns,
per-frame painting). Tick **Export background** to bake a background
under the image (same as project, a solid color, or a custom
checkerboard); unticked keeps transparency where the format supports
it. The **Source** dropdown (default animations) replaces the old
all-frames checkbox: all exports every project frame, animations exports
the selected animations plus the extra frame list, regions exports only
the selected named regions drawn with the Regions tool (each region crops
its own frame and counts as a single-frame animation for the layout), and both exports animations
and regions together. Spritesheet animations are picked from a
multi-select list (plus extra frame lists); the packed layout
follows the "Wide spritesheet packs" setting (columns rounded up for
wide packs, down for tall ones). Tick **Visible layers only** (on by default) to skip hidden layers; untick it to composite every layer whether visible or not. Tick **Export animation data** (on by
default, hidden for individual frames) to save a JSON sidecar next to
the sheet: after a file-name dialog (defaulting to the project name)
and a directory pick, the sheet texture and a same-named ``.json``
with the texture size, the sheet texture path (``sheet``, relative to
the JSON file), the project default frame time
(``default_frame_time``), per-frame ``fw``/``fh`` values with the pre-trim
item size (every ``ox``/``oy`` offset is relative to that box's
top-left corner, so trimmed margins can be restored), per-frame rects
(including the ``ox``/``oy``
crop offset of each frame relative to the full frame's top-left corner
and its effective duration in ``frame_time`` — the frame's own duration,
else the project default),
a ``regions`` section with one same-shaped entry per exported region
name, and the selected animations'
frame order plus per-frame seconds (animation value, else the frame's
own, else the project default) and the boolean ``loop``/``pingpong``/
``reverse`` flags (the unwound frame list already encodes direction
and repeats) are written into that directory. The **Exported animation
name prefix** and **Exported animation name suffix** fields (both empty
by default, hidden for individual frames) are prepended and appended to
every animation name in the JSON sidecar (both the ``animations`` key
and its inner ``name``). The
**Trim** dropdown (default none, hidden for individual frames) removes
transparent pixels before arranging: uniform crops every frame to the
smallest box holding all frames (same size and offsets for all),
individual crops each frame to its own box and packs the crops into the
smallest texture found within 2 seconds (each frame keeps its own
offset). With individual trim, **Allow rotation** (on by default) also
lets the packer turn non-square crops 90 degrees clockwise for an even
smaller texture; rotated frames are flagged with ``"rotated": true`` in
the JSON (``w``/``h`` are the on-texture dimensions), so readers must
turn them back counter-clockwise. Four gutter options apply to every layout except per-frame files: **Extrude** duplicates each fragment's edge pixels 1px outward (diagonals at corners) so filtering never samples a neighbor, **Outer padding** inserts a 1px transparent gap between fragments (never at the sheet edge), **Inner padding** adds a 1px transparent margin inside every fragment (counted as part of the fragment), and **Border** adds a final 1px fully transparent border around the assembled sheet. **Debug corners** (off by default)
paints one solid corner pixel per exported frame — top-right red,
bottom-left green, top-left blue, bottom-right yellow — so frame
placement and orientation can be checked at a glance; packed or rotated
frames carry their corners along. Note: screenshots taken with the
operating system (Print Screen, screenshot tools) pass through the
monitor's color profile on Wayland/X11 and can differ from the exported
file bytes by ~1 LSB per channel (e.g. ``#949494`` in the file vs
``#939393`` in the screenshot, darkest shadows shifting a little more).
The export always holds the true pixel values; the canvas itself renders
those same bytes (verified pixel-exact at 100% zoom).
A Godot 4 importer tool script
(``godot/ToolGnumarusPaintAnimationPlayerImporterTool.gd``) builds
``AnimationPlayer`` animations from the sidecar in two ways — either
discrete ``AtlasTexture`` keys on the sprite's ``texture`` property
(plus reset keys turning ``region_enabled`` off and zeroing
``region_rect``/``offset``), or, with the region button, the sprite keeps the
whole sheet texture while ``region_enabled``/``region_rect``/``offset``
tracks select each frame (consecutive duplicate ``offset`` values collapse
to a single key, since discrete tracks hold their value) — both modes with reset keys zeroing
the fixed-grid state (``frame``, ``frame_coords``) and restoring a
single cell (``hframes``, ``vframes``), so a sprite previously driven
by a fixed-geometry sheet cannot keep slicing the new keys — in both
modes rotated frames are compensated with a discrete ``rotation``
track (-PI/2 on rotated frames, 0.0 elsewhere) plus a spun per-frame
``offset``, so they play upright (snap-aware: with the project's "Snap
2D Transforms to Pixel" on, the offset spins the snapped unrotated
center, matching the snapped siblings exactly) — plus a third button importing straight into
an ``AnimatedSprite2D`` (``SpriteFrames`` with per-frame durations,
loop and autoplay, no player or sprite needed), all with key times from
``secs``; animation-name prefix (default ``fba_``) and postfix
(default ``_fba``) renaming, optional loop, autoplay and cleanup,
single-frame animations padded to a 0.1 s minimum, plus a button that
writes the animation-name enum (``<Sheet>AnimationNamesEnum.gd``). All three read the sidecar from
the ``m_sidecar_json_path`` file picker when set, so a stale texture on
the sprite can never leak into the keys.
Trimmed frames keep their anchor: when ``ox``/``oy`` are non-zero the
importer sets the key's ``AtlasTexture`` margin from the frame's
``fw``/``fh`` size, so every frame draws centered on the same box
instead of jumping (frames without ``fw``/``fh`` import the crop
rect as-is, with a warning per frame). The region import instead
animates ``offset`` per frame as ``ox + w/2 - fw/2`` (``oy`` likewise),
which assumes unflipped drawing: Godot mirrors each crop about its own
rect and does not mirror ``offset``, so a statically flipped sprite
drifts trimmed frames with different offsets (the importer warns when
the target sprite is flipped and the sheet is trimmed — flip the parent
for facing instead; atlas/SpriteFrames imports pad every frame
full-size and are unaffected).
Fit-all-textures and crop-all-cells batch jobs
normalize the project first; reload-all-textures restores files edited
externally, skipping new textures (undoable).

Atlas export
------------

The **Export atlas** tab in **File > Export project** exports one
selected texture atlas (the dropdown lists the project's atlases) as a
directory instead of one huge image. Choose PNG, WebP, AVIF or JPEG
and its compression controls (lossless toggle for WebP/AVIF, quality
1..100 for lossy formats, matching the other export tabs). Exporting
first asks for the subdirectory name in an in-app dialog, then opens
the directory picker through the File System Access API and creates
that subdirectory inside the chosen folder. It receives one
``tile_<tx>_<ty>.<ext>`` image per painted tile plus a standalone
``atlas.html`` that mounts them at their exact canvas positions
(including negative/sparse grid coordinates). The HTML viewer zooms
with the mouse wheel or ``+``/``-`` (main and numeric keypad) and pans
by dragging with the left mouse button. Its top-left hamburger button
opens viewer options: Out of tile color (default ``#ffffff``), In-tile
bg mode (solid color default or checkerboard), In-tile bg color (default
``#ffffff``, used in solid mode) and Texture filtering (checked =
bilinear by default; unchecked = nearest crisp pixels).

Animated files
--------------

JXL (still/lossy/animated/sheet), WebP (still/lossy/animated/sheet), AVIF (still/lossy/animated), APNG
(lossless, first frame doubles as the static image) and GIF export honor
frame durations; the total-duration dialog splits evenly across the
selected range. WebM and MKV export encode VP9 video and MP4 exports
H.264 video (all through the platform encoder, with the quality slider
driving the bitrate); options whose codec the browser cannot encode are
disabled with a reason. Every video ends with an invisible 1 ms copy
of the last frame so VLC shows the true last frame.

Vectors, 3D and tilemaps
------------------------

SVG imports render into the layer (invalid features warn, and
compressed ``.svgz`` works); raster images decode the first frame
(PNG/APNG, JPEG/JFIF, WebP, GIF, BMP, AVIF and JPEG XL; JPEG XL uses
the bundled libjxl codec, and AVIF/WebP fall back to the bundled codecs
when the browser does not decode them).
Supported 3D formats are ``.glb``, ``.obj``, ``.stl``, ``.ply``,
``.fbx``, ``.dae``, ``.3mf``, ``.amf`` and ``.blend`` (packed textures
included; compressed ``.blend`` files are refused with a message).
Imported models render with orbit lighting and respect the 3D
lighting default (flat unlit colors unless the scene lights are
enabled). Any
project texture becomes a tileset for the tile brush; tilemaps store
inline in ``project.json``.
Vector, 3D model and rich-text drops are strict: they only land on an
empty cell, otherwise an error asks for one — while the **File** menu
importers insert a new layer above when the current cell is occupied
instead of erroring.

Third-party projects
--------------------

**File > Import** reads Aseprite (tags become named animations),
layered PSD/XCF (PSD blend modes map when the mode is supported,
otherwise normal; XCF blend modes, masks and groups are ignored) and
Kra/Krz, with per-file
occupancy, corruption and cancellation handling — failed imports never
touch the current project. Dropping a raster image file anywhere onto
the app opens a dialog with eight options: **Open image as new project**
(closes the current project, creates a fresh project sized to the image
with WebP lossless texture storage and places the image in its only
cell), **Insert as floating selection content** (creates a materialized
floating selection with the image's exact dimensions and pixels, centered
on the current cell, and switches to the destructive selection transform
tool), **Replace current cell content** (swaps the current cell to a new
texture content; the previous content is kept in the project and becomes
orphaned when no other cell uses it), **Insert as new layer above
current**, **Insert as new layer below current**, **Insert as new frame
before current**, **Insert as new frame after current** (each creates
the target layer/frame, switches to it, places the image there and
selects the non-destructive cell transform tool), and **Cancel** (ignores
the dropped image without changing the project).
The same dialog is reused by **Edit > Paste special**
(``Ctrl+Shift+V``, also the ``paste-special`` run action) for an image
in the OS clipboard (falling back to the internal copy memory): its
title and confirmation refer to a pasted image, all eight options are
identical, and nothing is inserted until an option is picked; an empty
clipboard reports that there is nothing to paste.
Dropping a vector (.svg/.svgz), 3D model (any loadable format including
.blend) or rich-text (.html/.htm) file imports it as the current cell's
SVG, model or text content, strictly only onto an empty cell.
Dropping a project file (.psd/.xcf/.kra/.krz/.ase/.aseprite) opens a
confirmation: canceling does nothing, importing discards the current
project and loads the file.
