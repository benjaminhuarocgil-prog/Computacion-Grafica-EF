"""
crear_emotes.py — genera por código los emotes que no existen en Mixamo (dab, six seven, mewing).

Uso (desde la carpeta animations/):
  blender -b -P crear_emotes.py -- fbx/idle.fbx .

Toma el esqueleto X Bot de cualquier FBX de Mixamo descargado "With Skin", le pone poses
clave (keyframes) apuntando cada hueso en una dirección del mundo y exporta un .glb por
emote. Luego retarget.js adapta esos clips a cada personaje, igual que los de Mixamo.

Direcciones en el marco del personaje: L = su izquierda, F = al frente, U = arriba.
"""
import bpy, sys, os
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = args[0], args[1]
FPS = 30


def load():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=SRC)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    arm.animation_data_create()
    bpy.context.scene.render.fps = FPS
    return arm


arm = load()
PB = arm.pose.bones
MW = arm.matrix_world.to_3x3().normalized()


def bone(n):
    return PB['mixamorig:' + n]


def world(v):
    return (MW @ v).normalized()


# marco del personaje, medido en el propio esqueleto
bpy.context.view_layer.update()
L = world(bone('LeftArm').head - bone('RightArm').head)
U = world(bone('Head').head - bone('Hips').head)
L = (L - U * L.dot(U)).normalized()
F = U.cross(L).normalized()
if world(bone('LeftToeBase').head - bone('LeftFoot').head).dot(F) < 0:
    F = -F
print('marco L', tuple(round(x, 2) for x in L), 'F', tuple(round(x, 2) for x in F), 'U', tuple(round(x, 2) for x in U))


def D(l=0.0, f=0.0, u=0.0):
    return (L * l + F * f + U * u).normalized()


def aim(n, d):
    """Gira el hueso (en el mundo) para que apunte hacia d."""
    bpy.context.view_layer.update()
    b = bone(n)
    cur = world(b.tail - b.head)
    q = cur.rotation_difference(d)
    R = (MW.inverted() @ q.to_matrix() @ MW).to_4x4()
    m = b.matrix.copy()
    t = m.to_translation()
    nm = R @ m
    nm.translation = t
    b.matrix = nm
    bpy.context.view_layer.update()


ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
         'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
         'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']


def rest():
    for p in PB:
        p.rotation_mode = 'QUATERNION'
        p.rotation_quaternion = (1, 0, 0, 0)
        p.location = (0, 0, 0)


def relaxed():
    """Brazos abajo, postura natural (base de todas las poses)."""
    aim('LeftArm', D(l=0.2, f=0.05, u=-1)); aim('LeftForeArm', D(l=0.1, f=0.25, u=-1)); aim('LeftHand', D(l=0.05, f=0.2, u=-1))
    aim('RightArm', D(l=-0.2, f=0.05, u=-1)); aim('RightForeArm', D(l=-0.1, f=0.25, u=-1)); aim('RightHand', D(l=-0.05, f=0.2, u=-1))


def key(frame, pose):
    rest()
    relaxed()
    for n in ORDER:                    # padres primero
        if n in pose:
            aim(n, pose[n])
    for p in PB:
        p.keyframe_insert('rotation_quaternion', frame=frame)


def build(name, frames):
    arm.animation_data.action = None
    for f, pose in frames:
        key(f, pose)
    act = arm.animation_data.action
    act.name = name
    act.use_fake_user = True
    out = os.path.join(OUT, name + '.glb')
    # solo esta acción en el archivo
    for a in list(bpy.data.actions):
        if a is not act:
            a.use_fake_user = False
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True,
                              export_animation_mode='ACTIONS', export_force_sampling=True)
    print('OK', name, '->', out)
    arm.animation_data.action = None
    bpy.data.actions.remove(act)       # que no se cuele en el siguiente .glb


NEUTRAL = {}

# ---------- DAB: brazo derecho estirado en diagonal, cara escondida en el codo izquierdo ----------
DAB = {
    'Spine2': D(l=0.12, f=0.12, u=1),
    'Neck': D(l=0.2, f=0.35, u=1),
    'Head': D(l=0.45, f=0.75, u=0.6),
    'RightArm': D(l=-1, f=0.15, u=1.15), 'RightForeArm': D(l=-1, f=0.15, u=1.2), 'RightHand': D(l=-1, f=0.1, u=1.2),
    'LeftArm': D(l=0.55, f=0.7, u=0.45), 'LeftForeArm': D(l=-1, f=0.25, u=0.35), 'LeftHand': D(l=-1, f=0.2, u=0.3),
}
build('dab', [(0, NEUTRAL), (8, DAB), (40, DAB), (56, NEUTRAL)])

# ---------- SIX SEVEN: palmas arriba, manos suben y bajan alternadas como una balanza ----------
def balanza(izq_arriba):
    a, b = (0.5, -0.25) if izq_arriba else (-0.25, 0.5)
    return {
        'Head': D(l=0.12 if izq_arriba else -0.12, f=0.1, u=1),
        'LeftArm': D(l=0.3, f=0.25, u=-1), 'LeftForeArm': D(l=0.2, f=1, u=a), 'LeftHand': D(l=0.25, f=1, u=a),
        'RightArm': D(l=-0.3, f=0.25, u=-1), 'RightForeArm': D(l=-0.2, f=1, u=b), 'RightHand': D(l=-0.25, f=1, u=b),
    }
SS = [(0, NEUTRAL)] + [(6 + i * 9, balanza(i % 2 == 0)) for i in range(7)] + [(6 + 7 * 9 + 6, NEUTRAL)]
build('six_seven', SS)

# ---------- MEWING: mentón arriba, mano marcando la mandíbula, mirada de protagonista ----------
MEW_A = {
    'Spine2': D(f=-0.05, u=1), 'Neck': D(f=-0.15, u=1), 'Head': D(l=0.1, f=-0.4, u=1),
    'RightArm': D(l=-0.35, f=0.45, u=-0.8), 'RightForeArm': D(l=0.45, f=0.4, u=1), 'RightHand': D(l=0.7, f=0.2, u=0.35),
}
MEW_B = dict(MEW_A, **{'Head': D(l=-0.2, f=-0.35, u=1), 'RightForeArm': D(l=0.25, f=0.5, u=1), 'RightHand': D(l=0.6, f=0.45, u=0.3)})
MEW_C = {'Spine2': D(f=-0.05, u=1), 'Neck': D(f=-0.15, u=1), 'Head': D(l=0.15, f=-0.3, u=1)}
build('mewing', [(0, NEUTRAL), (12, MEW_A), (32, MEW_B), (50, MEW_A), (66, MEW_C), (90, MEW_C), (102, NEUTRAL)])
