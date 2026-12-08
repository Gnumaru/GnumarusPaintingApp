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

	v_tool.free()
	if v_failures.is_empty():
		print("PASS: flip-warning helpers behave")
		quit(0)
	else:
		for i_failure: String in v_failures:
			print("FAIL: " + i_failure)
		quit(1)
