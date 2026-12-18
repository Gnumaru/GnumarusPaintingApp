Layers
======

Layers panel
------------

Each row selects the layer and exposes: visibility (panel checkbox,
matrix eye, the ``Toggle current layer visibility`` run action or
``Ctrl+Shift+L`` to flip the active layer), opacity, blend mode
(normal, multiply, screen, darken, lighten, add, difference, exclusion,
subtract, divide, color dodge, color burn, linear burn,
overlay, soft light, hard light, vivid light, linear light, pin light,
hard mix, darker color, lighter color, hue, saturation, color,
luminosity, dissolve), R/G/B/A channel locks,
rename, resize, and
per-row move/delete. Every mode composites identically on the canvas,
the final preview, the flattened export and the JSON sidecar data. Multi-select layers with ``Ctrl``/``Shift`` for
bulk delete; drag layer names to reparent under nesting masks
(``Alt+Left``/``Alt+Right`` nest out/in, ``Shift+ArrowUp``/
``Shift+ArrowDown`` move the layer, ``PageUp``/``PageDown`` select
above/below, ``Insert`` adds a layer); collapsed parents hide their
children. Every layer row carries a permanent subtle muted-blue inset
outline so nested children (indented 8 px per depth) stay visually
distinct from their neighbors; the active/selected row keeps its
stronger yellow outline. Non-destructive cell moves live in the
transform tools — see :doc:`transforms`.

Channel locks
-------------

Any combination of channels locks per layer and persists in the
project. Painting, clear and Merge Down write only unlocked channels
(locking alpha keeps old opacity; locking green turns cyan paint
blue). Locks are structural: they are not undoable themselves, but
merge restores the removed layer's locks on undo.

Resize, fit and transform
-------------------------

Per-layer resize (1…1024 per side in the dialog, larger via canvas
expand) keeps the top-left content, fills new area with transparency
and crops the excess — one undo entry. **Resize to canvas** matches the
canvas; **Fit texture to size** trims transparent borders (threshold +
default setting). The layer context menu also offers Reset transform.

Masks and merge
---------------

A layer converts to a nesting mask (and back) from its context menu;
masked regions composite through the parent. **Merge Down** (``Ctrl+E``)
composites onto the layer below, frame-aware, preserving the lower
layer's transform where possible.

Cells
-----

Every layer × frame slot is a cell: empty cells materialize a content
(and a texture when missing) on first paint. The empty-cell mode
decides what an empty cell shows — **hold** (default) replays the
last non-empty frame, **nothing** shows transparency. Crop empties
back to transparency; context menus unlink/relink shared cell contents.
