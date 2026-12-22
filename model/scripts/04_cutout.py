"""Front view of the robot with a transparent background and a dark screen. The website draws its live screens on top.
Usage: blender -b MITRAM_home.blend --python scripts/04_cutout.py"""
import bpy, os, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = bpy.data; s = bpy.context.scene
b = D.materials['Screen_UI'].node_tree.nodes['Principled BSDF']
for l in list(b.inputs['Emission Color'].links): D.materials['Screen_UI'].node_tree.links.remove(l)
b.inputs['Emission Strength'].default_value = 0
s.render.engine = 'CYCLES'; s.cycles.samples = 160; s.cycles.use_denoising = True
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = True
    s.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 1000, 1300, 100
s.render.use_compositing = False; s.render.use_sequencer = False; s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = 0.35
w = D.worlds.new('cut'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, .95, .88, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
def area(loc, size, e, c):
    l = D.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = c; o = D.objects.new('a', l); s.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, .25)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-1.1, -1.2, 1.3), .8, 26, (1, .92, .8)); area((1.4, -.7, .7), 1.2, 7, (.93, .97, 1)); area((.3, 1.2, 1.1), .6, 12, (1, .95, .88))
c = D.objects.new('c', D.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.lens = 85; c.data.clip_start = .01
c.location = (0, -1.95, .262); c.rotation_euler = (math.radians(90), 0, 0); c.data.sensor_fit = 'VERTICAL'; c.data.sensor_height = 24
bpy.context.view_layer.update()
box = [o for o in D.objects if o.name.startswith('Display') or 'Glass' in o.name or 'Screen' in o.name]
r = {}
for o in box:
    if o.type != 'MESH': continue
    q = [world_to_camera_view(s, c, o.matrix_world @ Vector(v)) for v in o.bound_box]
    r[o.name] = [round(min(v.x for v in q), 4), round(1 - max(v.y for v in q), 4), round(max(v.x for v in q), 4), round(1 - min(v.y for v in q), 4)]
print('BOX', json.dumps(r))
s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = os.environ.get('CUT_OUT', os.path.join(OUT, 'cutout.png'))
bpy.ops.render.render(write_still=True)
