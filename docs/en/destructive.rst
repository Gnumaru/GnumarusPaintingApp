Destructive selection and crop tools
====================================

The destructive drawer holds four tools: the **destructive selection
transform** (``V``) and its **3D trackball variant** (``U``) bake
floating-selection moves into the home cell (see :doc:`selections`),
showing the complete resize/rotate/skew/flip/center handle set for any
floating mask shape, plus two cell-cropping tools. Cropping tools
refuse empty cells, commit a single undo entry and never touch
other cells.

* **Crop** (no shortcut): drag a box over the active cell texture to
  crop it; releasing commits. The options bar shows only a hint.
* **Grow or Crop** (no shortcut): drag a box to crop or grow the
  current cell texture, drag its borders to adjust, ``Enter`` commits
  and ``Esc`` clears the box.
