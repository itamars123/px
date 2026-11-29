"""
Animated Claude-style spark for Blender (4.x / 5.x).

How to use
  * In Blender: open the "Scripting" tab, open this file, press "Run Script".
    Then press Space to play, or Render > Render Animation (Ctrl+F12).
  * From a terminal (renders straight to an MP4):
        blender -b -P claude_spark.py -- --render
    Optional: --out /path/to/file.mp4  --res 50 (percent)  --cycles

The animation (5 s @ 24 fps):
  0.0-1.7 s  coral rays burst out of the centre one by one
  1.7-5.0 s  the spark turns slowly and "breathes", while the word "Claude" rises in
"""

import math
import random
import sys

import bpy

# ---------------------------------------------------------------- settings
CORAL = (0.851, 0.467, 0.341)    # #D97757
CREAM = (0.980, 0.976, 0.961)    # #FAF9F5
INK = (0.078, 0.078, 0.075)      # #141413
N_RAYS = 12
FPS = 24
END_FRAME = 120
SEED = 7

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


def srgb_to_linear(c):
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


# ---------------------------------------------------------------- clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, END_FRAME
scene.render.fps = FPS


def material(name, rgb, emission=0.0, roughness=0.45):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    lin = srgb_to_linear(rgb) + (1.0,)
    bsdf.inputs["Base Color"].default_value = lin
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = lin
        bsdf.inputs["Emission Strength"].default_value = emission
    return mat


coral_mat = material("Claude Coral", CORAL, roughness=0.35)
ink_mat = material("Ink", INK, roughness=0.6)


def smooth(fcurves_owner):
    """Ease every keyframe (works with the Blender 4.4+ layered actions too)."""
    ad = fcurves_owner.animation_data
    if not ad or not ad.action:
        return
    curves = getattr(ad.action, "fcurves", None)
    if curves is None:  # Blender 5 layered actions
        curves = [fc for layer in ad.action.layers for strip in layer.strips
                  for bag in strip.channelbags for fc in bag.fcurves]
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = "BACK" if kp.co[0] < 45 else "SINE"
            kp.easing = "EASE_OUT" if kp.co[0] < 45 else "EASE_IN_OUT"


# ---------------------------------------------------------------- the spark
spark = bpy.data.objects.new("Claude Spark", None)
scene.collection.objects.link(spark)

rng = random.Random(SEED)
for i in range(N_RAYS):
    angle = i * 2 * math.pi / N_RAYS + rng.uniform(-0.06, 0.06)
    length = rng.uniform(0.72, 0.9)

    # A tapered blade: wide-ish at the centre, rounded thin tip.
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.17, radius2=0.05,
                                    depth=length, location=(0, 0, 0))
    ray = bpy.context.active_object
    ray.name = f"Ray {i:02d}"
    # Move the mesh so its base sits at the origin and it points along +X.
    ray.data.transform(
        __import__("mathutils").Matrix.Translation((0, 0, length / 2)))
    ray.data.transform(__import__("mathutils").Matrix.Rotation(math.pi / 2, 4, "Y"))
    ray.scale = (1, 1, 0.35)          # flatten into a blade
    bpy.ops.object.transform_apply(scale=True)
    bev = ray.modifiers.new("Bevel", "BEVEL")
    bev.width, bev.segments = 0.02, 3
    ray.modifiers.new("Smooth", "SUBSURF").levels = 1
    bpy.ops.object.shade_smooth()
    ray.data.materials.append(coral_mat)

    ray.parent = spark
    ray.rotation_euler = (0, 0, angle)

    # Burst-out animation, staggered around the circle.
    start = 4 + i * 3
    ray.scale = (0.0, 0.0, 0.0)
    ray.keyframe_insert("scale", frame=start)
    ray.scale = (1.0, 1.0, 1.0)
    ray.keyframe_insert("scale", frame=start + 12)
    smooth(ray)

# Small core so the centre looks solid.
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(0, 0, 0))
core = bpy.context.active_object
core.name = "Core"
core.scale = (1, 1, 0.4)
bpy.ops.object.shade_smooth()
core.data.materials.append(coral_mat)
core.parent = spark

# Spin + breathing on the whole spark.
spark.location = (0, 0.4, 0)
spark.rotation_euler = (0, 0, 0)
spark.keyframe_insert("rotation_euler", frame=1)
spark.rotation_euler = (0, 0, math.radians(-90))
spark.keyframe_insert("rotation_euler", frame=END_FRAME)
for f, s in [(40, 1.0), (62, 1.08), (84, 0.97), (104, 1.05), (END_FRAME, 1.0)]:
    spark.scale = (s, s, s)
    spark.keyframe_insert("scale", frame=f)
smooth(spark)

# ---------------------------------------------------------------- the word
bpy.ops.object.text_add(location=(0, -1.15, 0))
word = bpy.context.active_object
word.name = "Claude Word"
word.data.body = "Claude"
word.data.align_x = "CENTER"
word.data.align_y = "CENTER"
word.data.size = 0.62
word.data.extrude = 0.02
word.data.bevel_depth = 0.004
word.data.materials.append(ink_mat)
word.location = (0, -1.6, 0)
word.scale = (0.001, 0.001, 0.001)
word.keyframe_insert("location", frame=44)
word.keyframe_insert("scale", frame=44)
word.location = (0, -1.15, 0)
word.scale = (1, 1, 1)
word.keyframe_insert("location", frame=62)
word.keyframe_insert("scale", frame=62)
smooth(word)

# ---------------------------------------------------------------- backdrop
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, -0.2))
floor = bpy.context.active_object
floor.name = "Backdrop"
floor.data.materials.append(material("Cream", CREAM, roughness=0.9))

# ---------------------------------------------------------------- camera
cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = 50
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
track = cam.constraints.new("TRACK_TO")
aim = bpy.data.objects.new("Camera Aim", None)
scene.collection.objects.link(aim)
aim.location = (0, -0.15, 0)
track.target = aim
track.track_axis, track.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"
cam.location = (0, -1.6, 8.2)
cam.keyframe_insert("location", frame=1)
cam.location = (0, -1.1, 7.4)       # slow push-in
cam.keyframe_insert("location", frame=END_FRAME)

# ---------------------------------------------------------------- lights
world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = srgb_to_linear(CREAM) + (1,)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.35

for name, loc, energy, size in [("Key", (3, -3, 6), 350, 4), ("Fill", (-4, 2, 5), 120, 6)]:
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy, ld.size = energy, size
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    scene.collection.objects.link(lo)
    c = lo.constraints.new("TRACK_TO")
    c.target = spark
    c.track_axis, c.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"

# ---------------------------------------------------------------- render settings
r = scene.render
r.resolution_x, r.resolution_y = 1920, 1080
r.resolution_percentage = int(arg("--res", 100))
if "--cycles" in argv:
    r.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
else:
    r.engine = "BLENDER_EEVEE_NEXT" if bpy.app.version[:2] in ((4, 2), (4, 3), (4, 4), (4, 5)) \
        else "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
if hasattr(r.image_settings, "media_type"):
    r.image_settings.media_type = "VIDEO"
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format = "MPEG4"
r.ffmpeg.codec = "H264"
r.ffmpeg.constant_rate_factor = "HIGH"
r.filepath = arg("--out", "//claude_spark.mp4")

scene.frame_set(1)
print("Claude spark scene ready:", END_FRAME, "frames")

if "--render" in argv:
    bpy.ops.render.render(animation=True)
    print("Rendered to", bpy.path.abspath(r.filepath))
