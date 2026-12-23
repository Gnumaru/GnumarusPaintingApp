Keyboard shortcuts
==================

Painting
--------

* ``B`` brush, ``N`` line, ``C`` curve, ``G`` bucket, ``D`` rectangle,
  ``H`` ellipse, ``J`` polygon, ``K`` gradient, ``T`` transform,
  ``Y`` cell 3D rotation, ``V`` destructive transform, ``U``
  destructive selection 3D
* ``R`` rectangular selection, ``O`` ellipse, ``L`` lasso,
  ``P`` polygonal lasso, ``W`` color select
* ``S`` shading, ``I`` blur, ``A`` clone, ``Q`` recolor (jumble,
  crop, grow-or-crop, regions, model transform, fly camera, text,
  tile brush, panel, assistants, pan, rotate canvas and eyedropper
  have no tool-switch shortcut — run them from the toolbar, menus or
  palette; the tile brush answers ``R`` rotate (square tiles only),
  ``H``/``V`` flip, the model view answers ``R`` reset, and the fly
  camera answers ``WASD`` move, ``QE`` down/up, ``ZC`` orbit,
  ``JL`` turn, ``IK`` pitch, ``R`` reset while those tools are
  active)
* ``Z`` toggle last brush preset (swaps the current preset with the
  previous one, storing the current as the new previous), ``Shift+Z``
  loupe
* ``X`` swap colors, ``E`` toggle eraser, hold ``Ctrl`` temporary
  eyedropper (except selection tools, transform, destructive transform,
  tile brush, fly camera, pan and rotate canvas), hold
  ``Ctrl+Space`` +left-drag to zoom like the loupe,
  ``Shift+Space`` +left-drag to rotate the canvas
* ``Enter`` commit a floating selection/transform; ``Esc`` commits a
  materialized floating selection (or clears a pending mask-only
  selection) and cancels gesture tools (armed line/curve chains,
  polygonal lasso/polygon, shapes, crop, grow-or-crop, panel,
  regions, assistants, tile brush, model transform)
* ``Shift+Left-drag`` live tool resize for brush-engine paint, retouch
  and shape tools (except an armed line segment, where Shift snaps to
  15 degrees); ``Ctrl`` +wheel resizes the brush; right-click on tools
  that do not consume it opens the paint color picker; ``Shift``/
  ``Ctrl+Shift``/``Alt+Shift`` selection modifiers
* ``Delete`` clears only the pixels inside the active floating selection
  (keeping the selection active), or resets the whole current cell
  texture to transparent when no selection exists (or deletes the
  selected assistant while the Assistants tool is active); in the
  transform tool, middle-click flips the layer (``Shift`` vertical) and
  ``Alt`` +middle-click resets its transform

Layers
------

* ``ArrowUp``/``ArrowDown`` select the layer above/below (with a
  floating selection visible in the current cell, or the non-destructive
  cell transform tool active, they nudge the selection or active cell
  transform one pixel up/down instead),
  ``Shift+ArrowUp``/``Shift+ArrowDown`` move the layer,
  ``Alt+ArrowLeft``/``Alt+ArrowRight`` nest out/in, ``Insert`` a new
  layer, ``Ctrl+Shift+ArrowUp``/``Ctrl+Shift+ArrowDown`` a new layer
  above/below, ``Ctrl+Shift+L`` toggle the current layer visibility,
  ``Ctrl+Alt`` arrows expand the current cell texture toward that side
  (undoable)

Frames
------

* Plain ``ArrowLeft``/``ArrowRight`` select the previous/next frame
  (with a floating selection visible in the current cell, or the
  non-destructive cell transform tool active, they nudge the selection
  or active cell transform one pixel left/right instead);
  with ``Shift`` held, the frame moves instead (wrapping around);
  with ``Ctrl+Shift`` held, a frame is inserted before/after

Canvas
------

* ``1`` zoom 100%, ``2`` fit rotated, ``0`` reset transform,
  ``5`` reset rotation, ``4``/``6`` rotate, ``M``/``Shift+M`` flips
* ``Ctrl+Alt+=``/``Ctrl+Alt+-`` zoom, wheel zoom at cursor, space-drag
  or middle-drag pan; the loupe zooms with any-button drag, and
  ``Ctrl+Space``/``Shift+Space`` +left-drag zoom/rotate the view

Actions
-------

* ``Ctrl+Z``/``Ctrl+Y`` undo/redo, ``Ctrl+X/C/V`` cut/copy/paste,
  ``Ctrl+Shift+V`` paste special (image options dialog),
  ``Ctrl+A`` select the whole current texture cell (texture cells only),
  ``Ctrl+Shift+I`` invert the selection mask (commits floating content
  first; texture cells and atlas content boxes),
  ``Ctrl+Shift+C`` copy merged, ``Ctrl+E`` merge down
* ``Ctrl+Shift+E`` open the Export project dialog,
  ``Ctrl+Alt+Shift+E`` run Repeat last export (same type and parameters
  as the last successful export)
* ``Ctrl+S`` save, ``Ctrl+Alt+N``/``Ctrl+Alt+O`` new/open project,
  ``Ctrl+G`` toggle grayscale preview, ``Ctrl+Enter`` play/stop the
  current animation, ``Ctrl+K`` desktop action palette, ``Tab`` hide
  interface (floating windows, modals and the color picker stay visible),
  ``Z`` toggle last brush preset, ``Shift+Z`` loupe

Every binding above is a factory default, and each action has exactly
one keyboard binding: open **Edit > Edit shortcuts** (or run the
``edit shortcuts`` action) to remap the keyboard part of any entry. The editor lists every menu/tool/run-action shortcut with a live
search filter, a presets dropdown (Gnumaru's Paint, Photoshop, Krita, Gimp,
MyPaint, Aseprite, Procreate, MediBang Paint, ibis Paint X, Paint Tool SAI,
FireAlpaca), per-row **Change** dialogs (Ctrl/Alt/Shift/Super/Space
checkboxes plus a key symbol; mouse buttons, wheel direction and drag
interpretation stay fixed and are only described), a **Reset all to
default** button, red highlighting for conflicting duplicates, and
automatic disabling of conflicting shortcuts until they are changed. The
full list lives in **Edit > Edit shortcuts** inside the app.
