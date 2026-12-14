extends SceneTree

## Headless check for the flip-warning helpers in the spritesheet importer.
## Run: godot4 --headless --script tmp/gd_flip_warning_test.gd
## (cwd must be the project root so the godot/ path resolves).

func _init() -> void:
	var v_script: GDScript = load("godot/ToolGnumarusPaintAnimationPlayerImporterTool.gd") as GDScript
	if v_script == null:
		print("FAIL: could not load importer script")
		quit(1)
		return
	var v_tool: Node = v_script.new()
	var v_failures: Array[String] = []

	# _frames_have_trim: true when any rect carries ox/oy.
	var v_trimmed: Dictionary = {
		"1": {"ox": 6.0, "oy": 16.0, "w": 72.0, "h": 32.0, "fw": 96.0, "fh": 48.0},
		"3": {"ox": 0.0, "oy": 12.0, "w": 96.0, "h": 36.0, "fw": 96.0, "fh": 48.0},
	}
	var v_plain: Dictionary = {
		"1": {"ox": 0.0, "oy": 0.0, "w": 96.0, "h": 48.0, "fw": 96.0, "fh": 48.0},
	}
	if not bool(v_tool.call("_frames_have_trim", v_trimmed)):
		v_failures.push_back("trimmed sheet not detected")
	if bool(v_tool.call("_frames_have_trim", v_plain)):
		v_failures.push_back("untrimmed sheet falsely detected")
	if bool(v_tool.call("_frames_have_trim", {})):
		v_failures.push_back("empty frames falsely detected")

	# _trim_draw_offset: exporter-contract values for the AntEater sheet.
	var v_cases: Array = [
		[{"ox": 6.0, "oy": 16.0, "w": 72.0, "h": 32.0, "fw": 96.0, "fh": 48.0}, Vector2(-6.0, 8.0)],
		[{"ox": 0.0, "oy": 12.0, "w": 96.0, "h": 36.0, "fw": 96.0, "fh": 48.0}, Vector2(0.0, 6.0)],
		[{"ox": 0.0, "oy": 13.0, "w": 96.0, "h": 35.0, "fw": 96.0, "fh": 48.0}, Vector2(0.0, 6.5)],
		[{"ox": 9.0, "oy": 12.0, "w": 87.0, "h": 36.0, "fw": 96.0, "fh": 48.0}, Vector2(4.5, 6.0)],
		[{"ox": 0.0, "oy": 12.0, "w": 96.0, "h": 36.0, "fw": 96.0, "fh": 48.0}, Vector2(0.0, 6.0)],
	]
	for i_case: Array in v_cases:
		var v_got: Vector2 = v_tool.call("_trim_draw_offset", i_case[0], "t", 1)
		if v_got != i_case[1]:
			v_failures.push_back("offset %s != %s" % [str(v_got), str(i_case[1])])

	if v_failures.is_empty():
		print("PASS: flip-warning helpers behave")
	else:
		for i_failure: String in v_failures:
			print("FAIL: " + i_failure)
		v_tool.free()
		quit(1)
		return

	# Single-frame durations are honored (0.1 is only a visibility floor).
	var v_single_long: Array = [{"frame": 5, "secs": 0.5}]
	var v_single_tiny: Array = [{"frame": 6, "secs": 0.02}]
	var v_multi: Array = [{"frame": 3, "secs": 0.333}, {"frame": 4, "secs": 0.333}]
	if float(v_tool.call("_anim_total_secs", v_single_long, 0.25)) != 0.5:
		v_failures.push_back("single 0.5s frame must keep 0.5s, not 0.1s")
	if float(v_tool.call("_anim_total_secs", v_single_tiny, 0.25)) != 0.1:
		v_failures.push_back("single 0.02s frame must lift to the 0.1s floor")
	var v_multi_secs: float = float(v_tool.call("_anim_total_secs", v_multi, 0.25))
	if v_multi_secs < 0.665 or v_multi_secs > 0.667:
		v_failures.push_back("two 0.333s frames must total ~0.666s, got %s" % str(v_multi_secs))

	# AtlasTexture margins must rebuild the full pre-trim box: Godot sizes
	# the virtual texture as region.size + margin.size and draws the crop
	# at margin.position, so margin.size is (fw - w, fh - h).
	var v_cases_margin: Array = [
		[{"x": 0.0, "y": 0.0, "w": 72.0, "h": 32.0, "ox": 6.0, "oy": 16.0, "fw": 96.0, "fh": 48.0, "rotated": false}, Rect2(6.0, 16.0, 24.0, 16.0)],
		[{"x": 0.0, "y": 64.0, "w": 96.0, "h": 36.0, "ox": 0.0, "oy": 12.0, "fw": 96.0, "fh": 48.0, "rotated": false}, Rect2(0.0, 12.0, 0.0, 12.0)],
		[{"x": 0.0, "y": 100.0, "w": 96.0, "h": 35.0, "ox": 0.0, "oy": 13.0, "fw": 96.0, "fh": 48.0, "rotated": false}, Rect2(0.0, 13.0, 0.0, 13.0)],
		[{"x": 0.0, "y": 135.0, "w": 87.0, "h": 36.0, "ox": 9.0, "oy": 12.0, "fw": 96.0, "fh": 48.0, "rotated": false}, Rect2(9.0, 12.0, 9.0, 12.0)],
	]
	for i_case: Array in v_cases_margin:
		var v_rect_data: Dictionary = i_case[0]
		var v_want: Rect2 = i_case[1]
		var v_atlas := AtlasTexture.new()
		v_atlas.region = Rect2(float(v_rect_data["x"]), float(v_rect_data["y"]), float(v_rect_data["w"]), float(v_rect_data["h"]))
		v_tool.call("_apply_trim_margin", v_atlas, v_rect_data, "t", 1)
		if v_atlas.margin != v_want:
			v_failures.push_back("margin %s != %s" % [str(v_atlas.margin), str(v_want)])
			continue
		var v_virtual := v_atlas.region.size + v_atlas.margin.size
		if v_virtual != Vector2(float(v_rect_data["fw"]), float(v_rect_data["fh"])):
			v_failures.push_back("virtual size %s != full %s" % [str(v_virtual), str(Vector2(float(v_rect_data["fw"]), float(v_rect_data["fh"])))])
		# NOTE: no free() here — AtlasTexture is RefCounted, freed automatically.

	# Rotated trims fall back silently (callers warn accurately): margin
	# untouched, offset zeroed — same fallback as a genuinely missing
	# fw/fh, which keeps its "no full-frame size" warning.
	var v_rotated: Dictionary = {"x": 32.0, "y": 467.0, "w": 23.0, "h": 49.0, "ox": 16.0, "oy": 32.0, "fw": 71.0, "fh": 55.0, "rotated": true}
	var v_atlas_rotated := AtlasTexture.new()
	v_atlas_rotated.margin = Rect2(9.0, 9.0, 9.0, 9.0)
	v_tool.call("_apply_trim_margin", v_atlas_rotated, v_rotated, "t", 1)
	if v_atlas_rotated.margin != Rect2(9.0, 9.0, 9.0, 9.0):
		v_failures.push_back("rotated margin must stay untouched")
	if v_tool.call("_trim_draw_offset", v_rotated, "t", 1) != Vector2.ZERO:
		v_failures.push_back("rotated offset must fall back to zero")
	var v_nofull: Dictionary = {"x": 0.0, "y": 0.0, "w": 23.0, "h": 49.0, "ox": 16.0, "oy": 32.0, "rotated": false}
	var v_atlas_nofull := AtlasTexture.new()
	v_tool.call("_apply_trim_margin", v_atlas_nofull, v_nofull, "t", 1)
	if v_atlas_nofull.margin != Rect2(0.0, 0.0, 0.0, 0.0):
		v_failures.push_back("missing fw/fh must leave the default margin")
	if v_tool.call("_trim_draw_offset", v_nofull, "t", 1) != Vector2.ZERO:
		v_failures.push_back("missing fw/fh must fall back to zero")
	v_tool.free()
	if v_failures.is_empty():
		print("PASS: atlas margins rebuild the full frame")
		quit(0)
	else:
		for i_failure: String in v_failures:
			print("FAIL: " + i_failure)
		quit(1)
