3D models
=========

A **3D model** cell content stores a model file and renders it through
an asynchronous offscreen raster (fitted camera, 512-pixel target) that
feeds canvas compositing, transforms, preview, export and thumbnails.
Models can be orbited in place with the **3D model transform** tool or
explored with the **fly camera**.

Importing
---------

Use **File > Import 3D Model as layer** (also the ``import-3d-model`` run
action) or drop a model file onto the canvas. Supported formats are
``.glb``, ``.gltf``, ``.obj``, ``.stl``, ``.ply``, ``.fbx``, ``.dae``,
``.3mf``, ``.amf`` and Blender ``.blend``. The three.js-native loaders are
loaded lazily when first needed.

* The **File** menu importer places the model on an empty active cell;
  when the cell already holds content, a new layer is inserted above the
  active layer and the model goes there. The content name is the file
  stem (up to 64 characters).
* Dropping a model file onto the canvas is strict: it only lands on an
  empty cell, otherwise an occupied-cell toast asks for one.
* Unsupported extensions, empty files and unreadable models show an
  error toast and import nothing. For ``.blend`` files the version and
  compression problems are reported before conversion: only Blender 5.x
  uncompressed files are accepted (re-save with Compress File off);
  meshes with packed PNG/JPEG textures, UVs, vertex colors and
  point/spot/directional lights (area and unknown light kinds become
  point lights)
  are converted in memory to glb, while armatures, animations,
  modifiers and curves are skipped. Files without a scene or without
  any mesh are rejected with a message.

Shading and rendering
---------------------

Each model has a lighting shading mode. The editor's **3D Lighting**
selector and **Edit > Settings** default choose between:

* **Unlit (flat colors)** (default): draws textures and vertex colors
  directly without scene lights.
* **Lit (scene lights)**: shades with the lights from the imported file,
  adding a directional fallback light when the file has none.

The setting applies to newly imported models and to models touched by the
3D model transform or fly camera tools; it is stored per model, never
changes the model file, and preview/export follow it. Paint tools are
blocked on model cells with a toast ("3D model cells cannot be painted").
Non-destructive cell transforms still position/scale the rasterized
model.

The model file is always stored as a raw file under
``3dmodels/<id>.<ext>``. In the :doc:`content_manager` models appear
under the 3D models tab with format, lazily counted vertices and file
size; they can be renamed, duplicated (copies model bytes and view) or
deleted, which dissociates contents that referenced the model.

3D model transform tool
-----------------------

The model drawer's front tool (no shortcut; ``tool-modeltransform`` run
action) requires an active 3D model cell, otherwise it shows a toast
asking to select one. It orbits the model in place:

* Left-drag orbits the model (both axes follow the drag), mouse wheel
  zooms the distance and right-drag pans.
* ``R`` resets the view to the classic 3/4 angle. The options bar shows
  a live ``az/el/dist`` readout plus **Reset**, **OK** and **Cancel**
  buttons with tooltips.
* ``Enter`` commits the current view and ``Esc`` cancels it; switching
  tools auto-commits. A committed view is stored per model (``view`` in
  the project data), is undoable/redoable ("3D model view" in the undo
  history) and survives save/reopen.

Fly camera
----------

The **Fly camera** tool lives in the same drawer (no shortcut;
``tool-flycam`` run action) and also needs an active 3D model cell. It
flies freely around the model:

* Drag to look around (dragging up looks up).
* ``W``/``A``/``S``/``D`` move forward/left/back/right, ``Q``/``E`` move
  down/up, ``Z``/``C`` orbit left/right, ``J``/``L`` turn in place and
  ``I``/``K`` pitch up/down. Holding a movement key keeps moving at a
  steady rate until released (fly 2 units/s, turn/orbit 60 degrees/s,
  pitch 45 degrees/s); pitch clamps to plus/minus 89 degrees and yaw is
  unbounded.
* ``R`` resets the pose; ``Esc`` exits the tool. While flying, other
  editor shortcuts stay suppressed (Ctrl combinations still work).
* The options bar shows a live yaw/pitch/position readout and a Reset
  button. The fly pose is saved on the cell content (``flyCam`` in the
  project data), so re-entering resumes where you left off across
  save/reopen. It is transient and has no undo history.
