@tool
class_name ToolGnumarusPaintAnimationPlayerImporterTool
extends Node
## TOOL; imports animations from a Gnumaru's Painting and Animation
## spritesheet sidecar JSON. Three modes (three buttons):
## - as AtlasTexture keys into an AnimationPlayer (sprite shows crops);
## - as Sprite2D texture-region keys into an AnimationPlayer (the sprite
##   keeps the whole sheet texture; region_enabled/region_rect/offset
##   are animated instead);
## - into an AnimatedSprite2D (SpriteFrames animations, no player/sprite).
##
## Expected JSON layout (written next to the sheet texture with the same
## file stem, e.g. `walk-sheet.png` + `walk-sheet.json`):
##   {
##     "default_frame_time": 0.25,
##     "texture": { "w": 192, "h": 64 },
##     "sheet": "./walk-sheet.png",
##     "frames": { "1": { "x": 0, "y": 0, "w": 64, "h": 64,
##                         "ox": 0, "oy": 0, "fw": 64, "fh": 64,
##                         "rotated": false, "frame_time": 0.25 } },
##     "regions": { "Head": { ...same shape, no frame_time... } },
##     "animations": { "walk": { "name": "walk", "loop": true,
##                               "pingpong": false, "reverse": false,
##                               "frames": [ { "frame": 1, "secs": 0.25 } ] } }
##   }
## `fw`/`fh` are the pre-trim item size: every rect's `ox`/`oy` offset is
## relative to that `fw`/`fh` box's top-left corner. `sheet` is the sheet
## texture path relative to the JSON file, so the importer always uses
## the exported texture. Point `m_sidecar_json_path` at the sidecar and
## every mode discovers the data (and the sheet) from it, without
## reading the sprite texture at all: animation texture keys are always
## the sheet loaded from disk, never a copy of the sprite reference.
## the exported texture (sidecars without it fall back to whatever
## texture is assigned). `frame` values inside
## `animations` are 1-based project frame numbers and
## index the `frames` section; `secs` already resolves the
## animation > frame > project-default priority. Only `loop` and `pingpong`
## drive the Godot loop mode (`LOOP_NONE` when both are off, since the
## unwound `frames` already encode direction and repeats); `reverse` needs
## no handling here. `regions` entries are not imported as animations
## (they hold no timing).
##
## How it works, AtlasTexture mode: value tracks per animation on the
## sprite with discrete AtlasTexture keys on `texture` (region = frame
## rect), key times accumulated from `secs` (single-frame animations get
## 0.1 s so keys stay visible), plus reset keys at time 0 turning
## `region_enabled` off and zeroing `region_rect`/`offset` so leftover
## region state never leaks into atlas playback, plus reset keys zeroing
## the fixed-grid state (`frame`, `frame_coords`) and restoring single
## cell (`hframes`, `vframes`) so a sprite previously driven by a
## fixed-geometry sheet cannot keep slicing the new keys; rotated frames
## are compensated with a discrete `rotation` track (-PI/2 on rotated
## frames, 0.0 elsewhere) plus a spun per-frame `offset` (snap-aware:
## when the project snaps 2D transforms to pixels, the offset spins the
## snapped unrotated center instead of the exact one, since snap rounds
## every drawn top-left to integers first). Region mode: one animation per sidecar
## animation with discrete tracks on the sprite (`texture` holding
## the sheet, `region_enabled` true, `region_rect` per frame, `offset`
## per frame as (ox + w/2 - fw/2, oy + h/2 - fh/2) so trims stay
## anchored — consecutive duplicate offsets collapse to one key, since
## discrete tracks hold their value) plus the same four fixed-geometry
## reset keys and the same `rotation` compensation for rotated frames;
## the sprite keeps the whole sheet texture.
## AnimatedSprite2D mode: one SpriteFrames animation per sidecar
## animation (speed 1.0, per-frame duration = `secs`, loop from
## `loop`/`pingpong`), frames as AtlasTextures with the same margins.
## Trimmed frames keep their full size and anchor: when `ox`/`oy` are
## non-zero and the rect carries `fw`/`fh`, the key's AtlasTexture gets
## `margin = Rect2(ox, oy, fw - w, fh - h)` so every frame draws centered
## on the same box instead of jumping (Godot sizes the virtual texture as
## region.size + margin.size and draws the crop at margin.position, so the
## size must be the full pre-trim size minus the crop). Sidecars
## written before `fw`/`fh` existed still import with the crop rect
## as-is, warned per frame. Rotated frames are compensated in both
## AnimationPlayer modes with a discrete `rotation` track (-PI/2 on
## rotated frames, 0.0 elsewhere) plus a spun `offset` (the unrotated
## anchor rotated +90 degrees into sprite-local space, since the sprite
## itself carries -90 degrees); unrotated margins stay byte-identical.
## Limitations: frames with a crop offset but no `fw`/`fh` in the
## sidecar import with the crop rect as-is (re-export to get margins); a flipped target
## sprite (flip_h/flip_v) drifts trimmed region offsets (Godot mirrors
## each crop about its own rect and does not mirror offset — drive facing
## from a parent scale instead; atlas/SpriteFrames imports pad every
## frame full-size and are unaffected).

@export_tool_button('generate anim names enum') var m_tool_get_anim_names_from_json: Callable = tool_get_anim_names_from_json
@export_tool_button('clear imported anims') var m_tool_clear_imported_anims: Callable = tool_clear_imported_anims
@export_tool_button('import as atlastexture into animationplayer') var m_tool_import_atlas_into_animation_player: Callable = tool_import_atlas_into_animation_player
@export_tool_button('import as texture region into animationplayer') var m_tool_import_region_into_animation_player: Callable = tool_import_region_into_animation_player
@export_tool_button('import into animatedsprite2d') var m_tool_import_into_animated_sprite: Callable = tool_import_into_animated_sprite


@export_node_path('AnimationPlayer') var m_animator_path: NodePath
@export_node_path('Sprite2D') var m_sprite_path: NodePath
@export_node_path('AnimatedSprite2D') var m_animated_sprite_path: NodePath
@export_file('*.json') var m_sidecar_json_path: String = '' ## sidecar json driving the imports; when set, the sprite texture is never used for discovery (avoids stale-texture confusion)
@export var m_prefix: String = 'fba_' ## 'fba' stands for 'flip-book animation' (or 'frame based animation' if you prefer) to diferentiate pure frame-by-frame animations from other kinds of animations
@export var m_postfix: String = '_fba'
@export var m_clean_matching_animations: bool = true ## if true, remove animations matching prefix/postfix before importing
@export var m_wipe_all_animations: bool = false ## if true, remove every animation (except RESET) from the default library before importing
@export var m_autoplay_animation: String = '' ## animation name (without prefix/postfix) to set as autoplay when non-empty


func tool_clear_imported_anims() -> void:
	_print('begin tool_clear_imported_anims')
	var v_anim_player: AnimationPlayer = get_node_or_null(m_animator_path) as AnimationPlayer
	if v_anim_player == null:
		_print('AnimationPlayer not found. aborting')
		return
	for i_lib_name: StringName in v_anim_player.get_animation_library_list():
		var v_anim_lib: AnimationLibrary = v_anim_player.get_animation_library(i_lib_name)
		for i_anim_name: String in v_anim_lib.get_animation_list():
			if String(i_anim_name).begins_with(m_prefix) and String(i_anim_name).ends_with(m_postfix):
				if v_anim_lib.has_animation(i_anim_name):
					v_anim_lib.remove_animation(i_anim_name)
					_print('removing anim "%s" from lib "%s"' % [i_anim_name, i_lib_name])
	_print('end tool_clear_imported_anims')


func tool_get_anim_names_from_json() -> void:
	var v_json_data: Dictionary = _get_json_data()
	if v_json_data.is_empty():
		return
	var v_json_file: String = str(v_json_data.get('json_path', ''))
	var v_dir: String = v_json_file.get_base_dir() if v_json_file != '' else '.'
	var v_sheet_file: String = str(v_json_data.get('sheet', '')).get_file()
	var v_png_name: String = v_sheet_file if v_sheet_file != '' else (v_json_file.get_file().trim_suffix('.json') + '.png')
	var v_class_name: String = v_png_name.get_basename() + 'AnimationNamesEnum'
	var v_class_text: String = 'class_name ' + v_class_name + '\n# this file was procedurally generated by "%s"\n' % get_script().resource_path
	v_class_text += '\n## ENUM; AUTOGEN; animation names for the spritesheet in ' + v_dir.path_join(v_png_name) + '\n'
	for i_anim_key: String in v_json_data['animations'].keys():
		var v_name: String = m_prefix + i_anim_key + m_postfix
		v_class_text += '\nconst %s = "%s"' % [_sanitize_const_name(v_name), v_name]
	var v_fname: String = v_dir.path_join(v_class_name + '.gd')
	_print('writing %s' % v_fname)
	FileAccess.open(v_fname, FileAccess.WRITE).store_string(v_class_text)


func tool_import_atlas_into_animation_player() -> void:
	if not Engine.is_editor_hint():
		return # silently return
	var v_ret: int = execute()
	if v_ret == OK:
		_print('gnumarus animations imported (atlastexture)')
	else:
		_print('gnumarus animations import failed (atlastexture)')


func tool_import_region_into_animation_player() -> void:
	if not Engine.is_editor_hint():
		return # silently return
	var v_ret: int = execute_region_import()
	if v_ret == OK:
		_print('gnumarus animations imported (texture region)')
	else:
		_print('gnumarus animations import failed (texture region)')


func tool_import_into_animated_sprite() -> void:
	if not Engine.is_editor_hint():
		return # silently return
	var v_ret: int = execute_animated_sprite_import()
	if v_ret == OK:
		_print('gnumarus animations imported (animatedsprite2d)')
	else:
		_print('gnumarus animations import failed (animatedsprite2d)')


func _get_configuration_warnings() -> PackedStringArray:
	var v_warnings: PackedStringArray = []
	if m_animator_path == NodePath():
		v_warnings.push_back('there is no animation player set')
	if m_sprite_path == NodePath():
		v_warnings.push_back('there is no sprite set')
	return v_warnings


func execute() -> int:
	if not Engine.is_editor_hint():
		return ERR_UNAVAILABLE
	return _execute_atlas_import()


## AtlasTexture import core (editor-hint-free so headless tests can drive
## it; the wrapper above keeps the editor-only gate for the toolbar).
func _execute_atlas_import() -> int:
	var v_animator: AnimationPlayer = _find_animator()
	if v_animator == null:
		_print('AnimationPlayer not found. aborting')
		return ERR_CANT_RESOLVE
	var v_sprite: Sprite2D = _find_sprite()
	if v_sprite == null:
		_print('sprite not found. aborting')
		return ERR_CANT_RESOLVE
	# Pixel snap rounds every drawn top-left to integers, so rotated
	# offsets must anchor on the snapped unrotated center to stay aligned
	# with their siblings (see _rotated_draw_offset).
	var v_snap_2d: bool = bool(ProjectSettings.get_setting("rendering/2d/snap/snap_2d_transforms_to_pixel", false))
	var v_json_data: Dictionary = _get_json_data()
	if v_json_data.is_empty():
		return ERR_PARSE_ERROR
	var v_texture_path: String = str(v_json_data.get('texture_path', v_json_data.get('json_path', '')))
	var v_animations: Dictionary = v_json_data['animations']
	var v_frames: Dictionary = v_json_data['frames']
	var v_default_secs: float = float(v_json_data.get('default_frame_time', 0.25))
	var v_sheet: Texture2D = _load_sheet_from_json(v_json_data)
	if v_sheet == null:
		if v_json_data.has('sheet'):
			return ERR_FILE_NOT_FOUND
		if v_sprite.texture == null:
			_print('sprite texture not assigned. aborting')
			return ERR_CANT_RESOLVE
		v_sheet = v_sprite.texture # legacy sidecar: keep the assigned texture
	v_sprite.texture = v_sheet
	m_animator_path = get_path_to(v_animator)
	m_sprite_path = get_path_to(v_sprite)
	notify_property_list_changed()

	var v_old_anim: String = v_animator.current_animation
	var v_root: Node = v_animator.get_node_or_null(v_animator.root_node)
	if v_root == null:
		v_root = v_animator
	var v_root_to_sprite: String = str(v_root.get_path_to(v_sprite))
	var v_lib: AnimationLibrary = _default_library(v_animator)
	_cleanup_library(v_lib)

	var v_imported: Array[String] = []
	for i_anim_key: String in v_animations.keys():
		var v_entry: Dictionary = v_animations[i_anim_key]
		var v_name: String = _anim_display_name(v_entry, i_anim_key)
		var v_keys: Array = v_entry.get('frames', [])
		var v_total_time: float = _anim_total_secs(v_keys, v_default_secs)
		var v_loops: bool = _anim_loops(v_entry)
		_print('import anim "%s": %s frames, %s total secs%s' % [v_name, v_keys.size(), v_total_time, '' if v_loops else ' (no loop)'])

		var v_animation: Animation = _get_or_create_player_anim(v_animator, v_lib, v_name)

		var v_track_paths: Array[NodePath] = [
			NodePath(v_root_to_sprite + ':texture'),
			NodePath(v_root_to_sprite + ':region_enabled'),
			NodePath(v_root_to_sprite + ':region_rect'),
			NodePath(v_root_to_sprite + ':offset'),
			NodePath(v_root_to_sprite + ':rotation'),
		]
		var v_indices: Array[int] = []
		for i_path: NodePath in v_track_paths:
			var v_old: int = v_animation.find_track(i_path, Animation.TrackType.TYPE_VALUE)
			if v_old > -1:
				v_animation.remove_track(v_old) # removing the old tracks is easier
			var v_idx: int = v_animation.add_track(Animation.TrackType.TYPE_VALUE, v_animation.get_track_count())
			v_animation.track_set_path(v_idx, i_path)
			v_animation.value_track_set_update_mode(v_idx, Animation.UpdateMode.UPDATE_DISCRETE)
			v_animation.track_set_interpolation_type(v_idx, Animation.InterpolationType.INTERPOLATION_NEAREST)
			v_indices.push_back(v_idx)
		var v_track_idx: int = v_indices[0]
		v_animation.loop_mode = Animation.LOOP_LINEAR if v_loops else Animation.LOOP_NONE
		v_animation.length = v_total_time
		# Region state from a previous region import (or manual setup) must
		# not leak into atlas playback: start with region off and zeroed.
		v_sprite.region_enabled = false
		v_sprite.region_rect = Rect2(0, 0, 0, 0)
		v_sprite.offset = Vector2.ZERO
		v_animation.track_insert_key(v_indices[1], 0.0, false)
		v_animation.track_insert_key(v_indices[2], 0.0, Rect2(0, 0, 0, 0))
		# Fixed-grid leftovers (frame/frame_coords/hframes/vframes from a
		# previous fixed-geometry setup) would still slice every key, so
		# reset them on dedicated tracks and on the sprite itself.
		_reset_sprite_fixed_geometry(v_sprite)
		_add_fixed_geometry_reset_tracks(v_animation, v_root_to_sprite)
		# The offset track is owned by the per-frame loop below (first
		# frame always writes, then only on change): unrotated frames hold
		# 0.0 (the margin anchors them) while rotated frames hold the spun
		# offset that matches the -90-degree rotation track.

		var v_time: float = 0.0
		var v_have_rotation := false
		var v_prev_rotation := 0.0
		var v_have_offset := false
		var v_prev_offset := Vector2.ZERO
		for i_key: Dictionary in v_keys:
			var v_frame_no: int = int(i_key.get('frame', 1))
			var v_secs: float = float(i_key.get('secs', v_default_secs))
			var v_rect_data: Dictionary = v_frames.get(str(v_frame_no), {})
			if v_rect_data.is_empty():
				_print('anim "%s": frame %s has no rect in the sidecar, skipping key' % [v_name, v_frame_no])
				v_time += v_secs
				continue
			var v_frame_rotated: bool = bool(v_rect_data.get('rotated', false))
			if v_frame_rotated:
				_print('anim "%s": frame %s is rotated in the sheet; compensating with a -90-degree rotation track' % [v_name, v_frame_no])
			var v_ox: float = float(v_rect_data.get('ox', 0.0))
			var v_oy: float = float(v_rect_data.get('oy', 0.0))
			var v_w: float = float(v_rect_data.get('w', 0.0))
			var v_h: float = float(v_rect_data.get('h', 0.0))
			var v_atlas := AtlasTexture.new()
			v_atlas.atlas = v_sheet
			v_atlas.region = Rect2(float(v_rect_data.get('x', 0.0)), float(v_rect_data.get('y', 0.0)), v_w, v_h)
			if (v_ox != 0.0 or v_oy != 0.0) and not v_frame_rotated:
				_apply_trim_margin(v_atlas, v_rect_data, v_name, v_frame_no)
			v_animation.track_insert_key(v_track_idx, v_time, v_atlas)
			var v_rot: float = -PI / 2.0 if v_frame_rotated else 0.0
			if not v_have_rotation or v_rot != v_prev_rotation:
				v_animation.track_insert_key(v_indices[4], v_time, v_rot)
				v_prev_rotation = v_rot
				v_have_rotation = true
			var v_off := Vector2.ZERO
			if v_frame_rotated:
				v_off = _rotated_draw_offset(v_rect_data, v_name, v_frame_no, v_snap_2d)
			if not v_have_offset or v_off != v_prev_offset:
				v_animation.track_insert_key(v_indices[3], v_time, v_off)
				v_prev_offset = v_off
				v_have_offset = true
			v_time += v_secs
		v_imported.push_back(v_name)

	if m_autoplay_animation != '':
		var v_wanted: String = m_prefix + m_autoplay_animation + m_postfix
		if v_imported.has(v_wanted):
			v_animator.autoplay = v_wanted
			_print('setting autoplay to %s' % v_wanted)
		else:
			_print('autoplay animation "%s" was not imported; autoplay left as "%s"' % [v_wanted, v_animator.autoplay])

	notify_property_list_changed()
	v_animator.notify_property_list_changed()
	v_animator.current_animation = v_old_anim
	_print('done importing %s' % v_texture_path)
	return OK



func execute_region_import() -> int:
	if not Engine.is_editor_hint():
		return ERR_UNAVAILABLE
	return _execute_region_import()


## Region import core (editor-hint-free so headless tests can drive it;
## the wrapper above keeps the editor-only gate for the toolbar).
## AnimationPlayer import driving the sprite itself: the sprite keeps
## the whole sheet texture while region_enabled/region_rect/offset
## tracks select each frame (all discrete, like the atlas keys).
func _execute_region_import() -> int:
	var v_animator: AnimationPlayer = _find_animator()
	if v_animator == null:
		_print('AnimationPlayer not found. aborting')
		return ERR_CANT_RESOLVE
	var v_sprite: Sprite2D = _find_sprite()
	if v_sprite == null:
		_print('sprite not found. aborting')
		return ERR_CANT_RESOLVE
	# Same snap-aware anchoring as the atlas import (see above).
	var v_snap_2d: bool = bool(ProjectSettings.get_setting("rendering/2d/snap/snap_2d_transforms_to_pixel", false))
	var v_json_data: Dictionary = _get_json_data()
	if v_json_data.is_empty():
		return ERR_PARSE_ERROR
	var v_texture_path: String = str(v_json_data.get('texture_path', v_json_data.get('json_path', '')))
	var v_animations: Dictionary = v_json_data['animations']
	var v_frames: Dictionary = v_json_data['frames']
	var v_default_secs: float = float(v_json_data.get('default_frame_time', 0.25))
	var v_sheet: Texture2D = _load_sheet_from_json(v_json_data)
	if v_sheet == null:
		if v_json_data.has('sheet'):
			return ERR_FILE_NOT_FOUND
		if v_sprite.texture == null:
			_print('sprite texture not assigned. aborting')
			return ERR_CANT_RESOLVE
		v_sheet = v_sprite.texture # legacy sidecar: keep the assigned texture
	v_sprite.texture = v_sheet
	m_animator_path = get_path_to(v_animator)
	m_sprite_path = get_path_to(v_sprite)
	notify_property_list_changed()
	v_sprite.region_enabled = true
	if (v_sprite.flip_h or v_sprite.flip_v) and _frames_have_trim(v_frames):
		push_warning('sprite "%s" is flipped (flip_h=%s, flip_v=%s): region offsets assume unflipped drawing (Godot mirrors each crop about its own rect and does not mirror offset), so trimmed frames with different offsets will drift while flipped; drive facing from a parent scale instead (atlas/SpriteFrames imports pad every frame full-size and are unaffected)' % [v_sprite.name, str(v_sprite.flip_h), str(v_sprite.flip_v)])
	var v_old_anim: String = v_animator.current_animation
	var v_root: Node = v_animator.get_node_or_null(v_animator.root_node)
	if v_root == null:
		v_root = v_animator
	var v_root_to_sprite: String = str(v_root.get_path_to(v_sprite))
	var v_lib: AnimationLibrary = _default_library(v_animator)
	_cleanup_library(v_lib)
	var v_imported: Array[String] = []
	for i_anim_key: String in v_animations.keys():
		var v_entry: Dictionary = v_animations[i_anim_key]
		var v_name: String = _anim_display_name(v_entry, i_anim_key)
		var v_keys: Array = v_entry.get('frames', [])
		var v_total_time: float = _anim_total_secs(v_keys, v_default_secs)
		var v_loops: bool = _anim_loops(v_entry)
		_print('import anim "%s": %s frames, %s total secs%s' % [v_name, v_keys.size(), v_total_time, '' if v_loops else ' (no loop)'])
		var v_animation: Animation = _get_or_create_player_anim(v_animator, v_lib, v_name)
		var v_paths: Array[NodePath] = [
			NodePath(v_root_to_sprite + ':texture'),
			NodePath(v_root_to_sprite + ':region_enabled'),
			NodePath(v_root_to_sprite + ':region_rect'),
			NodePath(v_root_to_sprite + ':offset'),
			NodePath(v_root_to_sprite + ':rotation'),
		]
		var v_indices: Array[int] = []
		for i_path: NodePath in v_paths:
			var v_old: int = v_animation.find_track(i_path, Animation.TrackType.TYPE_VALUE)
			if v_old > -1:
				v_animation.remove_track(v_old) # removing the old tracks is easier
			var v_idx: int = v_animation.add_track(Animation.TrackType.TYPE_VALUE, v_animation.get_track_count())
			v_animation.track_set_path(v_idx, i_path)
			v_animation.value_track_set_update_mode(v_idx, Animation.UpdateMode.UPDATE_DISCRETE)
			v_animation.track_set_interpolation_type(v_idx, Animation.InterpolationType.INTERPOLATION_NEAREST)
			v_indices.push_back(v_idx)
		v_animation.loop_mode = Animation.LOOP_LINEAR if v_loops else Animation.LOOP_NONE
		v_animation.length = v_total_time
		v_animation.track_insert_key(v_indices[0], 0.0, v_sheet)
		v_animation.track_insert_key(v_indices[1], 0.0, true)
		# Same fixed-grid guard as the atlas import: a sprite previously
		# driven by frame/frame_coords/hframes/vframes must start clean.
		_reset_sprite_fixed_geometry(v_sprite)
		_add_fixed_geometry_reset_tracks(v_animation, v_root_to_sprite)
		var v_time: float = 0.0
		var v_have_offset := false
		var v_prev_offset := Vector2.ZERO
		var v_have_rotation := false
		var v_prev_rotation := 0.0
		for i_key: Dictionary in v_keys:
			var v_frame_no: int = int(i_key.get('frame', 1))
			var v_secs: float = float(i_key.get('secs', v_default_secs))
			var v_rect_data: Dictionary = v_frames.get(str(v_frame_no), {})
			if v_rect_data.is_empty():
				_print('anim "%s": frame %s has no rect in the sidecar, skipping key' % [v_name, v_frame_no])
				v_time += v_secs
				continue
			var v_frame_rotated: bool = bool(v_rect_data.get('rotated', false))
			if v_frame_rotated:
				_print('anim "%s": frame %s is rotated in the sheet; compensating with a -90-degree rotation track' % [v_name, v_frame_no])
			var v_ox: float = float(v_rect_data.get('ox', 0.0))
			var v_oy: float = float(v_rect_data.get('oy', 0.0))
			var v_offset := Vector2.ZERO
			if v_frame_rotated:
				# Rotated crops always anchor through the spun offset (even
				# at ox=oy=0 a trim off the top-left needs it); the ox/oy
				# gate below stays untouched for unrotated frames.
				v_offset = _rotated_draw_offset(v_rect_data, v_name, v_frame_no, v_snap_2d)
			elif v_ox != 0.0 or v_oy != 0.0:
				v_offset = _trim_draw_offset(v_rect_data, v_name, v_frame_no)
			v_animation.track_insert_key(v_indices[2], v_time, Rect2(float(v_rect_data.get('x', 0.0)), float(v_rect_data.get('y', 0.0)), float(v_rect_data.get('w', 0.0)), float(v_rect_data.get('h', 0.0))))
			# Discrete tracks hold their value until the next key, so a key
			# repeating the previous value is pure noise: always write the
			# first frame (it sets the t=0 state), then only on change.
			if not v_have_offset or v_offset != v_prev_offset:
				v_animation.track_insert_key(v_indices[3], v_time, v_offset)
				v_prev_offset = v_offset
				v_have_offset = true
			var v_rot: float = -PI / 2.0 if v_frame_rotated else 0.0
			if not v_have_rotation or v_rot != v_prev_rotation:
				v_animation.track_insert_key(v_indices[4], v_time, v_rot)
				v_prev_rotation = v_rot
				v_have_rotation = true
			v_time += v_secs
		v_imported.push_back(v_name)
	if m_autoplay_animation != '':
		var v_wanted: String = m_prefix + m_autoplay_animation + m_postfix
		if v_imported.has(v_wanted):
			v_animator.autoplay = v_wanted
			_print('setting autoplay to %s' % v_wanted)
		else:
			_print('autoplay animation "%s" was not imported; autoplay left as "%s"' % [v_wanted, v_animator.autoplay])
	notify_property_list_changed()
	v_animator.notify_property_list_changed()
	v_animator.current_animation = v_old_anim
	_print('done importing %s' % v_texture_path)
	return OK


func execute_animated_sprite_import() -> int:
	## AnimatedSprite2D import: one SpriteFrames animation per sidecar
	## animation (speed 1.0 with per-frame duration = secs, loop from
	## loop/pingpong). The AnimationPlayer and Sprite2D are ignored; the
	## sheet texture always comes from the sidecar `sheet`, loaded from disk.
	if not Engine.is_editor_hint():
		return ERR_UNAVAILABLE
	var v_animated: AnimatedSprite2D = _find_animated_sprite()
	if v_animated == null:
		_print('animated sprite not found. aborting')
		return ERR_CANT_RESOLVE
	var v_json_data: Dictionary = _get_json_data()
	if v_json_data.is_empty():
		if m_sidecar_json_path == '':
			_print('sidecar json path not assigned. aborting')
		return ERR_PARSE_ERROR
	var v_texture_path: String = str(v_json_data.get('texture_path', v_json_data.get('json_path', '')))
	var v_sheet_tex: Texture2D = _load_sheet_from_json(v_json_data)
	if v_sheet_tex == null:
		if not v_json_data.has('sheet'):
			_print('sidecar has no sheet entry; re-export to include the sheet texture path')
		return ERR_FILE_NOT_FOUND
	var v_animations: Dictionary = v_json_data['animations']
	var v_frames: Dictionary = v_json_data['frames']
	var v_default_secs: float = float(v_json_data.get('default_frame_time', 0.25))
	m_animated_sprite_path = get_path_to(v_animated)
	notify_property_list_changed()
	var v_lib: SpriteFrames = v_animated.sprite_frames
	if v_lib == null:
		v_lib = SpriteFrames.new()
		v_animated.sprite_frames = v_lib
	if m_clean_matching_animations:
		for i_anim_name: StringName in v_lib.get_animation_names():
			if String(i_anim_name).begins_with(m_prefix) and String(i_anim_name).ends_with(m_postfix):
				_print('removing %s' % i_anim_name)
				v_lib.remove_animation(i_anim_name)
	if m_wipe_all_animations:
		m_wipe_all_animations = false # just to be safe, force checking every time
		for i_anim_name: StringName in v_lib.get_animation_names():
			if i_anim_name == &'default':
				continue # keep the stock animation
			_print('removing %s' % i_anim_name)
			v_lib.remove_animation(i_anim_name)
	var v_imported: Array[String] = []
	for i_anim_key: String in v_animations.keys():
		var v_entry: Dictionary = v_animations[i_anim_key]
		var v_name: String = _anim_display_name(v_entry, i_anim_key)
		var v_keys: Array = v_entry.get('frames', [])
		var v_total_time: float = 0.0
		for i_key: Dictionary in v_keys:
			v_total_time += float(i_key.get('secs', v_default_secs))
		var v_loops: bool = _anim_loops(v_entry)
		_print('import anim "%s": %s frames, %s total secs%s' % [v_name, v_keys.size(), v_total_time, '' if v_loops else ' (no loop)'])
		if v_lib.has_animation(v_name):
			v_lib.remove_animation(v_name)
		v_lib.add_animation(v_name)
		v_lib.set_animation_loop(v_name, v_loops)
		v_lib.set_animation_speed(v_name, 1.0) # per-frame durations carry the timing
		for i_key: Dictionary in v_keys:
			var v_frame_no: int = int(i_key.get('frame', 1))
			var v_secs: float = maxf(float(i_key.get('secs', v_default_secs)), 0.001)
			var v_rect_data: Dictionary = v_frames.get(str(v_frame_no), {})
			if v_rect_data.is_empty():
				_print('anim "%s": frame %s has no rect in the sidecar, skipping frame' % [v_name, v_frame_no])
				continue
			if bool(v_rect_data.get('rotated', false)):
				push_warning('anim "%s": frame %s is rotated in the sheet and AtlasTexture cannot rotate it; frame uses the unrotated rect' % [v_name, v_frame_no])
			var v_ox: float = float(v_rect_data.get('ox', 0.0))
			var v_oy: float = float(v_rect_data.get('oy', 0.0))
			var v_atlas := AtlasTexture.new()
			v_atlas.atlas = v_sheet_tex
			v_atlas.region = Rect2(float(v_rect_data.get('x', 0.0)), float(v_rect_data.get('y', 0.0)), float(v_rect_data.get('w', 0.0)), float(v_rect_data.get('h', 0.0)))
			if v_ox != 0.0 or v_oy != 0.0:
				_apply_trim_margin(v_atlas, v_rect_data, v_name, v_frame_no)
			v_lib.add_frame(v_name, v_atlas, v_secs)
		v_imported.push_back(v_name)
	if m_autoplay_animation != '':
		var v_wanted: String = m_prefix + m_autoplay_animation + m_postfix
		if v_imported.has(v_wanted):
			v_animated.autoplay = v_wanted
			_print('setting autoplay to %s' % v_wanted)
		else:
			_print('autoplay animation "%s" was not imported; autoplay left as "%s"' % [v_wanted, v_animated.autoplay])
	notify_property_list_changed()
	_print('done importing %s' % v_texture_path)
	return OK


func _anim_display_name(p_entry: Dictionary, p_key: String) -> String:
	return m_prefix + str(p_entry.get('name', p_key)) + m_postfix


func _anim_total_secs(p_keys: Array, p_default_secs: float) -> float:
	var v_total_time: float = 0.0
	for i_key: Dictionary in p_keys:
		v_total_time += float(i_key.get('secs', p_default_secs))
	if p_keys.size() <= 1:
		# Single keys still need a visible length, but a real summed
		# duration always wins over the 0.1 fallback.
		v_total_time = maxf(v_total_time, 0.1)
	return v_total_time


func _anim_loops(p_entry: Dictionary) -> bool:
	## `loop`/`pingpong` decide the Godot loop mode: anything looping plays
	## forever, both off plays once. The `reverse` flag needs no handling
	## (the unwound frame list already encodes direction and repeats).
	return bool(p_entry.get('loop', false)) or bool(p_entry.get('pingpong', false))


## Fixed-grid state from a previous fixed-geometry spritesheet setup
## (`frame`, `frame_coords`, `hframes`, `vframes`) that must never leak
## into our playback: [track suffix, reset value] pairs, discrete with a
## single key at time 0.
static func _fixed_geometry_reset_keys() -> Array:
	return [
		[':frame', 0],
		[':frame_coords', Vector2i.ZERO],
		[':hframes', 1],
		[':vframes', 1],
	]


## Adds the fixed-geometry reset tracks to an animation (replacing stale
## tracks on the same paths first, like the main track builders do).
func _add_fixed_geometry_reset_tracks(p_animation: Animation, p_sprite_path: String) -> void:
	for i_reset: Array in _fixed_geometry_reset_keys():
		var v_path := NodePath(p_sprite_path + str(i_reset[0]))
		var v_old: int = p_animation.find_track(v_path, Animation.TrackType.TYPE_VALUE)
		if v_old > -1:
			p_animation.remove_track(v_old)
		var v_idx: int = p_animation.add_track(Animation.TrackType.TYPE_VALUE, p_animation.get_track_count())
		p_animation.track_set_path(v_idx, v_path)
		p_animation.value_track_set_update_mode(v_idx, Animation.UpdateMode.UPDATE_DISCRETE)
		p_animation.track_set_interpolation_type(v_idx, Animation.InterpolationType.INTERPOLATION_NEAREST)
		p_animation.track_insert_key(v_idx, 0.0, i_reset[1])


## Resets the live fixed-geometry state on a sprite (mirrors the reset
## tracks, so the current pose is clean even before any key applies).
func _reset_sprite_fixed_geometry(p_sprite: Sprite2D) -> void:
	p_sprite.frame = 0
	p_sprite.frame_coords = Vector2i.ZERO
	p_sprite.hframes = 1
	p_sprite.vframes = 1


func _cleanup_library(p_lib: AnimationLibrary) -> void:
	if m_clean_matching_animations and is_instance_valid(p_lib):
		for i_anim_name: String in p_lib.get_animation_list():
			if String(i_anim_name).begins_with(m_prefix) and String(i_anim_name).ends_with(m_postfix):
				_print('removing %s' % i_anim_name)
			p_lib.remove_animation(i_anim_name)
	if m_wipe_all_animations and is_instance_valid(p_lib):
		m_wipe_all_animations = false # just to be safe, force checking every time
		for i_anim_name: String in p_lib.get_animation_list():
			if i_anim_name == 'RESET':
				continue # skip reset anim
			_print('removing %s' % i_anim_name)
			p_lib.remove_animation(i_anim_name)


func _get_or_create_player_anim(p_animator: AnimationPlayer, p_lib: AnimationLibrary, p_name: String) -> Animation:
	if p_animator.has_animation(p_name):
		return p_animator.get_animation(p_name) as Animation
	var v_animation := Animation.new()
	v_animation.resource_name = p_name
	p_lib.add_animation(p_name, v_animation)
	return v_animation


func _apply_trim_margin(p_atlas: AtlasTexture, p_rect_data: Dictionary, p_anim_name: String, p_frame_no: int) -> void:
	## Margin compensation for one trimmed crop (call only with non-zero
	## ox/oy). Warns and leaves the crop as-is when the rect carries no
	## usable fw/fh (legacy sidecars). Rotated rects also fall back
	## silently: every caller warns about rotation itself with the accurate
	## message, so a second warning here would only mislabel the cause.
	var v_ox: float = float(p_rect_data.get('ox', 0.0))
	var v_oy: float = float(p_rect_data.get('oy', 0.0))
	var v_w: float = float(p_rect_data.get('w', 0.0))
	var v_h: float = float(p_rect_data.get('h', 0.0))
	var v_fw: float = float(p_rect_data.get('fw', 0.0))
	var v_fh: float = float(p_rect_data.get('fh', 0.0))
	if bool(p_rect_data.get('rotated', false)):
		return
	if v_fw > 0.0 and v_fh > 0.0:
		# Godot sizes the virtual texture as region.size + margin.size and
		# draws the region at margin.position, so margin.size must be the
		# FULL pre-trim size minus the crop (not just the right/bottom
		# remainder): otherwise the virtual box comes out short by (ox, oy)
		# and every trimmed frame shifts by half that shortfall.
		p_atlas.margin = Rect2(v_ox, v_oy, maxf(0.0, v_fw - v_w), maxf(0.0, v_fh - v_h))
	else:
		push_warning('anim "%s": frame %s has a crop offset (ox=%s, oy=%s) with no full-frame size in the sidecar; key uses the crop rect as-is' % [p_anim_name, p_frame_no, p_rect_data.get('ox'), p_rect_data.get('oy')])


## True when any sidecar frame carries a crop offset (needs anchoring).
static func _frames_have_trim(p_frames: Dictionary) -> bool:
	for i_key: String in p_frames.keys():
		var v_rect: Dictionary = p_frames[i_key]
		if float(v_rect.get('ox', 0.0)) != 0.0 or float(v_rect.get('oy', 0.0)) != 0.0:
			return true
	return false

func _trim_draw_offset(p_rect_data: Dictionary, p_anim_name: String, p_frame_no: int) -> Vector2:	## Draw offset anchoring a trimmed crop on its full box (assumes the
	## sprite draws centered, the Sprite2D default). Falls back to zero
	## with a warning when the rect carries no usable fw/fh (legacy
	## sidecars). Rotated rects also fall back silently: every caller
	## warns about rotation itself with the accurate message.
	## (Rotated frames with rotation compensation use _rotated_draw_offset
	## below instead of this helper.)
	var v_ox: float = float(p_rect_data.get('ox', 0.0))
	var v_oy: float = float(p_rect_data.get('oy', 0.0))
	var v_w: float = float(p_rect_data.get('w', 0.0))
	var v_h: float = float(p_rect_data.get('h', 0.0))
	var v_fw: float = float(p_rect_data.get('fw', 0.0))
	var v_fh: float = float(p_rect_data.get('fh', 0.0))
	if bool(p_rect_data.get('rotated', false)):
		return Vector2.ZERO
	if v_fw > 0.0 and v_fh > 0.0:
		return Vector2(v_ox + v_w * 0.5 - v_fw * 0.5, v_oy + v_h * 0.5 - v_fh * 0.5)
	push_warning('anim "%s": frame %s has a crop offset (ox=%s, oy=%s) with no full-frame size in the sidecar; key uses the crop rect as-is' % [p_anim_name, p_frame_no, p_rect_data.get('ox'), p_rect_data.get('oy')])
	return Vector2.ZERO


## Draw offset anchoring a ROTATED crop on its full box. The sidecar
## stores the crop rotated 90 degrees clockwise (w/h are post-rotation)
## while ox/oy stay in unrotated full-frame space, so un-rotate the dims
## first (w_u = h, h_u = w), anchor like a normal frame, then spin the
## vector by +90 degrees: the sprite itself carries -90 degrees, and
## R(-90) * R(+90) * o_u puts the content center exactly where an
## unrotated frame would land. With p_snap_2d (matching the project's
## "Snap 2D Transforms to Pixel"), anchor on the snapped unrotated
## center instead, since snap rounds the siblings' drawn top-left to
## integers first. Falls back to zero with a warning when
## the rect carries no usable fw/fh (legacy sidecars).
static func _rotated_draw_offset(p_rect_data: Dictionary, p_anim_name: String, p_frame_no: int, p_snap_2d: bool = false) -> Vector2:
	var v_ox: float = float(p_rect_data.get('ox', 0.0))
	var v_oy: float = float(p_rect_data.get('oy', 0.0))
	var v_wu: float = float(p_rect_data.get('h', 0.0))
	var v_hu: float = float(p_rect_data.get('w', 0.0))
	var v_fw: float = float(p_rect_data.get('fw', 0.0))
	var v_fh: float = float(p_rect_data.get('fh', 0.0))
	if not (v_fw > 0.0 and v_fh > 0.0):
		push_warning('anim "%s": frame %s is rotated but has no full-frame size in the sidecar; offset falls back to zero' % [p_anim_name, p_frame_no])
		return Vector2.ZERO
	var v_ou := Vector2(v_ox + v_wu * 0.5 - v_fw * 0.5, v_oy + v_hu * 0.5 - v_fh * 0.5)
	var v_anchor := v_ou
	if p_snap_2d:
		# Snap rounds the drawn top-left (offset - size/2) to integers, so
		# anchor on the snapped unrotated center instead: with snap on, the
		# sibling frames render at SnappedTopLeft + size/2, and spinning
		# that point keeps the rotated frame exactly aligned with them.
		v_anchor = (v_ou - Vector2(v_wu, v_hu) * 0.5 + Vector2(0.5, 0.5)).floor() + Vector2(v_wu, v_hu) * 0.5
	return Vector2(-v_anchor.y, v_anchor.x)


func _find_animated_sprite() -> AnimatedSprite2D:
	if m_animated_sprite_path != NodePath():
		return get_node_or_null(m_animated_sprite_path) as AnimatedSprite2D
	if (self as Variant) is AnimatedSprite2D:
		return (self as Variant)
	if get_parent() is AnimatedSprite2D:
		return get_parent()
	if get_parent() != null and get_parent().get_parent() is AnimatedSprite2D:
		return get_parent().get_parent()
	return _search_bfs(get_parent(), func(p_node: Node) -> bool: return p_node is AnimatedSprite2D) as AnimatedSprite2D


func _find_animator() -> AnimationPlayer:
	if m_animator_path != NodePath():
		return get_node_or_null(m_animator_path) as AnimationPlayer
	if (self as Variant) is AnimationPlayer:
		return (self as Variant)
	if get_parent() is AnimationPlayer:
		return get_parent()
	if get_parent() != null and get_parent().get_parent() is AnimationPlayer:
		return get_parent().get_parent()
	return _search_bfs(get_parent(), func(p_node: Node) -> bool: return p_node is AnimationPlayer) as AnimationPlayer


func _find_sprite() -> Sprite2D:
	if m_sprite_path != NodePath():
		return get_node_or_null(m_sprite_path) as Sprite2D
	if (self as Variant) is Sprite2D:
		return (self as Variant)
	if get_parent() is Sprite2D:
		return get_parent()
	if get_parent() != null and get_parent().get_parent() is Sprite2D:
		return get_parent().get_parent()
	return _search_bfs(get_parent(), func(p_node: Node) -> bool: return p_node is Sprite2D) as Sprite2D


func _search_bfs(p_root: Node, p_matches: Callable) -> Node:
	if p_root == null:
		return null
	var v_queue: Array[Node] = [p_root]
	var v_depth: Dictionary = {p_root.get_instance_id(): 0}
	while not v_queue.is_empty():
		var v_node: Node = v_queue.pop_front()
		if p_matches.call(v_node):
			return v_node
		if int(v_depth[v_node.get_instance_id()]) >= 2:
			continue
		for i_child: Node in v_node.get_children():
			v_depth[i_child.get_instance_id()] = int(v_depth[v_node.get_instance_id()]) + 1
			v_queue.push_back(i_child)
	return null


func _default_library(p_animator: AnimationPlayer) -> AnimationLibrary:
	var v_names: Array[StringName] = p_animator.get_animation_library_list()
	if v_names.size() > 0:
		return p_animator.get_animation_library(v_names[0])
	var v_lib := AnimationLibrary.new()
	p_animator.add_animation_library('', v_lib)
	return v_lib


func _get_json_data() -> Dictionary:
	## Explicit sidecar reference wins: the sprite texture is never used
	## for discovery, so a stale AtlasTexture on the sprite cannot leak
	## into the import. Without it, fall back to the sprite texture path.
	if m_sidecar_json_path != '':
		return _read_sidecar(m_sidecar_json_path)
	if m_sprite_path == NodePath():
		_print('sprite path not provided. aborting')
		return {}
	var v_sprite: Sprite2D = get_node_or_null(m_sprite_path) as Sprite2D
	if v_sprite == null or v_sprite.texture == null:
		_print('sprite or its texture not found. aborting')
		return {}
	var v_data: Dictionary = _read_sidecar(_sidecar_json_path(v_sprite.texture.resource_path))
	if v_data.is_empty():
		return {}
	v_data['texture_path'] = v_sprite.texture.resource_path
	return v_data


func _resolve_resource_path(p_path: String) -> String:
	# aceita tanto res:// quanto uid:// (o editor pode serializar @export_file como uid://)
	if not p_path.begins_with('uid://'):
		return p_path
	var v_uid: int = ResourceUID.text_to_id(p_path)
	if v_uid == ResourceUID.INVALID_ID or not ResourceUID.has_id(v_uid):
		return ''
	return ResourceUID.uid_to_path(p_path)


func _read_sidecar(p_json_path: String) -> Dictionary:
	if p_json_path == '':
		_print('sidecar path not provided. aborting')
		return {}
	var v_json_path: String = _resolve_resource_path(p_json_path)
	if v_json_path == '':
		_print('json uid at %s could not be resolved. aborting' % p_json_path)
		return {}
	if not FileAccess.file_exists(v_json_path):
		_print('json file at %s does not exist. aborting' % v_json_path)
		return {}
	_print('loading json at %s' % v_json_path)
	var v_converter := JSON.new()
	var v_err: int = v_converter.parse(FileAccess.open(v_json_path, FileAccess.READ).get_as_text())
	if v_err != OK:
		_print('error parsing json:\n' + str(v_converter.get_error_line()) + '\n' + str(v_converter.get_error_message()))
		return {}
	var v_data: Dictionary = v_converter.get_data()
	if not v_data.has('frames') or not v_data.has('animations'):
		_print('json is not a gnumarus spritesheet sidecar (missing frames/animations). aborting')
		return {}
	v_data['json_path'] = v_json_path
	return v_data


func _sidecar_json_path(p_texture_path: String) -> String:
	## `::SubResource` suffixes (inline AtlasTextures) are stripped so the
	## stem lookup works on the outer file.
	var v_lookup: String = p_texture_path.split('::')[0]
	var v_dot: int = v_lookup.rfind('.')
	if v_dot < 0:
		return ''
	return v_lookup.substr(0, v_dot) + '.json'


func _load_sheet_from_json(p_json_data: Dictionary) -> Texture2D:
	## Authoritative sheet texture: `<json dir>/<sheet>`. Returns null
	## when the sidecar predates the sheet field (callers fall back to
	## the assigned texture) or the file cannot be loaded.
	var v_rel: String = str(p_json_data.get('sheet', ''))
	if v_rel == '':
		return null
	var v_json_path: String = str(p_json_data.get('json_path', ''))
	if v_json_path == '':
		v_json_path = _sidecar_json_path(str(p_json_data.get('texture_path', '')))
	v_json_path = _resolve_resource_path(v_json_path)
	if v_json_path == '':
		return null
	var v_path: String = _resolve_resource_path(v_rel)
	if v_path == '':
		_print('sheet texture uid at %s (from json) could not be resolved. aborting' % v_rel)
		return null
	if not v_path.is_absolute_path():
		if v_path.begins_with('./'):
			v_path = v_path.trim_prefix('./')
		v_path = v_json_path.get_base_dir().path_join(v_path).simplify_path()
	if not FileAccess.file_exists(v_path):
		_print('sheet texture at %s (from json) not found. aborting' % v_path)
		return null
	return load(v_path) as Texture2D


func _sanitize_const_name(p_name: String) -> String:
	var v_out: String = ''
	for i_idx: int in range(p_name.length()):
		var v_ch: String = p_name.substr(i_idx, 1)
		var v_code: int = v_ch.unicode_at(0)
		var v_ok: bool = (v_code >= 65 and v_code <= 90) or (v_code >= 97 and v_code <= 122) or (v_code >= 48 and v_code <= 57) or v_ch == '_'
		v_out += v_ch.to_upper() if v_ok else '_'
	return v_out


func _print(p_msg: String) -> void:
	print('- GnumarusPaintAnimationImporter: %s' % p_msg)
