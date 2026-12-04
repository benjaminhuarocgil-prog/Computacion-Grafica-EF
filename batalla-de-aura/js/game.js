/* =========================================================================
   game.js — máquina de estados y flujo de turnos
   Estados: menu → select → battle → end
   Turno:   Elegir emote → Secuencia (QTE) → Emote (animación + aura)
   Cada partida tiene un "token": si el jugador sale al menú, el token cambia
   y todas las esperas pendientes se cancelan solas.
   ========================================================================= */
const Game = {
  token: 0,
  state: 'menu',
  mode: null,          // '2p' | 'cpu' | 'practice'
  difficulty: 'normal', // clave de DIFFICULTY; la misma para ambos jugadores
  fighters: [null, null],
  picks: [null, null],
  turn: 0,
  turnCount: 0,
  get maxTurns() { return GAME.rounds * 2; }
};

/* ---------- utilidades ---------- */
const wait = (ms, tk) => new Promise(res => setTimeout(() => res(tk === undefined || tk === Game.token), ms));
const rand = arr => arr[Math.floor(Math.random() * arr.length)];

function who(f) {
  if (Game.mode === 'cpu' && f.slot === 1) return 'CPU';
  if (Game.mode === 'practice' && f.slot === 1) return 'Maniquí';
  return `J${f.slot + 1}`;
}

function ultiOf(f) {
  return Object.assign({ id: 'ulti', ulti: true, cost: GAME.ultiCost, gain: 0 }, f.def.ulti);
}

// Lista de movimientos del jugador con su disponibilidad
function movesFor(f, practice) {
  const list = EMOTES.map(em => ({
    em,
    ok: practice || f.ap >= em.cost,
    reason: `Necesitas ${em.cost} de energía`
  }));
  const u = ultiOf(f);
  list.push({
    em: u,
    ok: practice || (!f.ultiUsed && f.ap >= GAME.ultiCost),
    reason: f.ultiUsed ? 'Ya la usaste en esta partida' : `Necesitas ${GAME.ultiCost} de energía (barra llena)`
  });
  return list;
}

function turnsLeft(f) {
  // turnos que le quedan a este jugador, incluido el actual
  return Math.ceil((Game.maxTurns - Game.turnCount - (f.slot === Game.turn ? 0 : 1)) / 2);
}

/* ---------- IA sencilla de la CPU ---------- */
function cpuPick(f) {
  const ok = movesFor(f, false).filter(m => m.ok).map(m => m.em);
  const left = turnsLeft(f);
  const ulti = ok.find(m => m.ulti);
  if (ulti && (Math.random() < 0.75 || left <= 1)) return ulti.id;
  const attacks = ok.filter(m => m.id !== 'respirar');
  if (left <= 1) return attacks.sort((a, b) => b.base - a.base)[0].id;
  const big = attacks.filter(m => m.cost >= 4);
  if (big.length && Math.random() < 0.7) return rand(big).id;
  if (f.ap <= 1 && Math.random() < 0.45) return 'respirar';
  const mid = attacks.filter(m => m.cost === 2);
  if (mid.length && Math.random() < 0.55) return rand(mid).id;
  return rand(attacks.filter(m => m.cost === 0)).id;
}

/* ---------- efectos de las ultis ---------- */
const ULTI_FX = {
  golden: {
    start(f) { f.setGolden(true); World.setSpotColor(0xffd23a); UI.flash('#ffd23a'); World.shake(0.25); UpdateFocus(f); },
    async end(f) { f.buff = 1.25; UI.float(f, '+25% aura el resto de la partida', 'perfect'); }
  },
  hype: {
    start(f, o, tk) {
      World.shake(0.4);
      for (let i = 0; i < 4; i++) setTimeout(() => {
        if (tk === Game.token) World.burst(f.headPos(), [0xff4fa3, 0xffd23a, 0x29e7ff, 0x7cff6b][i], 70, 4.5, 1.6);
      }, i * 500);
    },
    async end(f, o, tk) {
      if (!o) return;
      o.startCringe(); SFX.sfx('cringe');
      UI.float(o, '¡Se cayó de la vergüenza!', 'cringe');
      if (!(await wait(1400, tk))) return;
      const steal = Math.min(o.aura, 8);
      o.aura -= steal;
      UI.float(o, `-${steal} AURA`, 'loss');
      o.endCringe();
    }
  },
  glitch: {
    start() { document.body.classList.add('glitch'); World.shake(0.2); },
    async end(f, o) {
      document.body.classList.remove('glitch');
      if (!o || Game.mode === 'practice') return;
      const d = Math.min(o.ap, 2);
      o.ap -= d;
      UI.float(o, `-${d} energía`, 'loss');
    }
  }
};
function UpdateFocus(f) { World.focusOn(f); }

/* ---------- navegación ---------- */
function clearFighters() {
  Game.fighters.forEach(f => f && f.dispose());
  Game.fighters = [null, null];
}

function goMenu() {
  Game.token++;
  Game.state = 'menu';
  document.body.classList.remove('glitch');
  SFX.stopEmote();
  clearFighters();
  UI.hud(false);
  World.wide();
  UI.show('scrMenu');
}

async function spawn(slot, def, tk) {
  if (Game.fighters[slot]) Game.fighters[slot].dispose();
  const f = new Fighter(def, slot);
  Game.fighters[slot] = f;
  World.setPad(slot, def.color);
  if (def.glb) {
    UI.selInfo(`Cargando ${def.name}…`);
    await f.loadModel();
    if (tk !== Game.token) return null;
    UI.selInfo('');
  }
  f.setAnim('victory', 1.2);
  setTimeout(() => { if (Game.fighters[slot] === f && Game.state === 'select') f.setAnim('idle'); }, 1200);
  return f;
}

async function goSelect(mode) {
  Game.mode = mode;
  Game.token++;
  const tk = Game.token;
  Game.state = 'select';
  document.body.classList.remove('glitch');
  clearFighters();
  UI.hud(false);
  World.selectView();

  const t1 = mode === 'practice' ? 'Elige el personaje para practicar' : 'Jugador 1: elige tu personaje';
  const p1 = await UI.selectCharacter(t1, 'Clic en una carta o tecla 1–' + Math.min(9, ROSTER.length), tk);
  if (!p1) return;
  if (!(await spawn(0, p1, tk))) return;

  let p2;
  if (mode === '2p') {
    p2 = await UI.selectCharacter('Jugador 2: elige tu personaje', `J1 eligió ${p1.name}. Se permite repetir personaje.`, tk);
    if (!p2) return;
  } else {
    const others = ROSTER.filter(d => d.id !== p1.id);
    p2 = others.length ? rand(others) : p1;
    UI.selInfo(mode === 'cpu' ? `La CPU eligió a ${p2.name}` : `Maniquí de práctica: ${p2.name}`);
  }
  if (!(await spawn(1, p2, tk))) return;
  Game.picks = [p1, p2];
  if (!(await wait(900, tk))) return;
  startBattle();
}

function startBattle() {
  Game.token++;
  const tk = Game.token;
  Game.state = 'battle';
  Game.turn = 0;
  Game.turnCount = 0;
  document.body.classList.remove('glitch');
  Game.fighters.forEach(f => f.reset());
  UI.hideScreens();
  UI.hud(true);
  UI.setRound(Game.mode === 'practice' ? 'Modo práctica' : `Ronda 1 / ${GAME.rounds}`);
  UI.setDifficulty();
  UI.updateHUD();
  SFX.startMusic();
  battleLoop(tk);
}

/* ---------- bucle de batalla ---------- */
async function battleLoop(tk) {
  const practice = Game.mode === 'practice';
  while (tk === Game.token) {
    if (!practice && Game.turnCount >= Game.maxTurns) break;
    const f = Game.fighters[Game.turn], o = Game.fighters[1 - Game.turn];
    await doTurn(f, o, tk);
    if (tk !== Game.token) return;
    if (!practice) { Game.turnCount++; Game.turn = 1 - Game.turn; }
  }
  if (tk === Game.token) endGame(tk);
}

async function doTurn(f, o, tk) {
  const practice = Game.mode === 'practice';
  const cpu = Game.mode === 'cpu' && f.slot === 1;

  // 1) ELEGIR
  World.focusOn(f);
  UI.setPhase('elegir');
  if (!practice) {
    UI.setRound(`Ronda ${Math.floor(Game.turnCount / 2) + 1} / ${GAME.rounds}`);
    UI.setTurn(turnsLeft(f) === 1 ? `Último turno de ${who(f)}` : `Turno de ${who(f)}`);
  } else UI.setTurn('Elige cualquier emote o ulti');
  UI.updateHUD();

  const em = await UI.chooseEmote(f, { practice, cpuPickId: cpu ? cpuPick(f) : null, token: tk });
  if (!em || tk !== Game.token) return;
  if (!practice) { f.ap -= em.cost || 0; if (em.ulti) f.ultiUsed = true; }
  UI.updateHUD();

  // Respirar: sin secuencia
  if (em.id === 'respirar') {
    UI.setPhase('emote');
    f.setAnim('respirar', em.anim);
    SFX.sfx('breath');
    if (!practice) f.ap = Math.min(GAME.apMax, f.ap + em.gain);
    UI.float(f, `+${em.gain} energía`, 'ap');
    if (!(await wait(em.anim * 1000, tk))) return;
    f.setAnim('idle');
    UI.updateHUD();
    await wait(300, tk);
    return;
  }

  // 2) SECUENCIA
  UI.setPhase('secuencia');
  const color = UI.hex(f.golden ? 0xffd23a : f.def.color);
  if (em.ulti) {
    SFX.sfx('ulti');
    UI.flash(color);
    UI.banner(`${f.def.name}: ${em.name}`, color);
    World.shake(0.15);
    if (!(await wait(1100, tk))) return;
  }
  const res = await runQTE({ keys: em.keys, step: em.step, color, label: em.name, auto: cpu, token: tk });
  if (!res || tk !== Game.token) return;
  res.results.forEach(r => f.stats[r]++);

  // 3) EMOTE
  UI.setPhase('emote');
  if (res.hits === 0) await doCringe(f, o, em, tk);
  else await doEmote(f, o, em, res, tk);
  if (tk !== Game.token) return;

  if (!practice && em.gain) {
    f.ap = Math.min(GAME.apMax, f.ap + em.gain);
    UI.float(f, `+${em.gain} energía`, 'ap');
  }
  UI.updateHUD();
  await wait(500, tk);
}

async function doEmote(f, o, em, res, tk) {
  f.stats.emotes++;
  const animId = em.ulti ? 'ulti_' + em.fx : em.id;
  const clipKey = em.ulti ? 'ulti' : em.id;
  const dur = f.emoteTime(clipKey, em.anim);
  f.setAnim(animId, dur, clipKey);
  f.boostT = dur;
  SFX.playEmote(clipKey, em.ulti ? em.sound : null, dur);
  if (o) o.setAnim('idle');
  if (em.ulti && ULTI_FX[em.fx]) ULTI_FX[em.fx].start(f, o, tk);

  // tropiezos en los pasos fallados, repartidos durante la animación
  res.results.forEach((r, i) => {
    if (r !== 'fail') return;
    setTimeout(() => {
      if (tk !== Game.token) return;
      f.stumble(); SFX.sfx('stumble'); UI.float(f, '¡Ups!', 'loss');
    }, ((i + 0.5) / res.results.length) * dur * 1000);
  });

  if (!(await wait(dur * 1000, tk))) { SFX.stopEmote(); return; }
  SFX.stopEmote();

  const gain = Math.round(em.base * res.accuracy * (res.allPerfect ? GAME.perfectBonus : 1) * f.buff);
  f.aura += gain;
  World.burst(f.headPos(), f.golden ? 0xffd23a : f.def.color, res.allPerfect ? 140 : 80);
  SFX.sfx('gain');
  UI.float(f, `+${gain} AURA`, res.allPerfect ? 'perfect' : 'gain');
  if (res.allPerfect) UI.float(f, '¡SECUENCIA PERFECTA! x1.5', 'perfect');
  if (em.ulti && ULTI_FX[em.fx]) await ULTI_FX[em.fx].end(f, o, tk);
  if (tk !== Game.token) return;
  f.setAnim('idle');
  UI.updateHUD();
}

async function doCringe(f, o, em, tk) {
  f.stats.cringes++;
  const loss = Math.round(em.base * GAME.failPenalty);
  World.closeUp(f);
  f.startCringe();
  SFX.sfx('cringe');
  UI.float(f, 'CRINGE', 'cringe');
  if (o) {
    if (!(await wait(400, tk))) return;
    o.setAnim('laugh', 2);
    SFX.sfx('laugh');
  }
  if (!(await wait(1900, tk))) return;
  f.aura = Math.max(0, f.aura - loss);
  UI.float(f, `-${loss} AURA`, 'loss');
  f.endCringe();
  if (o) o.setAnim('idle');
  World.focusOn(f);
  UI.updateHUD();
  await wait(500, tk);
}

async function endGame(tk) {
  Game.state = 'end';
  UI.setPhase(null);
  UI.updateHUD();
  World.wide();
  const [a, b] = Game.fighters;
  let title;
  if (a.aura === b.aura) {
    title = '¡Empate de aura!';
    a.setAnim('victory'); b.setAnim('victory');
  } else {
    const w = a.aura > b.aura ? a : b, l = w === a ? b : a;
    w.setAnim('victory'); l.setAnim('defeat');
    World.focusOn(w);
    World.burst(w.headPos(), w.def.color, 160, 4.5, 1.8);
    title = `${who(w)} (${w.def.name}) gana con ${w.aura} de aura`;
  }
  SFX.sfx('win');
  if (!(await wait(1800, tk))) return;
  UI.hud(false);
  UI.showEnd(title, Game.fighters);
}

/* ---------- arranque y controles globales ---------- */
World.onUpdate((dt, t) => Game.fighters.forEach(f => f && f.update(dt, t)));
World.start();
SFX.startMusic();     // tema principal desde la pantalla de inicio (si el navegador lo bloquea, suena al primer clic o tecla)

document.querySelectorAll('#scrMenu [data-mode]').forEach(b => b.addEventListener('click', () => {
  SFX.unlock(); SFX.startMusic(); SFX.sfx('select');
  goSelect(b.dataset.mode);
}));
UI.buildDifficulty();
$('#selBack').onclick = goMenu;
$('#btnExit').onclick = goMenu;
$('#btnSwap').onclick = () => goSelect('practice');
$('#btnMute').onclick = () => { $('#btnMute').textContent = SFX.toggleMute() ? 'Sonido: no' : 'Sonido: sí'; };
$('#endRematch').onclick = startBattle;
$('#endSelect').onclick = () => goSelect(Game.mode);
$('#endMenu').onclick = goMenu;
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' && Game.state !== 'menu') goMenu();
  if (e.code === 'KeyM' && Game.state === 'battle') $('#btnMute').click();
});

goMenu();
