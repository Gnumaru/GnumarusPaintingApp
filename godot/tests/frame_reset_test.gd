extends SceneTree

## Headless end-to-end check: both AnimationPlayer importers must reset the
## sprite's fixed-geometry state (frame/frame_coords/hframes/vframes) on
## dedicated discrete tracks AND on the sprite itself, so a sprite
## previously driven by a fixed-grid sheet cannot leak slicing into the
## imported playback.
## Run: /sync/opt/godot/godot4.x86_64 --headless --script godot/tests/frame_reset_test.gd
## (cwd must be the repository root).

const SIDECAR_PATH := "tmp/gd_frame_reset_sidecar.json"

var _failures: Array[String] = []


func _write_sidecar() -> void:
	var v_data := {
		"default_frame_time": 0.25,
		"frames": {
			"1": {"x": 0.0, "y": 0.0, "w": 32.0, "h": 32.0, "ox": 0.0, "oy": 0.0, "fw": 32.0, "fh": 32.0, "rotated": false},
			"2": {"x": 32.0, "y": 0.0, "w": 16.0, "h": 32.0, "ox": 8.0, "oy": 8.0, "fw": 32.0, "fh": 32.0, "rotated": true},
		},
		"animations": {
			"walk": {"name": "walk", "loop": true, "pingpong": false, "reverse": false,
				"frames": [{"frame": 1, "secs": 0.25}, {"frame": 2, "secs": 0.25}, {"frame": 1, "secs": 0.25}]},
		},
	}
	var v_file := FileAccess.open(SIDECAR_PATH, FileAccess.WRITE)
	if v_file == null:
		_failures.push_back("could not write sidecar to " + SIDECAR_PATH)
		return
	v_file.store_string(JSON.stringify(v_data))
	v_file.close()


func _check_reset_tracks(p_anim: Animation, p_sprite_path: String, p_mode: String) -> void:
	var v_want := {
		"frame": 0,
		"frame_coords": Vector2i.ZERO,
		"hframes": 1,
		"vframes": 1,
	}
	for i_prop: String in v_want.keys():
		var v_path := NodePath(p_sprite_path + ":" + i_prop)
		var v_idx: int = p_anim.find_track(v_path, Animation.TrackType.TYPE_VALUE)
		if v_idx < 0:
			_failures.push_back("%s: missing reset track %s" % [p_mode, str(v_path)])
			continue
		if p_anim.value_track_get_update_mode(v_idx) != Animation.UpdateMode.UPDATE_DISCRETE:
			_failures.push_back("%s: %s is not discrete" % [p_mode, str(v_path)])
		if p_anim.track_get_interpolation_type(v_idx) != Animation.InterpolationType.INTERPOLATION_NEAREST:
			_failures.push_back("%s: %s is not nearest" % [p_mode, str(v_path)])
		if p_anim.track_get_key_count(v_idx) != 1:
			_failures.push_back("%s: %s must hold a single t=0 key" % [p_mode, str(v_path)])
			continue
		if p_anim.track_get_key_time(v_idx, 0) != 0.0:
			_failures.push_back("%s: %s key is not at 0.0" % [p_mode, str(v_path)])
		if p_anim.track_get_key_value(v_idx, 0) != v_want[i_prop]:
			_failures.push_back("%s: %s resets to %s, want %s" % [p_mode, str(v_path), str(p_anim.track_get_key_value(v_idx, 0)), str(v_want[i_prop])])


func _dirty_sprite() -> Sprite2D:
	# Simulates the reported setup: fixed-grid slicing leftovers.
	var v_image := Image.create(64, 32, false, Image.FORMAT_RGBA8)
	var v_sprite := Sprite2D.new()
	v_sprite.name = "Sprite"
	v_sprite.texture = ImageTexture.create_from_image(v_image)
	v_sprite.hframes = 4
	v_sprite.vframes = 2
	v_sprite.frame = 2
	v_sprite.frame_coords = Vector2i(1, 0)
	return v_sprite


func _check_live_reset(p_sprite: Sprite2D, p_mode: String) -> void:
	if p_sprite.frame != 0:
		_failures.push_back("%s: live frame is %s, want 0" % [p_mode, str(p_sprite.frame)])
	if p_sprite.frame_coords != Vector2i.ZERO:
		_failures.push_back("%s: live frame_coords is %s, want (0, 0)" % [p_mode, str(p_sprite.frame_coords)])
	if p_sprite.hframes != 1:
		_failures.push_back("%s: live hframes is %s, want 1" % [p_mode, str(p_sprite.hframes)])
	if p_sprite.vframes != 1:
		_failures.push_back("%s: live vframes is %s, want 1" % [p_mode, str(p_sprite.vframes)])


func _run_mode(p_tool, p_entry: String, p_mode: String) -> void:
	var v_player := AnimationPlayer.new()
	v_player.name = "Player"
	root.add_child(v_player)
	var v_sprite: Sprite2D = _dirty_sprite()
	root.add_child(v_sprite)
	p_tool.m_animator_path = NodePath("../Player")
	p_tool.m_sprite_path = NodePath("../Sprite")
	p_tool.m_sidecar_json_path = SIDECAR_PATH
	var v_ret: int = int(p_tool.call(p_entry))
	if v_ret != OK:
		_failures.push_back("%s: import returned %s" % [p_mode, str(v_ret)])
		v_player.free()
		v_sprite.free()
		return
	var v_names: Array[StringName] = v_player.get_animation_library_list()
	if v_names.is_empty():
		_failures.push_back("%s: no animation library" % p_mode)
		v_player.free()
		v_sprite.free()
		return
	var v_lib: AnimationLibrary = v_player.get_animation_library(v_names[0])
	if not v_lib.has_animation("fba_walk_fba"):
		_failures.push_back("%s: walk animation missing" % p_mode)
		v_player.free()
		v_sprite.free()
		return
	var v_anim: Animation = v_lib.get_animation("fba_walk_fba")
	if v_anim.get_track_count() != 9:
		_failures.push_back("%s: want 4 base + 4 reset + 1 rotation tracks, got %s" % [p_mode, str(v_anim.get_track_count())])
	_check_reset_tracks(v_anim, "Sprite", p_mode)
	_check_rotation_tracks(v_anim, "Sprite", p_mode)
	_check_offset_keys(v_anim, "Sprite", p_mode)
	if p_mode == "region":
		_check_region_rect_keys(v_anim, "Sprite", p_mode)
	_check_live_reset(v_sprite, p_mode)
	v_player.free()
	v_sprite.free()


## Rotated middle frame (1,2,1): rotation compensates with -90 degrees
## only while the rotated frame plays, offset carries the spun anchor.
func _check_rotation_tracks(p_anim: Animation, p_sprite_path: String, p_mode: String) -> void:
	_check_key_sequence(p_anim, p_sprite_path + ":rotation", p_mode, "rotation",
		[[0.0, 0.0], [0.25, -PI / 2.0], [0.5, 0.0]])


func _check_offset_keys(p_anim: Animation, p_sprite_path: String, p_mode: String) -> void:
	# Frame 1 (unrotated 32x32 in a 32x32 box): (0, 0). Frame 2 (stored
	# 16x32, i.e. unrotated 32x16 at ox=8, oy=8): (8, 0) spun to (0, 8).
	_check_key_sequence(p_anim, p_sprite_path + ":offset", p_mode, "offset",
		[[0.0, Vector2.ZERO], [0.25, Vector2(0.0, 8.0)], [0.5, Vector2.ZERO]])


func _check_region_rect_keys(p_anim: Animation, p_sprite_path: String, p_mode: String) -> void:
	_check_key_sequence(p_anim, p_sprite_path + ":region_rect", p_mode, "region_rect",
		[[0.0, Rect2(0.0, 0.0, 32.0, 32.0)], [0.25, Rect2(32.0, 0.0, 16.0, 32.0)], [0.5, Rect2(0.0, 0.0, 32.0, 32.0)]])


func _check_key_sequence(p_anim: Animation, p_path: String, p_mode: String, p_label: String, p_want: Array) -> void:
	var v_idx: int = p_anim.find_track(NodePath(p_path), Animation.TrackType.TYPE_VALUE)
	if v_idx < 0:
		_failures.push_back("%s: missing %s track %s" % [p_mode, p_label, p_path])
		return
	if p_anim.value_track_get_update_mode(v_idx) != Animation.UpdateMode.UPDATE_DISCRETE:
		_failures.push_back("%s: %s is not discrete" % [p_mode, p_path])
	if p_anim.track_get_interpolation_type(v_idx) != Animation.InterpolationType.INTERPOLATION_NEAREST:
		_failures.push_back("%s: %s is not nearest" % [p_mode, p_path])
	if p_anim.track_get_key_count(v_idx) != p_want.size():
		_failures.push_back("%s: %s has %s keys, want %s" % [p_mode, p_label, str(p_anim.track_get_key_count(v_idx)), str(p_want.size())])
		return
	for i: int in range(p_want.size()):
		if p_anim.track_get_key_time(v_idx, i) != float(p_want[i][0]):
			_failures.push_back("%s: %s key %s at %s, want %s" % [p_mode, p_label, str(i), str(p_anim.track_get_key_time(v_idx, i)), str(p_want[i][0])])
		if p_anim.track_get_key_value(v_idx, i) != p_want[i][1]:
			_failures.push_back("%s: %s key %s is %s, want %s" % [p_mode, p_label, str(i), str(p_anim.track_get_key_value(v_idx, i)), str(p_want[i][1])])


func _init() -> void:
	_write_sidecar()
	var v_script: GDScript = load("godot/ToolGnumarusPaintAnimationPlayerImporterTool.gd") as GDScript
	if v_script == null:
		print("FAIL: could not load importer script")
		quit(1)
		return
	var v_tool = v_script.new()
	root.add_child(v_tool)
	# The static contract pins the exact reset (regression anchor even if a
	# caller drops the wiring loop).
	var v_contract: Array = v_tool.call("_fixed_geometry_reset_keys")
	var v_want_contract: Array = [[":frame", 0], [":frame_coords", Vector2i.ZERO], [":hframes", 1], [":vframes", 1]]
	if str(v_contract) != str(v_want_contract):
		_failures.push_back("reset contract is %s, want %s" % [str(v_contract), str(v_want_contract)])
	# Real exporter numbers (StoneGolem frame: ox=16, oy=32, stored
	# 23x49 in a 71x55 box): unrotated anchor (5, 16) spun to (-16, 5).
	var v_real: Dictionary = {"ox": 16.0, "oy": 32.0, "w": 23.0, "h": 49.0, "fw": 71.0, "fh": 55.0, "rotated": true}
	if v_tool.call("_rotated_draw_offset", v_real, "t", 1) != Vector2(-16.0, 5.0):
		_failures.push_back("rotated offset is %s, want (-16, 5)" % str(v_tool.call("_rotated_draw_offset", v_real, "t", 1)))
	# With pixel snap on, the siblings render at the snapped unrotated
	# center (5.5, 16.5), so spinning that point keeps exact alignment.
	if v_tool.call("_rotated_draw_offset", v_real, "t", 1, true) != Vector2(-16.5, 5.5):
		_failures.push_back("snap-aware rotated offset is %s, want (-16.5, 5.5)" % str(v_tool.call("_rotated_draw_offset", v_real, "t", 1, true)))
	# Missing full-frame size still falls back to zero (legacy sidecars).
	var v_nofull: Dictionary = {"ox": 16.0, "oy": 32.0, "w": 23.0, "h": 49.0, "rotated": true}
	if v_tool.call("_rotated_draw_offset", v_nofull, "t", 1) != Vector2.ZERO:
		_failures.push_back("rotated offset without fw/fh must fall back to zero")
	_run_mode(v_tool, "_execute_atlas_import", "atlas")
	_run_mode(v_tool, "_execute_region_import", "region")
	v_tool.free()
	if _failures.is_empty():
		print("PASS: both importers reset fixed-geometry sprite state")
		quit(0)
	else:
		for i_failure: String in _failures:
			print("FAIL: " + i_failure)
		quit(1)
