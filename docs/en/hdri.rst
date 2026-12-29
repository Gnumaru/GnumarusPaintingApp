Raw HDRI images
===============

A **raw HDRI** cell content references an imported high dynamic range
image (Radiance ``.hdr`` or OpenEXR ``.exr``) and displays a tone-mapped
preview. The original file is kept verbatim and is never edited by the
application.

Importing and storage
---------------------

Use **File > Import HDRI image** (also the ``import-hdri-image`` run
action) or drop a ``.hdr``/``.exr`` file onto the canvas. HDRI files are
stored raw under ``hdri/<id>.<ext>`` inside the project folder, keeping
the exact imported bytes and extension regardless of texture storage
settings. They have their own **HDRIs** tab in the :doc:`content_manager`.

* HDRI imports only land on cells that have no cell content yet; an
  occupied cell shows an error toast and nothing is changed.
* Wrong extensions, empty files and corrupt files show an error toast
  and import nothing.
* Existing HDRI content can switch its reference to any imported HDRI
  (``.hdr`` or ``.exr``) through **Select HDRI** in the cell context
  menu; this never modifies the raw files.

HDRI cells are a distinct content type from normal textures. They do not
accept destructive editing: paint, erase, fill, filters, adjustments and
crop/resize operations are blocked with a toast. The non-destructive
cell transform tools (2D move/rotate/scale/skew/flip and 3D tilt) still
apply to the cell content, just like other derived contents.

Tone mapping
------------

**Edit > Edit HDRI tonemapping** (also the ``edit-hdri-tonemapping`` run
action and the cell context menu) opens a draggable floating window for
the active HDRI cell. Tone-mapping settings are stored per HDRI asset in
the project data, so every cell referencing that HDRI shares them.
Changes update the canvas and thumbnails live; **Cancel** restores the
values from when the window opened, **Apply** commits the current values
without closing, and **OK** commits and closes.

The operators and parameters follow the OpenHDR viewer options:

* **Exposure (linear)** — exposure in EV; multiplies by ``2^EV``, clamps
  and applies display gamma.
* **Photographic (Reinhard)** — image key (alpha) and white point; uses
  the image's log-average luminance for global photographic tone
  reproduction.
* **Gamma** — exposure (EV) and gamma exponent before display gamma.
* **Logarithmic** — logarithm base and maximum luminance.
* **False colour** — maximum luminance; maps luminance to a blue-to-red
  HSV ramp for inspecting HDR values.
* **ACES** — exposure (EV); ACES fitted RRT+ODT input/output matrices.

Internally, HDRI files are decoded through the existing three.js HDR/EXR
loaders into a linear RGB preview cached at no more than 1024 pixels on
its longest side, so memory stays bounded even for large environment
maps. The first decode is asynchronous; the cell renders when ready.
Raw files are included in project saves, full-project packages and the
**Reload All Contents Except Textures** action.
