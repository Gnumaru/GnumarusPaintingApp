Retouch tools
==============

The retouch drawer paints corrections straight onto the active cell:
shading, blur, clone, recolor and jumble use the active brush engine
(preset, size, tip, spacing, pressure and stabilizer, subject to each
tool's notes below). Every stroke paints with left-drag and commits a
single undoable history entry; ordinary retouch strokes finish on
pointer release (``Esc`` only cancels gesture tools such as selections,
shapes, crop/grow, panel, regions, assistants and tile brush). All five
respect wrap/symmetry/selection like the brush on plain layers (on
atlas cells there is no wrap and no paper grain, the selection-brush
source is blocked, and Blur/Clone/Recolor/Jumble always paint direct
with cross-tile sampling while Shading keeps the union mask for soft
tips — see :doc:`atlas`). All honor per-channel locks.

* **Shading** (``S``): paint to lighten toward warm white (hue drifts to
  OKHSL yellow 109.8°), darken toward cool black (hue drifts to OKHSL
  blue 264.1°) or shift the hue by the configured amount. Color
  transitions happen in OKHSL. Lighten and darken change OKHSL lightness
  additively by the amount (clamped to 0..100%): pure yellow has an
  OKHSL lightness of about 96.3%, so a normal 20% lighten step lands
  directly on white instead of creeping through near-white yellows,
  while pure blue (about 36.7%) darkens by the same 20 percentage
  points. Saturation interpolates toward full and achromatic bases jump
  straight to the lighten/darken target hue so grays read warm or cool
  immediately; hue mode preserves OKHSL lightness and interpolates hue
  and saturation toward the paint color. The options bar sets the shade
  mode, the hue path (Shortest, the default, or Longest arc toward the
  target hue in OKHSL degrees) and the amount (default 0.2). Each pixel
  remembers which way around the hue circle it started travelling, so
  successive shading strokes and soft feathered dabs keep that direction
  even after passing the opposite hue. That per-pixel direction is
  ephemeral and is stored as a packed 1-bit buffer that is either
  entirely absent or completely precomputed with a defined direction for
  every pixel: the whole buffer for the active texture (or atlas tile)
  is filled in one pass from each pixel's OKHSL hue the first time a
  shading stroke needs it, which can add a one-time pause when starting
  after a reset but keeps the strokes themselves fast. Fully transparent
  pixels are skipped (they stay untouched). OKHSL conversion uses
  precomputed hue tables, byte LUTs and memoized conversions so opaque
  strokes stay fast too. The buffer resets on tool,
  shading mode or hue-path changes, layer or frame changes, undo or
  redo, and any edit outside shading. Shading paints with the full brush
  engine (preset, size, tip incl. soft, spacing, pressure, stabilizer;
  blend ignored, selection-brush captures fall back to the tip). With
  the Accumulate option on (default) overlapping dabs compound, off
  repaints once from the stroke-start snapshot.
* **Blur** (``I``): paint to blur or sharpen, fully
  transparency-aware; the options bar selects the blur/sharpen mode.
  Blur paints with the full brush engine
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
* **Recolor** (``Q``): repaints pixels within the configured per-channel
  tolerance (0..255, default 77) of the paint color toward the paint hue
  and saturation, keeping the pixel's lightness. The Color model option
  picks HSL (default, keeping HSL lightness) or OKHSL (perceptual,
  keeping OKHSL lightness); soft tips blend the recolored target over
  the original RGB by coverage/pressure. Recolor paints with the full
  brush engine (preset, size, tip incl. soft, spacing, pressure,
  stabilizer; blend and accumulate ignored, selection-brush captures
  fall back to the tip) and only touches pixels whose R, G and B
  channels are each within the tolerance byte difference of the paint
  color, so it never smears.
* **Jumble** (no shortcut): randomly displaces pixels under the dab.
  Jumble paints with the full brush engine (preset, size, tip incl. soft,
  spacing, pressure, stabilizer; blend and accumulate ignored,
  selection-brush captures fall back to the tip) and shuffles the live
  pixels in place.
