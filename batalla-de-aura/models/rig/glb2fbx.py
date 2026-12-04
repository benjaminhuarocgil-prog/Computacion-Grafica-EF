# blender -b -P glb2fbx.py -- in.glb out.fbx
import bpy, sys
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
# unir los 5 trozos en una sola malla y aplicar transformaciones (Mixamo prefiere un solo objeto)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
dims = o.dimensions
tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
print('INFO malla', o.name, 'dim', tuple(round(d, 3) for d in dims), 'triangulos', tris)
target = 60000
if tris > target:
    m = o.modifiers.new('dec', 'DECIMATE')
    m.ratio = target / tris
    bpy.ops.object.modifier_apply(modifier=m.name)
    print('INFO simplificado a', sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangulos')
for e in [x for x in bpy.data.objects if x.type != 'MESH']:
    bpy.data.objects.remove(e)
bpy.ops.export_scene.fbx(filepath=a[1], use_selection=False, path_mode='COPY', embed_textures=True,
                         apply_scale_options='FBX_SCALE_ALL', object_types={'MESH'})
print('INFO ok', a[1])
