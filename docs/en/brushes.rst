Brushes and presets
====================

Using presets
-------------

The preset select in the tool options bar applies a full brush setup at
once (22 built-ins: Pixel Hard, Pixel Hard (Pressure = Size), Pixel Spray, Pixel Spray (Pressure = Size), Pixel Dither, Palette
Shade, Soft Round, Chalk, Ink, Airbrush, Smudge, hard/soft Erasers,
Glaze, Dry Brush, Charcoal, Blender, Spray, Chisel Marker, Velocity
Ink, Tilt Brush, Pencil). Tweak anything afterwards freely.

Each preset remembers its own parameters: every brush-bar setting
(size/min, shape/angle, tip/hardness/spacing/flow, pressure response and
curves, spray/dither/color/shade modes, dynamics, dual tuning, blend,
accumulate, symmetry, wrap, anti-aliasing, pixel perfect, brush source
and selection mode, stabilizer mode/rope length/follow strength) is
stored per preset. Switching presets (dropdown, ``Z`` toggle, or
changing tools) saves the outgoing preset's live values and restores the
target preset's remembered values; a preset that was never adjusted uses
its built-in/custom definition. The per-preset snapshots are saved in
``project.json`` under ``toolOptions.brushPresetStates``, so reopening
the project restores every preset's tweaked parameters; new projects
start with clean preset defaults. Imported image/dual tip bitmaps
remain session-global resources; the built-in **Pencil** preset instead
stores texture ids that reload bundled brush-tip assets (the textures
ship with the app, never in project folders or preset JSON).

The **Airbrush** preset is tuned for a smooth soft wash band rather
than visible dabs: full-soft tip (hardness 0), dense 10% dab spacing,
25% flow as a per-stroke ceiling (Accumulate off, so overlapping dabs
inside one stroke do not darken), pen pressure mapped to opacity, and
120 timed dabs/s (the rate field accepts up to 240 dabs/s). Turn
Accumulate back on for deliberate buildup while scrubbing or holding.

The default **Soft Round** preset is also a dense wash brush: 50%
hardness (narrow halo at big sizes), 10% dab spacing, 100% flow, pen
pressure mapped to opacity, and Accumulate off so overlapping dabs
inside one stroke stay at the pressure tone instead of building dark
blobs. Enable Accumulate for deliberate buildup.

Pressing ``Z`` toggles between the current brush preset and the previous
one: every preset switch stores the outgoing preset as the previous, and
each toggle swaps them. The same command is available in the Run action
dialog as **Toggle last brush preset**. Fresh projects start without a
previous preset; choosing a preset releases focus from the preset dropdown
so shortcuts work immediately, and ``Z`` also works while a dropdown or
other non-text control is focused.

The **Pencil** preset paints a graphite-like 4 px line with fixed
size/min size 4 and pen pressure mapped to opacity (soft alpha curve,
linear size curve). It uses the bundled 128x128 `PencilTextureA128q100.jxl`
as its main image tip and `CircleMask128.jxl` as its circular dual mask
at 100% strength and 100% scale. Its other parameters follow the pencil
presets from Krita's default brush library: 20% dab spacing (Krita
Pencil-1/2/4/6), 40% flow (Krita Pencil-1 Hard), a concave pressure
opacity response (soft curve approximating Krita's opacity pressure
curve), 9% scatter on both axes (Krita Pencil-1/2 scatter), tip rotation
following the stroke direction, and accumulating dabs so repeated passes
build graphite tone. The pencil grain comes from the bundled texture
rather than procedural paper grain.

The **Eraser Soft** preset is a full-soft Gaussian-like eraser with 10%
dab spacing, 100% flow, Accumulate off and pen pressure mapped to both
size and opacity (soft size curve, linear opacity). A full-pressure
(mouse) dab erases completely with a smooth radial falloff, while a
single low-pressure pen stroke erases proportionally. Inside one stroke,
overlapping dabs fill the gaps between spaced dabs up to the stroke's
pressure ceiling without exceeding it, so the stroke is continuous with
no visible dabs and a self-crossing stays at the same tone instead of
building up or forming a crosshatch pattern.

Reset button
------------

The **Reset** button sits immediately left of the preset select, both
in the options bar and in the color-picker side panel. It re-applies
the selected preset defaults and discards that preset's remembered
tweaks (switching away and back keeps the defaults) — the way back
after experimenting.

Preset manager
--------------

**Presets** opens the manager dialog: pick a preset to apply, name the
current settings and **Save** them as a custom preset (customs persist
in localStorage; saving under an existing custom name silently
replaces it), **Delete** customs (deleting the active preset restores the
Soft Round defaults and selects it), **Export** any preset as JSON or
**Import** a preset file (importing applies it immediately).

Selection brush
---------------

**Edit > Create brush from selection** (needs a floating selection)
captures it as a paintable brush and switches the brush to it:

* **Stamp**: the whole capture is stamped per dab (the tip preview
  outlines its bounding box).
* **Origin**: the capture paints as a wrapping pattern anchored at the
  copy point — it replays the selection in place.
* **Destination**: the pattern anchors at the stroke start instead.

The current geometric tip (shape/size/angle) acts as the pattern mask,
so a line tip paints calligraphy with the texture. Locks, blend modes
and wrap apply as usual.

Dual tips and tip import
------------------------

A second image mask can multiply the primary dab (black blocks, white
passes) with its own strength/size; **Clear** removes it. **Import**
loads an image as the tip: any image format the browser can decode
(``createImageBitmap``, e.g. PNG, JPEG, WebP, GIF, BMP) works and invalid
picks fail, with auto-fit threshold, a 128 px cap and an archive as
lossy JXL under OPFS ``brushes/``. Right after choosing an image, a
**How to interpret transparency** dialog opens with three choices:

* **Alpha only**: coverage comes only from the alpha channel, so opaque
  or no-alpha images become a full solid rectangle.
* **Black is transparent**: ignores alpha and turns lighter pixels into
  coverage (white paints fully, black is transparent).
* **White is transparent**: ignores alpha and turns darker pixels into
  coverage (black paints fully, white is transparent).

The default selection is guessed from the image: images with any real
transparency (alpha below 255) default to **Alpha only**; opaque images
default to the luminance direction suggested by their border/content
(for example a white shape on black defaults to **Black is transparent**,
a dark shape on white to **White is transparent**, and a uniform dark or
black image to a solid stamp). The choice applies to the import only;
fully transparent results are rejected with the no-pixels error. After
confirming, the brush size is automatically set to the largest dimension
of the chosen image (clamped to the brush size ceiling). Image tips stamp
their mask across the full square brush footprint (the image defines the
edges; no circular soft falloff or brush-shape mask is applied, and the
Tip softness slider is hidden for image tips). There is
no tip library UI: re-import the file to use it again.

Color picker and palettes
-------------------------

The custom picker edits the foreground color (the background well
opens the same picker for the second color; ``X`` swaps). Models:
HSL (default), OKHSL, HSV, OKHSV, ARD, HWB, YPbPr, LAB, OKLAB, LCH,
OKLCH, RGB and CMYK (LCH and OKLCH are the polar forms of our LAB and
OKLAB; YPbPr is full-range BT.601; HWB follows the CSS ``hwb()``
semantics, normalizing to gray when whiteness + blackness reach 100%)
— every axis
shows its own gradient bar plus an editable numeric input, with an
alpha axis on every model and a Hex field. Above the Model dropdown,
the Sampler dropdown switches the top sampler between ``HSV triangle +
hue wheel`` (default), ``RGB circle + value bar`` (hue as angle,
saturation as radius, vertical value bar on the right), ``RYB circle +
value bar`` (same disc and value bar, but the RYB wheel places red at
the top, orange upper right, yellow at the lower right where RGB shows
green, green at the bottom and blue lower left; red→yellow is expanded
and yellow→blue compressed, while the blue→red arc keeps the same
progression as RGB and the gradient closes seamlessly at red),
``HSV square + hue bar`` (white top-left, pure hue top-right, black at
both bottom corners, vertical hue bar on the right), ``HSL rectangle +
saturation bar`` (all hues across, white top row, black bottom row,
pure hues at 50% lightness in the middle, plus a separate vertical
saturation bar on the right), and ``HSV rectangle + value bar`` (all
hues horizontally, saturated top row, uniform white/gray/black bottom
row depending on value, and a separate vertical value bar on the
right). Between the Sampler and Model dropdowns, a Harmony dropdown
offers Off (default, hides the harmony swatches), Complementary,
Analogous, Triadic, Split complementary, Tetradic, Square and
Monochromatic. Schemes other than Off show a row of color squares
directly above the Sampler dropdown containing the current color and
the derived harmony colors; clicking a square applies it, the row
follows the current color live and alpha is preserved. On the RGB
circle, RYB circle, HSL rectangle and HSV rectangle samplers, the
derived harmony colors are also shown as small non-interactive diamond
markers over the sampler, distinct from the circular current-color
marker and ignored by pointer input; the triangle and HSV square
samplers show no harmony markers. The picker keeps an unquantized
floating-point working color and rounds only the output/hex color, so
moving a Value slider keeps hue and saturation stable on
non-max-saturation colors; at minimum Value the output is black while
the tracked hue and saturation stay fixed and restore when Value rises.
When "Switch out of black in color picker" is on
(default), switching models on black jumps to a vivid color instead of
staying black. Separately, "Switch out of black when opening color
picker" (off by default) makes opening the picker on pure black jump to
a vivid color (maximum saturation/value in HSV) instead of keeping
black; when off, opening the picker never changes the current color.

Saved swatches (up to 64: `` +`` adds the current color, ``×``
removes) and recent colors (up to 10, one entry per finished gesture)
persist in the browser; click applies. An arrow opens the image
palette side panel: the 120-color reference in sheet order by
default, hue (HSL)/saturation (OKHSL)/brightness (RGB sum)/lightness (Rec. 709) sorting both ways,
manual drag-and-drop order (a custom sort the brush shading follows
live), and raster import (same supported raster formats as image
import; alpha dropped, median-cut reduction past 256 colors). The
popup has an X button immediately left of the palette arrow and only
closes when the user clicks that X or presses ``Esc``; painting and
clicking elsewhere leave it open. The popup can be dragged by its title
header or by any free area outside its controls (buttons, fields,
sliders, samplers, swatch grids and side panels keep their own pointer
behavior), so it can be moved without re-opening it at another canvas
position; it stays within the viewport while dragged. Its title is
centered in the popup header in every panel state, and the popup grows
to fit its content (swatches, recents, side panels) up to the available
viewport height, only showing an internal vertical scrollbar when the
content is taller than the viewport.
