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
			"2": {"x": 32.0, "y": 0.0, "w": 32.0, "h": 32.0, "ox": 0.0, "oy": 0.0, "fw": 32.0, "fh": 32.0, "rotated": false},
		},
		"animations": {
			"walk": {"name": "walk", "loop": true, "pingpong": false, "reverse": false,
				"frames": [{"frame": 1, "secs": 0.25}, {"frame": 2, "secs": 0.25}]},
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
	if not v_lib.has_animation("gnumarus_walk_gnumarus"):
		_failures.push_back("%s: walk animation missing" % p_mode)
		v_player.free()
		v_sprite.free()
		return
	var v_anim: Animation = v_lib.get_animation("gnumarus_walk_gnumarus")
	if v_anim.get_track_count() != 8:
		_failures.push_back("%s: want 4 base + 4 reset tracks, got %s" % [p_mode, str(v_anim.get_track_count())])
	_check_reset_tracks(v_anim, "Sprite", p_mode)
	_check_live_reset(v_sprite, p_mode)
	v_player.free()
	v_sprite.free()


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
