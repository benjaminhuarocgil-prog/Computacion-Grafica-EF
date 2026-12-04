"""
rig_hellokitty.py — le pone un esqueleto con nombres de Mixamo a Hello Kitty (malla estática).
El auto-rig de Mixamo no funcionó con sus proporciones (cabeza enorme, piernas mínimas, brazo
levantado), así que los huesos se colocan a mano según fotos ortográficas del modelo y los pesos se
calculan con la difusión de calor de Blender (corrigiendo la cabeza para que sea rígida).

Uso (desde models/rig/):
  blender -b -P rig_hellokitty.py -- hellokitty_para_mixamo.fbx ../hellokitty.glb

Coordenadas de Blender: X = izquierda del personaje, -Y = frente, Z = arriba. Altura total 1.0.
El reposo es la pose original del modelo (brazo derecho levantado); retarget.js corrige la
diferencia con la pose en T de Mixamo hueso por hueso.
"""
import bpy, sys
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=SRC)
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')

# ---------- esqueleto: nombre -> (cabeza, cola, padre) ----------
R = 'mixamorig:'
J = {   # articulaciones (x, y, z)
    'hips': (0, 0.02, 0.20), 'spine': (0, 0.02, 0.26), 'spine1': (0, 0.02, 0.31), 'spine2': (0, 0.02, 0.36),
    'neck': (0, 0.02, 0.41), 'head': (0, 0.0, 0.45), 'headtop': (0, 0.0, 0.95),
    # brazo izquierdo (+X): cuelga hacia abajo
    'l_sh': (0.05, 0.02, 0.38), 'l_arm': (0.17, 0.02, 0.37), 'l_fore': (0.215, -0.02, 0.30),
    'l_hand': (0.24, -0.05, 0.24), 'l_hand_end': (0.25, -0.06, 0.18),
    # brazo derecho (-X): levantado, saludando
    'r_sh': (-0.05, 0.02, 0.38), 'r_arm': (-0.17, 0.02, 0.36), 'r_fore': (-0.225, -0.05, 0.32),
    'r_hand': (-0.25, -0.11, 0.39), 'r_hand_end': (-0.26, -0.13, 0.46),
    # piernas cortitas
    'l_up': (0.10, 0.02, 0.17), 'l_leg': (0.11, 0.0, 0.10), 'l_foot': (0.12, 0.0, 0.045),
    'l_toe': (0.12, -0.07, 0.02), 'l_toe_end': (0.12, -0.12, 0.02),
    'r_up': (-0.10, 0.02, 0.17), 'r_leg': (-0.11, 0.0, 0.10), 'r_foot': (-0.12, 0.0, 0.045),
    'r_toe': (-0.12, -0.07, 0.02), 'r_toe_end': (-0.12, -0.12, 0.02),
}
B = [  # (hueso Mixamo, cabeza, cola, padre)
    ('Hips', 'hips', 'spine', None), ('Spine', 'spine', 'spine1', 'Hips'), ('Spine1', 'spine1', 'spine2', 'Spine'),
    ('Spine2', 'spine2', 'neck', 'Spine1'), ('Neck', 'neck', 'head', 'Spine2'), ('Head', 'head', 'headtop', 'Neck'),
    ('LeftShoulder', 'l_sh', 'l_arm', 'Spine2'), ('LeftArm', 'l_arm', 'l_fore', 'LeftShoulder'),
    ('LeftForeArm', 'l_fore', 'l_hand', 'LeftArm'), ('LeftHand', 'l_hand', 'l_hand_end', 'LeftForeArm'),
    ('RightShoulder', 'r_sh', 'r_arm', 'Spine2'), ('RightArm', 'r_arm', 'r_fore', 'RightShoulder'),
    ('RightForeArm', 'r_fore', 'r_hand', 'RightArm'), ('RightHand', 'r_hand', 'r_hand_end', 'RightForeArm'),
    ('LeftUpLeg', 'l_up', 'l_leg', 'Hips'), ('LeftLeg', 'l_leg', 'l_foot', 'LeftUpLeg'),
    ('LeftFoot', 'l_foot', 'l_toe', 'LeftLeg'), ('LeftToeBase', 'l_toe', 'l_toe_end', 'LeftFoot'),
    ('RightUpLeg', 'r_up', 'r_leg', 'Hips'), ('RightLeg', 'r_leg', 'r_foot', 'RightUpLeg'),
    ('RightFoot', 'r_foot', 'r_toe', 'RightLeg'), ('RightToeBase', 'r_toe', 'r_toe_end', 'RightFoot'),
]
arm_data = bpy.data.armatures.new('Armature')
arm = bpy.data.objects.new('Armature', arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
for name, h, t, p in B:
    e = arm_data.edit_bones.new(R + name)
    e.head, e.tail = Vector(J[h]), Vector(J[t])
    if p:
        e.parent = arm_data.edit_bones[R + p]
        e.use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- pesos ----------
# 1) Difusión de calor de Blender (pesos automáticos). La malla de Tripo no es cerrada y el calor falla
#    sobre ella, así que se calcula en una copia remallada con vóxeles y se transfiere a la real.
proxy = mesh.copy(); proxy.data = mesh.data.copy(); bpy.context.scene.collection.objects.link(proxy)
rm = proxy.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.006
bpy.context.view_layer.objects.active = proxy; bpy.ops.object.modifier_apply(modifier='r')
bpy.ops.object.select_all(action='DESELECT')
proxy.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for name, *_ in B:
    mesh.vertex_groups.new(name=R + name)
dt = mesh.modifiers.new('dt', 'DATA_TRANSFER'); dt.object = proxy
dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}; dt.vert_mapping = 'POLYINTERP_NEAREST'
dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); bpy.context.view_layer.objects.active = mesh
bpy.ops.object.modifier_apply(modifier='dt')
bpy.data.objects.remove(proxy)

# 2) Cabeza rígida. El calor se "escapa" de la pata a la mejilla (están pegadas), así que todo lo que es
#    cabeza va 100 % a Head, salvo el puño levantado. También la parte de abajo de la cabeza (normal hacia
#    abajo), que cuelga sobre los hombros y si no se estiraba con los brazos como una cortina.
MW = mesh.matrix_world; NM = MW.to_3x3()
FIST = Vector((-0.265, -0.12, 0.38))           # centro del puño (medido en la malla)
G = {g.name: g for g in mesh.vertex_groups}
for v in mesh.data.vertices:
    p = MW @ v.co
    n = (NM @ v.normal).normalized()
    d = p - FIST
    fist = d.length < 0.095 and n.dot(d.normalized()) > 0.25    # superficie del puño, no la mejilla de atrás
    head = p.z > 0.43 or (p.z > 0.37 and n.z < -0.25 and abs(p.x) > 0.10)
    if head and not fist:
        for g in G.values():
            g.remove([v.index])
        if p.z > 0.47 or abs(p.x) > 0.12:
            G[R + 'Head'].add([v.index], 1.0, 'REPLACE')
        else:                                   # cuello: mezcla suave cabeza/cuello
            t = max(0.0, (p.z - 0.43) / 0.04)
            G[R + 'Head'].add([v.index], max(t, 0.001), 'REPLACE')
            G[R + 'Neck'].add([v.index], 1 - t, 'REPLACE')

# 3) Separar los brazos de la cabeza. En la malla original el puño está fusionado con la mejilla y los
#    hombros con la parte de abajo de la cabeza: hay triángulos que van de algo que se mueve con el brazo a
#    la cabeza (rígida) y al mover el brazo se estiraban como puntas. Se borran esos triángulos puente
#    (los huecos quedan tapados por el puño o debajo de la cabeza).
import bmesh
BRAZO = {G[R + l + k].index for l in ('Left', 'Right') for k in ('Hand', 'ForeArm', 'Arm', 'Shoulder')}
HEADB = G[R + 'Head'].index
bm = bmesh.new(); bm.from_mesh(mesh.data)
dl = bm.verts.layers.deform.active
def kind(v):
    w = v[dl]
    return 'arm' if sum(x for g, x in w.items() if g in BRAZO) > 0.08 else ('head' if w.get(HEADB, 0) > 0.5 else 'otro')
K = {v.index: kind(v) for v in bm.verts}
bridge = [f for f in bm.faces if {'arm', 'head'} <= {K[v.index] for v in f.verts}]
bmesh.ops.delete(bm, geom=bridge, context='FACES_ONLY')
print('INFO puente: borrados', len(bridge), 'triángulos')
bm.to_mesh(mesh.data); bm.free()

mod = mesh.modifiers.new('Armature', 'ARMATURE')
mod.object = arm
mesh.parent = arm
counts = {g.name: 0 for g in mesh.vertex_groups}
for v in mesh.data.vertices:
    for g in v.groups:
        if g.weight > 0.01:
            counts[mesh.vertex_groups[g.group].name] += 1
print('INFO vertices por hueso', {k.replace(R, ''): c for k, c in counts.items()})

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_skins=True)
print('INFO ok', OUT)
