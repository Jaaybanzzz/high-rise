// High Rise slice — screen only. Rules live in rules.js, the block regulars in cast.js.
import * as R from './rules.js?v=1798549463';
import { CAST, greeting, pick } from './cast.js?v=1798549463';
import { play, knock, muted, setMuted } from './sfx.js?v=1798549463';
import * as G from './goals.js?v=1798549463';

const KEY = 'highrise.slice.v2', OLD_KEY = 'highrise.slice.v1';
const $ = (q) => document.querySelector(q);
let here = localStorage.getItem('highrise.slice.room') ?? 'weed';   // which room is on screen
const buyer = (id) => CAST.find(b => b.id === id);
const money = (n) => '$' + Math.floor(n).toLocaleString();
const first = (id) => buyer(id)?.name ?? 'Someone';

function load() {
  const now = Date.now();
  for (const k of [KEY, OLD_KEY]) {
    try { const s = R.upgrade(JSON.parse(localStorage.getItem(k)), now); if (s) return s; } catch { /* bad save: try the next */ }
  }
  return null;
}
const S = load() ?? R.newState(Date.now(), (Math.random() * 2 ** 32) >>> 0);
const bagged = () => S.rooms.reduce((n, r) => n + r.stash, 0);
const awayMs = Date.now() - S.t, bagsBefore = bagged(); R.tick(S, Date.now());
const madeAway = awayMs > 60_000 ? bagged() - bagsBefore : 0;
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
addEventListener('pagehide', save);
let dead = false; const saver = setInterval(save, 2000);

// ---------- art: one slanted camera for rooms, pots and machines (art/toon.py writes the pictures and layout.json) ----------
const LAY = await fetch('art/layout.json').then(r => r.json()), PPM = LAY.ppm;
const stageOf = (g, ripe) => ripe ? 4 : Math.min(3, Math.floor(g * 4));
for (const k in LAY.sprites) new Image().src = `art/t-${k}.png`;   // no blink on a stage change
const SHAPE = () => innerHeight > innerWidth ? 'tall' : 'wide';
// a sprite at its true size with its base on the parent's point; --m is screen pixels per metre
function sprite(name) {
  const sp = LAY.sprites[name], w = sp.px[0] / PPM, h = sp.px[1] / PPM;
  return `<img class="spr" src="art/t-${name}.png" alt="" style="width:calc(var(--m)*${w});left:calc(var(--m)*${-w * sp.anchor[0]});top:calc(var(--m)*${-h * sp.anchor[1]})">`;
}
const spot = ([u, v]) => `left:${u * 100}%;top:${v * 100}%;--z:${Math.round(v * 100)}`;
function fitStage(v) {
  if (!v?.stage) return;
  const L = v.lay, box = $('#house').getBoundingClientRect();
  const k = Math.min((box.width - 16) / L.px[0], (box.height - 48) / L.px[1]);
  v.stage.style.width = L.px[0] * k + 'px'; v.stage.style.height = L.px[1] * k + 'px'; v.stage.style.setProperty('--m', PPM * k + 'px');
}
function fitDoor() {      // same fit as a room; the doorway's box comes from layout.json
  const sh = SHAPE(), L = LAY.door[sh], box = $('#house').getBoundingClientRect(), [l, t, r, b] = L.gap, p = $('#porch');
  const k = Math.min((box.width - 16) / L.px[0], (box.height - 84) / L.px[1]);    // room for the sign above and the line of words below
  Object.assign(p.style, { width: L.px[0] * k + 'px', height: L.px[1] * k + 'px', backgroundImage: `url(art/t-door-${sh}.png)` });
  for (const el of [$('#door'), $('#queue')]) Object.assign(el.style, { left: l * 100 + '%', top: t * 100 + '%', width: (r - l) * 100 + '%', height: (b - t) * 100 + '%' });
}
fitDoor();
addEventListener('resize', () => { views.forEach(fitStage); fitDoor(); });
// a harvest drops on the belt above its pot, rides to the end, then hops into the first machine's bin
function ride(v, pe, n, cls) {
  const [[u0, bv], [u1]] = v.lay.belt, from = Math.min(Math.max(parseFloat(pe.style.left) / 100, u0), u1);
  const d = document.createElement('div'); d.className = 'rider ' + cls; d.style.top = bv * 100 + '%';
  v.stage.appendChild(d);
  d.animate([{ left: from * 100 + '%' }, { left: u1 * 100 + '%' }], { duration: 300 + (u1 - from) * 2600, easing: 'linear' })
    .onfinish = () => { fly(d, v.mach[0].el, n, cls); d.remove(); };
}
const FLY = { weed: '', shrooms: 'cap' };
const PIECE_ICON = { door: '🚪', floor: '🪵', wiring: '⚡', lights: '💡' };

// ---------- juice ----------
function center(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
function fly(from, to, n, cls = '', done) {
  const [x0, y0] = center(from), [x1, y1] = center(to), k = Math.min(n, 8);
  for (let i = 0; i < k; i++) {
    const d = document.createElement('div'); d.className = 'fly ' + cls;
    document.body.appendChild(d);
    const jx = (Math.random() - 0.5) * 30, top = Math.min(y0, y1) - 60 - Math.random() * 40;
    const a = d.animate([
      { transform: `translate(${x0 + jx - 8}px, ${y0 - 8}px) scale(.6)` },
      { transform: `translate(${(x0 + x1) / 2 + jx - 8}px, ${top}px) scale(1.2)`, offset: 0.45 },
      { transform: `translate(${x1 - 8}px, ${y1 - 8}px) scale(.8)` },
    ], { duration: 650, delay: i * 55, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'backwards' });
    a.onfinish = () => { d.remove(); if (i === k - 1) { bump(to); done?.(); } };
  }
}
const buzz = (p) => navigator.userActivation?.hasBeenActive && navigator.vibrate?.(p);          // haptics where the phone allows it (not iOS Safari)
function shake(el, k = 4) { el.animate([{ transform: 'none' }, { transform: `translate(${-k}px, ${k / 2}px)` }, { transform: `translate(${k}px, ${-k / 2}px)` }, { transform: `translate(${-k / 2}px, ${k / 4}px)` }, { transform: 'none' }], { duration: 280 }); }
function burst(el, n = 10) {          // coins spray out of the cash counter when a sale lands
  const [x, y] = center(el);
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div'); d.className = 'fly money'; document.body.appendChild(d);
    const a = (i / n) * Math.PI * 2 + Math.random() * .5, r = 30 + Math.random() * 30;
    d.animate([{ transform: `translate(${x - 8}px, ${y - 4}px) rotate(0)`, opacity: 1 },
      { transform: `translate(${x - 8 + Math.cos(a) * r}px, ${y - 4 + Math.sin(a) * r + 20}px) rotate(${Math.random() * 360}deg)`, opacity: 0 }],
      { duration: 600, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => d.remove();
  }
}
function bump(el) { el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 220 }); }
function pop(el, text) {
  const [x, y] = center(el), d = document.createElement('div');
  d.className = 'pop'; d.textContent = text; d.style.left = x + 'px'; d.style.top = (y - 20) + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
}
let toastT = 0;
function toast(msg) { if (/^Need |empty|Still |Sealed|taped|Not while/.test(msg)) play('error'); const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
const setHTML = (el, h) => { if (el.innerHTML !== h) el.innerHTML = h; };   // keep tap targets alive inside the frame loop

// ---------- rooms: one section each, rebuilt only when it opens or gains a pot ----------
const views = [];
function roomKey(ri) { const r = S.rooms[ri]; return `${R.isOpen(r, Date.now())}|${r.pots.length}|${SHAPE()}`; }
const WORKER = [{ id: 'tone', name: 'Tone' }, { id: 'nia', name: 'Nia' }];   // one worker per room, by room order
const CHORE = { harvest: 'Harvesting', load: 'Loading the', pass: 'Moving stock', idle: 'Waiting on plants' };
// where the worker stands for a chore, and the little flight it makes when it is fresh
function drawWorker(r, ri, v, now) {
  const w = r.worker, d = R.drugOf(r.drug);
  v.wk.hidden = !w;
  setHTML(v.crew, w ? `<img src="art/face-${WORKER[ri].id}.png" alt=""><span><b>${WORKER[ri].name}</b> · Lv ${w.lvl}<small>${w.lvl >= R.MAX_LVL ? 'MAX' : '▲ faster ' + money(R.workerUpCost(r, w.lvl))}</small></span>`
    : `👷<span><b>Hire a worker</b><small>${money(R.hireCost(r))} · runs the room for you</small></span>`);
  v.crew.classList.toggle('poor', S.cash < (w ? R.workerUpCost(r, w.lvl) : R.hireCost(r)));
  if (!w) return;
  const t = w.task, at = t.kind === 'harvest' ? v.pots[t.i]?.el : t.kind === 'idle' ? v.pots[0]?.el : v.mach[t.i]?.el;
  // a pot: stand at its left facing it. A machine: stand at its right facing it, clear of its card. Walk there first
  const box = v.stage.getBoundingClientRect(), b = (at ?? v.stage).getBoundingClientRect(), m = box.width / (v.lay.px[0] / PPM);
  if (!box.width) { v.wkXY = null; v.wkKey = ''; return; }   // room not on screen: no size to measure; snap into place when it shows
  const pot = t.kind === 'harvest' || t.kind === 'idle', tx = b.left - box.left + m * (pot ? -0.5 : 0.8), ty = b.top - box.top + m * (pot ? 0.3 : 0.15);
  let walkMs = 0;
  if (`${tx | 0}|${ty | 0}` !== v.wkKey) {
    const [ox, oy] = v.wkXY ?? [tx, ty];
    walkMs = v.wkXY ? Math.max(250, Math.hypot(tx - ox, ty - oy) / (m * 3) * 1000) : 0;   // zips along at 3 m/s
    v.wk.style.transition = `transform ${walkMs}ms linear`; v.wk.style.transform = `translate(${tx}px, ${ty}px)`;
    if (Math.abs(tx - ox) > 2) v.wk.classList.toggle('left', tx < ox);
    v.wk.style.zIndex = Math.round(ty / box.height * 100) + 2;                     // in front of what they stand before
    v.wk.classList.toggle('walk', walkMs > 0); clearTimeout(v.wkTimer);
    v.wkTimer = setTimeout(() => { v.wk.classList.remove('walk'); v.wk.classList.toggle('left', !pot); }, walkMs);
    v.wkKey = `${tx | 0}|${ty | 0}`; v.wkXY = [tx, ty];
  }
  v.wk.querySelector('span').textContent = t.kind === 'load' ? `${CHORE.load} ${d.stations[t.i].name}` : CHORE[t.kind];
  v.wk.classList.toggle('idle', t.kind === 'idle');
  if (t.t !== v.wkT) {   // the product moves when they get there, not when they set off
    const fresh = v.wkT !== -1 && now - t.t < 3_000; v.wkT = t.t;
    if (fresh && t.kind === 'harvest') setTimeout(() => ride(v, v.pots[t.i].el, t.n, FLY[r.drug]), walkMs);
    if (fresh && t.kind === 'pass') setTimeout(() => fly(v.mach[t.i].el, t.i + 1 < v.mach.length ? v.mach[t.i + 1].el : v.crate, t.n, t.i === v.mach.length - 1 ? 'bag ' + r.drug : FLY[r.drug]), walkMs);
  }
}
function buildRoom(ri) {
  const r = S.rooms[ri], d = R.drugOf(r.drug), now = Date.now(), old = views[ri]?.el;
  const el = document.createElement('section'); el.className = 'room ' + r.drug; el.dataset.room = r.drug;
  const v = { el, key: roomKey(ri), pots: [], mach: [], pieces: [] };
  if (!R.isOpen(r, now)) {
    el.classList.add('wreck');
    el.innerHTML = `<div class="sign">${d.name.toUpperCase()} ROOM — WRECKED</div>
      <div class="fixup"><p>Fix every piece to start growing ${r.drug}.</p><div class="pieces"></div></div>`;
    d.pieces.forEach(p => {
      const t = document.createElement('button'); t.type = 'button'; t.className = 'piece';
      t.innerHTML = `<span class="ic">${PIECE_ICON[p.id] ?? '🔧'}</span><b>${p.name}</b><span class="st"></span><div class="bar"><u></u></div>`;
      t.addEventListener('click', () => {
        if (r.pieces[p.id] != null) return toast(R.pieceDone(r, p.id, Date.now()) ? 'Already fixed.' : 'Crew is on it…');
        if (R.fixPiece(S, ri, p.id, Date.now())) { pop(t, `-${money(p.cost)}`); bump(t); play('up'); save(); }
        else toast(R.isSealed(S, Date.now()) ? 'Not while the cops are here.' : `Need ${money(p.cost)}`);
      });
      el.querySelector('.pieces').appendChild(t);
      v.pieces.push({ p, el: t, st: t.querySelector('.st'), bar: t.querySelector('.bar u') });
    });
  } else {
    const L = v.lay = LAY.rooms[r.drug][SHAPE()];
    el.innerHTML = `<div class="sign">${d.name.toUpperCase()} ROOM</div><div class="stage ${SHAPE()}"><div class="belt"></div></div>`;
    const stage = v.stage = el.querySelector('.stage');
    stage.style.backgroundImage = `url(art/t-room-${r.drug}-${SHAPE()}.png)`;
    const [[bu0, bv], [bu1]] = L.belt, belt = stage.querySelector('.belt');
    belt.style.cssText = `left:${bu0 * 100}%;width:${(bu1 - bu0) * 100}%;top:${bv * 100}%`;
    // every pot stands on its own bench slot; tap the plant to harvest, the ▲ tag to level it
    r.pots.forEach((p, i) => {
      const pe = document.createElement('div'); pe.className = 'pot'; pe.style.cssText = spot(L.slots[i]);
      pe.innerHTML = `<span class="art"></span><span class="hit"></span><div class="tag"><span class="lvl"></span><div class="bar"><u></u></div><span class="up"></span></div>`;
      pe.addEventListener('click', (e) => {
        const now = Date.now();
        if (e.target.classList.contains('up')) {
          if (R.upgradePot(S, ri, i)) { pop(pe, 'LEVEL UP!'); bump(pe); play('up'); save(); } else toast(`Need ${money(R.potUpCost(r, r.pots[i].lvl))}`);
          return;
        }
        v.panel.hidden = true; v.sel = -1;   // the machine panel would hide the benches
        const n = R.harvest(S, ri, i, now);
        if (n) { ride(v, pe, n, FLY[r.drug]); pop(pe, `+${n}`); bump(pe); buzz(12); play('snip'); play('bag', { at: 0.25, vol: 0.6 }); save(); }
        else toast(R.isSealed(S, now) ? 'Sealed. Nothing grows behind the tape.' : 'Still growing…');
      });
      stage.appendChild(pe); v.pots.push({ el: pe, art: pe.querySelector('.art'), bar: pe.querySelector('.bar u'), lvl: pe.querySelector('.lvl'), up: pe.querySelector('.up'), key: '' });
    });
    if (r.pots.length < d.slots) {
      const lk = document.createElement('button'); lk.type = 'button'; lk.className = 'pot locked'; lk.style.cssText = spot(L.slots[r.pots.length]);
      lk.innerHTML = `<span class="hit"><b>+ ${r.drug === 'weed' ? 'POT' : 'TUB'}</b><span class="cost"></span></span>`;
      lk.addEventListener('click', () => { if (R.buyPot(S, ri, Date.now())) { play('up'); save(); } else toast(`Need ${money(R.newPotCost(r))}`); });
      stage.appendChild(lk); v.locked = lk;
    }
    // machines stand on their floor mats with only a count badge; tap one to load or unload it. Its bin, progress and
    // upgrade live in one panel per room, which opens on the first tap
    v.panel = document.createElement('div'); v.panel.className = 'mpanel'; v.panel.hidden = true;
    v.panel.innerHTML = `<button type="button" class="x" aria-label="Close">✕</button><div class="chain"></div>`;
    v.panel.querySelector('.x').addEventListener('click', () => { v.panel.hidden = true; v.sel = -1; });
    el.appendChild(v.panel);
    d.stations.forEach((m, i) => {
      const me = document.createElement('div'); me.className = 'mach'; me.style.cssText = spot(L.spots[i]);
      me.innerHTML = sprite(m.id) + `<div class="unit"><span class="steam"></span><b class="badge"></b></div>`;
      me.querySelector('.unit').addEventListener('click', () => tapMachine(ri, i));
      stage.appendChild(me);
      const row = document.createElement('div'); row.className = 'mrow';
      row.innerHTML = `<b class="nm">${m.name}</b><div class="bin">Bin <b></b></div><div class="st"></div><div class="bar"><u></u></div>` +
        `<button type="button" class="act"></button><button type="button" class="up"></button>`;
      row.querySelector('.act').addEventListener('click', () => tapMachine(ri, i));
      row.querySelector('.up').addEventListener('click', () => {
        if (R.upgradeStation(S, ri, i)) { pop(row, 'FASTER!'); play('up'); save(); } else toast(`Need ${money(R.stationUpCost(r, r.machines[i].lvl))}`);
      });
      v.panel.querySelector('.chain').appendChild(row);
      v.mach.push({ el: me, unit: me.querySelector('.unit'), badge: me.querySelector('.badge'), row, bin: row.querySelector('.bin b'),
        st: row.querySelector('.st'), bar: row.querySelector('.bar u'), act: row.querySelector('.act'), up: row.querySelector('.up') });
    });
    v.crate = document.createElement('div'); v.crate.className = 'crate'; v.crate.dataset.drop = 'crate'; stage.appendChild(v.crate);
    // the room's worker: a hire button until there is one, then a card with the level-up, and the worker themself walking the room
    v.crew = document.createElement('button'); v.crew.type = 'button'; v.crew.className = 'crew'; el.appendChild(v.crew);
    v.crew.addEventListener('click', () => {
      const now = Date.now();
      if (!r.worker) { if (R.hire(S, ri, now)) { toast(`👷 ${WORKER[ri].name} starts now.`); play('up'); save(); } else toast(R.isSealed(S, now) ? 'Not while the cops are here.' : `Need ${money(R.hireCost(r))}`); }
      else if (R.upgradeWorker(S, ri, now)) { pop(v.crew, 'FASTER!'); play('up'); save(); } else toast(r.worker.lvl >= R.MAX_LVL ? 'Already as fast as they get.' : `Need ${money(R.workerUpCost(r, r.worker.lvl))}`);
    });
    v.wk = document.createElement('div'); v.wk.className = 'wk'; v.wk.hidden = true;
    v.wk.innerHTML = `<div class="body" style="background-image:url(art/t-crew-${WORKER[ri].id}.png)"></div><span></span>`; stage.appendChild(v.wk);
    v.wkT = -1;
  }
  if (old) old.replaceWith(el); else $('#strip').appendChild(el);
  el.classList.toggle('on', here === r.drug);
  views[ri] = v; fitStage(v);
}
S.rooms.forEach((_, ri) => buildRoom(ri));

// ---------- back door ----------
function serve() {
  const d = S.door, r = R.answerDoor(S, Date.now());
  if (r === 'sold') {
    const who = guys.get(d.chat) ?? $('#door');      // bags go out the door to them, cash comes back
    fly($('#door'), who, d.qty, 'bag ' + d.drug);
    setTimeout(() => { fly(who, $('#cash'), 6, 'money', () => { burst($('#cash')); buzz([25, 40, 25]); play('coins'); }); pop(who, `+${money(d.qty * d.price)}`); }, 300);
    shake($('#strip')); buzz(20); play('latch'); play('bag', { at: 0.1 });
    save();
  } else if (r === 'short') toast(`${first(d.buyer)} wants ${d.qty} bags of ${d.drug}. You have ${S.rooms.find(x => x.drug === d.drug).stash}.`);
  else if (r === 'sealed') toast('The door is taped off.');
  else toast('Nobody at the door.');
}
$('#door').addEventListener('click', serve);
$('#toDoor').addEventListener('click', () => go('door'));

// ---------- machines: one tap does whatever is next (load the bin, or move the finished batch on) ----------
function tapMachine(ri, i) {
  const v = views[ri], r = S.rooms[ri], m = r.machines[i], d = R.drugOf(r.drug), now = Date.now(), last = i === r.machines.length - 1;
  v.panel.hidden = false; v.sel = i;
  if (R.isSealed(S, now)) return toast('Sealed by the police.');
  if (m.out) {
    const n = R.pass(S, ri, i, now);
    if (n) { fly(v.mach[i].el, last ? v.crate : v.mach[i + 1].el, n, last ? 'bag ' + r.drug : FLY[r.drug]); pop(v.mach[i].el, `+${n}`); buzz(10); play(last ? 'bag' : 'latch', { vol: 0.7 }); save(); }
    return;
  }
  if (m.job) return toast(`Still ${d.stations[i].verb}…`);
  if (m.in) { if (R.load(S, ri, i, now)) { pop(v.mach[i].el, `${d.stations[i].verb}…`); bump(v.mach[i].el); buzz(10); play('load'); save(); } return; }
  toast(i ? `Bin's empty. Finish the ${d.stations[i - 1].name} first.` : 'Bin\'s empty. Harvest something ripe.');
}

// ---------- the line: everyone who walked round stands outside, front person at the door ----------
// The door stays on the chain: only the front buyer steps up to the window; the rest wait their turn in arrival order (#next).
const guys = new Map();   // chat id -> the one in the window (and anyone still walking off)
const HEAD = { dre: 20, kev: 0, mixtape: 31, bev: 84, ray: 17, tasha: 60 };   // top of each head in a 380 px sheet frame (art/mug crop)
function drawQueue(now) {
  const line = R.queue(S), box = $('#queue'), c = line[0];
  if (c && !guys.has(c.id)) {
    const g = document.createElement('div'); g.className = 'guy front arrive';     // steps up to the window from the right
    g.innerHTML = `<div class="fig" style="background-image:url(art/t-buyer-${c.buyer}.png)"></div>`;
    g.style.top = `calc(9% - ${(HEAD[c.buyer] ?? 20) / 380 * 170}%)`;            // every head lands at the same height in the window
    g.addEventListener('click', serve);
    g.querySelector('.fig').animate([{ opacity: 0, translate: '120px 0' }, { opacity: 1, offset: .3 }, { translate: '0 0' }], { duration: 1100, easing: 'ease-out' })
      .onfinish = () => g.classList.remove('arrive');
    box.appendChild(g); guys.set(c.id, g); knock();
  }
  if (c) guys.get(c.id).classList.toggle('late', c.until - now < 10_000);
  setHTML($('#next'), line.map((c, i) => `<span class="wt${i ? '' : ' now'}${c.until - now < 10_000 ? ' late' : ''}"><img src="art/mug-${c.buyer}.png" alt="${first(c.buyer)}">` +
    `<i><u style="width:${Math.max(0, Math.round((c.until - now) / R.DOOR_WAIT_MS * 50) * 2)}%"></u></i></span>`).join(''));
  for (const [id, g] of guys) {
    if (line.some(c => c.id === id)) continue;
    guys.delete(id);
    const c = S.chats.find(x => x.id === id), st = c?.state;
    // served: a happy beat, then in through the door. Gave up: an angry beat, then walks off the way they came
    const done = st === 'done'; g.classList.remove('late', 'arrive'); g.classList.add(done ? 'happy' : 'angry'); g.style.pointerEvents = 'none'; g.style.zIndex = 11;   // stays in front while the line moves up
    if (st === 'left') { toast(`😤 ${first(c.buyer)} got tired of waiting.`); play('slam'); }
    setTimeout(() => {
      g.classList.remove('happy', 'angry'); g.classList.add('arrive', ...done ? [] : ['away']);
      g.animate([{ opacity: 1 }, { opacity: 0, translate: done ? '-90px 0' : '300px 0' }], { duration: done ? 700 : 1100, easing: 'ease-in', fill: 'forwards' })
        .onfinish = () => g.remove();
    }, 900);
  }
}

// ---------- floor plan: one room on screen at a time, the map moves you between them ----------
function go(id) {
  here = id; localStorage.setItem('highrise.slice.room', id);
  for (const sec of document.querySelectorAll('#strip > section')) {
    const on = (sec.dataset.room ?? 'door') === id;
    if (on && !sec.classList.contains('on')) sec.animate([{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
    sec.classList.toggle('on', on);
  }
  $('#map').hidden = true; play('step'); play('step', { at: 0.22 });
}
$('#back').dataset.room = 'door';
$('#mapBtn').addEventListener('click', () => { $('#map').hidden = !$('#map').hidden; drawMap(); play('paper'); });
const sndBtn = $('#sndBtn'), sndLabel = () => { sndBtn.textContent = muted ? '🔇 Sound off' : '🔊 Sound on'; };
sndBtn.addEventListener('click', (e) => { e.stopPropagation(); setMuted(!muted); sndLabel(); play('tap'); }); sndLabel();
$('#map').addEventListener('click', (e) => { if (e.target.id === 'map') $('#map').hidden = true; });
$('#resetBtn').addEventListener('click', () => {
  if (!confirm('Start a new game? This wipes your cash, rooms and crew.')) return;
  removeEventListener('pagehide', save); clearInterval(saver); dead = true;
  for (const k of [KEY, OLD_KEY, 'highrise.slice.room']) localStorage.removeItem(k);
  location.reload();
});
function drawMap() {
  const now = Date.now();
  const tiles = [{ id: 'door', name: 'Back door', ic: '🚪', note: S.door ? `🔔 ${R.queue(S).length} waiting at the door` : S.chats.some(c => c.state === 'coming') ? 'Someone on the way' : 'Quiet' },
    ...S.rooms.map(r => {
      const d = R.drugOf(r.drug), open = R.isOpen(r, now), ripe = open ? r.pots.filter(p => R.ripe(r, p, now)).length : 0;
      const ready = r.machines.reduce((n, m) => n + (m.out ? 1 : 0), 0);
      return { id: r.drug, name: `${d.name} room`, ic: r.drug === 'weed' ? '🌿' : '🍄', wreck: !open,
        note: !open ? `Wrecked · ${d.pieces.filter(p => R.pieceDone(r, p.id, now)).length}/${d.pieces.length} fixed`
          : [ripe && `${ripe} ripe`, ready && `${ready} station${ready > 1 ? 's' : ''} ready`, `${r.stash} bags`].filter(Boolean).join(' · ') };
    })];
  // one string, written only when it changes: rebuilding the buttons every refresh would eat taps
  setHTML($('#plan'), tiles.map(t => `<button type="button" data-go="${t.id}" class="tile${t.id === here ? ' here' : ''}${t.wreck ? ' wreck' : ''}${t.id === 'door' && S.door ? ' alert' : ''}">` +
    `<span class="ic">${t.ic}</span><b>${t.name}</b><small>${t.note}</small>${t.id === here ? '<em>You are here</em>' : ''}</button>`).join(''));
}
$('#plan').addEventListener('click', (e) => { const t = e.target.closest('[data-go]'); if (t) go(t.dataset.go); });
go(here);

// ---------- phone ----------
$('#phoneBtn').addEventListener('click', () => { $('#phone').hidden = false; chatKey = ''; });
$('#phoneClose').addEventListener('click', () => { $('#phone').hidden = true; openChat = null; sent = null; chatKey = ''; });
let chatKey = '', openChat = null, typed = '', sent = null;   // sent: the deal just answered, shown until closed
// The phone only holds texts still waiting on you. Once a price is sent, their answer shows under their ask until you close it.
// A deal is typed on a number pad against the buyer's price range, Schedule I style; over the top of the range they refuse.
function renderChats() {
  const asking = S.chats.filter(c => c.state === 'asking');
  if (openChat && !asking.some(c => c.id === openChat) && sent?.id !== openChat) openChat = null;
  const key = openChat ? `deal${openChat}|${typed}|${sent?.id === openChat}` : asking.map(c => c.id).join();
  if (key === chatKey) return; chatKey = key;
  const box = $('#chats'); box.innerHTML = '';
  if (!openChat) {
    if (!asking.length) box.innerHTML = '<p class="bub sys">No new texts. Someone will hit you up.</p>';
    for (const c of asking.slice().reverse()) {
      const b = buyer(c.buyer); if (!b) continue;
      const row = document.createElement('button'); row.type = 'button'; row.className = 'chat';
      row.innerHTML = `<img src="art/mug-${b.id}.png" alt=""><div class="msgs"><div class="who">${b.name}</div>
        <div class="bub">${greeting(b.id, c.qty, `bags of ${c.drug}`, c.id)}</div></div>`;
      row.addEventListener('click', () => { openChat = c.id; typed = ''; });
      box.appendChild(row);
    }
    return;
  }
  if (sent?.id === openChat) {   // the deal is done: their ask, your price, their answer, one under the other
    const c = S.chats.find(x => x.id === openChat), b = buyer(c.buyer), went = sent.mood !== 'over';
    const done = document.createElement('div'); done.className = 'deal';
    done.innerHTML = `<div class="dhead"><button type="button" class="back" aria-label="Back to texts">‹</button><img src="art/mug-${b.id}.png" alt="">
        <div><b>${b.name}</b><small>${c.qty} bags of ${c.drug}</small></div></div>
      <div class="thread"><div class="bub">${greeting(b.id, c.qty, `bags of ${c.drug}`, c.id)}</div>
        <div class="bub me">${money(sent.price)} for ${c.qty}</div>
        <div class="bub">${pick(b.says?.[sent.mood], c.id) ?? '…'}</div>
        <p class="bub sys">${went ? '🚶 On the way round the back.' : 'They walked.'}</p></div>
      <div class="dfoot"><button type="button" class="send">${went ? 'Go to the back door' : 'Back to texts'}</button></div>`;
    const close = () => { play('back'); sent = null; openChat = null; chatKey = ''; };
    done.querySelector('.back').addEventListener('click', close);
    done.querySelector('.send').addEventListener('click', () => { close(); if (went) { $('#phone').hidden = true; go('door'); } });
    box.appendChild(done); return;
  }
  const c = asking.find(x => x.id === openChat), b = buyer(c.buyer), d = R.drugOf(c.drug);
  // you type the whole price for the order; the rules still think per bag
  const [lo, hi] = [d.fair * c.qty, R.ceiling(b, c.drug) * c.qty], price = Number(typed) || 0;
  const span = hi * 1.3, at = (v) => Math.min(100, v / span * 100);
  const deal = document.createElement('div'); deal.className = 'deal';
  const verdict = !price ? '' : price > hi ? 'Too much. They walk.' : price > lo ? 'Pushing it' : price === lo ? 'Fair' : 'Cheap. Easy sale';
  deal.innerHTML = `<div class="dhead"><button type="button" class="back" aria-label="Back to texts">‹</button><img src="art/mug-${b.id}.png" alt="">
      <div><b>${b.name}</b><small>${c.qty} bags of ${c.drug} · you have ${S.rooms.find(r => r.drug === c.drug)?.stash ?? 0}</small></div></div>
    <div class="thread"><div class="bub">${greeting(b.id, c.qty, `bags of ${c.drug}`, c.id)}</div></div>
    <div class="offer"><small>YOUR PRICE</small><div class="screen ${price > hi ? 'bad' : ''}">${money(price)}</div>
      <small>${price ? `${money(price / c.qty)} a bag × ${c.qty}` : 'Type the full price for the order'}</small></div>
    <div class="range"><i style="left:${at(lo)}%;width:${at(hi) - at(lo)}%"></i><em style="left:${at(price)}%"></em></div>
    <div class="verdict ${price > hi ? 'bad' : price > lo ? 'push' : ''}">They pay ${money(lo)} – ${money(hi)}${verdict ? ` · ${verdict}` : ''}</div>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⌫'].map(k => `<button type="button" data-k="${k}">${k}</button>`).join('')}</div>
    <div class="dfoot"><button type="button" class="pass">Pass</button><button type="button" class="send" ${price ? '' : 'disabled'}>Send ${money(price)}</button></div>`;
  deal.querySelectorAll('.pad button').forEach(bt => bt.addEventListener('click', () => {
    const k = bt.dataset.k; play('tap');
    if (k === '⌫') typed = typed.slice(0, -1);
    else if (k === 'C') typed = '';
    else if (typed.length < 5) typed = (typed === '0' ? '' : typed) + k;
    chatKey = '';
  }));
  deal.querySelector('.send').addEventListener('click', () => {
    const price = Number(typed) || 0;   // what is typed now, not what the last redraw showed
    if (!price) return toast('Type a price first.');
    play('send');
    const mood = R.reply(S, c.id, price / c.qty, Date.now()); save();
    sent = { id: c.id, price, mood }; chatKey = '';
  });
  deal.querySelector('.back').addEventListener('click', () => { play('back'); openChat = null; chatKey = ''; });
  deal.querySelector('.pass').addEventListener('click', () => { play('back'); R.decline(S, c.id); save(); openChat = null; chatKey = ''; });
  box.appendChild(deal);
}

// ---------- goals: claim XP, level up, pick a reward ----------
let goalKey = '';
function drawGoals() {
  const now = Date.now(), lvl = G.lvlOf(S), need = G.xpNeed(lvl), xp = S.xp ?? 0, list = G.board(S), perks = S.perks ?? 0;
  const key = JSON.stringify([lvl, xp, perks, list.map(g => [g.id, g.at]), S.rooms.map(r => R.isOpen(r, now))]);
  if (key === goalKey) return; goalKey = key;
  const ch = perks ? G.perkChoices(S, now) : [];
  $('#gbody').innerHTML = `<div class="glvl"><b>Level ${lvl}</b><i><u style="width:${Math.min(100, xp / need * 100)}%"></u></i><small>${xp} / ${need} XP</small></div>
    ${perks ? `<div class="perk"><b>⭐ Level up! Pick a reward${perks > 1 ? ` (${perks} to pick)` : ''}</b><div class="pick">${ch.map((c, i) =>
      `<button type="button" data-i="${i}">${c.kind === 'cash' ? `💵 ${money(c.n)}<small>cash for upgrades</small>` : `🛍️ ${c.n} bags<small>free ${c.drug} to sell</small>`}</button>`).join('')}</div></div>` : ''}
    ${list.map(g => `<div class="goal ${g.ready ? 'ready' : ''}"><div><b>${g.text}</b><i><u style="width:${g.at / g.need * 100}%"></u></i>
      <small>${g.need >= 1000 ? `${money(g.at)} / ${money(g.need)}` : `${g.at} / ${g.need}`}</small></div>
      <button type="button" data-g="${g.id}" ${g.ready ? '' : 'disabled'}>${g.ready ? 'Claim' : ''}<small>+${g.xp} XP</small></button></div>`).join('')}`;
  $('#gbody').querySelectorAll('[data-g]').forEach(bt => bt.addEventListener('click', () => {
    const ups = G.claim(S, bt.dataset.g); play('coins'); pop(bt, `+${goalXp(bt)} XP`); save(); goalKey = '';
    if (ups) { play('up', { at: 0.2 }); burst(bt); toast(`⭐ Level ${G.lvlOf(S)}! Pick your reward.`); }
  }));
  $('#gbody').querySelectorAll('[data-i]').forEach(bt => bt.addEventListener('click', () => {
    const got = G.takePerk(S, ch[+bt.dataset.i], Date.now()); if (!got) return;
    play(got.kind === 'cash' ? 'coins' : 'bag'); toast(got.kind === 'cash' ? `💵 +${money(got.n)}` : `🛍️ +${got.n} bags of ${got.drug} in the stash`); save(); goalKey = '';
  }));
}
const goalXp = (bt) => bt.querySelector('small').textContent.replace(/\D/g, '');
$('#goalBtn').addEventListener('click', () => { $('#goals').hidden = false; goalKey = ''; drawGoals(); play('paper'); });
$('#goalsClose').addEventListener('click', () => { $('#goals').hidden = true; play('back'); });
$('#goals').addEventListener('click', (e) => { if (e.target.id === 'goals') $('#goals').hidden = true; });

// ---------- heat: watched, raided, sealed ----------
$('#alertPay').addEventListener('click', () => {
  const now = Date.now();
  if (R.isSealed(S, now)) { if (R.reopen(S, now)) { toast('🔓 Tape is down. Back to work.'); save(); } else toast(`Need ${money(R.reopenCost(S, now))}`); }
  else if (S.watch) { const c = R.payoffCost(S); if (R.payoff(S, now)) { fly($('#alertPay'), $('#heat'), 4, 'money'); play('coins'); toast(`💵 Paid ${money(c)}. They looked the other way.`); save(); } else toast(`Need ${money(c)}`); }
});
const clock = (ms) => { const t = Math.ceil(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
let lastRaids = S.raids ?? 0;
function heatUI(now) {
  const sealed = R.isSealed(S, now), a = $('#alert');
  a.hidden = !sealed && !S.watch; a.className = sealed ? 'sealed' : 'watch';
  if (sealed) {
    const r = S.lastRaid;
    setHTML($('#alertText'), `<b>🚧 RAIDED.</b> They took ${r?.bags ?? 0} bags and ${r?.buds ?? 0} in the works. House sealed <b>${clock(S.sealed - now)}</b>.`);
    setHTML($('#alertPay'), `🔓<small>Reopen ${money(R.reopenCost(S, now))}</small>`);
  } else if (S.watch) {
    setHTML($('#alertText'), `<b>🚓 WATCHED ${clock(S.watch - now)}.</b> Lay low until heat drops under the line, or pay.`);
    setHTML($('#alertPay'), `💵<small>Pay off ${money(R.payoffCost(S))}</small>`);
  }
  $('#alertPay').classList.toggle('poor', S.cash < (sealed ? R.reopenCost(S, now) : R.payoffCost(S)));
  $('#house').classList.toggle('taped', sealed);
  document.querySelector('.pill.heat').classList.toggle('hot', !!S.watch);
  if ((S.raids ?? 0) > lastRaids) { toast('🚨 Raid! Stock seized, house sealed.'); play('raid'); play('slam', { at: 0.3 }); }
  lastRaids = S.raids ?? 0;
}

// ---------- coach: one line saying what to do next, with an arrow at it while you learn ----------
const LEARN = 20;   // bags sold before the arrows stop
function nextStep(now) {
  const learning = S.sold < LEARN, d = S.door, phoneOpen = !$('#phone').hidden;
  if (R.isSealed(S, now)) return { text: 'Raided. Wait out the tape, or pay to reopen.' };
  if (S.watch) return { text: 'Cops are watching. Sell less until heat drops, or pay them off.' };
  if (phoneOpen) return null;
  if (d) {
    const have = S.rooms.find(r => r.drug === d.drug)?.stash ?? 0;
    if (have < d.qty) return { text: `${first(d.buyer)} wants ${d.qty} ${d.drug} bags. You have ${have}. Bag more fast!` };
    if (here !== 'door') return { text: `${first(d.buyer)} is at the back door.`, el: learning && $('#toDoor') };
    return { text: 'Tap them in the window to hand over the bags.', el: learning && guys.get(d.chat) };
  }
  if (S.chats.some(c => c.state === 'asking')) return { text: 'A buyer texted. Open the phone and name your price.', el: learning && $('#phoneBtn') };
  const ri = S.rooms.findIndex(r => r.drug === here), r = S.rooms[ri], v = views[ri];
  if (r && R.isOpen(r, now) && v?.stage && !r.worker) {
    const dr = R.drugOf(r.drug);
    for (let i = r.machines.length - 1; i >= 0; i--) if (r.machines[i].out)
      return { text: i === r.machines.length - 1 ? `Tap the ${dr.stations[i].name} to bag it.` : `Tap the ${dr.stations[i].name} to send it on.`, el: learning && v.mach[i].unit };
    for (let i = 0; i < r.machines.length; i++) { const m = r.machines[i]; if (m.in && !m.job) return { text: `Tap the ${dr.stations[i].name} to load it.`, el: learning && v.mach[i].unit }; }
    const p = r.pots.findIndex(p => R.ripe(r, p, now));
    if (p >= 0) return { text: `Tap a ripe ${r.drug === 'weed' ? 'plant' : 'tub'} to harvest it.`, el: learning && v.pots[p].el.querySelector('.hit') };
    const busy = r.machines.findIndex(m => m.job);
    if (learning) return { text: busy >= 0 ? `The ${dr.stations[busy].name} is ${dr.stations[busy].verb}…` : `Your ${r.drug === 'weed' ? 'plants are' : 'shrooms are'} growing. Ripe ones glow.` };
  }
  if (learning && S.chats.some(c => c.state === 'coming')) return { text: 'A buyer is walking round to the back door.' };
  const [W, M] = S.rooms;
  if ((S.perks ?? 0) > 0) return { text: 'You leveled up! Open Goals and pick a reward.', el: $('#goals').hidden && $('#goalBtn') };
  if (G.board(S).some(g => g.ready)) return { text: 'Goal done! Open Goals to claim your XP.', el: learning && $('#goals').hidden && $('#goalBtn') };
  if (W.pots.length < 3) return { text: `Goal: buy another pot (${money(R.newPotCost(W))}). Each one costs more.`, el: learning && S.cash >= R.newPotCost(W) && document.querySelector('.room.on .pot.locked .hit') };
  if (!W.worker) return { text: `Goal: hire a worker for the weed room (${money(R.hireCost(W))}).` };
  if (!R.isOpen(M, now)) return { text: 'Goal: fix up the shroom room. Open the map.' };
  if (!M.worker) return { text: `Goal: hire a worker for the shroom room (${money(R.hireCost(M))}).` };
  return null;
}
let coachKey = '';
function coach(now) {
  const n = nextStep(now), c = $('#coach'), a = $('#arrow'), key = n?.text ?? '';
  if (key !== coachKey) { coachKey = key; c.textContent = key; c.hidden = !key; if (key) c.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 250 }); }
  const el = n?.el || null, b = el?.getBoundingClientRect();   // el is false once the tutorial is over
  a.hidden = !b?.width || !$('#map').hidden;
  if (!a.hidden) {   // near the top of the screen it points up from below
    const up = b.top < 90; a.textContent = up ? '👆' : '👇'; a.classList.toggle('up', up);
    a.style.left = b.left + b.width / 2 + 'px'; a.style.top = (up ? b.bottom : b.top + b.height * 0.4) + 'px';
  }
}

// ---------- frame ----------
let lastAsk = S.chats.filter(c => c.state === 'asking').length, mapT = 0, shown = S.cash;   // texts already waiting on load are not news
function frame() {
  if (dead) return;
  const now = Date.now();
  R.tick(S, now);
  shown = Math.abs(S.cash - shown) < 1 ? S.cash : shown + (S.cash - shown) * .12;   // the counter rolls up instead of jumping
  $('#cash').textContent = money(Math.round(shown));
  $('#heat').style.width = S.heat + '%';
  heatUI(now);

  S.rooms.forEach((r, ri) => {
    if (roomKey(ri) !== views[ri].key) { const was = views[ri].key.startsWith('true'); buildRoom(ri); if (!was && R.isOpen(r, now)) toast(`🔑 ${R.drugOf(r.drug).name} room is open!`); }
    const v = views[ri];
    if (!R.isOpen(r, now)) {
      for (const pv of v.pieces) {
        const end = r.pieces[pv.p.id], started = end != null, done = started && now >= end;
        pv.el.classList.toggle('done', done); pv.el.classList.toggle('busy', started && !done);
        pv.st.textContent = done ? '✓ Fixed' : started ? `${clock(end - now)}` : money(pv.p.cost);
        pv.st.classList.toggle('poor', !started && S.cash < pv.p.cost);
        pv.bar.style.width = started ? Math.min(100, 100 - (end - now) / pv.p.ms * 100) + '%' : '0%';
      }
      return;
    }
    r.pots.forEach((p, i) => {
      const pv = v.pots[i], g = R.growth(r, p, now), ripe = g >= 1, st = stageOf(g, ripe);
      if (String(st) !== pv.key) { pv.key = String(st); pv.art.innerHTML = sprite(`pot-${r.drug}-${st}`); }
      pv.el.classList.toggle('ripe', ripe);
      pv.bar.style.width = (g * 100) + '%';
      pv.lvl.textContent = 'Lv' + p.lvl;
      const c = R.potUpCost(r, p.lvl);
      pv.up.textContent = p.lvl >= R.MAX_LVL ? 'MAX' : '▲' + money(c); pv.up.classList.toggle('poor', S.cash < c);
    });
    if (v.locked) { v.locked.querySelector('.cost').textContent = money(R.newPotCost(r)); v.locked.classList.toggle('poor', S.cash < R.newPotCost(r)); }
    const d = R.drugOf(r.drug);
    r.machines.forEach((m, i) => {
      const mv = v.mach[i], busy = !!m.job;
      if (m.out && !mv.wasOut && here === r.drug) play('done', { vol: 0.5 });
      mv.wasOut = m.out > 0;
      mv.el.classList.toggle('busy', busy); mv.el.classList.toggle('ready', m.out > 0); mv.el.classList.toggle('fed', !busy && !m.out && m.in > 0);
      const last = i === r.machines.length - 1;
      mv.badge.textContent = m.out ? '✓' : !busy && m.in ? m.in : '';
      mv.bin.textContent = m.in; mv.row.classList.toggle('sel', v.sel === i); mv.row.classList.toggle('ready', m.out > 0);
      mv.st.textContent = m.out ? `${m.out} done` : busy ? `${d.stations[i].verb} ${m.job.n}` : m.in ? 'Ready to load' : 'Idle';
      mv.act.textContent = m.out ? (last ? 'Bag it' : `→ ${d.stations[i + 1].name}`) : busy ? 'Working…' : m.in ? 'Load' : 'Empty';
      mv.act.disabled = !m.out && (busy || !m.in);
      mv.bar.style.width = busy ? Math.min(100, (now - m.job.start) / (m.job.done - m.job.start) * 100) + '%' : m.out ? '100%' : '0%';
      const c = R.stationUpCost(r, m.lvl);
      mv.up.textContent = m.lvl >= R.MAX_LVL ? 'MAX' : '▲' + money(c); mv.up.classList.toggle('poor', S.cash < c);
    });
    setHTML(v.crate, `<b>${r.stash}</b><small>bags</small>`);
    drawWorker(r, ri, v, now);
  });

  const door = $('#door'), d = S.door;
  door.classList.toggle('knocking', !!d);
  if (here === 'door') drawQueue(now);
  $('#toDoor').hidden = !d || here === 'door';
  $('#mapBtn').classList.toggle('alert', !!d && here !== 'door');
  if (!$('#map').hidden && (mapT = (mapT + 1) % 30) === 0) drawMap();
  $('#doorsay').textContent = R.isSealed(S, now) ? 'Police tape across the back door.' : d ? `${first(d.buyer)} wants ${d.qty} bags of ${d.drug} for ${money(d.qty * d.price)}. Tap them to serve.`
    : S.chats.some(c => c.state === 'coming') ? 'Someone is on the way round…' : "Back door. Nobody's here.";

  const ready = G.board(S).filter(g => g.ready).length + (S.perks ?? 0);
  $('#gbadge').hidden = !ready; $('#gbadge').textContent = ready; $('#goalBtn').classList.toggle('ring', ready > 0 && $('#goals').hidden);
  $('#lvlTag').textContent = `LV ${G.lvlOf(S)}`;
  if (!$('#goals').hidden) drawGoals();
  const asks = S.chats.filter(c => c.state === 'asking').length;
  $('#badge').hidden = !asks; $('#badge').textContent = asks;
  $('#phoneBtn').classList.toggle('ring', asks > 0 && $('#phone').hidden);
  if (asks > lastAsk) { play('text'); if ($('#phone').hidden) toast('📱 New text!'); }
  lastAsk = asks;
  if (!$('#phone').hidden) renderChats();
  coach(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (madeAway > 0) setTimeout(() => { toast(`While you were out, your crew bagged ${madeAway}.`); play('coins'); }, 600);
