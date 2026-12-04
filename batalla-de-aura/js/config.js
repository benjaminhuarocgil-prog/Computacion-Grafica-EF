/* =========================================================================
   EL VERDADERO GOTY — config.js
   Todo lo "editable" del juego vive aquí: reglas, emotes, personajes, sonidos.
   Para agregar un personaje o un sonido NO hace falta tocar los otros archivos.
   ========================================================================= */

/* ---------- Reglas generales ---------- */
const GAME = {
  rounds: 5,            // turnos por jugador (2J y CPU). Total de turnos = rounds * 2
  apStart: 2,           // energía con la que empieza cada jugador
  apMax: 6,             // energía máxima
  ultiCost: 6,          // la ulti gasta la barra completa y solo se usa 1 vez por partida
  goodWeight: 0.6,      // un BIEN vale 0.6 de un PERFECTO
  perfectBonus: 1.5,    // multiplicador si toda la secuencia fue PERFECTA
  failPenalty: 0.5,     // si fallas TODO pierdes base * 0.5 de aura (y haces cringe)
  cpuSkill: 0.62,       // 0..1, qué tan buena es la CPU
  maxEmoteTime: 6       // segundos máximos que se ve un clip .glb largo
};

/* ---------- Dificultad (se elige en el menú; vale igual para J1, J2 y la CPU) ----------
   keysMul       : multiplica el largo de la secuencia (0.5 = la mitad, redondeando hacia arriba)
   extraCount    : teclas que se añaden, sacadas de extraKeys y puestas en lugares al azar
   extraKeys     : teclas además de las flechas. S = Espacio, J, K
   stepMul       : multiplica el tiempo del anillo (1.25 = 25 % más lento, 0.85 = 15 % más rápido)
   perfectWindow : |p - 1| <= valor -> PERFECTO (p = progreso del anillo, 1 = toca el círculo)
   goodWindow    : |p - 1| <= valor -> BIEN
------------------------------------------------------------------------ */
const DIFFICULTY = {
  facil:      { name: 'Fácil',      keysMul: 0.5, extraCount: 0, extraKeys: '',    stepMul: 1.25, perfectWindow: 0.15, goodWindow: 0.30,
                desc: 'Secuencias cortas, anillo lento y más margen.' },
  normal:     { name: 'Normal',     keysMul: 1,   extraCount: 0, extraKeys: '',    stepMul: 1,    perfectWindow: 0.10, goodWindow: 0.22,
                desc: 'La experiencia original.' },
  legendario: { name: 'Legendario', keysMul: 1,   extraCount: 3, extraKeys: 'SJK', stepMul: 0.85, perfectWindow: 0.07, goodWindow: 0.16,
                desc: '3 teclas más (Espacio, J, K), anillo rápido y poco margen.' }
};

/* ---------- Emotes comunes (todos los personajes los tienen) ----------
   id     : identificador. También es el nombre del clip esperado en el .glb
            (en minúsculas) y la clave del sonido en SOUNDS.emotes
   cost   : energía que gasta        gain : energía que recupera
   base   : aura base (se multiplica por la precisión)
   keys   : secuencia de flechas. L=← R=→ U=↑ D=↓   ('' = sin secuencia)
   step   : segundos que tarda el anillo en cerrarse (menor = más difícil)
   anim   : segundos que dura la animación del emote
------------------------------------------------------------------------ */
const EMOTES = [
  { id: 'six_seven',    name: 'Six Seven',    cost: 0, gain: 1, base: 6,  keys: 'LRLRUD',     step: 0.80, anim: 2.6, desc: 'Barato y recarga +1 de energía.' },
  { id: 'dab',          name: 'Dab',          cost: 0, gain: 1, base: 7,  keys: 'DDLRUU',     step: 0.78, anim: 2.4, desc: 'Barato y recarga +1 de energía.' },
  { id: 'floss',        name: 'Floss',        cost: 2, gain: 0, base: 13, keys: 'LRLRLRUD',   step: 0.66, anim: 3.2, desc: 'Ritmo constante, izquierda-derecha.' },
  { id: 'robot',        name: 'Robot',        cost: 2, gain: 0, base: 12, keys: 'UDUDLRRL',   step: 0.64, anim: 3.0, desc: 'Movimientos secos y precisos.' },
  { id: 'paso_viral',   name: 'Paso viral',   cost: 4, gain: 0, base: 22, keys: 'UULRDDRLUD', step: 0.56, anim: 3.6, desc: 'El baile del momento. Secuencia larga.' },
  { id: 'aura_farming', name: 'Aura farming', cost: 4, gain: 0, base: 24, keys: 'RLRLUUDDLR', step: 0.54, anim: 3.4, desc: 'Pose de protagonista. Mucha aura.' },
  { id: 'respirar',     name: 'Respirar',     cost: 0, gain: 2, base: 0,  keys: '',           step: 0,    anim: 1.8, desc: 'Sin secuencia. Recupera +2 de energía.' }
];

/* ---------- Animaciones compartidas ----------
   Un .glb por animación; sirve para TODOS los personajes con esqueleto Mixamo.
   null = no hay archivo (se usa el clip propio del personaje o el respaldo).
   Si el archivo trae varios clips, elige uno con #: 'animations/pack.glb#Dance'
   Se prefiere el clip propio del personaje si su .glb ya trae esa clave.
------------------------------------------------------------------------ */
const ANIMS = {
  // Mixamo (X Bot): ver RECURSOS.md. Las marcadas "código" las genera animations/crear_emotes.py
  idle: 'animations/idle.glb',            // Breathing Idle
  six_seven: 'animations/six_seven.glb',  // código
  dab: 'animations/dab.glb',              // código
  floss: 'animations/floss.glb',          // Hip Hop Dancing
  robot: 'animations/robot.glb',          // Robot Hip Hop Dance
  paso_viral: 'animations/moonwalk.glb',  // Moonwalk   (alternativa: twist.glb)
  aura_farming: 'animations/mewing.glb',  // código: mewing   (alternativa: flexing.glb)
  respirar: 'animations/respirar.glb',    // Happy Idle
  ulti: 'animations/ulti.glb',            // Flair (breakdance); cada personaje puede tener la suya en "anims"
  fall: 'animations/fall.glb',            // Falling Forward Death
  laugh: 'animations/laugh.glb',          // Laughing
  victory: 'animations/victory.glb',      // Celebrating After A Win
  defeat: 'animations/defeat.glb'         // Defeated
};
// Sobrantes por si quieres cambiar: animations/twist.glb, cabbage_patch.glb, flexing.glb

/* ---------- Personajes ----------
   Para agregar uno nuevo copia un bloque y cambia los datos.
   glb    : ruta al modelo (.glb). null = personaje procedural hecho con primitivas.
            Si el .glb falla al cargar, se usa el procedural automáticamente.
   anims  : (opcional) animaciones exclusivas del personaje, por clave:
            { ulti: 'animations/ulti_kevin.glb' }  (tienen prioridad sobre ANIMS)
            También acepta una ruta a un .glb con varios clips nombrados con las claves.
   img    : (opcional) retrato para la carta de selección: 'img/kevin.png'
   clips  : (opcional) mapa  emoteId -> nombre real del clip dentro del .glb
            Claves usadas por el juego: idle, six_seven, dab, floss, robot, paso_viral,
            aura_farming, respirar, ulti, fall, laugh, victory, defeat
            Si no pones el mapa, se busca un clip con el mismo nombre que la clave.
   scale  : ajuste fino de tamaño (el modelo se normaliza a ~1.85 de alto)
   rotationY : giro extra si el modelo mira hacia otro lado
   bones  : (solo si el esqueleto NO es de Mixamo) mapa  claveMixamo -> nombre real del hueso,
            para que las animaciones de Mixamo (ANIMS) se adapten a ese esqueleto. El número
            final que añade Sketchfab ("Left arm_15") se puede omitir. Claves de Mixamo:
            hips spine spine1 spine2 neck head
            leftShoulder leftArm leftForeArm leftHand  leftUpLeg leftLeg leftFoot leftToeBase
            (y lo mismo con right). Basta con los huesos que existan; mínimo ~8.
   restPose : (opcional) pose de reposo para adaptar animaciones: 'nodes' = la pose del archivo
            (por defecto si hay "bones"; es la que va bien con modelos de Sketchfab) o
            'bind' = la pose de enlace de la piel (por defecto sin "bones", p. ej. Mixamo).
            Si el personaje sale tumbado o deformado, prueba la otra.
   Campos del procedural: skin, outfit, pants, hair ('spiky' | 'bun' | 'antenna' | 'none'), hairColor
   ulti   : emote exclusivo. fx: 'golden' | 'hype' | 'glitch'
------------------------------------------------------------------------ */
/* Arma un mapa "bones" a partir de listas en orden fijo (ver campo bones más abajo) */
const MIXAMO_KEYS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head',
  'leftShoulder', 'leftArm', 'leftForeArm', 'leftHand', 'rightShoulder', 'rightArm', 'rightForeArm', 'rightHand',
  'leftUpLeg', 'leftLeg', 'leftFoot', 'leftToeBase', 'rightUpLeg', 'rightLeg', 'rightFoot', 'rightToeBase'];
function boneMap(list) {
  const m = {};
  list.forEach((n, i) => { if (n) m[MIXAMO_KEYS[i]] = n; });
  return m;
}
// Esqueletos con el mismo formato (Link y Ganondorf usan los mismos nombres)
const RIG_ZELDA = boneMap(['Hips', 'Spine', null, 'Chest', 'Neck', 'Head',
  'Left shoulder', 'Left arm', 'Left elbow', 'Left wrist', 'Right shoulder', 'Right arm', 'Right elbow', 'Right wrist',
  'Left leg', 'Left knee', 'Left ankle', 'Left toe', 'Right leg', 'Right knee', 'Right ankle', 'Right toe']);

const ROSTER = [
  {
    id: 'kevin',
    name: 'Kevin Aura',
    color: 0xffc531,
    glb: null,                       // ej: 'models/kevin.glb'
    anims: null,                     // ej: { ulti: 'animations/ulti_kevin.glb' }
    clips: {},                       // ej: { six_seven: 'SixSeven', fall: 'Falling Forward' }
    scale: 1, rotationY: 0,
    skin: 0xf1c27d, outfit: 0x2a2f55, pants: 0x1b1d2e, hair: 'spiky', hairColor: 0xffd23a,
    ulti: {
      name: 'Modo Dorado', fx: 'golden', base: 38, keys: 'UUDDLRLRUD', step: 0.5, anim: 4.0,
      desc: 'Se vuelve dorado: +25% de aura en sus emotes el resto de la partida.',
      sound: null                    // ej: 'audio/emotes/ulti_kevin.mp3'
    }
  },
  /* ---------- personajes .glb (carpeta models/) ---------- */
  {
    id: 'mario', name: 'Mario', color: 0xe53935,
    glb: 'models/mario.glb', anims: null, clips: {}, scale: 1, rotationY: 0,
    bones: boneMap(['Hip', 'Spine1', null, 'Spine2', null, 'Head',
      'ShoulderL', 'ArmL', 'ElbowL', 'HandL', 'ShoulderR', 'ArmR', 'ElbowR', 'HandR',
      'LegL', 'KneeL', 'FootL', null, 'LegR', 'KneeR', 'FootR', null]),
    ulti: { name: 'Modo Dorado', fx: 'golden', base: 38, keys: 'UUDDLRLRUD', step: 0.5, anim: 4.0,
      desc: 'Se vuelve dorado: +25% de aura en sus emotes el resto de la partida.', sound: null }
  },
  {
    id: 'link', name: 'Link', color: 0x43a047,
    glb: 'models/link.glb', anims: null, clips: {}, scale: 1, rotationY: 0, bones: RIG_ZELDA,
    ulti: { name: 'Hype Máximo', fx: 'hype', base: 32, keys: 'LRLRUUDDLR', step: 0.5, anim: 3.6,
      desc: 'Explosión de hype: el rival se cae de la vergüenza y pierde 8 de aura.', sound: null }
  },
  {
    id: 'ganondorf', name: 'Ganondorf', color: 0x8e24aa,
    glb: 'models/ganondorf.glb', anims: null, clips: {}, scale: 1, rotationY: 0, bones: RIG_ZELDA,
    ulti: { name: 'Sobrecarga', fx: 'glitch', base: 34, keys: 'UDLRUDLRUU', step: 0.48, anim: 3.4,
      desc: 'Fallo del sistema: le quita 2 de energía al rival.', sound: null }
  },
  {
    id: 'bowser', name: 'Bowser', color: 0xff9800,
    glb: 'models/browser.glb', anims: null, clips: {}, scale: 1, rotationY: 0,
    bones: boneMap(['Hip1', 'Spine', null, null, 'Neck', 'Face',
      'ShoulderL', 'ArmL1', 'ArmL2', 'WristL', 'ShoulderR1', 'ArmR1', 'ArmR2', 'WristR',
      'LegL1', 'LegL2', 'FootL1', 'FootL2', 'LegR1', 'LegR2', 'FootR1', 'FootR2']),
    ulti: { name: 'Hype Máximo', fx: 'hype', base: 32, keys: 'LRLRUUDDLR', step: 0.5, anim: 3.6,
      desc: 'Explosión de hype: el rival se cae de la vergüenza y pierde 8 de aura.', sound: null }
  },
  {
    id: 'cj', name: 'CJ', color: 0x2e7d32,
    glb: 'models/cj.glb', anims: null, clips: {}, scale: 1, rotationY: 0,
    bones: boneMap(['root hips', 'spine lower', 'spine middle', 'spine upper', 'head neck lower', 'head neck upper',
      'arm left shoulder 1', 'arm left shoulder 2', 'arm left elbow', 'arm left wrist',
      'arm right shoulder 1', 'arm right shoulder 2', 'arm right elbow', 'arm right wrist',
      'leg left thigh', 'leg left knee', 'leg left ankle', 'leg left toes',
      'leg right thigh', 'leg right knee', 'leg right ankle', 'leg right toes']),
    ulti: { name: 'Modo Dorado', fx: 'golden', base: 38, keys: 'UUDDLRLRUD', step: 0.5, anim: 4.0,
      desc: 'Se vuelve dorado: +25% de aura en sus emotes el resto de la partida.', sound: null }
  },
  {
    id: 'drdoom', name: 'Dr. Doom', color: 0x607d8b,
    glb: 'models/DrDoom.glb', anims: null, clips: {}, scale: 1, rotationY: 0,
    bones: boneMap(['pelvis', 'spine_01', 'spine_03', 'spine_05', 'neck_01', 'head',
      'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
      'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']),
    ulti: { name: 'Sobrecarga', fx: 'glitch', base: 34, keys: 'UDLRUDLRUU', step: 0.48, anim: 3.4,
      desc: 'Fallo del sistema: le quita 2 de energía al rival.', sound: null }
  },
  {
    // idle: false → en reposo se queda quieta en su pose original; los emotes sí se animan
    // (necesita la versión con esqueleto de Mixamo; sin esqueleto se anima por código)
    id: 'hellokitty', name: 'Hello Kitty', color: 0xff6fae,
    glb: 'models/hellokitty.glb', anims: { idle: false }, clips: {}, scale: 1, rotationY: 0,
    ulti: { name: 'Hype Máximo', fx: 'hype', base: 32, keys: 'LRLRUUDDLR', step: 0.5, anim: 3.6,
      desc: 'Explosión de hype: el rival se cae de la vergüenza y pierde 8 de aura.', sound: null }
  }
];


/* ---------- Sonidos ----------
   null = se usa un sonido sintetizado con WebAudio (el juego funciona sin archivos).
   Usa solo música/sonidos libres de derechos (p. ej. Pixabay) y cítalos en el documento.
------------------------------------------------------------------------ */
const SOUNDS = {
  music: 'audio/maintheme.mp3',   // tema principal: suena desde el menú de inicio y durante la partida
  musicVolume: 0.35,
  emoteVolume: 0.9,
  sfxVolume: 0.9,
  emotes: {               // música corta que suena durante cada emote
    six_seven: null,      // ej: 'audio/emotes/six_seven.mp3'
    dab: 'audio/emotes/dab.mp3',
    floss: null,
    robot: null,
    paso_viral: null,
    aura_farming: null,
    respirar: null
  },
  sfx: {                  // efectos
    perfect: null, good: null, fail: null, select: null,
    cringe: null,         // ej: 'audio/cringe.mp3'
    laugh: null, stumble: null, ulti: null, win: null, breath: null, gain: null
  }
};
