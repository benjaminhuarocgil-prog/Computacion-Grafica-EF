/* =========================================================================
   qte.js — motor de la secuencia de teclas (anillo que se encoge)
   p = progreso del paso actual (0 al empezar, 1 cuando el anillo toca el círculo)
   |p-1| <= perfectWindow -> PERFECTO · <= goodWindow -> BIEN · resto -> FALLO
   Las ventanas, el largo y la velocidad dependen de la dificultad (DIFFICULTY en config.js)
   ========================================================================= */
const DIRS = { L: '←', R: '→', U: '↑', D: '↓', S: 'ESP', J: 'J', K: 'K' };
const KEYMAP = {
  ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R',
  ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D'
};
const EXTRA_KEYMAP = { Space: 'S', KeyJ: 'J', KeyK: 'K' };   // solo si la dificultad las usa

const difficulty = () => DIFFICULTY[Game.difficulty];

// Largo final de la secuencia de un emote según la dificultad
function seqLength(keys, d = difficulty()) { return Math.ceil(keys.length * d.keysMul) + d.extraCount; }

// Secuencia final: se recorta y se insertan las teclas extra en posiciones al azar
function buildSequence(keys, d = difficulty()) {
  const seq = keys.slice(0, Math.ceil(keys.length * d.keysMul)).split('');
  let bag = [];
  for (let i = 0; i < d.extraCount; i++) {
    if (!bag.length) bag = d.extraKeys.split('');          // usa todas antes de repetir
    const k = bag.splice(Math.floor(Math.random() * bag.length), 1)[0];
    seq.splice(Math.floor(Math.random() * (seq.length + 1)), 0, k);
  }
  return seq.join('');
}

// La CPU decide de antemano en qué momento "pulsa" cada paso
function cpuPressPlan(keys, step) {
  const { perfectWindow: pw, goodWindow: gw } = difficulty();
  const skill = GAME.cpuSkill * Math.min(1.1, step / 0.7);  // pasos más rápidos = más difícil
  if (Math.random() < 0.05) return keys.split('').map(() => 99);   // a veces se congela por completo
  return keys.split('').map(() => {
    const r = Math.random();
    if (r < skill * 0.6) return 1 + (Math.random() - 0.5) * 1.2 * pw;               // perfecto
    if (r < skill * 0.6 + 0.3) return 1 + (Math.random() < 0.5 ? -1 : 1) * (pw + (gw - pw) * (0.17 + Math.random() * 0.66)); // bien
    return 99;                                                 // tarde
  });
}

function runQTE({ keys, step, color, label, auto = false, token }) {
  return new Promise(resolve => {
    const diff = difficulty();
    keys = buildSequence(keys, diff);
    step *= diff.stepMul;
    if (document.activeElement) document.activeElement.blur();   // que Espacio no pulse un botón enfocado
    const box = $('#qte'), seq = $('#qteSeq'), ring = $('#qteRing'), keyEl = $('#qteKey'), judge = $('#qteJudge');
    box.style.setProperty('--c', color);
    $('#qteLabel').textContent = auto ? `CPU ejecuta: ${label}` : label;
    $('#qteHint').textContent = `Pulsa la flecha (o WASD)${diff.extraKeys ? ', Espacio, J o K' : ''} cuando el anillo toque el círculo`;
    $('#qteHint').style.visibility = auto ? 'hidden' : 'visible';
    seq.innerHTML = keys.split('').map(k => `<span class="k${DIRS[k].length > 1 ? ' wide' : ''}">${DIRS[k]}</span>`).join('');
    const chips = [...seq.children];
    box.classList.remove('hidden');

    const results = [];
    const plan = auto ? cpuPressPlan(keys, step) : null;
    let i = 0, start = performance.now() + 450, done = false;   // pequeña pausa antes del primer paso

    function setCurrent() {
      chips.forEach((c, j) => c.classList.toggle('cur', j === i));
      keyEl.textContent = DIRS[keys[i]];
      keyEl.classList.toggle('wide', DIRS[keys[i]].length > 1);
    }
    function showJudge(txt, cls) {
      judge.textContent = txt; judge.className = '';
      void judge.offsetWidth;
      judge.className = 'show ' + cls;
    }
    function resolveStep(res, txt) {
      results.push(res);
      chips[i].classList.remove('cur'); chips[i].classList.add(res);
      showJudge(txt, res);
      SFX.sfx(res);
      i++;
      start = performance.now() + 140;
      if (i >= keys.length) finish(); else setCurrent();
    }
    function handle(d) {
      const now = performance.now();
      if (now < start) return;
      const p = (now - start) / (step * 1000);
      if (d !== keys[i]) return resolveStep('fail', 'Tecla incorrecta');
      const dd = Math.abs(p - 1);
      if (dd <= diff.perfectWindow) resolveStep('perfect', '¡PERFECTO!');
      else if (dd <= diff.goodWindow) resolveStep('good', 'Bien');
      else resolveStep('fail', p < 1 ? 'Muy pronto' : 'Tarde');
    }
    function onKey(e) {
      const d = KEYMAP[e.code] || (diff.extraKeys.includes(EXTRA_KEYMAP[e.code]) && EXTRA_KEYMAP[e.code]);
      if (!d) return;
      e.preventDefault();
      if (auto || done || e.repeat) return;
      handle(d);
    }
    function frame() {
      if (done) return;
      if (token !== Game.token) { cleanup(); resolve(null); return; }
      const now = performance.now();
      const p = Math.max(0, (now - start) / (step * 1000));
      ring.style.transform = `translate(-50%,-50%) scale(${Math.max(0.05, 2.6 - 1.6 * p)})`;
      ring.classList.toggle('zone', Math.abs(p - 1) <= diff.goodWindow);
      ring.style.opacity = now < start ? 0.25 : 1;
      if (auto && now >= start && p >= plan[i]) handle(keys[i]);
      else if (now >= start && p > 1 + diff.goodWindow) resolveStep('fail', 'Tarde');
      if (!done) requestAnimationFrame(frame);
    }
    function finish() {
      done = true;
      setTimeout(() => {
        cleanup();
        if (token !== Game.token) return resolve(null);
        const w = results.reduce((s, r) => s + (r === 'perfect' ? 1 : r === 'good' ? GAME.goodWeight : 0), 0);
        resolve({
          results,
          hits: results.filter(r => r !== 'fail').length,
          accuracy: w / keys.length,
          allPerfect: results.every(r => r === 'perfect')
        });
      }, 420);
    }
    function cleanup() {
      done = true;
      window.removeEventListener('keydown', onKey);
      box.classList.add('hidden');
      judge.className = '';
    }

    window.addEventListener('keydown', onKey);
    setCurrent();
    requestAnimationFrame(frame);
  });
}
