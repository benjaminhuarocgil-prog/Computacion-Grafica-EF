# blender -b -P fbx2glb.py -- in_dir out_dir
import bpy, sys, os
args = sys.argv[sys.argv.index('--') + 1:]
src, dst = args[0], args[1]
for f in sorted(os.listdir(src)):
    if not f.lower().endswith('.fbx'):
        continue
    name = os.path.splitext(f)[0]
    out = os.path.join(dst, name + '.glb')
    if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(os.path.join(src, f)):
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(src, f), automatic_bone_orientation=False)
    for a in bpy.data.actions:
        a.name = name
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True,
                              export_animation_mode='ACTIONS', export_force_sampling=True)
    print('OK', f, '->', out)
