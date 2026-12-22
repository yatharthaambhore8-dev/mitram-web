"""Front view in the room with the screen off, in morning and evening light. The website draws live screens on it.
Usage: blender -b MITRAM_room.blend --python scripts/05_story_stage.py -- <out_dir>"""
import bpy, sys, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
out = sys.argv[sys.argv.index('--') + 1]; D = bpy.data; s = bpy.context.scene; s.frame_set(1)
gl = next(o for o in D.objects if o.name.startswith('Touch_Glass')); rob = gl
while rob.parent: rob = rob.parent
rob.animation_data_clear(); rob.rotation_euler.z = 0
for m in D.materials:
    if m.name.startswith('Screen_UI'):
        b = m.node_tree.nodes['Principled BSDF']; [m.node_tree.links.remove(l) for l in list(b.inputs['Emission Color'].links)]; m.node_tree.animation_data_clear(); b.inputs['Emission Strength'].default_value = 0
bpy.context.view_layer.update()
bb = [gl.matrix_world @ Vector(v) for v in gl.bound_box]; ctr = sum(bb, Vector()) / 8; print('ctr', ctr)
cam = s.camera; cam.constraints.clear(); cam.animation_data_clear(); cam.rotation_euler = (math.radians(90), 0, 0); cam.location = (ctr.x, ctr.y - 1.75, ctr.z); cam.data.lens = 50
cam.data.shift_x = 0; cam.data.shift_y = .02; cam.data.dof.use_dof = True; cam.data.dof.focus_object = None; cam.data.dof.focus_distance = 1.75; cam.data.dof.aperture_fstop = 2.4
r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = 1600, 1200, 100; s.cycles.samples = 200; r.image_settings.file_format = 'PNG'
pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'OPTIX'; pf.get_devices()
for d in pf.devices: d.use = d.type == 'OPTIX'
bpy.context.view_layer.update()
q = [world_to_camera_view(s, cam, v) for v in bb]; print('SCREEN', json.dumps([round(min(v.x for v in q), 4), round(1 - max(v.y for v in q), 4), round(max(v.x for v in q), 4), round(1 - min(v.y for v in q), 4)]))
r.filepath = out + '/morning.png'; bpy.ops.render.render(write_still=True)
D.objects['Sun'].data.energy = 0; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.32, .42, .75, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = .22
D.objects['WindowSky'].data.energy = 3; D.objects['WindowSky'].data.color = (.55, .65, 1); D.objects['Bounce'].data.energy = 5
l = D.lights.new('Lamp', 'POINT'); l.energy = 17; l.color = (1, .66, .34); l.shadow_soft_size = .12; o = D.objects.new('Lamp', l); s.collection.objects.link(o); o.location = (ctr.x + .95, ctr.y - .25, ctr.z + .55)
r.filepath = out + '/evening.png'; bpy.ops.render.render(write_still=True)
