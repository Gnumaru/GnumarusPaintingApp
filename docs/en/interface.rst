Interface
=========

Menu bar
--------

* **File**: New/Open/Save/Save-as project, full-project import
  (Aseprite, PSD, XCF, Kra/Krz), SVG/3D-model/raster import, content
  manager, still/animated/sheet/atlas export — plus the folder variants
  (open/save/save-as) on Chromium or the embedded-storage variants
  (upload/open/save/save-as) elsewhere, never both at once.
* **Edit**: Undo/Redo, cut/copy/paste of the floating selection, Paste
  special (`Ctrl+Shift+V`, image options dialog for clipboard images),
  invert selection (`Ctrl+Shift+I`, complements the mask and commits
  floating content first), copy merged, create-brush-from-selection,
  settings, brightness/contrast
  and hue/saturation adjustments, canvas-transform reset, shortcuts
  editor. The invert-colors dialog lives in the cell context menu
  instead, while Adjust Colors is a regular filter under Filters >
  Colors and in the cell context menu; Merge Down (``Ctrl+E``) is
  palette/shortcut/context only.
* **View**: the undo-history window.
* **Tools**: every paint, fill, shape, view, retouch, selection,
  destructive, transform and 3D tool, grouped in drawer submenus
  (fill adds bucket/eyedropper/panel/text; view adds
  loupe/pan/rotate/assistants).
* **Filters**: all destructive filters grouped by theme (blur, enhance,
  artistic, edge, noise, colors, decor, distort).
* **Help**: this manual, the third-party licenses list, the source
  code page, a clean-window popup without browser chrome, the mobile
  version switch, and — outside the GitHub Pages build — a shortcut
  to the public GitHub Pages build. (The shortcuts list lives under
  **Edit > Edit shortcuts**.)

Tool options bar
----------------

Directly below the menu bar, it follows the active tool: the brush
shows brush size, shape, tip kind, dynamics, stabilizer and blend mode;
line, curve and shape outlines show the same brush rows (minus the
stabilizer; shapes add a fill toggle), bucket and the other tools show
their own settings. Tools
with nothing to configure say so explicitly. The leftmost **Tool
options** button opens the same settings in a draggable floating
window, stacked vertically; edits apply live to the bar. The general
options bar above holds wrap, symmetry, **3D Lighting**, a grayscale
preview dropdown, a pressure-sensitivity switch and a **Background**
button opening the canvas background in a floating window.

Left toolbar
------------

Drawer buttons group related tools — paint (brush, line, curve, tile
brush), retouch (shading, blur, clone, recolor, jumble), fill
(bucket, eyedropper, comic panel, text), view (loupe, pan, rotate
canvas, assistants), shapes, selection (incl. regions), destructive,
transform and 3D models — front tool paints,
right-click opens the flyout. There are no standalone tool buttons.
Below them sit the foreground/background wells (click to edit,
``X`` swaps), the brush color picker (whose side panel docks the
same brush settings as the options bar), and a ``⊞`` button toggling
the final-preview window.

Layers panel and animation matrix
---------------------------------

The right panel lists layers (visibility, opacity, blend mode, R/G/B/A
channel locks, rename, resize, reorder, merge, masks) and resizes by
dragging its left border (140..560 px). Under it, the
animation matrix shows layers against frames with per-cell content
pickers, frame headers (rename, duration, add/remove) and the onion
skin, playback and content-manager controls. Right-click layer names,
frame headers and cells for context menus. Selecting a cell highlights
every other cell sharing its content, so linked cells are visible at a
glance.

Status bar and dialogs
----------------------

The bottom bar reports the tool, color, cursor pixel, canvas and layer
sizes, zoom, rotation, flips and project state. All destructive or
structural operations run through dialogs with live preview and
``OK``/``Apply``/``Cancel`` semantics; released sliders preview on the
canvas and ``Cancel`` always reverts.

Floating windows
----------------

Several panels live in draggable floating windows (``Esc`` closes the
focused one): the **final preview** (a true flattened render of the
canvas with internal zoom and any-button pan), the **background**
window (same rows as Edit > Settings, live-applying), the **tool
options** window, the **undo history** (``View`` menu: every undo
state from the initial project state; clicking one jumps there with
the needed undos/redos) and the **content manager** (list of every
texture, content, text, vector, 3D model, tilemap, layer and frame
with usage, metadata and sizes, per-row rename, plus a per-file
import for unreferenced project files).

Action palette
--------------

``Ctrl+K`` (``Cmd+K`` on macOS) opens the run-action dialog.
Type a few letters — every registered action is listed and runs
on ``Enter``: menu items, tools (``tool-brush`` and friends),
filters (``filter-levels`` and friends) and the layer/frame/context
operations from the palette. Hovering an item shows a tooltip with a
short explanatory summary of what the action does. ``0`` resets the
canvas transform; ``Tab`` hides the interface chrome.
