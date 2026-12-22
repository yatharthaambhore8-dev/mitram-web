"""Builds the sunlit Indian living room used for the website's hero film and stills.
blender -b --factory-startup --python scripts/02_room.py -- <polyhaven_dir> <preview|still|film|portrait|desk> """
import bpy, sys, os, math
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; PH, MODE = A[0], A[1]
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); R = math.radians
bpy.ops.wm.read_factory_settings(use_empty=True); D = bpy.data; sc = bpy.context.scene
def img(a, key, nc=False):
    d = f'{PH}/{a}/textures'; f = next(x for x in os.listdir(d) if key in x.lower()); i = D.images.load(f'{d}/{f}')
    if nc: i.colorspace_settings.name = 'Non-Color'
    return i
def tex(name, a, scale, tint=None, rough=None, fac=.0, bump=1.):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; nt.links.new(tc.outputs['Object'], mp.inputs[0])
    def t(k, nc):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(a, k, nc); n.projection = 'BOX'; n.projection_blend = .2; nt.links.new(mp.outputs[0], n.inputs[0]); return n
    c = t('diff', False); mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MIX'; mix.inputs[0].default_value = fac; mix.inputs[7].default_value = (*(tint or (1, 1, 1)), 1)
    nt.links.new(c.outputs[0], mix.inputs[6]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    if rough is None:
        r = t('rough' if any('rough' in x for x in os.listdir(f'{PH}/{a}/textures')) else 'arm', True)
        sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(r.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value = rough
    n = t('nor', True); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = bump; nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal']); return m
def flat(name, c, r=.6, metal=0):
    m = D.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = metal; return m
def box(n, size, loc, m, bev=.004, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=[R(a) for a in rot]); o = bpy.context.object; o.name = n; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; b.limit_method = 'ANGLE'
    for p in o.data.polygons: p.use_smooth = True
    if bev: o.modifiers['b'].harden_normals = True
    return o
def lathe(n, prof, loc, m, seg=96):
    v = [(r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z) for i in range(seg) for r, z in prof]; k = len(prof)
    f = [(i * k + j, ((i + 1) % seg) * k + j, ((i + 1) % seg) * k + j + 1, i * k + j + 1) for i in range(seg) for j in range(k - 1)]
    me = D.meshes.new(n); me.from_pydata(v, [], f); me.materials.append(m); o = D.objects.new(n, me); sc.collection.objects.link(o); o.location = loc
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=R(40)); return o
def asset(a, loc, rz=0, h=None, s=1, pick=None):
    before = set(D.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/{a}/{a}.gltf'); new = [o for o in D.objects if o not in before]
    if pick is not None:
        ms = sorted((o for o in new if o.type == 'MESH'), key=lambda o: o.name)
        for o in ms:
            if not o.name.endswith(pick): new.remove(o); D.objects.remove(o)
    e = D.objects.new('AS_' + a, None); sc.collection.objects.link(e); tops = [o for o in new if o.parent not in new]; bpy.context.view_layer.update()
    P = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]; lo = Vector([min(p[i] for p in P) for i in range(3)]); hi = Vector([max(p[i] for p in P) for i in range(3)])
    print('ASSET', a, [round(x, 2) for x in hi - lo])
    if h: s = h / (hi.z - lo.z)
    c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    for o in tops: o.location -= c; o.parent = e
    e.scale = (s,) * 3; e.rotation_euler.z = R(rz); e.location = loc; return e

# ------------------------------------------------------------ room (metres; camera looks to +Y; window on the left wall)
wall = tex('Lime_Wall', 'white_plaster_02', .5, (.92, .77, .64), .9, .62, .35)
floor = tex('Terrazzo', 'terrazzo_tiles', .55, (.70, .52, .40), .22, .22, .3)
teak = tex('Teak', 'teak_veneer', 1.1, (.27, .115, .045), .42, .5, .4)
linen = tex('Linen', 'rough_linen', 2.2, (.83, .74, .60), .95, .55)
plum = flat('Plum_Paint', (.19, .078, .122), .55); steel = flat('Steel', (.75, .74, .72), .16, 1); paper = flat('Paper', (.74, .70, .62), .9); ink = flat('Ink', (.10, .09, .085), .9)
box('Floor', (7, 6, .1), (0, 0, -.05), floor, 0); box('BackWall', (7, .2, 3.4), (0, 2.1, 1.7), wall, 0)
box('Dado', (7, .03, .95), (0, 2.0, .475), plum, .002); box('DadoRail', (7, .045, .035), (0, 1.99, .965), teak, .006); box('Skirt', (7, .05, .10), (0, 1.975, .05), teak, .006)
# left wall with a grilled window
wx = -2.1; y0, y1, z0, z1 = -.55, 1.25, .95, 2.35
for n, s, l in (('LW_a', (.2, 2.6, 3.4), (wx, y0 - 1.3, 1.7)), ('LW_b', (.2, 2.1 - y1, 3.4), (wx, (y1 + 2.1) / 2, 1.7)), ('LW_c', (.2, y1 - y0, z0), (wx, (y0 + y1) / 2, z0 / 2)), ('LW_d', (.2, y1 - y0, 3.4 - z1), (wx, (y0 + y1) / 2, (z1 + 3.4) / 2))): box(n, s, l, wall, 0)
for z in (z0 - .02, z1 + .02): box('WF', (.26, y1 - y0 + .14, .07), (wx, (y0 + y1) / 2, z), teak, .006)
for y in (y0 - .03, (y0 + y1) / 2, y1 + .03): box('WF', (.24, .07, z1 - z0), (wx, y, (z0 + z1) / 2), teak, .006)
for i in range(13): box('Bar', (.012, .012, z1 - z0), (wx, y0 + (y1 - y0) * (i + .5) / 13, (z0 + z1) / 2), plum, 0)
for z in (z0 + .24, z0 + .32, z1 - .32, z1 - .24): box('BarH', (.014, y1 - y0, .014), (wx, (y0 + y1) / 2, z), plum, 0)
box('Ceiling', (7, 6, .1), (0, 0, 3.4), wall, 0); box('RightWall', (.2, 6, 3.4), (3.4, 0, 1.7), wall, 0)

# low teak bench the robot stands on
T = .52; bx, by = .62, 1.25
box('Bench_Top', (2.5, .56, .045), (bx, by, T - .0225), teak, .008)
for x in (-1.15, 1.15):
    for y in (-.22, .22): box('Leg', (.055, .055, T - .045), (bx + x, by + y, (T - .045) / 2), teak, .006)
box('Rail', (2.3, .03, .08), (bx, by - .22, T - .09), teak, .004); box('Shelf', (2.3, .44, .025), (bx, by, .17), teak, .004)
# robot
with D.libraries.load(os.path.join(OUT, 'MITRAM_home.blend')) as (a, b): b.objects = [n for n in a.objects]
for o in b.objects: sc.collection.objects.link(o)
rob = D.objects['MITRAM_Root']; rob.location = (.78, by - .02, T + .0); rob.rotation_euler.z = R(-17)
bpy.context.view_layer.update()
zmin = min((o.matrix_world @ Vector(c)).z for o in rob.children_recursive if o.type == 'MESH' for c in o.bound_box); rob.location.z += T - zmin
ui = D.materials['Screen_UI'].node_tree.nodes['Principled BSDF']; ui.inputs['Emission Strength'].default_value = .62
scr = D.images.load(os.path.join(OUT, 'assets', 'screen_morning.png')); D.materials['Screen_UI'].node_tree.nodes['UI_IMAGE'].image = scr
D.materials['LED_Warm'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .8
# things of daily life: steel tumbler and davara, spectacles on a folded newspaper, books, plant, family frame
tx, ty = .20, by - .1
lathe('Davara', [(0, .003), (.036, .003), (.040, .010), (.047, .032), (.052, .035), (.050, .035), (.045, .031), (.038, .010), (0, .006)], (tx, ty, T), steel)
lathe('Tumbler', [(0, .0), (.023, .0), (.025, .004), (.031, .085), (.035, .09), (.033, .09), (.029, .085), (.024, .07), (0, .07)], (tx, ty, T + .006), steel)
lathe('Chai', [(0, .072), (.0285, .072)], (tx, ty, T + .006), flat('Chai', (.33, .15, .06), .25))
for i in range(5): box('News', (.36, .25, .0022), (1.30 + .002 * i, by - .06 + .003 * i, T + .002 + .0026 * i), paper, .0006, (0, 0, 8 + i * .7))
for i in range(9): box('Col', (.085, .0035, .0003), (1.19 + .105 * (i % 3), by - .0 - .018 * (i // 3) + .016 * (i % 3), T + .0147), ink, 0, (0, 0, 10.8))
box('Pic', (.20, .06, .0003), (1.285, by - .11, T + .0147), flat('Grey', (.34, .31, .28), .9), 0, (0, 0, 10.8))
g = asset('round_spectacles', (1.30, by - .12, T + .0152), 200)
for o in g.children_recursive:
    for sl in getattr(o, 'material_slots', []):
        b = sl.material.node_tree.nodes.get('Principled BSDF')
        if 'lens' in sl.material.name.lower() or 'glass' in sl.material.name.lower():
            for k, v in (('Base Color', (1, 1, 1, 1)), ('Transmission Weight', 1), ('Roughness', .02), ('Alpha', .35)):
                for l in list(b.inputs[k].links): sl.material.node_tree.links.remove(l)
                b.inputs[k].default_value = v
        print('GLASSES', sl.material.name)
for i, (c, w, d, h) in enumerate((((.42, .16, .09), .20, .27, .032), ((.72, .36, .06), .185, .25, .026), ((.74, .62, .44), .175, .24, .022))): box(f'Book{i}', (w, d, h), (-.32 + .008 * i, by, T + .016 + sum((.032, .026, .022)[:i]) + (h - .032) / 2), flat(f'Bk{i}', c, .75), .003, (0, 0, (6, -4, 11)[i]))
asset('planter_pot_clay', (-.98, 1.42, 0), 0, h=.40); asset('pachira_aquatica_01', (-.98, 1.42, .33), 40, h=1.0, pick='_a')
# wall: two plain family frames
for x, z, w, h in ((1.95, 1.62, .34, .44), (2.35, 1.68, .26, .32)):
    box('Frame', (w, .025, h), (x, 1.985, z), teak, .004); box('Mat', (w - .04, .006, h - .04), (x, 1.972, z), flat('Mat', (.80, .75, .66), .9), 0); box('Photo', (w - .13, .004, h - .14), (x, 1.968, z), flat('PhotoTone', (.34, .25, .18), .8), 0)
asset('mid_century_lounge_chair', (2.15, .30, 0), -128)

# ------------------------------------------------------------ light: one low morning sun through the grille plus soft sky
w = D.worlds.new('W'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.82, .88, 1, 1); bg.inputs[1].default_value = .9
L = D.lights.new('Sun', 'SUN'); L.energy = 13; L.color = (1, .80, .56); L.angle = R(.8); so = D.objects.new('Sun', L); sc.collection.objects.link(so); so.rotation_euler = Vector((.86, .50, -.37)).to_track_quat('-Z', 'Y').to_euler()
def area(n, loc, to, e, size, c):
    l = D.lights.new(n, 'AREA'); l.energy = e; l.size = size; l.color = c; o = D.objects.new(n, l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
area('WindowSky', (wx + .25, .35, 1.65), (1, .9, .9), 26, 1.5, (1, .93, .84)); area('Bounce', (.6, -2.2, 2.6), (.6, 1.5, .9), 34, 2.6, (1, .90, .78))

cam = D.objects.new('Cam', D.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam; tgt = D.objects.new('Tgt', None); sc.collection.objects.link(tgt)
c = cam.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
cam.data.dof.use_dof = True; cam.data.dof.focus_object = rob; cam.data.dof.aperture_fstop = 2.2
r = sc.render; r.engine = 'CYCLES'; cy = sc.cycles; pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'OPTIX'; pf.get_devices()
for d in pf.devices: d.use = d.type == 'OPTIX'
cy.device = 'GPU'; cy.use_denoising = True; cy.denoiser = 'OPTIX'; cy.max_bounces = 7; r.use_persistent_data = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .25
def pose(l, t, lens): cam.location = l; tgt.location = t; cam.data.lens = lens
END = 150
if MODE == 'film':
    r.resolution_x, r.resolution_y = 1600, 900; cy.samples = 72; sc.frame_end = END; r.fps = 30; cam.data.lens = 46
    for f, l, t in ((1, (-.50, -2.25, 1.22), (.28, 1.2, .98)), (END, (.10, -1.28, 1.02), (.36, 1.2, .90))):
        cam.location = l; tgt.location = t; cam.keyframe_insert('location', frame=f); tgt.keyframe_insert('location', frame=f)
    for o in (cam, tgt):
        for fc in o.animation_data.action.fcurves:
            for k in fc.keyframe_points: k.interpolation = 'SINE' if k.co.x > 1 else 'CUBIC'; k.easing = 'EASE_OUT'
    em = ui.inputs['Emission Strength']
    for f, v in ((1, 0.), (40, 0.), (72, .62)): em.default_value = v; em.keyframe_insert('default_value', frame=f)
    rob.rotation_euler.z = R(16); rob.keyframe_insert('rotation_euler', frame=46); rob.rotation_euler.z = R(-17); rob.keyframe_insert('rotation_euler', frame=112)
    r.filepath = f'{A[2]}/f_'; r.image_settings.file_format = 'PNG'; bpy.ops.render.render(animation=True)
else:
    if MODE == 'preview': r.resolution_x, r.resolution_y = 1120, 630; cy.samples = 48; pose((.10, -1.28, 1.02), (.36, 1.2, .90), 46)
    if MODE == 'portrait': r.resolution_x, r.resolution_y = 1000, 1500; cy.samples = 220; pose((.50, -1.15, 1.12), (.76, 1.2, 1.08), 40)
    if MODE == 'detail': r.resolution_x, r.resolution_y = 1500, 1100; cy.samples = 220; pose((1.75, -.05, 1.0), (.98, 1.2, .70), 50); rob.rotation_euler.z = R(24); cam.data.dof.focus_object = None; cam.data.dof.focus_distance = 1.4
    if MODE == 'wide': r.resolution_x, r.resolution_y = 1800, 1100; cy.samples = 220; pose((-.9, -2.8, 1.35), (.5, 1.2, .95), 30); cam.data.dof.aperture_fstop = 5
    r.filepath = A[2]; r.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
    if MODE == 'wide': bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'MITRAM_room.blend'), compress=True)
print('ROOM_OK', MODE)
