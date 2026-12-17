Adjustments
===========

Adjust colors
-------------

**Filters > Colors > Adjust Colors** (also the cell context menu and
the action palette as ``filter-adjust-colors``) opens the generic filter
window: a draggable floating window with brightness (-100..100),
contrast (-100..100) and posterize (0..255, 0 disables it) sliders plus
exact numeric fields, per-parameter reset arrows, live canvas preview,
and **Cancel**/**Apply**/**OK** (``Apply`` rebases without closing,
``OK`` commits one undo entry and closes, ``Cancel``/``Esc`` reverts to
the dialog-open or pre-last-Apply pixels). With a floating selection,
only its masked content is adjusted.

Brightness and contrast
-----------------------

**Edit > Adjust brightness/contrast** (also the action palette) opens
a floating window with two sliders plus exact numeric fields and a
live preview released on change, with ``OK`` (one undo entry),
``Apply`` (re-base and keep editing) and ``Cancel`` (revert).

Hue and saturation
------------------

**Edit > Adjust hue/saturation** works the same way for hue,
saturation, lightness and alpha, with HSL/OKHSL model and
additive/proportional mode dropdowns.

Invert
------

**Cell menu > Invert colors** (also the action palette) needs no dialog: RGB flips, alpha stays.
