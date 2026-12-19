Text
====

The **text** tool (fill drawer/flyout; no letter shortcut) drops an
editable rich-text content onto the active cell. Clicking an empty cell
creates a document with default content; clicking a cell that already
holds text reopens its editor. The editor dialog can also be opened from
the cell context menu (**Edit text**) for existing text contents.

Editor
------

The dialog opens just above the text it edits (so the live preview stays
visible) and can be dragged from any free area. The title row has
**Edit** and **HTML** tabs: the HTML tab shows the read-only source of
the WYSIWYG pane and refreshes on every edit; right-clicking the source
copies it to the clipboard with a toast.

The toolbar offers **bold**, *italic*, underline, a system font family
selector, a numeric font size with a **Set** button, and a custom color
picker. The size field commits to the selected text on ``Enter``, on the
Set button, or when it loses focus without losing the selection. The
editable area is a ``contenteditable`` pane; pasted content is
sanitized to the supported formatting subset. ``OK`` commits the
creation or edit (one undo entry), while ``Cancel``/``Esc`` restores the
previous state and discards an unsaved creation.

Text cells render through a cached 2x raster used by canvas rendering,
transforms, preview, export and thumbnails. Pixel paint tools (brush,
bucket, line, curve, shapes, retouch, selections, etc.) refuse text
cells with a toast explaining that the text must be rasterized first.
**Rasterize text** in the cell context menu bakes the laid-out glyphs
into a plain paintable texture (one undo entry), after which paint tools
work normally.

Storage
-------

Text contents persist in projects in **Embedded** (inline in the project
data file, the default), **HTML files** (one raw ``texts/<id>.html`` per
text) or **Compacted HTML files** (single-file ``texts/<id>.zip``
containing the matching ``.html``) storage modes, configurable in
**Edit > Settings**. Loading selects ``.html`` or ``.zip`` by the stored
reference extension; switching modes and saving removes stale files.
Corrupt archives abort project open with a clear error and leave the
current project untouched. In the :doc:`content_manager` texts appear under the
Texts tab with character count; they can be renamed, duplicated or
deleted (dissociating contents that referenced them).
