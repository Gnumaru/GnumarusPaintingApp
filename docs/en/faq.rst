FAQ and troubleshooting
=========================

The canvas is black / the app shows a WebGL2 message
----------------------------------------------------

The GPU or browser refused a WebGL2 context. Use a Chromium browser
with hardware acceleration enabled; remote-desktop and some virtual
machines need their 3D driver turned on.

Saving asks for a folder every time
-----------------------------------

Non-Chromium browsers cannot retain folder permission: use **Save
embedded project** / **Save embedded project as** into browser storage,
or switch to Chromium for real folder projects.

The Pixel Dither brush paints solid with a mouse
------------------------------------------------

Mice always read full pressure, so the Bayer pattern fills. Lower
**Flow** (visible for every tip): it thins the dither exactly like
light pen pressure.

The action palette lists tools and filters too
----------------------------------------------

Yes — the desktop ``Ctrl+K`` palette lists every tool and filter by its
visible name (for example “Brush” or “Gaussian Blur”; internal ids such
as ``tool-brush`` are not searched), including floating-selection-gated
actions (which report why they are blocked). The palette also lists the
layer/frame/context operations that have no other button and supports
Up/Down arrow selection.

An import failed
----------------

Corrupt, passworded or unsupported files abort before touching the
project; the status bar names the reason. For **full-project imports**
(Aseprite/PSD/XCF/Kra), try the import cleanup setting
(none/fit/crop/crop+fit) for odd-sized textures; native project opens
never clean textures.

Where are my files?
-------------------

Folder projects store ``project.gpa`` by default (zipped JSON; or a
plain ``project.json`` when that project-file mode is selected) plus
content folders such as ``textures/``, ``texts/``, ``svgs/``,
``3dmodels/`` and optional ``history/``; tilemaps, regions, animation
tags and inline content pools live inside the project data file.
Embedded projects live in browser storage (one OPFS directory per
project); **File > Export project > Export full project** downloads a
``.gpp`` package to move them between machines — re-importable through
**Upload project** in the File menu where the File System Access API is
unavailable, or via the ``upload-project`` action palette entry on
desktop Chromium.
