Getting started
===============

Requirements
------------

* A Chromium-based browser (Chrome, Edge, Opera, Brave). Folder projects
  use the File System Access API, which needs Chromium. Opening and
  saving inside browser storage works everywhere the app loads.
* A GPU with WebGL2. The app refuses to start without it and shows an
  explicit message instead of a broken canvas.

Installing the app
------------------

* The app is installable as a PWA: in Chrome/Edge, open the page and
  use Install (address-bar icon or the browser menu) to get a
  standalone window with its own icon; on phones, "Add to Home
  screen" does the same. The service worker precaches the app shell
  and the bundled codecs, so an installed copy keeps opening offline.
  Service-worker updates apply automatically on the next launch. The
  service worker's navigation fallback covers only the app shell: pages
  under ``manual/`` (both locales) are always served from the network, so
  Help > Manual and its internal links open normally while the app is
  controlled or installed. On
  deployed builds the desktop shell also polls the deployed page about
  every 10 seconds and shows an **Update available — click to reload**
  banner when a newer deployment is detected; clicking reloads with a
  cache-busting query. The check is skipped on localhost and on builds
  with an unknown commit; the mobile shell has no banner.
* The standalone zip bundle extracts to one ``GnumarusPaintingAndAnimationApp``
  folder that can be served by any static web server. Its ``serve.sh``
  script (Linux/macOS) uses ``python3 -m http.server 8000`` when Python 3
  is available, otherwise ``php -S localhost:8000 -t ./``, and exits
  with an error when neither is found; ``serve.ps1`` (Windows PowerShell)
  tries Python or PHP in PATH and falls back to a pure PowerShell
  ``HttpListener`` server with MIME types. The ``PORT`` environment
  variable changes the port (default 8000).

Mobile interface
----------------

* On phones (tablets keep the desktop interface), the app boots a
  touch-optimized shell: full-screen canvas and a single bottom bar
  (scrollable tools — brush, eraser, undo, redo, color/size sheet,
  bucket, eyedropper, layers, frames — plus a fixed menu button
  holding Open, Save, Settings and the Desktop version switch, and a
  ▶/■ transport button). Layers/Frames open a
  slim horizontal strip above the bar (one chip per layer/frame, tap
  selects, + adds; long-press a layer chip to show/hide or delete it,
  long-press a frame chip to delete it, with the last layer/frame delete
  disabled). A Settings entry in the hamburger menu opens the project
  settings (default frame duration, the linked frames-per-second field
  and the background settings; pixel-grid settings stay desktop-only).
* One finger paints; two fingers pinch-zoom and pan, and a two-finger
  twist rotates the canvas. Native browser double-tap and pinch zoom are
  blocked over the mobile shell and its toolbar (the canvas keeps its own
  two-finger gestures). Layers, frames, playback and project
  settings all work; the mobile menu contains only Open, Save, Settings
  and the Desktop version switch — there is no New Project, Save As,
  import/export, content manager, action palette or tool-options window,
  and named-animation management and the other desktop panels stay
  desktop-only for now.
* On desktop, **Help > Mobile version** switches the interface to
  mobile; in the mobile hamburger menu, **Desktop version** switches
  back (or run the ``switch-to-desktop`` action). The choice is
  remembered; switching never reloads the page and never loses work. The
  mobile boot project already matches the screen size (viewport pixels
  times devicePixelRatio, long side capped at 4096 px).

Your first painting
-------------------

1. Open the app. A default project is already there, ready to paint.
2. Pick the **Brush** (``B``) and a foreground color in the paint wells.
3. Drag on the canvas. ``Ctrl+Z`` undoes, ``Ctrl+Y`` redoes.
4. **File > Save Project** (``Ctrl+S``) writes the project back to its
   folder. The first save asks for a directory; both the first save and
   later re-saves show a **Project saved (0.4 secs)**-style toast with
   the write time in seconds to one decimal. Once the project is tied
   to a folder, the browser tab title is
   ``<folder name> - Gnumaru's Painting and Animation App`` (only the
   folder's basename, never the full path); opening a project from a
   folder and Save As set the prefix to that folder's name too, while a
   fresh/untitled project or an imported file keeps the plain app title.

Projects
--------

* **File > New Project** creates a blank project (width, height,
  storage presets for textures, and a linked FPS / frame-time pair —
  12 fps with the default preset — that seeds the new animation's
  default frame duration). The dialog's
  Save settings as preset button stores the current settings under a
  unique name; user presets sort alphabetically after the built-ins
  and carry a ``*`` prefix in the dropdown. Each preset also carries a
  default brush preset and canvas background applied when the project
  is created: ``pixel*`` presets select Pixel Hard (Pressure = Size)
  with an image-space checkerboard, ``digital painting*`` presets select
  Soft Round with a white solid background, and ``notes*``/``sketches*``
  presets select Soft Round with the Paper B texture background; other
  names use Soft Round with the default image-space checkerboard.
  Creating a new project always returns the active tool to the brush.
* **File > Open Project** reads a project folder back (``project.gpa``
  — or a plain ``project.json`` — plus one texture per entry of the
  shared texture pool under ``textures/``, with sibling ``texts/``,
  ``svgs/`` and ``3dmodels/`` content folders and a ``history/`` folder
  when undo history was saved with the project). Dropping a project
  folder onto the app opens it too (Chromium only): folders without
  ``project.json`` or ``project.gpa`` are refused with a toast, and
  write permission is requested once via a probe file that is deleted
  right away. While a project loads — File > Open, embedded project
  opens/uploads and dropped project folders — a centered overlay with a
  spinner and "Opening directory..." covers the canvas and disappears
  once the load finishes or fails. Dropping a raster image file shows the
  same centered overlay immediately with the "Importing..." label while
  the image is read and decoded, before the image-drop options dialog
  opens (or the load fails).
* **File > Upload Project**, **Open embedded project**, **Save embedded
  project** and **Save embedded project as** appear in the File menu
  only when the File System Access API is unavailable (Firefox, Safari
  and similar); on desktop Chromium the upload action is still available
  as the ``upload-project`` run action in the ``Ctrl+K`` palette. Upload
  imports a packaged ``.gpp`` file into browser storage; **Open embedded
  project** shows a list of projects stored in OPFS to open, **Save
  embedded project** overwrites the current embedded project (or asks
  for a name if none yet), and **Save embedded project as** asks for a
  unique name of 1..64 characters without slashes and refuses duplicates.
  There is no embedded-project delete dialog. **File > Export project >
  Export full project** saves the current project as a ``.gpp`` package
  for backup or moving between machines, on every project backend.
* The header shows the app name plus a modified marker while there are
  unsaved changes; the project name is shown in the status bar on
  desktop.

Where things are
----------------

* Top: the menu bar (**File**, **Edit**, **View**, **Tools**, **Filters**,
  **Help**), the general editor options bar (language, Tool options, wrap,
  symmetry, 3D Lighting, grayscale preview, pressure sensitivity and
  Background) and, below it, the tool options bar for the active tool.
* Left: the tool drawer bar (paint, retouch, fill, view, shape, model,
  selection, destructive and transform drawers) and the color wells plus
  preview button.
* Right: layers panel.
* Bottom: the animation matrix above the status bar; the status bar
  reports tool, color, cursor pixel, canvas/layer/frame sizes, zoom,
  rotation, flips, project name and the transient status message.
* In the desktop shell, ``Ctrl+K`` (``Cmd+K`` on macOS) opens the action
  palette: every registered action — menu items, tools, filters and the
  layer/frame/context operations — is invokable by its visible name (the
  internal ids such as ``tool-brush`` are not searched). The palette does
  not open while a modal dialog or live adjust window is focused, and
  the shortcut is ignored while typing in a text field or within the
  color picker unless the palette is already open. Up/Down arrows move
  the selection. See :doc:`interface`.
