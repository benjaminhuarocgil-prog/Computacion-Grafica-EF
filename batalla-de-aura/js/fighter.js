/* =========================================================================
   fighter.js — personaje (procedural o .glb), animaciones y aura
   Un Fighter tiene dos modos:
     'proc' : muñeco hecho con primitivas, animado por código (tabla PROC)
     'glb'  : modelo importado animado con THREE.AnimationMixer
   La API pública es la misma en los dos modos (setAnim, stumble, startCringe...)
   ========================================================================= */

/* ---------- carga de .glb con caché ---------- */
const gltfLoader = THREE.GLTFLoader ? new THREE.GLTFLoader() : null;
const gltfCache = {};
function loadGLTF(url) {
  if (!gltfLoader) return Promise.reject(new Error('GLTFLoader no disponible'));
  if (!gltfCache[url]) gltfCache[url] = new Promise((res, rej) => gltfLoader.load(url, res, undefined, rej));
  return gltfCache[url];
}

/* Caja real del modelo. Box3.setFromObject ignora los huesos y falla con muchos .glb de
   Mixamo (armature a escala 0.01), así que aquí se miden los vértices ya deformados. */
function modelBox(root) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 2000));
    for (let i = 0; i < pos.count; i += step) {
      if (o.isSkinnedMesh) o.boneTransform(i, v); else v.fromBufferAttribute(pos, i);
      box.expandByPoint(v.applyMatrix4(o.matrixWorld));
    }
  });
  return box;
}

/* ---------- poses del muñeco procedural ----------
   Todos los valores en radianes.
   hipY: altura extra del cuerpo · body*: torso · head*: cabeza
   laX/raX: brazo izq/der hacia delante · laZ/raZ: brazo hacia afuera
   leX/reX: flexión de codo · llX/lrX: pierna hacia delante
---------------------------------------------------------------- */
const POSE_KEYS = ['hipY', 'bodyX', 'bodyY', 'bodyZ', 'headX', 'headY', 'headZ',
  'laX', 'laZ', 'leX', 'raX', 'raZ', 'reX', 'llX', 'lrX'];

function pose(o) {
  return Object.assign({
    hipY: 0, bodyX: 0, bodyY: 0, bodyZ: 0, headX: 0, headY: 0, headZ: 0,
    laX: 0, laZ: 0.12, leX: 0.2, raX: 0, raZ: 0.12, reX: 0.2, llX: 0, lrX: 0
  }, o);
}
function mixPose(a, b, k) {
  const o = {};
  for (const key of POSE_KEYS) o[key] = a[key] + (b[key] - a[key]) * k;
  return o;
}
function srand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return (a, b) => { s = (s * 9301 + 49297) % 233280; return a + (s / 233280) * (b - a); };
}

/* Animaciones procedurales: (t, dur) => pose. Clave = id del emote. */
const PROC = {
  idle: t => pose({
    hipY: Math.sin(t * 2) * 0.015, bodyX: 0.02, headX: Math.sin(t * 1.3) * 0.04,
    laZ: 0.15 + Math.sin(t * 2) * 0.03, raZ: 0.15 + Math.sin(t * 2) * 0.03, leX: 0.25, reX: 0.25
  }),

  // manos hacia delante, palmas arriba, subiendo y bajando alternadas
  six_seven: t => {
    const s = Math.sin(t * 10);
    return pose({
      laX: 0.55 + s * 0.35, leX: 1.35, laZ: 0.25,
      raX: 0.55 - s * 0.35, reX: 1.35, raZ: 0.25,
      headY: s * 0.18, headX: 0.1, bodyY: s * 0.08, bodyX: 0.08, hipY: Math.abs(s) * 0.03
    });
  },

  // dos dabs, uno a cada lado
  dab: (t, dur) => {
    const half = dur / 2, side = t < half ? 1 : -1, lt = t % half;
    const k = lt < 0.18 ? lt / 0.18 : (lt > half - 0.22 ? Math.max(0, (half - lt) / 0.22) : 1);
    const D = side > 0
      ? { raZ: 2.25, raX: 0.35, reX: 0.05, laX: 1.35, laZ: -0.85, leX: 2.0, headX: 0.6, headY: 0.55, bodyZ: -0.12, bodyX: 0.15 }
      : { laZ: 2.25, laX: 0.35, leX: 0.05, raX: 1.35, raZ: -0.85, reX: 2.0, headX: 0.6, headY: -0.55, bodyZ: 0.12, bodyX: 0.15 };
    return mixPose(PROC.idle(t), pose(D), k);
  },

  floss: t => {
    const s = Math.sin(t * 7), c = Math.tanh(Math.sin(t * 14) * 3);
    return pose({
      laZ: 0.3 + 0.35 * s, raZ: 0.3 - 0.35 * s, laX: 0.45 * c, raX: -0.45 * c, leX: 0.05, reX: 0.05,
      bodyZ: -0.14 * s, headZ: 0.08 * s, hipY: Math.abs(s) * 0.03, llX: 0.1 * s, lrX: -0.1 * s
    });
  },

  robot: t => {
    const P = [
      { laX: 1.57, leX: 0, raX: 0, reX: 1.57, headY: 0.4 },
      { laX: 0, leX: 1.57, raX: 1.57, reX: 0, headY: -0.4 },
      { laX: 1.57, raX: 1.57, leX: 1.57, reX: 1.57, headX: 0.3, hipY: -0.06 },
      { laZ: 1.57, raZ: 1.57, leX: 0, reX: 0, bodyY: 0.4 },
      { laZ: 1.57, raZ: 1.57, leX: 0, reX: 0, bodyY: -0.4, headY: 0.3 }
    ];
    return pose(P[Math.floor(t / 0.32) % P.length]);
  },

  paso_viral: t => {
    const seg = Math.floor(t / 1.0) % 3, b = Math.sin(t * 8), bounce = Math.abs(Math.sin(t * 8)) * 0.07;
    if (seg === 0) return pose({   // bombeo de brazos
      hipY: -bounce, laX: 0.3 + 0.9 * Math.max(0, b), leX: 0.6, raX: 0.3 + 0.9 * Math.max(0, -b), reX: 0.6,
      bodyY: b * 0.25, headX: -0.1 + bounce
    });
    if (seg === 1) return pose({   // señalar arriba alternando
      hipY: -bounce, laZ: b > 0 ? 2.6 : 0.8, raZ: b > 0 ? 0.8 : 2.6, leX: 0.1, reX: 0.1, bodyZ: b * 0.15, headZ: -b * 0.15
    });
    return pose({                  // giro de cadera con brazos recogidos
      hipY: -bounce, laX: 0.9, laZ: -0.4, leX: 1.8, raX: 0.9, raZ: -0.4, reX: 1.8,
      bodyY: Math.sin(t * 4) * 0.5, headY: Math.sin(t * 4) * 0.3, llX: b * 0.3, lrX: -b * 0.3
    });
  },

  // brazos cruzados, mentón arriba, mirada al horizonte
  aura_farming: t => {
    const k = Math.min(1, t / 0.6), s = Math.sin(t * 1.6);
    return mixPose(PROC.idle(t), pose({
      laX: 1.25, laZ: -0.75, leX: 1.9, raX: 1.15, raZ: -0.75, reX: 1.95,
      headX: -0.28, headY: 0.35 + s * 0.08, bodyY: -0.3, bodyZ: 0.05, llX: 0.12, lrX: -0.05
    }), k);
  },

  respirar: t => {
    const s = (1 - Math.cos(t * 3.2)) / 2;
    return pose({ laZ: 0.2 + s * 0.9, raZ: 0.2 + s * 0.9, leX: 0.2, reX: 0.2, headX: -0.15 * s, hipY: s * 0.02, bodyX: -0.05 * s });
  },

  /* --- ultis --- */
  ulti_golden: (t, dur) => {
    const sh = Math.sin(t * 60) * 0.03;
    if (t < dur * 0.45) return pose({
      hipY: -0.18, bodyX: 0.35, laX: 0.4, laZ: 0.35, leX: 1.6, raX: 0.4, raZ: 0.35, reX: 1.6,
      headX: 0.25 + sh, bodyZ: sh, llX: 0.35, lrX: 0.35
    });
    return pose({ hipY: 0.04, bodyX: -0.15, laZ: 2.5, raZ: 2.5, leX: 0.1, reX: 0.1, headX: -0.45, llX: -0.05, lrX: -0.05 });
  },
  ulti_hype: t => {
    const j = Math.abs(Math.sin(t * 5.5)), w = Math.sin(t * 11);
    return pose({ hipY: j * 0.55, laZ: 2.4 + w * 0.3, raZ: 2.4 - w * 0.3, leX: 0.3, reX: 0.3, headX: -0.3, llX: j * 0.5, lrX: j * 0.5, bodyY: w * 0.2 });
  },
  ulti_glitch: t => {
    const r = srand(Math.floor(t * 12) + 1);
    return pose({
      laX: r(0, 2), laZ: r(0, 2), leX: r(0, 2), raX: r(0, 2), raZ: r(0, 2), reX: r(0, 2),
      headY: r(-0.8, 0.8), headX: r(-0.4, 0.4), bodyY: r(-0.6, 0.6), hipY: r(-0.05, 0.1)
    });
  },

  /* --- reacciones --- */
  laugh: t => {
    const s = Math.abs(Math.sin(t * 14));
    return pose({ bodyX: 0.25 + s * 0.1, laX: 0.6, laZ: -0.25, leX: 1.3, raX: 0.6, raZ: -0.25, reX: 1.3, headX: -0.35 + s * 0.15, hipY: -s * 0.03 });
  },
  victory: t => {
    const s = Math.sin(t * 6);
    return pose({ laZ: 2.7, raZ: 2.7, leX: 0.2 + s * 0.1, reX: 0.2 - s * 0.1, headX: -0.35, hipY: Math.abs(s) * 0.12 });
  },
  defeat: () => pose({ bodyX: 0.35, headX: 0.7, laZ: 0.05, raZ: 0.05, leX: 0.1, reX: 0.1, hipY: -0.05 })
};
// animaciones que cambian de pose de golpe (sin suavizado)
const PROC_SNAP = new Set(['robot', 'ulti_glitch']);

/* ========================================================================= */
class Fighter {
  constructor(def, slot) {
    this.def = def;
    this.slot = slot;
    const side = slot === 0 ? -1 : 1;

    // jerarquía: root (posición + orientación) > tilt (caídas/tambaleos) > body (modelo)
    this.root = new THREE.Group();
    this.root.position.set(side * 2.4, 0, 0);
    this.root.rotation.y = -side * 0.55;          // se miran entre sí, girados hacia la cámara
    this.tilt = new THREE.Group(); this.root.add(this.tilt);
    this.body = new THREE.Group(); this.tilt.add(this.body);
    this.fx = new THREE.Group(); this.root.add(this.fx);

    this.mode = 'proc';
    this.cur = pose({});
    this.anim = { id: 'idle', t: 0, dur: Infinity };
    this.stumbleT = 0; this.fallK = 0; this.fallTarget = 0; this.boostT = 0;
    this.reset();

    this.buildProcedural();
    this.buildAura();
    this.buildSweat();
    World.scene.add(this.root);
  }

  reset() {
    this.aura = 0; this.ap = GAME.apStart; this.ultiUsed = false; this.buff = 1;
    this.stats = { perfect: 0, good: 0, fail: 0, cringes: 0, emotes: 0 };
    this.fallTarget = 0; this.stumbleT = 0; this.boostT = 0;
    if (this.sweat) this.sweat.visible = false;
    this.setGolden(false);
    if (this.body) this.setAnim('idle');
  }

  /* ---------- muñeco procedural ---------- */
  buildProcedural() {
    const d = this.def, g = this.body;
    const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.05 }, o));
    const skin = M(d.skin ?? 0xf1c27d, d.hair === 'antenna' ? { metalness: 0.6, roughness: 0.3 } : {});
    const outfit = M(d.outfit ?? 0x2b2f4a), pants = M(d.pants ?? 0x1c1c28);
    const accent = M(d.color, { emissive: d.color, emissiveIntensity: 0.35 });
    const dark = M(0x111111);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
    };

    // piernas
    this.legL = new THREE.Group(); this.legL.position.set(0.13, 0.9, 0); g.add(this.legL);
    this.legR = new THREE.Group(); this.legR.position.set(-0.13, 0.9, 0); g.add(this.legR);
    for (const leg of [this.legL, this.legR]) {
      add(leg, new THREE.CylinderGeometry(0.09, 0.08, 0.82, 12), pants, 0, -0.42, 0);
      add(leg, new THREE.BoxGeometry(0.16, 0.09, 0.28), M(0xeeeeee), 0, -0.86, 0.05);
    }
    // torso
    this.spine = new THREE.Group(); this.spine.position.y = 0.9; g.add(this.spine);
    add(this.spine, new THREE.CylinderGeometry(0.24, 0.2, 0.6, 16), outfit, 0, 0.3, 0);
    add(this.spine, new THREE.BoxGeometry(0.2, 0.2, 0.03), accent, 0, 0.36, 0.22);
    // cabeza
    this.head = new THREE.Group(); this.head.position.y = 0.62; this.spine.add(this.head);
    add(this.head, new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), skin, 0, 0.03, 0);
    add(this.head, new THREE.SphereGeometry(0.2, 24, 18), skin, 0, 0.24, 0);
    if (d.hair === 'antenna') {
      add(this.head, new THREE.BoxGeometry(0.3, 0.07, 0.06), accent, 0, 0.27, 0.17);       // visor
      add(this.head, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), dark, 0, 0.53, 0);
      add(this.head, new THREE.SphereGeometry(0.045, 12, 10), accent, 0, 0.65, 0);
    } else {
      add(this.head, new THREE.SphereGeometry(0.028, 8, 8), dark, 0.07, 0.27, 0.18);
      add(this.head, new THREE.SphereGeometry(0.028, 8, 8), dark, -0.07, 0.27, 0.18);
      add(this.head, new THREE.BoxGeometry(0.07, 0.015, 0.01), dark, 0, 0.16, 0.19);
    }
    this.buildHair(add, M);

    // brazos (hombro > codo)
    const mkArm = sx => {
      const sh = new THREE.Group(); sh.position.set(sx * 0.31, 0.55, 0); this.spine.add(sh);
      add(sh, new THREE.SphereGeometry(0.085, 10, 10), outfit);
      add(sh, new THREE.CylinderGeometry(0.07, 0.06, 0.32, 10), outfit, 0, -0.17, 0);
      const el = new THREE.Group(); el.position.y = -0.33; sh.add(el);
      add(el, new THREE.CylinderGeometry(0.055, 0.05, 0.28, 10), skin, 0, -0.14, 0);
      add(el, new THREE.SphereGeometry(0.065, 10, 10), skin, 0, -0.31, 0);
      return { sh, el };
    };
    const L = mkArm(1), R = mkArm(-1);
    this.armL = L.sh; this.elL = L.el; this.armR = R.sh; this.elR = R.el;
  }

  buildHair(add, M) {
    const d = this.def, hc = d.hairColor ?? 0x222222;
    if (d.hair === 'spiky') {
      // pelo de puntas dorado
      this.hairMat = M(hc, { emissive: 0xffa000, emissiveIntensity: 0.35, roughness: 0.4 });
      add(this.head, new THREE.SphereGeometry(0.212, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2.1), this.hairMat, 0, 0.25, -0.01);
      const up = new THREE.Vector3(0, 1, 0), center = new THREE.Vector3(0, 0.25, -0.02);
      const spikes = [[0, 0, 0.36], [0.5, 0, 0.32], [0.5, 1.6, 0.3], [0.5, 3.2, 0.32], [0.5, 4.7, 0.3],
        [0.95, 0.8, 0.3], [0.95, 2.4, 0.34], [0.95, 3.9, 0.32], [0.95, 5.5, 0.28], [1.25, 3.14, 0.3], [1.3, 2.4, 0.26], [1.3, 3.9, 0.26]];
      for (const [theta, phi, len] of spikes) {
        const dir = new THREE.Vector3(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi) * -1);
        const cone = add(this.head, new THREE.ConeGeometry(0.075, len, 6), this.hairMat);
        cone.position.copy(center).addScaledVector(dir, 0.17 + len * 0.4);
        cone.quaternion.setFromUnitVectors(up, dir.normalize());
      }
    } else if (d.hair === 'bun') {
      this.hairMat = M(hc, { roughness: 0.7 });
      add(this.head, new THREE.SphereGeometry(0.212, 20, 12, 0, Math.PI * 2, 0, Math.PI / 1.9), this.hairMat, 0, 0.25, -0.01);
      add(this.head, new THREE.SphereGeometry(0.1, 14, 12), this.hairMat, 0, 0.47, -0.07);
    }
  }

  applyPose(p) {
    this.body.position.y = p.hipY;
    this.spine.rotation.set(p.bodyX, p.bodyY, p.bodyZ);
    this.head.rotation.set(p.headX, p.headY, p.headZ);
    this.armL.rotation.set(-p.laX, 0, p.laZ);
    this.armR.rotation.set(-p.raX, 0, -p.raZ);
    this.elL.rotation.x = -p.leX; this.elR.rotation.x = -p.reX;
    this.legL.rotation.x = -p.llX; this.legR.rotation.x = -p.lrX;
  }

  /* ---------- modelo .glb ---------- */
  async loadModel() {
    const d = this.def;
    if (!d.glb) return false;
    this.body.visible = false;            // no mostrar el muñeco mientras carga
    try {
      const gltf = await loadGLTF(d.glb);
      const model = THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(gltf.scene) : gltf.scene;
      const clips = await this.collectClips(gltf);

      // normaliza tamaño (~1.85 de alto), centra y apoya los pies en el suelo
      const holder = new THREE.Group();
      holder.add(model);
      holder.rotation.y = d.rotationY || 0;
      let box = modelBox(holder);
      holder.scale.multiplyScalar((1.85 * (d.scale || 1)) / ((box.max.y - box.min.y) || 1));
      box = modelBox(holder);
      holder.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);

      // materiales propios: así el Modo Dorado no pinta también al rival con el mismo modelo
      this.glbMats = [];
      model.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true; o.frustumCulled = false;
        const own = m => {
          const c = m.clone();
          this.glbMats.push({ m: c, e: c.emissive && c.emissive.clone(), i: c.emissiveIntensity, map: c.emissiveMap });
          return c;
        };
        o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
      });

      while (this.body.children.length) this.body.remove(this.body.children[0]);
      this.body.add(holder);
      this.model = model;
      this.mixer = new THREE.AnimationMixer(model);
      this.clips = clips;
      this.mode = 'glb';
      this.setGolden(this.golden);
      const missing = Object.keys(ANIMS).filter(k => !clips[k]);
      console.info(`[fighter] ${d.name}: clips disponibles →`, gltf.animations.map(c => c.name).join(', ') || '(ninguno)',
        '| asignados →', Object.keys(clips).join(', ') || '(ninguno)', '| sin clip →', missing.join(', ') || '(ninguno)');
      this.setAnim('idle');
      return true;
    } catch (e) {
      console.warn(`[fighter] No se pudo cargar ${d.glb}. Se usa el personaje procedural.`, e);
      return false;
    } finally { this.body.visible = true; }
  }

  /* Reúne un clip por clave: exclusivo (anims) > propio del .glb > compartido (ANIMS) > nombre parecido */
  async collectClips(gltf) {
    const d = this.def, out = {}, own = {}, extra = {};
    for (const c of gltf.animations) own[c.name.toLowerCase()] = c;
    // modelo sin esqueleto (malla estática): no hay huesos que animar → todo por código
    let skinned = false;
    gltf.scene.traverse(o => { if (o.isSkinnedMesh) skinned = true; });
    if (!skinned && !gltf.animations.length) return out;
    const fromFile = async (key, ref) => {
      const [url, wanted] = ref.split('#');
      try {
        const src = await loadGLTF(url);
        const c = wanted ? src.animations.find(x => x.name.toLowerCase() === wanted.toLowerCase()) : src.animations[0];
        if (!c) throw new Error(wanted ? `no existe el clip "${wanted}"; hay: ${src.animations.map(x => x.name).join(', ')}` : 'el archivo no trae animaciones');
        const r = Retarget.clip(src, c, gltf, { name: key, inPlace: key !== 'fall', bones: d.bones, useBind: d.restPose ? d.restPose === 'bind' : !d.bones });
        if (!r) throw new Error('el esqueleto no es compatible: ponle un mapa "bones" en ROSTER (ver config.js)');
        return r;
      } catch (e) { console.warn(`[anim] ${d.name} · ${key}: ${url} → ${e.message || 'no se encontró el archivo'}`); return null; }
    };
    if (typeof d.anims === 'string') {
      try {
        const src = await loadGLTF(d.anims);
        for (const c of src.animations) {
          const r = Retarget.clip(src, c, gltf, { bones: d.bones, useBind: d.restPose ? d.restPose === 'bind' : !d.bones });
          if (r) extra[c.name.toLowerCase()] = r;
        }
      } catch (e) { console.warn('[fighter] No se pudo cargar', d.anims, e); }
    }
    const perKey = d.anims && typeof d.anims === 'object' ? d.anims : {};
    await Promise.all(Object.keys(ANIMS).map(async key => {
      if (perKey[key] === false) return;   // anims: { idle: false } → sin ese clip, a propósito
      const mapped = d.clips && d.clips[key], name = (mapped || key).toLowerCase();
      if (mapped && !own[name] && !extra[name]) console.warn(`[anim] ${d.name} · ${key}: no existe el clip "${mapped}"`);
      const clip = (perKey[key] && await fromFile(key, perKey[key]))
        || own[name] || extra[name]
        || (ANIMS[key] && await fromFile(key, ANIMS[key]))
        || Object.values(own).find(c => {   // "Armature|Idle_01" sirve para "idle"
          const last = c.name.toLowerCase().split('|').pop();
          return last === key || last.split(/[^a-z0-9]+/)[0] === key;
        });
      if (clip) out[key] = clip;
    }));
    // sin reposo reconocible: usa el primer clip propio antes que dejarlo en pose T
    if (!out.idle && gltf.animations.length) out.idle = gltf.animations[0];
    return out;
  }

  getAction(key) {
    const clip = this.mixer && this.clips[key];
    return clip ? this.mixer.clipAction(clip) : null;
  }
  hasClip(key) { return !!this.getAction(key); }
  // duración del emote: si el clip .glb es más largo que "base", se deja ver (con tope)
  emoteTime(key, base) {
    const c = this.mode === 'glb' && this.clips[key];
    return c ? Math.max(base, Math.min(c.duration, GAME.maxEmoteTime)) : base;
  }
  playClip(key, loop = true, fade = 0.25) {
    const a = this.getAction(key);
    if (!a) {
      // sin clip de reposo (anims: { idle: false }): se suelta el emote y vuelve a su pose original
      if (key === 'idle' && this.current) { this.current.fadeOut(fade); this.current = null; }
      return false;
    }
    // repetir el mismo bucle no debe reiniciarlo (se vería un salto a la pose en T)
    if (this.current === a && loop && a.isRunning() && a.loop === THREE.LoopRepeat) return true;
    const blend = this.current && this.current !== a;
    if (blend) this.current.fadeOut(fade);
    a.reset();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = !loop;
    a.setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (blend) a.fadeIn(fade);
    this.current = a;
    return true;
  }

  /* ---------- API de animación (igual en ambos modos) ----------
     id      : clave de la tabla PROC (modo procedural)
     clipKey : clave del clip en el .glb (por defecto = id)                */
  setAnim(id, dur = Infinity, clipKey = id) {
    this.anim = { id, t: 0, dur, fallback: false };
    if (this.mode === 'glb') {
      const ok = this.playClip(clipKey, true);
      if (!ok) { this.anim.fallback = id !== 'idle'; this.playClip('idle', true); }
    }
  }
  stumble() { this.stumbleT = 0.5; }
  startCringe() {
    this.sweat.visible = true;
    if (this.mode === 'glb' && this.hasClip('fall')) {
      this.playClip('fall', false);
      this.anim = { id: 'fall', t: 0, dur: Infinity };
    } else {
      this.setAnim('defeat');
      this.fallTarget = 1;          // cae de cara
    }
  }
  endCringe() { this.fallTarget = 0; this.sweat.visible = false; this.setAnim('idle'); }

  /* ---------- aura ---------- */
  buildAura() {
    const col = new THREE.Color(this.def.color);
    this.auraColor = col.clone();
    const shellMat = o => new THREE.MeshBasicMaterial({
      color: col.clone(), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide
    });
    this.shellA = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), shellMat(0.1));
    this.shellB = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), shellMat(0.06));
    this.shellA.position.y = this.shellB.position.y = 1.0;
    this.root.add(this.shellA, this.shellB);

    const N = 110, p = new Float32Array(N * 3);
    this.pSpeed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.35;
      p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = Math.random() * 2.2; p[i * 3 + 2] = Math.sin(a) * r;
      this.pSpeed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.particles = new THREE.Points(g, new THREE.PointsMaterial({
      color: col.clone(), size: 0.06, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    this.root.add(this.particles);
    this.light = new THREE.PointLight(col.clone(), 0, 5); this.light.position.y = 1.2;
    this.root.add(this.light);
    this.auraVis = 0.1;
  }
  setGolden(on) {
    this.golden = on;
    if (this.hairMat && this.def.hair === 'spiky') this.hairMat.emissiveIntensity = on ? 1.1 : 0.35;
    (this.glbMats || []).forEach(({ m, e, i, map }) => {
      if (!e) return;
      m.emissive.copy(on ? new THREE.Color(0xffb300) : e);
      m.emissiveIntensity = on ? 0.45 : i;
      const em = on ? null : map;
      if (m.emissiveMap !== em) { m.emissiveMap = em; m.needsUpdate = true; }
    });
    this.auraColor = new THREE.Color(on ? 0xffd23a : this.def.color);
  }
  updateAura(dt, t) {
    const target = (this.golden ? 1.3 : Math.min(1.2, 0.12 + this.aura / 80)) * (this.boostT > 0 ? 1.6 : 1);
    this.auraVis += (target - this.auraVis) * Math.min(1, dt * 3);
    if (this.boostT > 0) this.boostT -= dt;
    const v = this.auraVis, pulse = 1 + Math.sin(t * 4) * 0.04 * v;
    this.shellA.scale.set((0.62 + v * 0.22) * pulse, (1.15 + v * 0.25) * pulse, (0.62 + v * 0.22) * pulse);
    this.shellB.scale.set((0.8 + v * 0.3) / pulse, (1.35 + v * 0.3) / pulse, (0.8 + v * 0.3) / pulse);
    this.shellA.material.opacity = 0.04 + v * 0.1;
    this.shellB.material.opacity = 0.02 + v * 0.06;
    for (const m of [this.shellA.material, this.shellB.material, this.particles.material, this.light])
      m.color.lerp(this.auraColor, Math.min(1, dt * 3));
    const arr = this.particles.geometry.attributes.position.array;
    for (let i = 0; i < this.pSpeed.length; i++) {
      arr[i * 3 + 1] += dt * (0.5 + this.pSpeed[i] * 1.3) * (0.4 + v);
      if (arr[i * 3 + 1] > 2.3) {
        const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * (0.25 + v * 0.3);
        arr[i * 3] = Math.cos(a) * r; arr[i * 3 + 1] = 0; arr[i * 3 + 2] = Math.sin(a) * r;
      }
    }
    this.particles.geometry.attributes.position.needsUpdate = true;
    this.particles.material.opacity = Math.min(1, 0.15 + v * 0.7);
    this.particles.material.size = 0.04 + 0.05 * v;
    this.light.intensity = v * 1.6;
  }

  /* ---------- gota de sudor (cringe) ---------- */
  buildSweat() {
    const m = new THREE.MeshStandardMaterial({ color: 0x7fd3ff, emissive: 0x3aa0ff, emissiveIntensity: 0.5, roughness: 0.2 });
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), m);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 12), m); c.position.y = 0.08;
    g.add(s, c); g.visible = false;
    this.fx.add(g); this.sweat = g;
  }

  /* ---------- actualización por frame ---------- */
  update(dt, t) {
    this.anim.t += dt;
    if (this.mode === 'proc') {
      const id = this.anim.id, fn = PROC[id] || PROC.idle;
      const target = fn(this.anim.t, isFinite(this.anim.dur) ? this.anim.dur : 3, this);
      if (this.stumbleT > 0) { target.laZ += 1.2; target.raZ += 1.2; target.headX -= 0.3; }
      const k = PROC_SNAP.has(id) ? 1 : Math.min(1, dt * 12);
      for (const key of POSE_KEYS) this.cur[key] += (target[key] - this.cur[key]) * k;
      this.applyPose(this.cur);
    } else {
      this.mixer.update(dt);
      // si falta el clip de un emote, al menos rebota y gira
      if (this.anim.fallback) {
        this.body.position.y = Math.abs(Math.sin(this.anim.t * 8)) * 0.08;
        this.body.rotation.y = Math.sin(this.anim.t * 5) * 0.35;
      } else { this.body.position.y *= 0.8; this.body.rotation.y *= 0.8; }
    }
    // tambaleo y caída (funcionan también con .glb)
    if (this.stumbleT > 0) {
      this.stumbleT -= dt;
      this.tilt.rotation.z = Math.sin(this.stumbleT * 30) * this.stumbleT * 0.9;
    } else this.tilt.rotation.z *= 0.85;
    this.fallK += (this.fallTarget - this.fallK) * Math.min(1, dt * 7);
    this.tilt.rotation.x = this.fallK * 1.45;
    if (this.sweat.visible) {
      const bob = Math.sin(t * 6) * 0.03;
      this.sweat.position.set(0.25, 2.05 - this.fallK * 1.75 + bob, 0.1 + this.fallK * 1.7);
    }
    this.updateAura(dt, t);
  }

  headPos() {
    const v = new THREE.Vector3(0, 2.0 - this.fallK * 1.6, this.fallK * 1.5);
    return this.root.localToWorld(v);
  }

  dispose() {
    World.scene.remove(this.root);
    this.root.traverse(o => {
      // la geometría del .glb está en caché y la comparten otros personajes
      const shared = this.glbMats && this.glbMats.some(x => [].concat(o.material).includes(x.m));
      if (o.geometry && !shared) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
    });
  }
}
