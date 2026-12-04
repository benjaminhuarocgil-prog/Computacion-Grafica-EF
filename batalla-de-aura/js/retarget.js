/* =========================================================================
   retarget.js — adapta una animación de un .glb al esqueleto de otro .glb
   Permite descargar personajes y animaciones por separado: un dab bajado una
   sola vez sirve para todos los personajes con esqueleto tipo Mixamo, aunque
   cambien el tamaño, la escala (cm/m) o el nombre exacto de los huesos.
   ========================================================================= */
const Retarget = (() => {
  // "mixamorig:LeftArm", "mixamorig1LeftArm_012" → "leftarm"
  const norm = n => n.replace(/^.*mixamorig\d*[:_]?/i, '').replace(/_\d+$/, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');

  /* Pose de reposo de cada nodo: rotación local y rotación/escala global del padre.
     bones (opcional): { claveMixamo: 'nombre real del hueso' } para esqueletos que NO son de
     Mixamo (Unreal, Sketchfab, juegos...). Con el mapa solo se animan los huesos listados. */
  function rest(gltf, bones, useBind = true) {
    const ck = (bones ? JSON.stringify(bones) : '') + (useBind ? '' : '#nodes');
    gltf._rest = gltf._rest || {};
    if (gltf._rest[ck]) return gltf._rest[ck];
    gltf.scene.updateMatrixWorld(true);

    // si hay piel, la pose de enlace es más fiable que la del nodo (puede venir a medio baile)
    const bind = new Map();
    gltf.scene.traverse(o => {
      if (!o.isSkinnedMesh || !useBind) return;
      o.skeleton.bones.forEach((b, i) => {
        if (!bind.has(b)) bind.set(b, new THREE.Matrix4().copy(o.skeleton.boneInverses[i]).invert());
      });
    });

    const map = new Map();
    // pq/ps: giro y escala del padre según la pose de enlace (la que ven los huesos animados)
    // npq/nps: lo mismo según la pose de los nodos (la que tienen en ejecución los padres que
    //          NO se animan, p. ej. lo que está por encima de la cadera)
    (function walk(o, pq, ps, npq, nps) {
      const q = o.quaternion.clone();
      if (bind.has(o) && bind.has(o.parent)) {
        const m = bind.get(o.parent).clone().invert().multiply(bind.get(o));
        m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
      }
      const key = norm(o.name);
      if (o.name && (!map.has(key) || (o.isBone && !map.get(key).isBone))) {
        const wp = o.getWorldPosition(new THREE.Vector3());
        map.set(key, {
          name: o.name, isBone: !!o.isBone, q, p: o.position.clone(), pq, ps, npq, nps,
          x: wp.x, y: wp.y, z: wp.z
        });
      }
      const wq = pq.clone().multiply(q), ws = ps.clone().multiply(o.scale);
      const nwq = npq.clone().multiply(o.quaternion), nws = nps.clone().multiply(o.scale);
      o.children.forEach(c => walk(c, wq, ws, nwq, nws));
    })(gltf.scene, new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    if (!bones) faceFix(map);
    const minY = Math.min(...[...map.values()].map(b => b.y));   // punto más bajo del esqueleto
    const out = bones ? alias(map, bones) : map;
    if (bones) faceFix(out);
    out.minY = minY;
    return (gltf._rest[ck] = out);
  }

  // algunos modelos miran hacia -Z: se gira el marco de referencia para que todos miren a +Z
  function faceFix(map) {
    const L = map.get('leftupleg'), R = map.get('rightupleg');
    if (!L || !R) return;
    const face = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(L.z - R.z, L.x - R.x));
    new Set([...map.values()].flatMap(x => [x.pq, x.npq])).forEach(pq => pq.premultiply(face));
    map.face = face;
  }

  /* Pose en T vs pose en A: si el reposo del personaje tiene los brazos (o piernas) en otra
     dirección que el del clip, se calcula por hueso un giro C que lleva la dirección de reposo
     del personaje a la del clip. Así "bajar el brazo" deja el brazo abajo en los dos casos. */
  const CHAIN = { // hueso -> [hijo que marca su dirección, padre en la cadena]
    leftshoulder: ['leftarm', null], leftarm: ['leftforearm', 'leftshoulder'],
    leftforearm: ['lefthand', 'leftarm'], lefthand: [null, 'leftforearm'],
    leftupleg: ['leftleg', null], leftleg: ['leftfoot', 'leftupleg'],
    leftfoot: ['lefttoebase', 'leftleg'], lefttoebase: [null, 'leftfoot']
  };
  Object.keys(CHAIN).forEach(k => {
    const r = k.replace('left', 'right'), [c, p] = CHAIN[k];
    CHAIN[r] = [c && c.replace('left', 'right'), p && p.replace('left', 'right')];
  });
  function restAlign(S, D) {
    const C = new Map(), dir = (M, a, b) => new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z)
      .applyQuaternion(M.face || new THREE.Quaternion()).normalize();
    for (const k of Object.keys(CHAIN)) {   // en orden: padres antes que hijos
      const [c, p] = CHAIN[k];
      if (c && S.get(k) && S.get(c) && D.get(k) && D.get(c)) {
        C.set(k, new THREE.Quaternion().setFromUnitVectors(dir(D, D.get(k), D.get(c)), dir(S, S.get(k), S.get(c))));
      } else if (p && C.has(p)) C.set(k, C.get(p).clone());   // mano / punta del pie: como su padre
    }
    return C;
  }

  /* Nuevo mapa con claves de Mixamo apuntando a los huesos reales del personaje.
     Las entradas se copian (pq propio) para que faceFix no toque el mapa original. */
  function alias(map, bones) {
    const out = new Map(), byName = new Map();
    map.forEach(e => byName.set(e.name, e));
    for (const [k, real] of Object.entries(bones)) {
      // nombre exacto > nombre sin el número final de Sketchfab ("Left arm" = "Left_arm_15") > normalizado
      const want = THREE.PropertyBinding.sanitizeNodeName(real).toLowerCase();
      const e = byName.get(real) || byName.get(want)
        || [...byName.values()].find(x => x.name.toLowerCase().replace(/_\d+$/, '') === want)
        || map.get(norm(real));
      if (!e) { console.warn(`[retarget] no existe el hueso "${real}" (para ${k})`); continue; }
      out.set(norm(k), Object.assign({}, e, { pq: e.pq.clone(), npq: e.npq.clone() }));
    }
    return out;
  }

  /* Devuelve un clip nuevo para el esqueleto de "dst", o null si no son compatibles */
  function clip(src, srcClip, dst, { name = srcClip.name, inPlace = true, bones = null, useBind = true } = {}) {
    const S = rest(src), D = rest(dst, bones, useBind), tracks = [];
    const C = restAlign(S, D), I = new THREE.Quaternion();
    let matched = 0;
    const q = new THREE.Quaternion(), v = new THREE.Vector3();
    for (const tr of srcClip.tracks) {
      const dot = tr.name.lastIndexOf('.');
      const key = norm(tr.name.slice(0, dot)), prop = tr.name.slice(dot + 1);
      const s = S.get(key), d = D.get(key), n = tr.times.length;
      if (!s || !d) continue;
      const interp = tr.getInterpolation() === THREE.InterpolateDiscrete ? THREE.InterpolateDiscrete : THREE.InterpolateLinear;

      if (prop === 'quaternion' && tr.values.length === n * 4) {
        // q' = A · q · B, con A = Pd⁻¹·Cp⁻¹·Ps  y  B = Rs⁻¹·Ps⁻¹·C·Pd·Rd  (conserva el giro en el mundo)
        // C / Cp: corrección de pose de reposo del hueso / de su padre (restAlign)
        // la cadera cuelga de padres sin animar: su giro real en ejecución es el de los nodos
        const dP = key === 'hips' ? d.npq : d.pq, sP = key === 'hips' ? s.npq : s.pq;
        const Ck = C.get(key) || I, Cp = (CHAIN[key] && C.get(CHAIN[key][1])) || I;
        const A = dP.clone().invert().multiply(Cp.clone().invert()).multiply(sP);
        const B = s.q.clone().invert().multiply(s.pq.clone().invert()).multiply(Ck).multiply(d.pq).multiply(d.q);
        const out = new Array(n * 4);
        for (let i = 0; i < n; i++) q.fromArray(tr.values, i * 4).premultiply(A).multiply(B).normalize().toArray(out, i * 4);
        tracks.push(new THREE.QuaternionKeyframeTrack(d.name + '.quaternion', Array.from(tr.times), out, interp));
        matched++;
      } else if (prop === 'position' && key === 'hips' && tr.values.length === n * 3) {
        // solo la cadera se traslada; se escala según la altura de cada esqueleto
        const ratio = (d.y - D.minY) / ((s.y - S.minY) || 1);
        const inv = d.npq.clone().invert(), pts = [];
        for (let i = 0; i < n; i++) {
          pts.push(v.fromArray(tr.values, i * 3).sub(s.p).multiply(s.nps).applyQuaternion(s.npq).multiplyScalar(ratio).clone());
        }
        if (inPlace) {   // quita el avance para que el personaje no se salga de su sitio
          const a = pts[0].clone(), b = pts[n - 1].clone(), t0 = tr.times[0], span = (tr.times[n - 1] - t0) || 1;
          pts.forEach((p, i) => {
            const k = (tr.times[i] - t0) / span;
            p.x -= a.x + (b.x - a.x) * k; p.z -= a.z + (b.z - a.z) * k;
          });
        }
        const out = [];
        pts.forEach(p => { p.applyQuaternion(inv).divide(d.nps).add(d.p); out.push(p.x, p.y, p.z); });
        tracks.push(new THREE.VectorKeyframeTrack(d.name + '.position', Array.from(tr.times), out, interp));
      }
    }
    return matched >= 8 ? new THREE.AnimationClip(name, srcClip.duration, tracks) : null;
  }

  return { clip, norm };
})();
