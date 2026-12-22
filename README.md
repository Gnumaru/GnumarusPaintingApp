# Gnumaru's Painting and Animation App

**Digital painting, pixel art, frame-by-frame animation, and mixed 2D/3D scenes — right in your browser.**

**[▶ Try it now](https://gnumaru.github.io/GnumarusPaintingApp/)** · [Source code](https://github.com/Gnumaru/GnumarusPaintingApp)

No install. No account. No upload. Your artwork stays on your device.

Whether you are sketching a pixel-art sprite, painting an illustration, animating a loop, building a tileset or texture atlas for a game, laying out a comic page, or composing a 3D scene into a 2D illustration, you get a full studio in a browser tab — accelerated with WebGL2 and installable as an offline app.

## Why it stands out

- **Every medium in one layer × frame matrix.** Raster paint, editable rich text, imported SVG vectors, 3D models, tilemaps, texture atlases, and comic panels can live in the same project. Each cell in the layer × frame grid holds one piece of content; link or duplicate content across cells and transform every cell non-destructively in 2D or 3D.
- **Animation that reuses your art instead of duplicating it.** The timeline is the same grid you paint on. Name animations and tags with loop, ping-pong, and reverse; give frames individual durations; split a total duration evenly; preview with onion skinning. Because cells share content, you can reuse a drawing across frames and animations without making copies.
- **Real 3D inside your 2D canvas.** Import `.glb`, `.gltf`, `.obj`, `.stl`, `.ply`, `.fbx`, `.dae`, `.3mf`, `.amf`, and uncompressed `.blend` models, shaded flat or lit by the scene. Orbit, zoom, and pan with an undoable per-cell transform, or fly around freely with a saved camera pose.
- **Game-art and comic tools most paint apps leave out.** A tile brush paints tilemaps using any project texture as a tileset, with live preview, tile flips/rotations, and stroke/line/rectangle modes. Texture atlas cells paint seamlessly across tile boundaries and export as separate images plus a standalone interactive `atlas.html` viewer. A comic panel tool cuts polygonal holes, adds frames, and splits panels with a knife.
- **A brush engine that takes pixels and painting seriously.** Pixel-perfect 1px lines, anti-aliasing toggle, pixel spray, dither, and palette shading sit beside 21 presets, pressure curves, stabilizer, paper grain, scatter and jitter, timed airbrush, smudge/mixer, custom image tips, dual-tip masks, wrap-around painting, symmetry axes, and reusable brush presets shared as JSON. Capture any floating selection as a stamp or wrapping pattern brush.
- **Eleven snapping guides for confident lines.** Rulers, parallel ruler, infinite ruler, ellipses, concentric ellipse, spline, vanishing point, 8×8 perspective grid, two-point perspective, perspective ellipse, and fisheye point keep brush, line, curve, shape, and retouch strokes on track — with movable handles, per-guide snapping, visibility, and solo controls.
- **Studio-grade comfort in a tab.** Non-destructive 2D/3D transforms with per-drag undo, nested layers with masks, 27 blend modes and per-channel locks, lazy selections with floating transforms, feathering, and grow/shrink, selection-clipped painting, a custom color picker (HSV triangle plus HSL, OKHSL, HSV, OKHSV, ARD, RGB, and CMYK axes), swatches, recent colors, image palettes, an undo history you can jump through (and optionally save inside the project), an exact 1:1 final preview, loupe, canvas rotation/flip, and pixel grid.
- **Local-first, fast, and yours to keep.** Save projects straight into a folder on your computer with only changed textures rewritten, or keep projects in browser storage when folder access is unavailable. Install as a PWA for offline use, and move work in and out through `.gpp` project packages, layered project imports, spritesheets, animations, video, and atlas exports.

## Everything you'd expect is here too

- **Drawing tools:** brush, eraser blend, chained line, Bézier curve, rectangle, ellipse, polygon, linear/radial gradient, bucket fill with close-gaps, eyedropper, crop, grow/crop, shading, blur/sharpen, clone stamp, recolor, and jumble. Rectangle and ellipse drags show their live pixel bounding-box size in the status bar, and selections report their live bounding-box dimensions while being drawn or transformed.
- **Layers and selections:** nested layers, convertible layer masks, opacity, 27 blend modes, R/G/B/A channel locks, merge down, layer and cell resize/crop/fit; rectangular, elliptical, lasso, polygonal, and color selections, named regions, add/subtract/intersect modes, floating selection transforms with feather/grow/shrink, 3D tilt and arrow-key pixel nudging, a live status-bar readout of the selection mask's bounding-box width and height, Delete clearing only the active selection's pixels (keeping the selection active; the whole cell resets without one), cut/copy/paste/copy merged/paste special (a successful paste activates destructive selection transform automatically), select all, and invert.
- **Effects:** 67 destructive filters across Blur, Enhance, Artistic, Edge Detect, Noise, Colors, Decor, and Distort submenus — Gaussian and motion blur, sharpen, oil paint, emboss, edges, noise, posterize, threshold, levels, curves, color balance, channel mixer, dodge and burn, halftone, cartoon, mosaic, waves, whirl and pinch, lens distortion, wind, and more — plus Adjust Colors and live brightness/contrast and hue/saturation windows.
- **Text:** rich-text tool with editable HTML, system fonts, sizes, colors, bold/italic/underline, sanitized paste, and a rasterize-to-paint option.
- **Import:** PNG/APNG, JPEG, WebP, GIF, BMP, AVIF, and JPEG XL images; `.svg`/`.svgz` vectors (scripts stripped and unsupported features reported); 3D models; layered `.psd`, `.xcf`, `.kra`/`.krz`, and `.ase`/`.aseprite` projects (importing an Aseprite file selects the Pixel Hard (Pressure = Size) brush preset); drag-and-drop images with choices to open as a new project, floating selection, layer, or frame.
- **Export:** stills as PNG, JPEG, WebP, JPEG XL, AVIF (plus HEIC/HEIF when your browser supports it); animated GIF, APNG, WebP, AVIF, and JPEG XL; WebM/MKV/MP4 video; spritesheets with packing, trimming, rotation, and JSON metadata; texture atlas tiles with interactive HTML viewer; and full `.gpp` project packages. Open the export dialog with `Ctrl+Shift+E` and run `Repeat last export` (`Ctrl+Alt+Shift+E`) to replay the last successful export with the same type and parameters; every dialog field and the active tab are remembered.
- **Project and workflow:** project folders with `.gpa` or plain JSON data and lossless/lossy WebP, JPEG XL, AVIF, JPEG, or PNG texture storage; embedded browser projects without folder access; content manager with tabs, search, thumbnails, rename/delete/duplicate, and orphan-file import; batch reload/fit/crop actions; command palette (`Ctrl+K`); single-binding shortcut editor with 11 presets, remapping, and conflict detection; tooltips; update banner; English, Brazilian Portuguese, Latin American Spanish, French, German, and Italian interface with an English and Brazilian Portuguese built-in manual; compact touch interface on phones. `Tab` hides the regular interface chrome while floating windows, modal dialogs and the paint color picker stay visible. Every settings label and form field carries an explanatory hover tooltip.

## Good to know

- A WebGL2-capable browser is required. A desktop Chromium-based browser is recommended for saving directly into folders; other browsers keep projects in browser storage.
- SVG and 3D models are content you composite, transform, and animate (not a vector path editor or 3D sculpting suite).
- In the app, **Help > Manual** opens the full manual — also available directly in [English](https://gnumaru.github.io/GnumarusPaintingApp/manual/en/index.html) and [Português (Brasil)](https://gnumaru.github.io/GnumarusPaintingApp/manual/pt_BR/index.html).

<details>
<summary>For developers and contributors</summary>

- Built with TypeScript (`strict`), Vite, Three.js (WebGL2 renderer), Lit, Vitest, and Playwright. All dependencies use permissive licenses (MIT / BSD / Apache-2.0); no GPL or proprietary code.
- Requirements: Node.js 20+ and npm. The build uses relative asset URLs, so it works at a domain root or any nested path, and ships as an offline-capable PWA whose service-worker navigation fallback excludes `/manual/` (the built-in manual always loads from the network).
- Commands: `npm run dev` (dev server), `npm run build` (type-check + build to `dist/`), `npm run test` (unit), `npm run test:e2e` (full Playwright suite), `npm run docs:build` (Sphinx manual into `dist/manual/` for English + pt_BR; the app's Spanish, French, German, and Italian UIs fall back to the English manual), `npm run deploy` (build + manual + copy `dist/` to `/var/www/html/GnumarusPaintingAndAnimationApp`), and `npm run zip` (self-contained zip bundle with `serve.sh`/`serve.ps1`).

</details>
