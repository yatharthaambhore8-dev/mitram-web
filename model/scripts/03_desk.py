"""Evening desk in a city flat: the far end of the call. blender -b --factory-startup --python scripts/03_desk.py -- <polyhaven_dir> <out.png>"""
import sys, os
A = sys.argv[sys.argv.index('--') + 1:]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '02_room.py'), encoding='utf8').read().split('# ------------------------------------------------------------ room')[0]
src = src.replace("A[0], A[1]", "A[0], 'desk'"); __file__ = os.path.abspath(__file__); exec(src)
import random; random.seed(7)
wall = tex('Wall', 'white_plaster_02', .5, (.50, .40, .30), .9, .62, .3); teak = tex('Teak', 'teak_veneer', 1.1, (.24, .11, .05), .4, .45, .4); dark = flat('Dark', (.05, .05, .055), .4); alu = flat('Alu', (.55, .55, .54), .3, .9); cer = flat('Ceramic', (.62, .30, .20), .35); pap = flat('Paper', (.72, .66, .56), .9)
box('Desk', (2.6, .8, .04), (0, 0, .73), teak, .006)
# window to the city, out-of-focus lights
box('Below', (4, .12, .95), (0, .75, .475), wall, 0); box('Right', (1.2, .12, 3), (1.75, .75, 1.5), wall, 0); box('Sill', (2.6, .22, .035), (-.1, .68, .96), teak, .005); box('Top', (4, .12, .6), (0, .75, 2.5), wall, 0)
for x in (-1.2, -.05, 1.13): box('Fr', (.05, .06, 1.3), (x, .72, 1.6), teak, .004)
for i in range(150):
    x, z = random.uniform(-7, 7), random.uniform(-1.6, 4.6) ** 1; y = 9 + random.uniform(0, 5); c = random.choice([(1, .62, .28), (1, .78, .5), (1, .9, .75), (.7, .82, 1)])
    m = D.materials.new('L'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = random.uniform(1.5, 9); box('Lt', (.05, .01, .06), (x, y, z * .7 + .5), m, 0)
w = D.worlds.new('W'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.075, .07, .085, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
# laptop, half closed for the day; mug; notebook; small plant
box('LapBase', (.31, .215, .012), (.50, -.02, .757), alu, .004, (0, 0, -14)); lid = box('LapLid', (.31, .007, .205), (.532, .105, .852), alu, .003, (-14, 0, -14)); box('LapScr', (.29, .001, .185), (.5305, .1005, .853), dark, 0, (-14, 0, -14))
box('Keys', (.27, .10, .001), (.505, .005, .764), dark, .0004, (0, 0, -14))
lathe('Mug', [(0, 0), (.036, 0), (.039, .005), (.040, .09), (.0385, .092), (.037, .09), (.036, .075), (0, .075)], (.16, -.10, .75), cer)
bpy.ops.mesh.primitive_torus_add(major_radius=.026, minor_radius=.0055, location=(.118, -.10, .797), rotation=(R(90), 0, 0)); bpy.context.object.data.materials.append(cer); bpy.ops.object.shade_smooth()
box('Note', (.15, .21, .014), (-.62, -.08, .757), flat('Cover', (.20, .26, .18), .7), .002, (0, 0, 14)); box('Pen', (.006, .14, .006), (-.60, -.08, .768), dark, .002, (0, 0, -20))
asset('potted_plant_04', (-.85, .14, .75), 20, h=.36)
def area(n, loc, to, e, size, c):
    l = D.lights.new(n, 'AREA'); l.energy = e; l.size = size; l.color = c; o = D.objects.new(n, l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
area('Lamp', (1.0, -.35, 1.75), (.2, .1, .75), 15, .22, (1, .66, .36)); area('Fill', (-1.4, -1.6, 1.9), (0, 0, .8), 7, 1.6, (1, .80, .62))
cam = D.objects.new('Cam', D.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (-.02, -1.35, 1.12); cam.rotation_euler = (Vector((0, .3, 1.0)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 34; cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 1.35; cam.data.dof.aperture_fstop = 1.7
r = sc.render; r.engine = 'CYCLES'; cy = sc.cycles; pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'OPTIX'; pf.get_devices()
for d in pf.devices: d.use = d.type == 'OPTIX'
cy.device = 'GPU'; cy.samples = 300; cy.use_denoising = True; cy.denoiser = 'OPTIX'; r.resolution_x, r.resolution_y = 1800, 1100; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .5
r.filepath = A[1]; bpy.ops.render.render(write_still=True); print('DESK_OK')
