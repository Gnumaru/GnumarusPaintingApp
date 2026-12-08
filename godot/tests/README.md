# Importer headless checks (Godot editor-side GDScript)

`flip_warning_test.gd` exercises the pure helpers in
`../ToolGnumarusPaintAnimationPlayerImporterTool.gd` without the editor:

- `_frames_have_trim`: detects sidecars whose frames carry crop offsets.
- `_trim_draw_offset`: pins the region-offset math
  (`ox + w/2 - fw/2`, same for `oy`) against known exporter output.

Run from the repository root (`GnumarusPaintingAndAnimationApp/`):

```
/sync/opt/godot/godot4.x86_64 --headless --script godot/tests/flip_warning_test.gd
```

Expected output: `PASS: flip-warning helpers behave` (exit code 0).
Any `FAIL:` line (exit code 1) means the offset contract changed and the
Godot/region import math must be re-checked against a centered Sprite2D.
