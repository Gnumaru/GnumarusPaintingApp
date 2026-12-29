Content manager
===============

**File > Content manager** (also the ``content-manager`` run action in
the ``Ctrl+K`` palette) opens a modal dialog listing every resource in
the current project: cell contents, textures, rich texts, vector
graphics, 3D models, HDRIs, tilemaps, texture atlases, comic panels,
frames and layers.

Tabs and search
---------------

One tab is shown per kind, each with a live count, in this order:
**Layers**, **Frames**, **Textures**, **Cell contents** (selected when
the dialog opens), **Texts**, **Vectors**, **3D models**, **HDRIs**,
**Tilemaps**, **Texture atlases** and **Comic panels**. Only the active tab renders rows, which
keeps large projects responsive. The search field filters rows by
palette-style name similarity and combines with the active tab; tab
counts follow the filtered result. When nothing matches, the dialog
shows an empty-state message.

Each row carries a thumbnail when the resource can be rasterized
(texture, cell content, text, vector, 3D model, HDRI, tilemap and comic
panel rows; layers, frames, texture atlases and atlas-backed cell
contents show a placeholder instead; layers and frames also omit
metadata and payload size),
its name, kind-specific metadata and a payload size (on-disk file size for
saved textures when the project folder is readable, raw in-memory bytes
otherwise). Metadata includes texture resolution, rich-text character
count, vector element count, 3D model format and lazily counted
vertices, HDRI format and dimensions when known, tile count and tile
size for tilemaps/atlases, and hole count for comic panels. Usage is shown as cell references for contents,
layers and frames, and as the names of the contents referencing a
payload resource (textures, texts, vectors, models, HDRIs, tilemaps, atlases and panels);
unused resources say so. A content row also shows its kind badge
(texture, text, vector, 3D model, HDRI, tilemap, atlas, comic panel or
empty).

Rename, Delete and Duplicate
----------------------------

Layers and frames keep a direct **Rename** button. Every other row has
an **Actions** menu with three entries:

* **Rename** opens a name dialog (up to 64 characters; blank names are
  ignored). The new name appears immediately in the manager and in
  every picker that lists the resource.
* **Delete** opens a confirmation dialog naming the resource and how
  many other resources use it, and warning that the operation cannot
  be undone. Deleting dissociates dependents instead of leaving broken
  references: cells using a deleted content become empty, contents
  lose the deleted payload reference, atlas tiles using a deleted
  texture are dropped, and tilemaps whose tileset is deleted are
  removed together with it. Deleting a texture that backs a layer is
  refused with a toast (delete the layer instead).
* **Duplicate** opens a name prompt prefilled with an incremented copy
  of the source name (for example ``C1`` becomes ``C2``); the confirm
  button stays disabled while the name is blank or already taken in
  the same kind. The new resource is a shallow copy: cell contents
  share payload references and transforms, while textures copy their
  pixels and vectors/models/texts/tilemaps/atlases/panels copy their
  data.

These manager operations are administrative and undo-free (they are
not pushed onto the undo history). Successful edits mark the project
dirty, refresh the layer panel and matrix, and update the manager
snapshot.

Discovered files
----------------

When the project lives in a folder, opening the manager also scans the
project content directories (``textures/``, ``texts/``, ``svgs/``,
``3dmodels/`` and ``hdri/``) for files that the project metadata does not reference
yet. Only files of the right type in the matching directory are listed;
alpha companions, stale formats and wrong-directory files are ignored.
Each discovered file appears under **Discovered files** with its file
name, kind and an **Import** button.

Importing reads and validates the file (decoding textures, checking
texts/vectors/models/HDRIs) and adds it to the project pool without linking
it to any cell. Failures show an import-failed toast and leave the
project untouched; files imported in the current session stay hidden
from the discovered list. The scan is best effort: unreadable folders
simply show no discovered files.

Thumbnails are built lazily once per dialog open and cached, so
switching tabs, typing in the search box and background refreshes
never rebuild unchanged thumbnails. Mutating operations clear the
affected cache.
