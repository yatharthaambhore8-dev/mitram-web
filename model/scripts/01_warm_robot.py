"""Opens the original MITRAM.blend (read only), gives the robot its warm-white / cream / sage finish,
saves an editable copy (model/MITRAM_home.blend) and exports a web GLB with one node per component.
Usage: blender -b "<path>/Mitram 3D/MITRAM.blend" --python scripts/01_warm_robot.py"""
import bpy, os
from mathutils import Matrix
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = bpy.data
s = D.scenes['MITRAM_Film']; bpy.context.window.scene = s; s.frame_set(500)
root = D.objects['MITRAM_Root']; obs = [root] + list(root.children_recursive)
nt = D.materials['Screen_UI'].node_tree
for d in obs + [D.materials['LED_Blue'].node_tree, nt]: d.animation_data_clear()
root.rotation_euler = (0, 0, 0); root.location = (0, 0, 0)
i = nt.nodes['UI_IMAGE']; i.image = D.images.load(os.path.join(OUT, 'assets', 'ui_home.png'))
nt.links.new(i.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])

def col(name, c, rough=None):
    b = D.materials[name].node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1)
    if rough is not None: b.inputs['Roughness'].default_value = rough
    D.materials[name].diffuse_color = (*c, 1)
col('Plastic_MatteWhite', (.83, .77, .67), .5)           # matte cream
sage = D.materials['Plastic_MatteWhite'].copy(); sage.name = 'Plastic_SageGreen'
sage.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.205, .262, .190, 1)
brass = D.materials['Metal_SatinSilver']; brass.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.70, .64, .55, 1)
for n in ('Display_Trim_Ring', 'Base_Plate', 'Base_TopDeck', 'Display_Rear_SeamRing'):
    o = D.objects.get(n)
    if o:
        for sl in o.material_slots:
            if sl.material.name in ('Plastic_MatteWhite', 'Metal_SatinSilver'): sl.material = sage
led = D.materials['LED_Blue']; led.name = 'LED_Warm'; b = led.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (.9, .75, .5, 1); b.inputs['Emission Color'].default_value = (1, .72, .40, 1); b.inputs['Emission Strength'].default_value = 1.0

# keep only the robot in the editable file
keep = set(obs)
for sc in list(D.scenes):
    if sc != s: D.scenes.remove(sc)
s.use_nodes = False
for o in list(D.objects):
    if o not in keep: D.objects.remove(o, do_unlink=True)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'MITRAM_home.blend'), copy=True)

# web export: evaluate modifiers/curves/text to meshes and join every component into a single named node
dg = bpy.context.evaluated_depsgraph_get()
for g in [c for c in root.children if c.name.startswith('GRP_')]:
    parts = []
    for o in g.children_recursive:
        if o.type not in {'MESH', 'CURVE', 'FONT'}: continue
        if o.type == 'MESH':
            for m in o.modifiers:
                if m.type == 'BEVEL': m.segments = 2
        elif o.type == 'CURVE': o.data.bevel_resolution = 1; o.data.resolution_u = 5
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for o in list(g.children_recursive):
        if o.type not in {'MESH', 'CURVE', 'FONT'}: continue
        me = D.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        if not me.polygons: continue
        me.transform(g.matrix_world.inverted() @ o.matrix_world)
        n = D.objects.new(o.name + '_w', me); s.collection.objects.link(n)
        if not me.uv_layers: me.uv_layers.new(name='UVMap')
        for uv in me.uv_layers: uv.name = 'UVMap'
        parts.append(n)
    for o in list(g.children_recursive): D.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1: bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; nm = g.name; mw = g.matrix_world.copy()
    g.name = nm + '_old'; j.name = nm; j.parent = root; j.matrix_world = mw; D.objects.remove(g, do_unlink=True)
    # strip procedural bump, it cannot be exported
for m in D.materials:
    if m.use_nodes and m.name != 'Screen_UI':
        b = m.node_tree.nodes.get('Principled BSDF')
        if b:
            for l in list(b.inputs['Normal'].links): m.node_tree.links.remove(l)
bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT'); root.select_set(True)
for o in root.children: o.select_set(True)
p = os.path.join(OUT, 'mitram_web_raw.glb')
bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_apply=True, export_animations=False, export_yup=True)
ms = [o for o in D.objects if o.type == 'MESH' and o.parent == root]
print('WEB_OK', len(ms), 'nodes', sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in ms), 'polys', sum(len(o.material_slots) for o in ms), 'slots', os.path.getsize(p) // 1000, 'KB')
