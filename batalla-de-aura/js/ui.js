/* =========================================================================
   ui.js — interfaz HTML sobre el canvas: pantallas, HUD, menús, textos
   ========================================================================= */
const $ = s => document.querySelector(s);

const UI = {
  hex: c => '#' + new THREE.Color(c).getHexString(),

  show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('hidden', s.id !== id)); },
  hideScreens() { document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden')); },
  hud(on) {
    $('#hud').classList.toggle('hidden', !on);
    $('#btnSwap').classList.toggle('hidden', Game.mode !== 'practice');
    if (!on) { $('#emoteMenu').classList.add('hidden'); $('#qte').classList.add('hidden'); }
  },

  /* ---------- HUD ---------- */
  updateHUD() {
    const practice = Game.mode === 'practice';
    Game.fighters.forEach((f, i) => {
      if (!f) return;
      const p = $('#hudP' + i);
      p.style.setProperty('--c', UI.hex(f.golden ? 0xffd23a : f.def.color));
      p.querySelector('.pl-name').innerHTML = `<b>${who(f)}</b> ${f.def.name}`;
      UI.tween(p.querySelector('.num'), f.aura);
      if (practice && i === 1) {   // el maniquí no usa energía ni ulti
        p.querySelector('.pl-ap').innerHTML = '';
        p.querySelector('.pl-ulti').textContent = 'Solo reacciona a tus emotes';
        p.querySelector('.pl-ulti').className = 'pl-ulti';
        p.classList.remove('active');
        return;
      }
      p.querySelector('.pl-ap').innerHTML = practice
        ? '<span class="inf">Energía ∞</span>'
        : Array.from({ length: GAME.apMax }, (_, k) => `<i class="${k < f.ap ? 'on' : ''}"></i>`).join('') + `<span>${f.ap}/${GAME.apMax}</span>`;
      const u = p.querySelector('.pl-ulti');
      const used = f.ultiUsed && !practice;
      const ready = practice || (!f.ultiUsed && f.ap >= GAME.ultiCost);
      u.textContent = `Ulti: ${f.def.ulti.name} · ${used ? 'usada' : ready ? '¡LISTA!' : `necesita ${GAME.ultiCost} de energía`}`;
      u.className = 'pl-ulti ' + (used ? 'used' : ready ? 'ready' : '');
      p.classList.toggle('active', Game.state === 'battle' && Game.turn === i);
    });
  },
  tween(el, to) {
    const from = parseInt(el.dataset.v || '0', 10);
    el.dataset.v = to;
    if (from === to) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 600);
      el.textContent = Math.round(from + (to - from) * k);
      if (k < 1 && el.dataset.v == to) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  setPhase(ph) {
    const order = ['elegir', 'secuencia', 'emote'], idx = order.indexOf(ph);
    document.querySelectorAll('#phases span').forEach(s => {
      const j = order.indexOf(s.dataset.p);
      s.className = j === idx ? 'on' : (idx >= 0 && j < idx ? 'done' : '');
    });
  },
  setRound(t) { $('#roundLabel').textContent = t; },
  setDifficulty() {
    const el = $('#diffLabel');
    el.textContent = difficulty().name;
    el.dataset.d = Game.difficulty;
  },
  // selector de dificultad del menú (un botón por entrada de DIFFICULTY)
  buildDifficulty() {
    const box = $('#diffPick'), info = $('#diffInfo');
    const refresh = () => {
      [...box.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.d === Game.difficulty));
      info.textContent = difficulty().desc + ' Vale para ambos jugadores.';
    };
    Object.entries(DIFFICULTY).forEach(([id, d]) => {
      const b = document.createElement('button');
      b.textContent = d.name;
      b.dataset.d = id;
      b.onclick = () => { Game.difficulty = id; SFX.sfx('select'); refresh(); };
      box.appendChild(b);
    });
    refresh();
  },
  setTurn(t) { $('#turnLabel').textContent = t; },

  /* ---------- textos flotantes, banner y flash ---------- */
  float(f, text, cls = '') {
    const s = World.project(f.headPos().add(new THREE.Vector3(0, 0.35, 0)));
    const d = document.createElement('div');
    d.className = 'floater ' + cls;
    d.textContent = text;
    d.style.left = s.x + 'px';
    d.style.top = (s.y + (f._fl || 0) * 36) + 'px';
    f._fl = (f._fl || 0) + 1;
    setTimeout(() => { f._fl = Math.max(0, f._fl - 1); }, 900);
    $('#floaters').appendChild(d);
    setTimeout(() => d.remove(), 1900);
  },
  banner(text, color) {
    const b = $('#banner');
    b.textContent = text; b.style.setProperty('--c', color);
    b.className = ''; void b.offsetWidth; b.className = 'show';
  },
  flash(color) {
    const f = $('#flash');
    f.style.background = color;
    f.className = ''; void f.offsetWidth; f.className = 'show';
  },

  /* ---------- selección de personaje ---------- */
  selectCharacter(title, info, token) {
    return new Promise(resolve => {
      UI.show('scrSelect');
      $('#selTitle').textContent = title;
      $('#selInfo').textContent = info || '';
      const grid = $('#selGrid');
      grid.innerHTML = '';
      const pick = d => { cleanup(); SFX.sfx('select'); resolve(d); };
      ROSTER.forEach((d, i) => {
        const c = document.createElement('button');
        c.className = 'card';
        c.style.setProperty('--c', UI.hex(d.color));
        c.innerHTML = `${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}${d.img ? `<img class="face" src="${d.img}" alt="">` : '<div class="swatch"></div>'}
          <h3>${d.name}</h3>
          <p class="u">Ulti: <b>${d.ulti.name}</b></p>
          <p class="d">${d.ulti.desc}</p>
          <span class="tag">${d.glb ? 'Modelo 3D (.glb)' : 'Procedural'}</span>`;
        c.onclick = () => pick(d);
        grid.appendChild(c);
      });
      const onKey = e => { if (e.repeat) return; const n = parseInt(e.key, 10); if (n >= 1 && n <= Math.min(9, ROSTER.length)) pick(ROSTER[n - 1]); };
      const iv = setInterval(() => { if (token !== Game.token) { cleanup(); resolve(null); } }, 100);
      function cleanup() { window.removeEventListener('keydown', onKey); clearInterval(iv); }
      window.addEventListener('keydown', onKey);
    });
  },
  selInfo(t) { $('#selInfo').textContent = t; },

  /* ---------- menú de emotes del jugador activo ---------- */
  chooseEmote(f, { practice, cpuPickId, token }) {
    return new Promise(resolve => {
      const menu = $('#emoteMenu');
      menu.className = f.slot === 0 ? 'left' : 'right';
      menu.style.setProperty('--c', UI.hex(f.golden ? 0xffd23a : f.def.color));
      const moves = movesFor(f, practice);
      menu.innerHTML = `<h4>${cpuPickId ? 'CPU está eligiendo…' : `Turno de ${who(f)}`}</h4>`;
      let finished = false;
      const pick = em => {
        if (finished) return;
        finished = true; cleanup(); SFX.sfx('select');
        menu.classList.add('hidden'); resolve(em);
      };
      moves.forEach((m, idx) => {
        const em = m.em, b = document.createElement('button');
        b.className = 'em' + (em.ulti ? ' ulti' : '') + (m.ok ? '' : ' off');
        const cost = practice ? '' : (em.cost ? '●'.repeat(em.cost) : (em.gain ? `+${em.gain}` : ''));
        const meta = em.id === 'respirar' ? 'Sin secuencia · +2 energía'
          : `Aura base ${em.base} · ${seqLength(em.keys)} teclas${em.gain && !practice ? ` · +${em.gain} energía` : ''}`;
        b.innerHTML = `<kbd>${idx + 1}</kbd><span class="n">${em.ulti ? 'ULTI · ' : ''}${em.name}</span>
          <span class="cost">${cost}</span><span class="meta">${m.ok ? meta : m.reason}</span>`;
        b.dataset.id = em.id;
        if (m.ok && !cpuPickId) b.onclick = () => pick(em);
        menu.appendChild(b);
      });
      const onKey = e => {
        if (cpuPickId) return;
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= moves.length && moves[n - 1].ok) pick(moves[n - 1].em);
      };
      const iv = setInterval(() => {
        if (token !== Game.token) { finished = true; cleanup(); menu.classList.add('hidden'); resolve(null); }
      }, 100);
      const timers = [];
      function cleanup() { window.removeEventListener('keydown', onKey); clearInterval(iv); timers.forEach(clearTimeout); }
      window.addEventListener('keydown', onKey);
      menu.classList.remove('hidden');

      if (cpuPickId) {
        const m = moves.find(x => x.em.id === cpuPickId) || moves.find(x => x.ok);
        timers.push(setTimeout(() => { const b = menu.querySelector(`[data-id="${m.em.id}"]`); if (b) b.classList.add('cpu-pick'); }, 700));
        timers.push(setTimeout(() => pick(m.em), 1300));
      }
    });
  },

  /* ---------- fin de partida ---------- */
  showEnd(title, fighters) {
    $('#endTitle').textContent = title;
    $('#endStats').innerHTML = fighters.map(f => `
      <div class="stat" style="--c:${UI.hex(f.def.color)}">
        <h3>${who(f)} · ${f.def.name}</h3>
        <div class="big">${f.aura} <small>aura</small></div>
        <p>Perfectos: ${f.stats.perfect} · Bien: ${f.stats.good} · Fallos: ${f.stats.fail}</p>
        <p>Emotes: ${f.stats.emotes} · Cringes: ${f.stats.cringes}</p>
      </div>`).join('');
    UI.show('scrEnd');
  }
};
