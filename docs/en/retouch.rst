Retouch tools
==============

The retouch drawer paints corrections straight onto the active cell:
every stroke shares one dab size, paints with left-drag, commits a
single undoable history entry, and ``Esc`` cancels the stroke
restoring the snapshot. Retouch reads clip at texture edges
(no wrap-around) and honors per-channel locks.

* **Shading** (``S``): paint to lighten, darken or shift the hue by
  the configured amount. Strokes use the shared spaced-dab engine;
  with the Accumulate option on (default) overlapping dabs compound,
  off repaints once from the stroke-start snapshot.
* **Blur** (``I``): paint to blur or sharpen, fully
  transparency-aware.
* **Clone** (``A``): ``Alt``-click sets the source (an on-canvas
  marker shows it), then paint stamps the source pixels aligned under
  the dab. The stamp samples the pre-stroke pixels, so strokes never
  smear themselves.
* **Recolor** (``Q``): repaints similar colors within a tolerance
  toward the paint hue.
* **Jumble** (no shortcut): randomly displaces pixels under the dab.
