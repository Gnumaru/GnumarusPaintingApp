# Importer headless checks (Godot editor-side GDScript)

Run from the repository root (`GnumarusPaintingAndAnimationApp/`):

```
/sync/opt/godot/godot4.x86_64 --headless --script godot/tests/flip_warning_test.gd
/sync/opt/godot/godot4.x86_64 --headless --script godot/tests/atlas_margin_test.gd
/sync/opt/godot/godot4.x86_64 --headless --script godot/tests/frame_reset_test.gd
```

All three must print their `PASS` line and exit 0 (any `FAIL` line means exit 1).

- `flip_warning_test.gd`: flip-warning helpers — detects trimmed sidecars
  (`_frames_have_trim`) and pins the region-offset math
  (`ox + w/2 - fw/2`, same for `oy`) against known exporter output;
  pins single-frame durations (`_anim_total_secs` honors real `secs`
  with a 0.1s visibility floor); pins AtlasTexture margins
  (`margin.size = full - crop`) against the AntEaterEnemy sheet.
- `atlas_margin_test.gd`: AtlasTexture margin semantics against the real
  engine classes — the virtual texture is `region.size + margin.size`
  drawn at `margin.position`, so only `margin.size = full - crop`
  rebuilds the pre-trim box. Uses the AntEaterEnemy sheet (96x48 frames)
  and asserts `Sprite2D.get_rect()` centers every frame on the full box.
  A `FAIL` here means the offset/margin contract changed and the
  region/atlas/SpriteFrames imports must be re-checked.
- `frame_reset_test.gd`: fixed-geometry reset end-to-end — builds a real
  `AnimationPlayer` + `Sprite2D` with dirty `frame`/`frame_coords`/`hframes`/`vframes`
  state plus a sidecar in `./tmp`, runs both `_execute_atlas_import()` and
  `_execute_region_import()`, and asserts every generated animation carries
  the four discrete reset tracks (`frame=0`, `frame_coords=(0,0)`,
  `hframes=1`, `vframes=1`, single t=0 key) and the live sprite is reset.
  A `FAIL` here means a fixed-grid leftover can leak into playback.
