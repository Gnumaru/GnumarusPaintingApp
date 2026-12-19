Vector graphics
===============

A **vector graphic** cell content stores an SVG document that the app
rasterizes asynchronously into a derived texture for rendering,
transforms, preview, export and thumbnails. There are no vector editing
tools in the app yet: SVG files are imported as whole documents and can
be managed, duplicated or assigned to other cells like any shared
content.

Importing
---------

Use **File > Import SVG as layer** (also the ``import-svg`` run action)
or drop an ``.svg``/``.svgz`` file onto the canvas:

* The **File** menu importer places the document on the active cell
  when that cell is empty; when it is occupied, a new layer is inserted
  above the active layer and the vector goes there. ``.svgz`` input is
  gunzipped, and the XML must parse with an ``<svg>`` root or the import
  is rejected with a toast.
* Dropping a vector file onto the canvas is strict: it only lands on an
  empty cell, otherwise an occupied-cell toast explains that an empty
  cell is required.

Before entering the project, the source is sanitized by stripping
``<script>`` blocks and inline ``on*`` event-handler attributes so the
stored document and rasterizer stay inert. Unsupported SVG features
(filters, path effects, foreign objects, scripts, SMIL animations and
external references) are detected and the import still succeeds best
effort, with a warning toast naming the detected features; those
features are ignored or best-effort rendered rather than rewritten. The intrinsic raster size comes from the root
``width``/``height``, then the ``viewBox``, then a 256 x 256 fallback,
clamped to 1..4096 pixels. The content name is derived from the file
stem (up to 64 characters).

Working with vector cells
-------------------------

Vector cells render their SVG raster in normal layer compositing and
respect layer transforms, opacity, blend modes and animation cells.
Pixel paint tools (brush, line, curve, shapes, bucket, retouch, tile
brush, etc.) are blocked on vector cells and show a
"Vector cells cannot be painted" toast; the same guard protects other
derived cell kinds. Non-destructive cell transforms still position and
scale the rasterized vector, and the raster is regenerated lazily when
needed. The document is never rewritten by painting.

Storage
-------

**Edit > Settings** chooses the vector storage mode:

* **Compacted SVG files** (default): one single-file zip per vector at
  ``svgs/<id>.zip`` containing the SVG document.
* **SVG files**: raw ``svgs/<id>.svg`` files.
* **Embedded**: the SVG string inline in the project data file.

Loading resolves each stored SVG reference in whichever form was saved,
so switching storage modes only affects future saves; saving in a new
mode removes stale files. In the
:doc:`content_manager` vectors appear under the Vectors tab with their
element count; they can be renamed, duplicated (copies the SVG source)
or deleted, which dissociates contents that referenced the vector.
Deleting the current cell's content through the cell menu also drops
the cell's reference.
