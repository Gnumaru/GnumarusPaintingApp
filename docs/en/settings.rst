Settings
========

**Edit > Settings** gathers every default in one dialog (each change
reports to the status bar, each row has a reset arrow):

* Canvas background (checkerboard colors/size or solid color).
* Pixel grid (minimum zoom, opacity), rotation step, zoom limits.
* Project texture format (WebP/JXL/AVIF/JPEG/PNG sharing one lossy quality,
  default 95; plus PNG level; every visit starts at lossless WebP),
  brush tip JXL quality (default 95), maximum brush size,
  project
  data file (``.gpa`` zip or plain JSON), rich text storage
  (embedded/HTML/zip), vector storage (raw/compressed/embedded),
  3D model lighting (unlit/lit).
* Onion skin (show ghosts, past/future counts, blue/red tint, cache
  resolution, cached frames).
* Import cleanup (none/fit/crop/crop+fit) and texture cleanup alpha
  threshold, cell texture expand step, empty-cell handling.
* Default frame duration, default frames per second (linked 1/x views of the same value; fps is not stored), toast display time.
* Save undo history with the project (off by default; capped by max
  steps and max texture megabytes) so undo/redo stacks reload on open.
* Allow changes while playing, wide spritesheet packs.
* Color picker "switch out of black".
* Language (system/English/Português) — the manual link in Help
  follows this setting.

**Reset defaults** restores everything at once.
