extends SceneTree

## Headless check: AtlasTexture margin semantics against the real engine.
## Godot sizes the virtual texture as region.size + margin.size and draws
## the crop at margin.position, so only margin.size = full - crop rebuilds
## the pre-trim box. Uses Sprite2D.get_rect() (real engine code, no raster).
## Run: godot4 --headless --script godot/tests/atlas_margin_test.gd
## (cwd must be the repository root).

func _trim_margin_old(p_rect: Dictionary) -> Rect2:
	return Rect2(float(p_rect["ox"]), float(p_rect["oy"]),
		maxf(0.0, float(p_rect["fw"]) - float(p_rect["ox"]) - float(p_rect["w"])),
		maxf(0.0, float(p_rect["fh"]) - float(p_rect["oy"]) - float(p_rect["h"])))

func _trim_margin_new(p_rect: Dictionary) -> Rect2:
	return Rect2(float(p_rect["ox"]), float(p_rect["oy"]),
		maxf(0.0, float(p_rect["fw"]) - float(p_rect["w"])),
		maxf(0.0, float(p_rect["fh"]) - float(p_rect["h"])))

func _init() -> void:
	var v_failures: Array[String] = []
	var v_frames: Array = [
		{"x": 0.0, "y": 0.0, "w": 72.0, "h": 32.0, "ox": 6.0, "oy": 16.0, "fw": 96.0, "fh": 48.0},
		{"x": 0.0, "y": 32.0, "w": 72.0, "h": 32.0, "ox": 6.0, "oy": 16.0, "fw": 96.0, "fh": 48.0},
		{"x": 0.0, "y": 64.0, "w": 96.0, "h": 36.0, "ox": 0.0, "oy": 12.0, "fw": 96.0, "fh": 48.0},
		{"x": 0.0, "y": 100.0, "w": 96.0, "h": 35.0, "ox": 0.0, "oy": 13.0, "fw": 96.0, "fh": 48.0},
		{"x": 0.0, "y": 135.0, "w": 87.0, "h": 36.0, "ox": 9.0, "oy": 12.0, "fw": 96.0, "fh": 48.0},
		{"x": 0.0, "y": 171.0, "w": 96.0, "h": 36.0, "ox": 0.0, "oy": 12.0, "fw": 96.0, "fh": 48.0},
	]
	var v_image := Image.create(96, 207, false, Image.FORMAT_RGBA8)
	var v_tex := ImageTexture.create_from_image(v_image)
	for i_frame: Dictionary in v_frames:
		var v_atlas := AtlasTexture.new()
		v_atlas.atlas = v_tex
		v_atlas.region = Rect2(float(i_frame["x"]), float(i_frame["y"]), float(i_frame["w"]), float(i_frame["h"]))
		# Old (buggy) margins must NOT rebuild the full box (except untrimmed axes).
		v_atlas.margin = _trim_margin_old(i_frame)
		var v_old_size := v_atlas.get_size()
		var v_want := Vector2(float(i_frame["fw"]), float(i_frame["fh"]))
		if float(i_frame["ox"]) == 0.0 and float(i_frame["oy"]) == 0.0:
			if v_old_size != v_want:
				v_failures.push_back("old margins should be exact when ox=oy=0, got %s" % str(v_old_size))
		elif v_old_size == v_want:
			v_failures.push_back("old margins unexpectedly rebuild the full box for %s" % str(i_frame))
		# New margins must rebuild the full box and Sprite2D must center it.
		v_atlas.margin = _trim_margin_new(i_frame)
		if v_atlas.get_size() != v_want:
			v_failures.push_back("new margins give virtual size %s, want %s" % [str(v_atlas.get_size()), str(v_want)])
			continue
		var v_sprite := Sprite2D.new()
		v_sprite.texture = v_atlas
		v_sprite.centered = true
		v_sprite.offset = Vector2.ZERO
		var v_rect: Rect2 = v_sprite.get_rect()
		if v_rect != Rect2(-48.0, -24.0, 96.0, 48.0):
			v_failures.push_back("new margins draw at %s, want full-frame box" % str(v_rect))
		v_sprite.free()
	if v_failures.is_empty():
		print("PASS: atlas margins rebuild the full frame box")
		quit(0)
	else:
		for i_failure: String in v_failures:
			print("FAIL: " + i_failure)
		quit(1)
