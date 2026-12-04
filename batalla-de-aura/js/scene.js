/* =========================================================================
   scene.js — escena Three.js: renderer, cámara, luces, escenario y bucle
   ========================================================================= */
const World = (() => {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  document.getElementById('stage').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0818);
  scene.fog = new THREE.Fog(0x0c0818, 14, 30);

  /* ---------- cámara con transición suave ---------- */
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  const camPos = new THREE.Vector3(0, 2.7, 8.4), camLook = new THREE.Vector3(0, 1.2, 0);
  const tPos = camPos.clone(), tLook = camLook.clone();
  camera.position.copy(camPos); camera.lookAt(camLook);
  let shakeAmt = 0;

  /* ---------- luces ---------- */
  const hemi = new THREE.HemisphereLight(0xb8a8ff, 0x1b1030, 0.75);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 0.75);
  key.position.set(3, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -3, near: 1, far: 25 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff4fd8, 0.35);
  rim.position.set(-4, 4, -6);
  scene.add(rim);
  // foco del jugador activo
  const spot = new THREE.SpotLight(0xffffff, 0, 16, Math.PI / 8, 0.45, 1.2);
  spot.position.set(0, 8, 3.5);
  scene.add(spot); scene.add(spot.target);
  let spotTarget = 0, hemiTarget = 0.75;
  const spotColor = new THREE.Color(0xffffff);

  /* ---------- escenario ---------- */
  // colores en espacio lineal: con salida sRGB, sin esto el neón se ve blanco
  const lin = c => new THREE.Color(c).convertSRGBToLinear();
  const glowMat = c => new THREE.MeshBasicMaterial({
    color: lin(c), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const flat = (mesh, y) => { mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; scene.add(mesh); return mesh; };

  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(6.6, 7, 0.3, 64),
    new THREE.MeshStandardMaterial({ color: 0x1a1230, roughness: 0.55, metalness: 0.25 })
  );
  floor.position.y = -0.15; floor.receiveShadow = true; scene.add(floor);
  flat(new THREE.Mesh(new THREE.RingGeometry(6.35, 6.5, 96), glowMat(0x7c4dff)), 0.011);
  flat(new THREE.Mesh(new THREE.RingGeometry(3.6, 3.66, 96), glowMat(0x3a2a6a)), 0.011);
  flat(new THREE.Mesh(new THREE.PlaneGeometry(0.05, 6), glowMat(0x3a2a6a)), 0.011);

  const pads = [-2.4, 2.4].map(x => {
    const m = flat(new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 48), glowMat(0xffffff)), 0.012);
    m.position.x = x; m.material.opacity = 0.5;
    return m;
  });
  const focusRing = flat(new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 64), glowMat(0xffffff)), 0.014);
  focusRing.visible = false;

  // pared del fondo y barras de neón
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(34, 14), new THREE.MeshStandardMaterial({ color: 0x120c22, roughness: 1 }));
  wall.position.set(0, 6, -8.5); scene.add(wall);
  const bars = [];
  for (let i = 0; i < 13; i++) {
    const h = 1.5 + Math.random() * 3;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, h, 0.12), new THREE.MeshBasicMaterial({ color: lin(i % 2 ? 0x29e7ff : 0xff3fb4), fog: false }));
    m.position.set((i - 6) * 1.25, h / 2, -7 + Math.abs(i - 6) * 0.25);
    m.userData = { h, ph: Math.random() * 6 };
    scene.add(m); bars.push(m);
  }
  // polvo flotante
  const dustN = 260, dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    dp[i * 3] = (Math.random() - 0.5) * 22;
    dp[i * 3 + 1] = Math.random() * 9;
    dp[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
  }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({
    color: 0x9f8cff, size: 0.05, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  scene.add(dust);

  /* ---------- explosiones de partículas ---------- */
  const bursts = [];
  function burst(pos, color, n = 90, speed = 3.5, life = 1.3) {
    const p = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) {
      p[i * 3] = pos.x; p[i * 3 + 1] = pos.y; p[i * 3 + 2] = pos.z;
      v.push(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5)
        .normalize().multiplyScalar(speed * (0.35 + Math.random() * 0.65)));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ color, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m);
    scene.add(pts);
    bursts.push({ pts, v, age: 0, life });
  }
  function updateBursts(dt) {
    for (let b = bursts.length - 1; b >= 0; b--) {
      const B = bursts[b]; B.age += dt;
      const arr = B.pts.geometry.attributes.position.array;
      for (let i = 0; i < B.v.length; i++) {
        B.v[i].y -= 3 * dt;
        arr[i * 3] += B.v[i].x * dt; arr[i * 3 + 1] += B.v[i].y * dt; arr[i * 3 + 2] += B.v[i].z * dt;
      }
      B.pts.geometry.attributes.position.needsUpdate = true;
      B.pts.material.opacity = Math.max(0, 1 - B.age / B.life);
      if (B.age >= B.life) {
        scene.remove(B.pts); B.pts.geometry.dispose(); B.pts.material.dispose(); bursts.splice(b, 1);
      }
    }
  }

  /* ---------- bucle principal ---------- */
  const updaters = [];
  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    for (const fn of updaters) fn(dt, t);

    bars.forEach(b => {
      const s = 0.6 + 0.4 * Math.abs(Math.sin(t * 1.8 + b.userData.ph));
      b.scale.y = s; b.position.y = b.userData.h * s / 2;
    });
    dust.rotation.y = t * 0.01;
    if (focusRing.visible) {
      const s = 1 + Math.sin(t * 5) * 0.05;
      focusRing.scale.set(s, s, s);
      focusRing.material.opacity = 0.55 + 0.3 * Math.sin(t * 5);
    }
    const k = Math.min(1, dt * 4);
    spot.intensity += (spotTarget - spot.intensity) * k;
    spot.color.lerp(spotColor, k);
    hemi.intensity += (hemiTarget - hemi.intensity) * Math.min(1, dt * 3);
    updateBursts(dt);

    const ck = Math.min(1, dt * 2.6);
    camPos.lerp(tPos, ck); camLook.lerp(tLook, ck);
    camera.position.copy(camPos);
    if (shakeAmt > 0) {
      camera.position.x += (Math.random() - 0.5) * shakeAmt;
      camera.position.y += (Math.random() - 0.5) * shakeAmt;
      shakeAmt = Math.max(0, shakeAmt - dt * 0.8);
    }
    camera.lookAt(camLook);
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------- tomas de cámara ---------- */
  function wide() {
    tPos.set(0, 2.7, 8.4); tLook.set(0, 1.2, 0);
    focusRing.visible = false; spotTarget = 0; hemiTarget = 0.75;
  }
  function selectView() { tPos.set(0, 2.3, 7.4); tLook.set(0, 1.6, 0); focusRing.visible = false; spotTarget = 0; hemiTarget = 0.75; }
  function focusOn(f) {
    const x = f.root.position.x;
    tPos.set(x * 0.45, 2.3, 6.4); tLook.set(x * 0.65, 1.15, 0);
    focusRing.position.x = x; focusRing.material.color.set(f.golden ? 0xffd23a : f.def.color).convertSRGBToLinear(); focusRing.visible = true;
    spot.position.set(x * 0.5, 8, 3.5); spot.target.position.set(x, 0.8, 0);
    spotColor.set(f.golden ? 0xffd23a : 0xffffff);
    spotTarget = 2.2; hemiTarget = 0.42;
  }
  function closeUp(f) {
    const x = f.root.position.x;
    tPos.set(x * 0.8 + (x < 0 ? 0.4 : -0.4), 1.5, 4.1); tLook.set(x, 0.7, 0);
  }
  function project(v) {
    const p = v.clone().project(camera);
    return { x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight };
  }

  return {
    scene, camera,
    onUpdate: fn => updaters.push(fn),
    start: loop,
    wide, selectView, focusOn, closeUp, project, burst,
    shake: a => { shakeAmt = Math.max(shakeAmt, a); },
    setPad: (slot, color) => pads[slot].material.color.set(color).convertSRGBToLinear(),
    setSpotColor: c => spotColor.set(c)
  };
})();
