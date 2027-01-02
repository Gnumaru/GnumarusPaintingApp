Interface
=========

Menu bar
--------

* **File**: New/Open/Save/Save-as project, full-project import
  (Aseprite, PSD, XCF, Kra/Krz), SVG/3D-model/raster import, content
  manager, still/animated/sheet/atlas/full-project export — plus the
  folder variants (open/save/save-as) on Chromium or the
  embedded-storage variants (upload/open/save/save-as) elsewhere, never
  both at once. **Export project** opens the tabbed export dialog; **Export
  full project** downloads a ``.gpp`` package for backup or transfer.
* **Edit**: Undo/Redo, cut/copy/paste of the floating selection, Paste
  special (`Ctrl+Shift+V`, image options dialog for clipboard images),
  invert selection (`Ctrl+Shift+I`, complements the mask and commits
  floating content first), copy merged, create-brush-from-selection,
  settings, brightness/contrast
  and hue/saturation adjustments, canvas-transform reset, shortcuts
  editor. Cell operations such as Invert colors (no dialog) and Adjust
  Colors (also a filter under Filters > Colors) live in the cell context
  menu and palette; Merge Down (``Ctrl+E``) is
  palette/shortcut/context only.
* **View**: the undo-history window.
* **Tools**: every paint, fill, shape, view, retouch, selection,
  destructive, transform and 3D tool, grouped in drawer submenus
  (fill adds bucket/eyedropper/panel/text; view adds
  loupe/pan/rotate/assistants).
* **Filters**: all destructive filters grouped by theme (blur, enhance,
  artistic, edge, noise, colors, decor, distort).
* **Help**: this manual, **About** (a modal with the build's sequential
  commit number, short commit hash and long commit hash),
  the third-party licenses list, the source code page,
  **Open new clean window** (opens or reuses a minimal
  1280x720 popup of the current page without browser chrome; the app
  interface itself is unchanged), the mobile version switch, and — outside
  the GitHub Pages build — a shortcut to the public GitHub Pages build.
  (The shortcuts list lives under **Edit > Edit shortcuts**.)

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

Every numeric input field in the app also opens a floating slider
below it while focused, spanning the field's minimum..maximum and
staying in sync both ways with the typed value. ``PageUp``/``PageDown``
step the value by ten units (repeatable, suppressing native stepping);
``Enter`` toggles the slider popup.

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
same brush settings as the options bar; its popup is draggable by its
header or free areas), and a ``⊞`` button toggling
the final-preview window.

Layers panel and animation matrix
---------------------------------

The right panel lists layers (visibility, opacity, blend mode, R/G/B/A
channel locks, rename, resize, reorder, merge, masks) and resizes by
dragging its left border (140..560 px). Under it, the
animation matrix shows layers against frames with per-cell content
pickers, frame headers (rename, duration, add/remove), the tag lane
toggle, manage-animations dialog, play/stop transport, onion-skin
toggle and active-animation dropdown. Right-click layer names, frame
headers and cells for context menus. Selecting a cell highlights every
other cell sharing its content, so linked cells are visible at a
glance; ``Ctrl``/``Shift`` multi-select cells, and the cell menu can
duplicate the cell content or open its content picker. Changing frame or
layer auto-scrolls the layers list and matrix to keep the active cell
clear of the sticky headers and scrollbars, including under UI zoom. See
:doc:`animation` and :doc:`content_manager`.

Status bar and dialogs
----------------------

The bottom bar reports the tool, color, cursor pixel, canvas size,
active selection bounding-box size (while a selection exists), layer
size, frame indicator, zoom, rotation, flips, project name and the
transient status message. Filter and live adjustment windows offer
preview plus ``OK``/``Apply``/``Cancel`` semantics (released sliders
preview on the canvas and ``Cancel`` always reverts); many other
destructive or structural operations (Invert colors, Delete selection
or cell reset, Merge Down, layer deletion, cell expand, transform
reset, etc.) are immediate and undoable instead of opening a dialog.

Floating windows
----------------

Several panels live in draggable floating windows (``Esc`` closes the
focused one): the **final preview** (a true flattened render of the
canvas with internal zoom and any-button pan), the **background**
window (the background and pixel-grid rows from Edit > Settings,
live-applying), the **tool options** window, the **undo history**
(``View`` menu: every undo state from the initial project state plus
redo rows below the current state; clicking one jumps there with the
needed undos/redos; **Clear undo history** empties both stacks), the
**filter/adjust dialogs** and the floating **tiles** picker of the tile
brush. The **content manager** is a modal
dialog rather than a floating window: searchable tabs per resource kind,
row metadata/usage/sizes, Rename/Delete/Duplicate actions and the
unreferenced-files import — see :doc:`content_manager`.

Action palette
--------------

On the desktop shell, ``Ctrl+K`` (``Cmd+K`` on macOS) opens the
run-action dialog. Type a few letters — every registered action is
listed and runs on ``Enter``: menu items, tools, filters and the
layer/frame/context operations. Search matches the visible action names
(the internal ids such as ``tool-brush`` or ``filter-levels`` are not
shown or searched). Up/Down arrows move the selection; hovering an item
shows a tooltip with a short explanatory summary of what the action does.
The palette does not open while a modal dialog or live adjust window is
open, and ``Ctrl+K`` is ignored while typing in a text field or within
the color picker unless the palette is already open. The mobile shell
has no action palette. ``0`` resets the canvas transform; ``Tab`` hides
the interface chrome while floating windows, modal dialogs and the
color picker stay visible.
