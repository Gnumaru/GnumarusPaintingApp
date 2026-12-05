Retouch tools
==============

The retouch drawer paints corrections straight onto the active cell:
shading, blur, clone, recolor and jumble all use the brush size;
every stroke paints with left-drag, commits a single undoable history
entry, and ``Esc`` cancels the stroke restoring the snapshot. All five
respect wrap/symmetry/selection like the brush. All honor per-channel
locks.

* **Shading** (``S``): paint to lighten toward warm white (hue drifts to
  yellow 60), darken toward cool black (hue drifts to blue 240) or shift
  the hue by the configured amount. Shading paints with the full brush
  engine (preset, size, tip incl. soft, spacing, pressure, stabilizer;
  blend ignored, selection-brush captures fall back to the tip). With the
  Accumulate option on (default) overlapping dabs compound,
  off repaints once from the stroke-start snapshot.
* **Blur** (``I``): paint to blur or sharpen, fully
  transparency-aware. Blur paints with the full brush engine
  (preset, size, tip incl. soft, spacing, pressure, stabilizer;
  blend ignored, selection-brush captures fall back to the tip). With the
  Accumulate option on (default) overlapping dabs compound,
  off repaints once from the stroke-start snapshot.
* **Clone** (``A``): ``Alt``-click sets the source (an on-canvas
  marker shows it), then paint stamps the source pixels aligned under
  the dab. Clone paints with the full brush engine
  (preset, size, tip incl. soft, spacing, pressure, stabilizer;
  blend and accumulate ignored, selection-brush captures fall back to
  the tip) and always samples the stroke-start snapshot, so strokes
  never smear themselves.
* **Recolor** (``Q``): repaints similar colors within a tolerance
  toward the paint hue. Recolor paints with the full brush engine
  (preset, size, tip incl. soft, spacing, pressure, stabilizer;
  blend and accumulate ignored, selection-brush captures fall back to
  the tip) and only touches pixels inside the tolerance, so it never
  smears.
* **Jumble** (no shortcut): randomly displaces pixels under the dab.
  Jumble paints with the full brush engine (preset, size, tip incl. soft,
  spacing, pressure, stabilizer; blend and accumulate ignored,
  selection-brush captures fall back to the tip) and shuffles the live
  pixels in place.
