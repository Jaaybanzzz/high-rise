// High Rise slice (design sections 38-39): a trap house of rooms, one drug per room. A room starts wrecked;
// paying for each broken piece rebuilds it on a timer, and when every piece is done the room opens.
// Tap a ripe pot: product flies to the room's first station; tap a finished station: it hops to the next.
// Customers text, agree a price, walk round and knock at the back door.
// Pure rules: no DOM, no clock reads — `now` is passed in. Every process is fictional: named stations and timers.
import { TIERS, tierOf } from '../market.js?v=1798549463';
import { CAST } from './cast.js?v=1798549463';

export const DRUGS = [
  { id: 'weed', name: 'Weed', unit: 'bags', fair: 30, growMs: 20_000, baseYield: 3, heat: 1, slots: 12, startPots: 1,
    stations: [{ id: 'dryer', name: 'Dryer', ms: 6_000, verb: 'drying' }, { id: 'trimmer', name: 'Trimmer', ms: 5_000, verb: 'trimming' },
               { id: 'packer', name: 'Packer', ms: 4_000, verb: 'packing' }] },
  { id: 'shrooms', name: 'Shroom', unit: 'bags', fair: 55, growMs: 30_000, baseYield: 2, heat: 1.5, slots: 12, startPots: 1,
    stations: [{ id: 'dehydrator', name: 'Dehydrator', ms: 8_000, verb: 'drying' }, { id: 'sorter', name: 'Sorter', ms: 6_000, verb: 'sorting' },
               { id: 'bagger', name: 'Bagger', ms: 5_000, verb: 'bagging' }],
    pieces: [{ id: 'door', name: 'Kicked-in door', cost: 150, ms: 15_000 }, { id: 'floor', name: 'Rotten floor', cost: 200, ms: 15_000 },
             { id: 'wiring', name: 'Stripped wiring', cost: 250, ms: 20_000 }, { id: 'lights', name: 'No lights', cost: 300, ms: 20_000 }] },
];
export const drugOf = (id) => DRUGS.find(d => d.id === id);
export const MAX_OPEN = 4;                     // texts, walkers and the line together: enough for a line to form
export const queue = (s) => s.chats.filter(c => c.state === 'knocking').sort((a, b) => a.at - b.at);
export const WALK_MS = 6_000, DOOR_WAIT_MS = 40_000, TEXT_GAP_MS = 14_000, MAX_LVL = 10;
// Heat (design: warning, then raid; stock seized, gear sealed; short but payable; payoffs dearer each time).
export const WATCH_AT = 70, CLEAR_AT = 50, WATCH_MS = 45_000, SEAL_MS = 90_000;
const COOL = 8, WATCH_COOL = 30;                 // heat per minute: normal, and while laying low under watch
export const payoffCost = (s) => Math.round(150 * Math.pow(1.8, s.payoffs ?? 0));
export const reopenCost = (s, now) => Math.ceil(Math.max(0, (s.sealed ?? 0) - now) / 1000) * 3;
export const isSealed = (s, now) => now < (s.sealed ?? 0);

const speed = (lvl) => Math.pow(0.85, lvl - 1);          // each level ~15% faster
export const growMs = (r, lvl) => Math.round(drugOf(r.drug).growMs * speed(lvl));
export const potYield = (r, lvl) => drugOf(r.drug).baseYield + lvl;
export const stationMs = (r, i, lvl) => Math.round(drugOf(r.drug).stations[i].ms * speed(lvl));
export const upCost = (base, lvl) => Math.round(base * Math.pow(1.6, lvl - 1));
const priceMul = (r) => drugOf(r.drug).fair / 30;         // pricier drugs, pricier gear
export const potUpCost = (r, lvl) => Math.round(upCost(40, lvl) * priceMul(r));
export const stationUpCost = (r, lvl) => Math.round(upCost(60, lvl) * priceMul(r));
// a worker: one per room, does the same chores you do, one every WORK_MS (you can do them as fast as you tap)
export const WORK_MS = 5_000;
export const workMs = (lvl) => Math.round(WORK_MS * speed(lvl));
export const hireCost = (r) => Math.round(500 * priceMul(r));
export const workerUpCost = (r, lvl) => Math.round(upCost(150, lvl) * priceMul(r));
export const newPotCost = (r) => Math.round(upCost(120, r.pots.length - drugOf(r.drug).startPots + 1) * priceMul(r));

function newRoom(drug, now) {
  const d = drugOf(drug);
  return { drug, pieces: d.pieces ? {} : null, stash: 0,
    pots: Array.from({ length: d.startPots }, () => ({ lvl: 1, at: now })),
    machines: d.stations.map(() => ({ lvl: 1, in: 0, job: null, out: 0 })) };
}
export function newState(now, seed = 1) {
  return {
    v: 2, cash: 0, heat: 0, sold: 0, rs: seed >>> 0 || 1, t: now,
    rooms: DRUGS.map(d => newRoom(d.id, now)),
    chats: [], door: null, nextText: now + 3_000,
    watch: 0, sealed: 0, payoffs: 0, raids: 0, lastRaid: null,
  };
}
// A v1 save (one weed room, the old buyers) becomes the first room of a trap house; old open deals are dropped.
export function upgrade(s, now) {
  if (s?.v === 2) return s;
  if (s?.v !== 1) return null;
  const n = newState(now, s.rs);
  Object.assign(n.rooms[0], { pots: s.pots, machines: s.machines, stash: s.stash });
  Object.assign(n, { cash: s.cash, heat: s.heat, sold: s.sold, t: now, payoffs: s.payoffs ?? 0, raids: s.raids ?? 0 });
  return n;
}
function rnd(s) {                               // mulberry32, state kept in the save
  let t = (s.rs = (s.rs + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---- rooms: wrecked until every piece is rebuilt ----
export const pieceDone = (r, id, now) => r.pieces?.[id] != null && now >= r.pieces[id];
export const isOpen = (r, now) => !r.pieces || drugOf(r.drug).pieces.every(p => pieceDone(r, p.id, now));
export function fixPiece(s, ri, id, now) {
  const r = s.rooms[ri], p = drugOf(r?.drug)?.pieces?.find(x => x.id === id);
  if (!p || r.pieces[id] != null || s.cash < p.cost || isSealed(s, now)) return false;
  s.cash -= p.cost; r.pieces[id] = now + p.ms; return true;
}

export const ripe = (r, p, now) => now >= p.at + growMs(r, p.lvl);
export const growth = (r, p, now) => Math.min(1, (now - p.at) / growMs(r, p.lvl));
const live = (s, r, now) => r && isOpen(r, now) && !isSealed(s, now);

// Tap a ripe pot: product goes into the room's first station and the pot starts again.
export function harvest(s, ri, i, now) {
  const r = s.rooms[ri], p = r?.pots[i];
  if (!p || !live(s, r, now) || !ripe(r, p, now)) return 0;
  const n = doHarvest(r, i, now); tick(s, now);
  return n;
}
const doHarvest = (r, i, t) => { const n = potYield(r, r.pots[i].lvl); r.pots[i].at = t; r.machines[0].in += n; return n; };
const doLoad = (r, i, t) => { const m = r.machines[i], n = m.in; m.in = 0; m.job = { n, start: t, done: t + stationMs(r, i, m.lvl) }; return n; };
const doPass = (r, i) => { const m = r.machines[i], n = m.out; m.out = 0; if (i + 1 < r.machines.length) r.machines[i + 1].in += n; else r.stash += n; return n; };
const finish = (r, t) => r.machines.forEach(m => { if (m.job && t >= m.job.done) { m.out += m.job.n; m.job = null; } });
// the worker's one chore: move finished stock on first (end of the line first), then load an idle machine, then harvest
function chore(r, t) {
  for (let i = r.machines.length - 1; i >= 0; i--) if (r.machines[i].out) return { kind: 'pass', i, n: doPass(r, i), t };
  for (let i = 0; i < r.machines.length; i++) { const m = r.machines[i]; if (!m.job && m.in) return { kind: 'load', i, n: doLoad(r, i, t), t }; }
  const i = r.pots.findIndex(p => ripe(r, p, t));
  return i >= 0 ? { kind: 'harvest', i, n: doHarvest(r, i, t), t } : { kind: 'idle', t };
}
export function hire(s, ri, now) {
  tick(s, now);
  const r = s.rooms[ri];
  if (!r || r.worker || !isOpen(r, now) || s.cash < hireCost(r)) return false;
  s.cash -= hireCost(r); r.worker = { lvl: 1, at: now + workMs(1), task: { kind: 'idle', t: now } };
  return true;
}
export function upgradeWorker(s, ri, now) {
  const r = s.rooms[ri], w = r?.worker, c = w && workerUpCost(r, w.lvl);
  if (!w || w.lvl >= MAX_LVL || s.cash < c) return false;
  s.cash -= c; w.lvl++; return true;
}
// Tap a station holding finished product: it moves to the next station, or the room's stash after the last.
// Load a station: everything in its input bin goes in and it starts running. Nothing starts by itself.
export function load(s, ri, i, now) {
  tick(s, now);
  const r = s.rooms[ri], m = r?.machines[i];
  if (!m || m.job || !m.in || !live(s, r, now)) return 0;
  return doLoad(r, i, now);
}
export function pass(s, ri, i, now) {
  tick(s, now);
  const r = s.rooms[ri], m = r?.machines[i];
  if (!m || !m.out || !live(s, r, now)) return 0;
  const n = doPass(r, i);
  tick(s, now);
  return n;
}

export function upgradePot(s, ri, i) {
  const r = s.rooms[ri], p = r?.pots[i], c = p && potUpCost(r, p.lvl);
  if (!p || p.lvl >= MAX_LVL || s.cash < c) return false;
  s.cash -= c; p.lvl++; return true;
}
export function upgradeStation(s, ri, i) {
  const r = s.rooms[ri], m = r?.machines[i], c = m && stationUpCost(r, m.lvl);
  if (!m || m.lvl >= MAX_LVL || s.cash < c) return false;
  s.cash -= c; m.lvl++; return true;
}
export function buyPot(s, ri, now) {
  const r = s.rooms[ri], c = r && newPotCost(r);
  if (!r || !isOpen(r, now) || r.pots.length >= drugOf(r.drug).slots || s.cash < c) return false;
  s.cash -= c; r.pots.push({ lvl: 1, at: now }); return true;
}

// ---- selling: text, agree, walk round, knock ----
export const reachable = (s) => CAST.filter(b => s.sold >= [0, 40, 150, 400][TIERS.indexOf(tierOf(b.tier))]);
export const ceiling = (b, drug) => Math.round(drugOf(drug).fair * tierOf(b.tier).budgetMul);
// Price options offered in the chat: fair, firm, and one past what they will pay.
export const askPrices = (b, drug) => { const f = drugOf(drug).fair, c = ceiling(b, drug); return [f, Math.round(f + (c - f) * 0.6), Math.round(c * 1.15)]; };

export function reply(s, chatId, price, now) {
  const c = s.chats.find(x => x.id === chatId);
  if (!c || c.state !== 'asking') return null;
  const b = CAST.find(x => x.id === c.buyer), f = drugOf(c.drug).fair, top = ceiling(b, c.drug);
  c.price = price;
  if (price > top) { c.state = 'refused'; return (c.mood = 'over'); }
  c.state = 'coming'; c.at = now + WALK_MS;
  const greed = (price - f) / (top - f);
  c.mood = greed > 0.55 ? 'greedy' : greed > 0.15 ? 'firm' : 'fair';
  if (c.mood === 'fair') count(s, 'fair');
  return c.mood;
}
export function decline(s, chatId) {
  const c = s.chats.find(x => x.id === chatId);
  if (c && c.state === 'asking') c.state = 'declined';
}
const roomFor = (s, drug) => s.rooms.find(r => r.drug === drug);
// running totals the goals read (goals.js); older saves start counting from zero
export const count = (s, k, n = 1) => { s.st ??= {}; s.st[k] = (s.st[k] ?? 0) + n; };

// Tap the back door: hand over the bags if that drug's stash covers it.
export function answerDoor(s, now) {
  tick(s, now);
  const d = s.door;
  if (!d) return null;
  if (isSealed(s, now)) return 'sealed';
  const r = roomFor(s, d.drug), dr = drugOf(d.drug);
  if (r.stash < d.qty) return 'short';
  r.stash -= d.qty; s.cash += d.qty * d.price; s.sold += d.qty;
  count(s, 'earned', d.qty * d.price); count(s, 'sold_' + d.drug, d.qty);
  s.heat = Math.min(100, s.heat + dr.heat * (d.qty * 0.6 + Math.max(0, d.price - dr.fair) / dr.fair * 24));
  const c = s.chats.find(x => x.id === d.chat); if (c) c.state = 'done';
  s.door = null;
  return 'sold';
}

// ---- heat: watched, then raided ----
// Pay the cops while they watch: always works, costs more every time.
export function payoff(s, now) {
  tick(s, now);
  const c = payoffCost(s);
  if (!s.watch || s.cash < c) return false;
  s.cash -= c; s.payoffs = (s.payoffs ?? 0) + 1; s.heat = Math.max(0, s.heat - 40); s.watch = 0;
  return true;
}
// Pay to break the seal early: $3 a second left.
export function reopen(s, now) {
  const c = reopenCost(s, now);
  if (!isSealed(s, now) || s.cash < c) return false;
  s.cash -= c; unseal(s, now); return true;
}
function unseal(s, now) { s.sealed = 0; for (const r of s.rooms) r.pots.forEach(p => { p.at = now; }); }
function raid(s, now) {
  let bags = 0, buds = 0;
  for (const r of s.rooms) {                                                       // stock seized
    bags += r.stash; r.stash = 0;
    buds += r.machines.reduce((n, m) => n + m.in + m.out + (m.job?.n ?? 0), 0);
    r.machines.forEach(m => { m.in = 0; m.out = 0; m.job = null; });
  }
  for (const c of s.chats) if (c.state === 'coming' || c.state === 'knocking') c.state = 'raided';
  s.door = null; s.watch = 0; s.heat = 20; s.sealed = now + SEAL_MS;            // gear sealed, not lost
  s.raids = (s.raids ?? 0) + 1; s.lastRaid = { at: now, bags, buds };
}

export function tick(s, now) {
  const dt = Math.max(0, now - s.t) / 60_000;
  s.heat = Math.max(0, s.heat - dt * (s.watch ? WATCH_COOL : COOL)); s.t = now;
  if (s.watch && s.heat < CLEAR_AT) s.watch = 0;                                 // laid low long enough
  else if (s.watch && now >= s.watch) raid(s, now);
  else if (!s.watch && !isSealed(s, now) && s.heat >= WATCH_AT) s.watch = now + WATCH_MS;
  if (s.sealed && now >= s.sealed) unseal(s, now);
  if (isSealed(s, now)) {                        // nothing grows, runs, sells or texts behind police tape
    for (const r of s.rooms) { r.pots.forEach(p => { p.at = now; }); if (r.worker) r.worker.at = now + workMs(r.worker.lvl); }
    s.nextText = Math.max(s.nextText, s.sealed + 3_000);
    return;
  }
  for (const r of s.rooms) {
    if (!isOpen(r, now)) { r.pots.forEach(p => { p.at = now; }); continue; }  // nothing grows in a wreck
    // stations: start a job from whatever is waiting, finish it when its time is up
    // the worker catches up chore by chore, so machines finish in between exactly as they would have
    const w = r.worker; let steps = 0;
    while (w && w.at <= now && steps++ < 720) { finish(r, w.at); w.task = chore(r, w.at); w.at += workMs(w.lvl); }
    if (w && w.at <= now) w.at = now + workMs(w.lvl);   // shortcut: catch-up stops after 720 chores (an hour), the rest of a long absence is lost
    finish(r, now);
  }
  // door: everyone who has walked round joins the line in the order they arrived; each waits DOOR_WAIT_MS, then leaves.
  // s.door is always the front of the line, the one person you can serve.
  for (const c of s.chats) {
    if (c.state === 'coming' && now >= c.at) { c.state = 'knocking'; c.until = c.at + DOOR_WAIT_MS; }
    if (c.state === 'knocking') { c.until ??= now + DOOR_WAIT_MS; if (now > c.until) c.state = 'left'; }   // ??=: saves from before the line
  }
  const front = queue(s)[0];
  s.door = front ? { chat: front.id, buyer: front.buyer, drug: front.drug, qty: front.qty, price: front.price, until: front.until } : null;
  // a new text when the phone is quiet enough, for a drug from an open room; nobody texts before there is anything to sell
  const stocked = s.sold > 0 || s.rooms.some(r => r.stash > 0);
  const open = s.chats.filter(c => c.state === 'asking' || c.state === 'coming' || c.state === 'knocking').length;
  if (stocked && now >= s.nextText && open < MAX_OPEN) {
    // never two open conversations with the same person
    const busy = new Set(s.chats.filter(c => ['asking', 'coming', 'knocking'].includes(c.state)).map(c => c.buyer));
    const pool = reachable(s).filter(b => !busy.has(b.id)), b = pool[Math.floor(rnd(s) * pool.length)];
    if (!b) { s.nextText = now + 4_000; return; }
    const drugs = s.rooms.filter(r => isOpen(r, now)).map(r => r.drug), drug = drugs[Math.floor(rnd(s) * drugs.length)];
    const band = tierOf(b.tier).band, qty = band[0] + Math.floor(rnd(s) * (band[1] - band[0] + 1));
    s.chats.push({ id: (s.chats.at(-1)?.id ?? 0) + 1, buyer: b.id, drug, qty, state: 'asking', sent: now });
    if (s.chats.length > 30) s.chats.splice(0, s.chats.length - 30);
    s.nextText = now + TEXT_GAP_MS + Math.floor(rnd(s) * 8_000);
  }
}
