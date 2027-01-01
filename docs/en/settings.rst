Settings
========

**Edit > Settings** gathers every default in one dialog (most changes
update the status bar, most rows carry their own reset arrow). Every
setting label and form field shows an explanatory tooltip when hovered
(with the same rows shared by the floating **Background** window and
the mobile settings sheet):

* Canvas background: checkerboard (image-space 16x16 squares by
  default, colors ``#c7c7c7``/``#949494``, configurable width/height
  1..128, and an image-space vs screen-space mode; image-space moves and
  zooms with the canvas while screen-space stays fixed on screen) or a
  solid color (default ``#808080``), or a built-in paper texture
  (**Paper A** or **Paper B**, two 128x128 textures shipped with the
  application and tiled horizontally and vertically across the whole
  project area), plus an out-of-canvas color (default ``#333333``). The
  built-in paper textures are part of the application and are never
  saved into the project folder; the project only stores which paper
  texture was chosen. The floating **Background** window exposes the
  background and pixel-grid rows.
* Pixel grid (shown from 200% zoom up regardless; minimum zoom
  default ``1000%``, opacity default ``100%``), rotation step
  (default ``15°``), minimum zoom (default ``1%``).
  Background, checkerboard and pixel-grid settings are also stored in
  each saved project (``background``, ``checker`` and ``grid`` sections
  of ``project.json``): opening a project restores them on any machine
  instead of using that machine's local settings. Legacy projects
  without these sections keep the current settings.
* Project texture format (WebP/JXL/AVIF/JPEG/PNG; lossless/lossy mode
  for WebP/JXL/AVIF with lossless WebP by default, JPEG always lossy,
  PNG always lossless) sharing one lossy quality (default 95; the
  selector hides while lossless), PNG compression level (integer 0..9,
  default 9), JXL encoding effort (integer 1..10, default 7, shown when
  the JXL project format is selected), AVIF encoding speed (integer
  0..10, default 6, shown when the AVIF project format is selected; 0
  is the slowest and 10 the fastest), WebP compression method (integer
  0..6, default 4), WebP effort level (integer 0..9, default 6;
  lossless preset), WebP near lossless (integer 0..100, default 100 =
  off) — these three are shown when the WebP project format is
  selected — brush tip JXL quality (default 95),
  maximum brush size (default
  512, up to 2048), project data file (``.gpa`` zip default, plain
  JSON option), rich text storage (Embedded inline default, HTML
  files in ``texts/``, or compacted HTML ``texts/*.zip``), vector
  storage (compacted SVG ``svgs/*.zip`` default, SVG ``svgs/``
  files, or embedded), 3D model lighting (``unlit`` flat colors default, or lit
  by the scene lights).
* Onion skin (off by default; 1 past / 1 future ghost, blue-past /
  red-future tint on, cache resolution scale 0.1..1 default 1, cached
  frames 0..1000 default 10; past/future counts range 0..8).
* Import cleanup (none/fit/crop/crop+fit, default crop+fit) for
  full-project imports; Fit texture default alpha threshold (default
  0); cell texture expand step (default ``16`` px); empty cells (hold
  the last frame by default, or show nothing).
* Default frame duration (default ``0.25`` s; range 0.001..60),
  default frames per second (default ``4``; range 1..24; a linked 1/x
  view of the same value, never stored), toast display time (default
  ``2.0`` s).
* Save undo history with the project (off by default; capped by max
  steps, default 200, and max texture megabytes, default 10) so
  undo/redo stacks reload on open.
* Allow changes while playing (default off), wide spritesheet packs
  (default on).
* Color picker "Switch out of black in color picker" (default on,
  applies when changing color models) and "Switch out of black when
  opening color picker" (default off: when on, opening the picker on
  pure black changes the color to a vivid color; when off, the color
  stays unchanged).
* Language
  (system/English/Português/Español/Français/Deutsch/Italiano/Українська/Русский/简体中文/日本語/한국어/العربية/हिन्दी)
  — the interface is translated to English, Brazilian Portuguese, Latin
  American Spanish, French, German, Italian, Ukrainian, Russian,
  Simplified Chinese, Japanese, Korean, Arabic or Hindi; the manual link in Help
  opens the Brazilian Portuguese manual for pt-BR and the English manual
  otherwise. The same language dropdown is the first item of the global
  editor options bar. The application layout stays strictly left-to-right
  in every language: Arabic labels and texts use right-to-left text
  direction only, without mirroring the interface.
* UI zoom (50..500, default ``100``): scales the whole interface through CSS
  ``zoom`` (the value divided by 100, so ``120`` sets ``zoom: 1.2``). The
  layout stays full-viewport at every zoom level like browser zoom (the
  status bar stays on the bottom edge and the layers panel on the right
  edge), and the canvas plus its brush previews and overlays remain
  aligned with the pointer and fill the central host. Matrix and layers
  auto-scroll keeps the active cell and row clear of sticky headers and
  scrollbars at every zoom. It is persisted in the browser and mirrored
  in the global editor options bar next to the Tool options button and
  the language dropdown.

Each storage row's reset arrow resets **only that row's value** back to
its default (texture format, lossy quality, PNG compression, JXL effort,
AVIF speed, each WebP setting, or brush-tip JXL quality independently);
the other storage rows keep their values.

**Reset defaults** restores the checkerboard, canvas background, pixel
grid, rotation step, minimum zoom, toast time, onion skin, language,
interface zoom, texture format/lossless-quality/JXL effort/AVIF speed/WebP
method/effort/near-lossless/brush-tip quality, import cleanup and
history rows; the fit threshold, empty-cell, playback-lock, pack,
black-switch, expand-step, max-brush-size, duration/FPS, PNG
compression and project-file/text/vector/lighting rows keep their
values.
