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
  When an update is staged, a banner offers a one-click reload;
  otherwise updates apply automatically on the next launch.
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
  selects, + adds, long-press a chip for hide/delete). A Settings entry in the hamburger
  menu opens the project settings (default frame duration, the linked
  frames-per-second field, plus the background settings).
* One finger paints; two fingers pinch-zoom and pan, and a two-finger
  twist rotates the canvas. Layers, frames, playback and project
  settings all work; export, named-animation management and the other
  desktop panels stay desktop-only for now.
* **Help > Mobile version** switches the desktop interface to mobile
  and back. The choice is remembered; switching never reloads the page
  and never loses work. The mobile boot project already matches the
  screen size (viewport pixels times devicePixelRatio, long side
  capped at 4096 px).

Your first painting
-------------------

1. Open the app. A default project is already there, ready to paint.
2. Pick the **Brush** (``B``) and a foreground color in the paint wells.
3. Drag on the canvas. ``Ctrl+Z`` undoes, ``Ctrl+Y`` redoes.
4. **File > Save Project** (``Ctrl+S``) writes the project back to its
   folder. The first save asks for a directory.

Projects
--------

* **File > New Project** creates a blank project (width, height,
  storage presets for textures, and a linked FPS / frame-time pair —
  12 fps with the default preset — that seeds the new animation's
  default frame duration). The dialog's
  Save settings as preset button stores the current settings under a
  unique name; user presets sort alphabetically after the built-ins
  and carry a ``*`` prefix in the dropdown.
* **File > Open Project** reads a project folder back (``project.gpa``
  — or a plain ``project.json`` — plus one texture per layer cell,
  with sibling ``texts/``, ``svgs/``, ``3dmodels/`` and ``history/``
  folders). Dropping a project folder onto the app
  opens it too (Chromium only): folders without ``project.json`` or
  ``project.gpa`` are refused with a toast, and write permission is
  requested once via a probe file that is deleted right away.
* **File > Upload Project** imports a packaged ``.gpp`` file into
  browser storage; embedded projects can also be opened and saved from
  the same menu.
* The title bar shows the project name plus a dirty marker while there
  are unsaved changes.

Where things are
----------------

* Top: the menu bar (**File**, **Edit**, **View**, **Tools**, **Filters**,
  **Help**) and, right below it, the tool options bar for the active
  tool.
* Left: the tool drawer bar (paint, retouch, fill, view, shape, selection,
  destructive, transform and 3D drawers) and the color wells.
* Right: layers panel and, at the bottom, the animation matrix.
* Bottom: the status bar (tool, color, cursor pixel, canvas and layer
  sizes, zoom, rotation, flips, project name).

Press ``Ctrl+K`` anywhere to open the action palette: every
registered action — menu items, tools, filters and the
layer/frame/context operations — is invokable by name. See
:doc:`interface`.
