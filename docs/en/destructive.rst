Destructive crop tools
=======================

The destructive drawer also holds two cell-cropping tools (the
destructive selection transform is documented under :doc:`selections`).
Both refuse empty cells, commit a single undo entry and never touch
other cells.

* **Crop** (no shortcut): drag a box over the active cell texture to
  crop it; releasing commits. The options bar shows only a hint.
* **Grow or Crop** (no shortcut): drag a box to crop or grow the
  current cell texture, drag its borders to adjust, ``Enter`` commits
  and ``Esc`` clears the box.
