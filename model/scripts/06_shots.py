"""Renders the hero film and the stills from the packed room file, so no asset downloads are needed.
Usage: blender -b MITRAM_room.blend --python scripts/06_shots.py -- <out_dir> [still names or film]
Add "brand" as the first name to repaint an older room file in the logo colours and save it."""
import bpy, sys, os, math
D = bpy.data; s = bpy.context.scene; r = s.render; R = math.radians; a = sys.argv[sys.argv.index('--') + 1:]; out, want = a[0], a[1:] or ['film', 'portrait', 'detail', 'wide']
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); ui = D.materials['Screen_UI'].node_tree.nodes
if 'brand' in want:
    m = D.materials.get('Sage_Paint') or D.materials['Plum_Paint']; m.name = 'Plum_Paint'; col = lambda m, c: setattr(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'], 'default_value', (*c, 1))
    col(m, (.19, .078, .122)); col(D.materials['Bk1'], (.72, .36, .06))
    next(n for n in D.materials['Lime_Wall'].node_tree.nodes if n.type == 'MIX').inputs[7].default_value = (.92, .77, .64, 1)
    i = D.images.load(os.path.join(ROOT, 'assets', 'screen_morning.png'), check_existing=False); old = ui['UI_IMAGE'].image; ui['UI_IMAGE'].image = i; D.images.remove(old); i.name = 'screen_morning.png'; i.pack()
    bpy.ops.wm.save_mainfile(compress=True); want.remove('brand')
pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'OPTIX'; pf.get_devices()
for d in pf.devices: d.use = d.type == 'OPTIX'
cam = s.camera; tgt = cam.constraints[0].target; rob = D.objects['MITRAM_Root']; dof = cam.data.dof; r.image_settings.file_format = 'PNG'; em = ui['Principled BSDF'].inputs['Emission Strength']
def pose(l, t, lens, turn=-17, stop=2.2): cam.location = l; tgt.location = t; cam.data.lens = lens; rob.rotation_euler.z = R(turn); dof.aperture_fstop = stop; dof.focus_object = rob
SHOTS = {'portrait': ((1000, 1500), lambda: pose((.50, -1.15, 1.12), (.76, 1.2, 1.08), 40)), 'wide': ((1800, 1100), lambda: pose((-.9, -2.8, 1.35), (.5, 1.2, .95), 30, stop=5)), 'detail': ((1500, 1100), lambda: pose((1.75, -.05, 1.0), (.98, 1.2, .70), 50, 24))}
for n in want:
    if n == 'film': continue
    (r.resolution_x, r.resolution_y), f = SHOTS[n]; f(); s.cycles.samples = 220
    if n == 'detail': dof.focus_object = None; dof.focus_distance = 1.4
    r.filepath = f'{out}/{n}.png'; bpy.ops.render.render(write_still=True)
if 'film' in want:
    r.resolution_x, r.resolution_y = 1600, 900; s.cycles.samples = 72; s.frame_start, s.frame_end = 1, 150; r.fps = 30; pose((0, 0, 0), (0, 0, 0), 46)
    for f, l, t in ((1, (-.50, -2.25, 1.22), (.28, 1.2, .98)), (150, (.10, -1.28, 1.02), (.36, 1.2, .90))):
        cam.location = l; tgt.location = t; cam.keyframe_insert('location', frame=f); tgt.keyframe_insert('location', frame=f)
    for o in (cam, tgt):
        for fc in o.animation_data.action.fcurves:
            for k in fc.keyframe_points: k.interpolation = 'SINE' if k.co.x > 1 else 'CUBIC'; k.easing = 'EASE_OUT'
    for f, v in ((1, 0.), (40, 0.), (72, .62)): em.default_value = v; em.keyframe_insert('default_value', frame=f)
    for f, v in ((46, 16), (112, -17)): rob.rotation_euler.z = R(v); rob.keyframe_insert('rotation_euler', frame=f)
    r.filepath = f'{out}/f_'; bpy.ops.render.render(animation=True)
print('SHOTS_OK', want)
