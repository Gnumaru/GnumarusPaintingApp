Painting tools
==============

Brush (B)
----------

The pixel brush. Size is a min–max range: pen pressure interpolates
between them through the size curve; without pressure response the
maximum always paints. The Size and Min size fields display values with
one decimal place. Tips: ``square``, ``circle`` (disk test) or
``line`` (an Aseprite-style straight dab rotated by the brush angle,
always aliased — aimed at mouse users). Circles ignore the brush angle
(``-180..180``). Two checkboxes tune the tip: **anti-aliasing** (off
paints integer-rounded dabs) and **pixel perfect** (snaps the size
range to 1; only 1 px tips without anti-aliasing and wrap-off paint
exactly one pixel per step).

Pressure, tilt and speed
------------------------

Pressure response modes: ``none``, ``size``, ``opacity``,
``size+opacity`` (mice always read full pressure). Size and alpha curves
(``linear``/``soft``/``firm``) reshape the tablet signal; tilt
broadening and speed fade (fast strokes lose flow) modulate the dab on
top. On non-accumulating soft/image strokes, pressure-to-opacity is
baked into each dab's mask coverage, so revisiting painted pixels or the
light pen-up tail never overwrites earlier coverage with a rectangular
tone block. Eraser wash strokes use saturating mask accumulation: repeated
dabs fill gaps up to the pressure ceiling without exceeding it, keeping
strokes continuous and self-crossings flat without exceeding the ceiling. A pen that already reported real pressure
ignores subsequent zero/out-of-range readings until the stroke ends
(typically the pen-up tail), preventing a spurious opaque dab when
lifting the pen; pens and touches that always report zero still paint at
full pressure. The stabilizer (``none``/``rope`` with leash length/``follow``
with chase strength) smooths the stroke with a paint-focus dot.

Pixel dynamics
--------------

* **Pixel spray**: keeps a deterministic fraction of pixels (for
  soft/image tips the dab is dropped whole instead).
* **Dither** (Bayer 4x4): a pixel paints only when its matrix threshold
  beats the effective alpha. With a pen, press lightly for sparse
  patterns; with a mouse, lower **Flow** — flow is shown for every tip
  and thins the pattern exactly like pressure would. Painted pixels
  always keep full opacity: only the pattern density varies.
* **Palette shade**: steps each painted pixel through the shading
  palette instead of laying flat color.

Soft and image tips
-------------------

**Soft round** adds hardness falloff (only the Soft Round tip uses the
Tip softness slider): hardness 0 (full soft) uses a
normalized Gaussian-like bell that fades across the whole radius at any
size, while medium/high hardnesses keep the capped halo calibration for
big brushes (a narrow edge at size 200) and sizes up to 48 stay exactly
as before; **image** tips stamp an
imported mask as a tintable alpha across the full square brush footprint
(the mask itself defines the edges, without circular soft falloff). After choosing the image, a modal
asks how to interpret transparency: **Alpha only** (alpha channel; no
alpha becomes a solid rectangle), **Black is transparent** (luminance),
or **White is transparent** (inverted luminance); the default is guessed
from the image content and the chosen mode ignores the other channel.
Confirming an imported tip also sets the brush size to the largest
dimension of the chosen image. Tips are auto-trimmed and archived as
lossy JXL under OPFS ``brushes/``). The default **Soft Round** preset
uses 10% spacing, 100% flow, pressure-to-opacity and Accumulate off
(wash), so large pressure-sensitive strokes stay homogeneous instead of
building visible dabs; enable Accumulate for deliberate buildup. On top
of any tip: dab spacing with
fractional carry, per-dab flow, anchored paper grain (scale/strength),
deterministic fuzzy jitter, tip rotation (none, following the stroke,
or a fixed angle), timed airbrush, and pickup smudge/mixer (rate +
wetness). The **Airbrush** preset is a full-soft wash brush: 10% dab
spacing, 25% flow as a per-stroke ceiling without same-stroke overlap
accumulation, pen pressure mapped to opacity, and 120 timed dabs/s
(the rate field accepts up to 240 dabs/s; the timer ticks every 16 ms).

Tip dynamics
------------

Every preset also stores per-dab dynamics, all defaulting to off so
older presets paint exactly like before. The brush, line, curve and
shape bars edit them — same rows in the picker side panel and the
floating tool-options window (values in % unless noted; Reset
re-applies the preset definition and clears that preset's remembered
tweaks):

* **Scatter** (0..4 diameters) offsets each dab from the trajectory —
  perpendicular to the stroke by default, filling a uniform disk with
  Both Axes on.
* **Count** (1..32, plus count jitter) stamps several dabs per spacing
  step, each with its own scatter/size/color draw.
* **Size jitter** scales each dab between full size and the minimum
  diameter; **angle** adds a fixed tip angle plus up to ±180° of
  jitter; **roundness** squashes soft/image footprints down to a 5%
  sliver (pixel tips keep their shape in v1).
* **Color dynamics** shifts hue (±180°, wrapped), saturation and
  brightness (±100%, clamped) per dab in HSL; eraser dabs never vary,
  and non-accumulating strokes fall back to dab-wise painting when the
  color varies (a union mask can only repaint one color).
* Roundness ignores pixel tips in v1, foreground/background mixing
  waits for a second engine color, and pixel-perfect plus
  palette-shading strokes skip the new dynamics. Every stream is
  hash-based, so undo + repaint replays the same dabs.

Blend, accumulate, symmetry, wrap
---------------------------------

Paint blend modes: normal, copy, eraser (``E`` toggles eraser,
remembering the previous mode; brush size and min size keep separate
remembered values for eraser and for every non-eraser blend mode, so
switching restores that side's last size range). **Accumulate** unifies overlapping
dabs; canvas symmetry (left-right/up-down/four-way, draggable axes
snapped to pixel boundaries or pixel centers) mirrors brush strokes;
wrap modes repeat the texture infinitely while painting.

Line, curve, shapes, bucket
---------------------------

**Line** (chained segments) and **curve** (four clicks per cubic Bézier
segment: start point, end point, start control point, end control point)
paint with the active brush preset — size, tip, textures, dynamics,
snap and symmetry all apply; the committed pressure comes from the
final click. Every line click paints the previous segment and arms the
next one; after a curve segment commits, a new segment automatically
starts at the previous end point. For lines, ``Enter`` ends the chain.
For curves, each ``Enter``/``Return`` press acts like a click with
defaults and advances the state machine one step: while awaiting the end
point it sets it to the current mouse position and moves on to the start
handle; while awaiting the start handle it sets it to the start point and
moves on to the end handle; while awaiting the end handle it sets it to
the end point, commits the segment and starts the next chained segment.
``Esc``
cancels/ends either chain (painted segments already committed their own
undo entries, so ending never discards paint). Holding ``Shift`` for the
next line click snaps the segment to 15-degree steps around the anchor
(the rubber band and the commit agree; once a line segment is armed,
``Shift`` means snap, not brush-size resize). For curves, ``Shift``
likewise snaps the pending end point around the start point and each
handle around its anchor (the first handle around the start point, the
second around the end point) to 15-degree steps, with the live preview
and the click commit agreeing; while a curve chain is active, ``Shift``
means snap, not brush-size resize. Their bars show the same brush options
as the brush tool (minus the stabilizer).
**Rectangle/ellipse/polygon** outlines paint with the active brush
preset too (same rows minus the stabilizer, plus a fill toggle;
filled shapes add the solid fill under the brush outline). While a
rectangle or ellipse is being dragged, the **status bar** shows its
pixel bounding box (``Rectangle: W x H px`` / ``Ellipse: W x H px``),
updating live with the drag and remaining visible after release while
that shape tool stays active. **Gradient**
shapes add a mode dropdown (linear/radial) and a dither toggle; the
**bucket** fill (blend option, plus Close gaps 0..16 to bridge
boundary gaps instead of leaking through them) completes the paint
drawer. The fill drawer also holds the **eyedropper** (see
:doc:`transforms`), the comic **panel** tool (see :doc:`panel`) and
the **text** tool (see :doc:`text`) — and the tile brush gets its own
section below.

Tile brush
-----------

The **tile brush** paints tilemap cells from any project texture as
the tileset: pick the tileset, set the tile size (1..1024), and open
the tile window to choose a cell. Click stamps one tile,
``Shift``-click draws a tile line with preview,
``Ctrl+Shift``-click fills a tile rectangle, and right-click erases.
Per-tile flip and 90° rotations apply (rotation needs square tiles).
Every stroke is a single undo entry.

Live feedback
-------------

The tip preview follows the mouse, raster shape previews match the
commit pixel-for-pixel, and ``Shift+Left-drag`` resizes the active tool
live for brush-engine paint/retouch/shape tools (exception: once a line
segment is armed or a curve chain is active, ``Shift`` snaps to
15-degree steps instead of resizing). ``Esc`` cancels/ends in-progress gestures — armed line/curve
chains, polygonal lasso/polygon paths, shape drags, crop, the
grow-or-crop box, panel holes/knife, regions, assistants, tile-brush
stroke/anchor and uncommitted model views. Ordinary brush, line, curve,
shape and retouch strokes commit on pointer release and are not
canceled by ``Esc``. Right-click on tools that do not consume it opens
the paint color picker; ``Ctrl`` +wheel resizes the brush.

Assistants
----------

**Assistants** (view drawer, ``◭``) are canvas-space guides that
brush-based tools (brush, line, curve, retouch, shapes) snap to: ruler (clamped segment, strokes stay trapped inside
the start/end tips), parallel-ruler (never snaps to
itself: the stroke start pins a temporary infinite ruler parallel to
the base, the stroke locks to that temporary with no distance cutoff,
and the temporary vanishes on release), vanishing-point (click to plant a 5-handle rig — center plus
middle/tip per arm with the arms drawn on top of the fan; the live
VP-to-cursor ray aims, stroking locks to VP-to-start on the same
infinite line, opposite side included; dragging a middle rotates its
arm around the center, dragging a tip levers the center to the arm
crossing, dragging the center re-extends both tips, grabbing an arm
moves the whole rig), ellipse (nearest point on the rotated curve), infinite-ruler
(infinite line with handle ticks, snaps past the segment ends),
concentric-ellipse (never snaps to
the base: the stroke start pins a temporary concentric ellipse of the
same shape, the stroke locks to that temporary with no distance cutoff,
and the temporary vanishes on release), spline (nearest
point on the Catmull-Rom curve through the four drag points),
perspective (8x8 perspective grid, nearest family through the stroke start; lines converge to the vanishing points, so the opposite corner grows under strong perspective; illegal concave quads draw the outer
triangle plus spokes instead and snap nowhere),
two-point (three clicks: two vanishing points plus center of vision; nearest of the two VP rays or the vertical through the stroke start, pinned for the whole stroke; ceiling/floor perspective grid),
perspective-ellipse (quad only; inscribed ellipse always touches each side,
plus diameters and perspective midlines; illegal concave quads draw the outer
triangle plus spokes instead and snap nowhere) and
fisheye-point (three clicks like ellipse; temporary shares the base
diameter, central strip first then neighbor strips). Drag on the canvas
to draw the selected guide (ellipse/fisheye/two-point guides use three clicks: two points plus a third completing the shape), drag a
handle to move it, drag the guide itself to move the whole assistant.
``Delete`` removes the selected assistant, ``Esc`` cancels the gesture
(including a half-built ellipse/two-point).
New guides are auto-named after their kind with a per-kind counter
(``Ruler 1``, ``Ruler 2``, ``Ellipse 1``, ...).
Guides ignore frames and layers — they stay visible on every frame and
always paint above everything — and never touch pixels or exports.
The tool options list every assistant with per-guide visibility, lock,
magnet and solo (★/☆) toggles plus a snap-distance number input
plus delete; the magnet checkbox enables snapping for the brush (nearest
guide within the snap distance wins — default 200 screen pixels,
configurable 0..1000, except direction-locked vanishing-point/parallel-ruler/concentric-ellipse/perspective/two-point/fisheye,
which lock to the stroke-start ray/temporary with no distance cutoff). Solo is
exclusive (setting it clears every other guide) and single-guide only:
with a solo guide, no other guide snaps — and with the solo guide's own
magnet off, nothing snaps, so long strokes never jump between guides.
