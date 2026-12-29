// High Rise — rules. Pure: no DOM, no clock reads, no Math.random. `now` is passed in; the seed
// lives in state so any session replays from a saved blob.
//
// A floor is a SIX-STATION LINE, not one plant. A batch walks grow -> dry -> trim -> cure -> weigh
// -> pack, and each station asks for attention while it holds one. Because a batch frees the grow
// station long before it is finished, several batches are in the line at once and several stations
// can want you at the same time — which is the point. Playtest note, 2026-12-25: with one station
// there was nothing to do between asks.

export const NEED_WINDOW_MS = 8_000;  // the longest an ask ever stays answerable
export const MAX_Q = 3;               // quality at a perfect hands-on run
export const BASE_Q = 1;              // quality if nobody ever turns up
export const MIN_Q = 0.5;             // floor, so fussing hurts but never zeroes a batch
export const WASTE_PENALTY = 0.08;    // quality lost per tend with nothing to tend
export const WORKER_CREDIT = 0;       // a worker holds you AT base, never above it. See MISS_PENALTY
export const MISS_PENALTY = BASE_Q - MIN_Q;  // quality lost when EVERY ask goes unanswered
export const WORKER_DELAY_MS = 2_600; // a worker has to walk over, so you can always beat them
export const UNIT_PRICE = 40;
export const BASE_YIELD = 10;
export const YIELD_PER_LEVEL = 4;
export const MAX_LEVEL = 5;
export const FLOOR_PRICE = [0, 16_000, 26_000, 42_000, 68_000];  // ~1.6x a step, per design section 9
export const MAX_FLOORS = 5;
export const WORKER_PRICE = 30_000;

// share sums to 1: a batch's whole journey takes the strain's time, as it did when grow was all of it.
export const STATIONS = [
  { id: 'grow',  name: 'Grow',  verb: 'Water', share: 0.34 },
  { id: 'dry',   name: 'Dry',   verb: 'Turn',  share: 0.18 },
  { id: 'trim',  name: 'Trim',  verb: 'Trim',  share: 0.13 },
  { id: 'cure',  name: 'Cure',  verb: 'Burp',  share: 0.13 },
  { id: 'weigh', name: 'Weigh', verb: 'Check', share: 0.10 },
  { id: 'pack',  name: 'Pack',  verb: 'Seal',  share: 0.12 },
];
export const LAST = STATIONS.length - 1;

export const STRAINS = [
  { id: 'ditch',  name: 'Ditchweed',   growMs: 60_000,  needs: 4,  priceMul: 0.6, cost: 0 },
  { id: 'house',  name: 'House Green', growMs: 110_000, needs: 6,  priceMul: 1.0, cost: 0 },
  { id: 'violet', name: 'Violet Hour', growMs: 170_000, needs: 9,  priceMul: 1.9, cost: 110_000 },
  { id: 'sunday', name: 'Long Sunday', growMs: 260_000, needs: 12, priceMul: 3.2, cost: 375_000 },
];
export const strainById = (id) => STRAINS.find(s => s.id === id) ?? STRAINS[1];

// Asks are dealt round-robin from the first station, so a cheap strain skips the fussy late ones
// and a slow one asks twice at the stations that matter most.
export const asksAt = (needs, i) => Math.floor(needs / STATIONS.length) + (i < needs % STATIONS.length ? 1 : 0);
export const stationMs = (strain, i) => strainById(strain).growMs * STATIONS[i].share;

export const levelYield = (level) => BASE_YIELD + (level - 1) * YIELD_PER_LEVEL;
export const upgradeCost = (level) => level >= MAX_LEVEL ? null : Math.round(16_000 * Math.pow(2.0, level - 1));
export const floorCost = (owned) => owned >= MAX_FLOORS ? null : FLOOR_PRICE[owned];

const newFloor = (id) => ({ id, strain: 'house', level: 1, slots: STATIONS.map(() => null), worker: false });

export const newState = (now, seed = (now ^ 0x9e3779b9) >>> 0) => ({
  // cash is CLEAN money: it buys floors, gear and strains. Every deal pays `dirty`, which you
  // either wash into cash (slowly, for a cut) or burn on the police (section 8b).
  cash: 0, dirty: 0, washer: 0, washing: true, washAt: now, washed: 0, stock: {}, heat: 0, heatAt: now, rep: 0, watchedUntil: 0, trust: {}, nextDeal: {}, deals: 0,
  delegated: {}, clarity: 0, runs: [], badRuns: 0, calledOff: 0,
  floors: [newFloor(0)], unlocked: ['ditch', 'house'],
  batches: 0, served: 0, missed: 0, wasted: 0, workerServed: 0,
  rs: seed >>> 0, t: now, v: 3,
});

export function rnd(s) { // mulberry32; state kept in s.rs so a bug report replays exactly
  s.rs = (s.rs + 0x6D2B79F5) >>> 0; let t = s.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const getFloor = (s, id) => s.floors.find(f => f.id === id) ?? null;
export const batchAt = (f, i) => (f && f.slots[i]) || null;

// Quality over the batch's whole journey. Three terms, and together they are the core-loop rule
// "a worker holds base, your own hands beat it, an empty floor falls below it":
//   CREDIT  — your own hands are worth 1 per ask. A worker is worth 0: it answers the ask, which
//             is what stops the loss below, but it never earns the bonus.
//   MISSED  — an ask nobody answered costs quality. All of them missed lands exactly on MIN_Q.
//   WASTED  — tending a station that wanted nothing.
// So: perfect play 3.00, a worker 1.00 (= BASE_Q), nobody at all 0.50. Active is worth 3x idle,
// which is what section 9 of the design doc asks for and what the sim measures.
export const quality = (b) => !b ? BASE_Q : Math.min(MAX_Q, Math.max(MIN_Q,
  BASE_Q + (b.credit / b.asks) * (MAX_Q - BASE_Q)
         - (b.missed / b.asks) * MISS_PENALTY
         - b.wasted * WASTE_PENALTY));

export const value = (b, level) => !b ? 0 :
  Math.round(UNIT_PRICE * levelYield(level) * quality(b) * strainById(b.strain).priceMul);
export const absentValue = (strainId, level) =>
  Math.round(UNIT_PRICE * levelYield(level) * BASE_Q * strainById(strainId).priceMul);

// How long one ask stays answerable at a station. A flat 8s does not fit inside the short late
// stations, where it would run past the batch's departure and be dropped without ever resolving,
// so the window shrinks to fit. 0.40 also keeps two asks at one station from overlapping.
export const windowFor = (dur, n) => Math.min(NEED_WINDOW_MS, 0.40 * dur / n);

// Give a batch the asks for the station it has just entered, spread inside that station's time.
function enter(s, b, i, now) {
  b.at = i; b.enteredAt = now; b.dur = stationMs(b.strain, i); b.needs = [];
  const n = asksAt(strainById(b.strain).needs, i);
  if (!n) return;
  const win = windowFor(b.dur, n), slot = (b.dur - win) / n;  // leave room for the last window
  for (let k = 0; k < n; k++) {
    const jitter = 0.05 + rnd(s) * 0.4;
    b.needs.push({ at: now + (k + jitter) * slot, win, served: false, missed: false, by: null });
  }
}

export function plant(s, floorId, now) {
  const f = getFloor(s, floorId);
  if (!f || f.slots[0] || offline(f, now)) return null;
  const b = { strain: f.strain, asks: strainById(f.strain).needs, credit: 0, served: 0, missed: 0, wasted: 0,
    at: 0, enteredAt: now, dur: 0, needs: [] };
  enter(s, b, 0, now);
  f.slots[0] = b;
  return b;
}

export const needOpen = (b, now) => b
  ? b.needs.find(n => !n.served && !n.missed && now >= n.at && (now <= n.at + n.win || n.claim)) ?? null
  : null;
// An ask someone has set off to answer (section 37). It no longer runs out, and the batch waits
// at that station, because the work happens when they ARRIVE, not when you tap.
export const claimed = (b) => !!b && b.needs.some(n => n.claim && !n.served && !n.missed);
// Answered asks only count once someone is standing at the station. While the page is open the
// workers are real people walking the floor (main.js), so the rules must not answer for them;
// an absence or the sim still uses the abstract worker below.
let LIVE = false;
export const setLive = (v) => { LIVE = !!v; };
export const doneAt = (b) => b ? b.enteredAt + b.dur : 0;
export const stationDone = (b, now) => !!b && now >= doneAt(b);
export const isReady = (f, now) => stationDone(batchAt(f, LAST), now);
export const stationProgress = (b, now) => !b ? 0 : Math.min(1, Math.max(0, (now - b.enteredAt) / b.dur));
// How far through the whole line, for a progress bar that means something.
export const journey = (b, now) => !b ? 0 :
  STATIONS.slice(0, b.at).reduce((a, st) => a + st.share, 0) + STATIONS[b.at].share * stationProgress(b, now);

// Close out expired asks, let workers answer the ones they reach, and move finished batches along.
// Idempotent, so the render loop can call it every frame.
export const sealed = (f, now) => !!f && now < (f.sealedUntil ?? 0);
export const sealLeft = (f, now) => Math.max(0, (f.sealedUntil ?? 0) - now);
// A floor given over to laundering grows nothing, exactly like a sealed one, until a front
// business takes the washing off-site and hands it back. Its line is frozen, never emptied.
export const offline = (f, now) => sealed(f, now) || !!f?.laundry;

export function tick(s, now) {
  s.t = now;                       // the clock catchUp() resumes from after the tab was shut
  for (const f of s.floors) {
    // A sealed floor is frozen, not emptied: its asks do not run out while nobody can reach them,
    // and its line does not advance. You lose the time, which is the whole punishment.
    if (offline(f, now)) { for (const b of f.slots) if (b) for (const n of b.needs) if (!n.served && !n.missed) n.at = now;
      continue; }
    for (const b of f.slots) {
      if (!b) continue;
      for (const n of b.needs) {
        if (n.served || n.missed) continue;
        // A worker on duty catches every ask they are paid to catch, including while the tab was shut.
        if (n.claim) continue;                      // someone is on the way; it waits for them
        if (!LIVE && f.worker && now >= n.at + WORKER_DELAY_MS) {
          n.served = true; n.by = 'worker'; b.credit += WORKER_CREDIT; b.served++; s.workerServed++;
        } else if (now > n.at + n.win) { n.missed = true; b.missed++; s.missed++; }
      }
    }
    // Walk the line backwards so a station empties before the one behind it tries to fill it.
    // One hop per call, which is right for a render loop and wrong for a reopened tab — catchUp()
    // below is what replays an absence properly.
    for (let i = LAST - 1; i >= 0; i--) {
      const b = f.slots[i];
      if (b && !f.slots[i + 1] && stationDone(b, now) && !claimed(b)) { f.slots[i + 1] = b; f.slots[i] = null; enter(s, b, i + 1, now); }
    }
  }
  return s;
}

// Tend one station by hand. 'served' | 'wasted' | null (nothing in that slot).
// ---------------------------------------------------------------- coming back after a while
// Replaying an absence by stepping the real rules forward, rather than paying out a separate
// offline formula that could drift from them.
//
// It does not need to replay the whole absence. A floor stops dead once a FINISHED batch sits at
// Pack, because nothing may move into an occupied slot and only collect() empties Pack; the
// batches behind it then march up and jam against it. So after one full drain the line is frozen
// and every later minute is identical. DRAIN_MS bounds reaching that state: two of the longest
// journey in the game, which leaves a whole journey of slack over the worst real case.
//
// That is the entire offline cap, and it falls out of the rules rather than being a timer bolted
// on: one collectable batch per floor per absence, however long you were gone.
export const CATCHUP_STEP = 1_000;
export const DRAIN_MS = 2 * Math.max(...STRAINS.map(x => x.growMs));

// A hard stop, so no absence can ever spin forever: ~55 hours of game time at CATCHUP_STEP.
export const CATCHUP_MAX_STEPS = 200_000;

// `hooks` is how market.js runs during an absence without game.js importing it — that would be a
// cycle, and the production rules have no business knowing about buyers.
//   hooks.step(s, t)   — run every step (heat decay, courier runs)
//   hooks.active(s, t) — true while something can STILL happen after the line has drained. Couriers
//                        keep selling stock long after Pack jams, so the drain bound alone would
//                        cut an absence short and quietly rob a delegated player.
export function catchUp(s, now, hooks = {}) {
  // Nobody is still walking to a station from a session that has ended: an orphaned claim would
  // hold its ask open and its batch in place for ever.
  for (const f of s.floors) for (const b of f.slots) if (b) for (const n of b.needs) n.claim = null;
  const from = Math.min(s.t ?? now, now);          // a clock that went backwards must not loop
  const drained = from + DRAIN_MS;
  let t = from, steps = 0;
  while (t < now && steps < CATCHUP_MAX_STEPS) {
    if (t >= drained && !hooks.active?.(s, t)) break;
    tick(s, t); hooks.step?.(s, t);
    t += CATCHUP_STEP; steps++;
  }
  tick(s, now); hooks.step?.(s, now);              // close out the stragglers on the real clock
  return s;
}

// ---------------------------------------------------------------- stock
// Units of a strain, with their quality carried as a running total so a mixed pile averages out
// honestly instead of taking the last batch's number.
export function addStock(s, strainId, units, q) {
  const k = (s.stock[strainId] ??= { units: 0, qsum: 0 });
  k.units += units; k.qsum += q * units; return k;
}
export const stockOf = (s, strainId) => s.stock[strainId] ?? { units: 0, qsum: 0 };
export const stockQuality = (s, strainId) => {
  const k = stockOf(s, strainId); return k.units ? k.qsum / k.units : BASE_Q; };
export const stockUnits = (s, strainId) => stockOf(s, strainId).units;
export const totalUnits = (s) => Object.values(s.stock).reduce((a, k) => a + k.units, 0);
export function takeStock(s, strainId, units) {
  const k = stockOf(s, strainId);
  if (k.units < units) return null;
  const q = k.units ? k.qsum / k.units : BASE_Q;
  k.qsum -= q * units; k.units -= units;
  if (k.units <= 0) { k.units = 0; k.qsum = 0; }
  return { units, quality: q };
}

export function tend(s, floorId, i, now) {
  tick(s, now);
  const f = getFloor(s, floorId);
  if (offline(f, now)) return null;
  const b = batchAt(f, i);
  if (!b) return null;
  const n = needOpen(b, now);
  if (n) { n.served = true; n.by = 'you'; n.claim = null; b.credit += 1; b.served++; s.served++; return 'served'; }
  b.wasted++; s.wasted++; return 'wasted';
}

// The index of a station on this floor that is asking right now, or -1.
export function asking(f, now) {
  for (let i = 0; i < STATIONS.length; i++) if (needOpen(batchAt(f, i), now)) return i;
  return -1;
}

// Set off to answer the ask at station i. 'you' can take an ask a worker is walking to; a worker
// never takes yours. Returns true if there was an open ask to claim.
export function claim(s, floorId, i, by, now) {
  tick(s, now);
  const f = getFloor(s, floorId); if (!f || offline(f, now)) return false;
  const n = needOpen(batchAt(f, i), now);
  if (!n || (n.claim === 'you' && by === 'worker')) return false;
  n.claim = by; return true;
}
// Someone has arrived at station i and done the work. A worker answers its own claim at worker
// credit; you answer yours (or one you took over) at full credit, through tend().
export function arrive(s, floorId, i, by, now) {
  const f = getFloor(s, floorId), b = batchAt(f, i);
  const n = b && b.needs.find(x => x.claim === by && !x.served && !x.missed);
  if (!n) return null;
  if (by === 'you') return tend(s, floorId, i, now);
  n.served = true; n.by = 'worker'; n.claim = null; b.credit += WORKER_CREDIT; b.served++; s.workerServed++;
  return 'served';
}

export function collect(s, floorId, now) {
  tick(s, now);
  const f = getFloor(s, floorId);
  if (offline(f, now) || !isReady(f, now)) return null;
  const b = f.slots[LAST], paid = value(b, f.level), q = quality(b);
  // A batch makes STOCK, not money. Money comes from the Deal step, which is the only place heat
  // is made — see market.js. `paid` is what this stock is worth at base, kept for the UI and tests.
  addStock(s, b.strain, levelYield(f.level), q);
  s.batches++; f.slots[LAST] = null;
  return { paid, units: levelYield(f.level), quality: q, served: b.served, missed: b.missed, wasted: b.wasted,
    absent: absentValue(b.strain, f.level), strain: strainById(b.strain).name };
}

// --- spending: each refuses rather than going negative, and returns true only if it happened ----

export const hasBatch = (f) => f.slots.some(Boolean);

export function setStrain(s, floorId, strainId) {
  const f = getFloor(s, floorId), st = STRAINS.find(x => x.id === strainId);
  // Changing strain mid-line would retag batches already in it, so the line must be clear.
  if (!f || !st || hasBatch(f) || !s.unlocked.includes(strainId)) return false;
  f.strain = strainId; return true;
}

export function unlockStrain(s, strainId) {
  const st = STRAINS.find(x => x.id === strainId);
  if (!st || s.unlocked.includes(strainId) || s.cash < st.cost) return false;
  s.cash -= st.cost; s.unlocked.push(strainId); return true;
}

export function upgrade(s, floorId) {
  const f = getFloor(s, floorId); if (!f) return false;
  const cost = upgradeCost(f.level);
  if (cost === null || s.cash < cost) return false;
  s.cash -= cost; f.level++; return true;
}

export function hire(s, floorId) {
  const f = getFloor(s, floorId);
  if (!f || f.worker || s.cash < WORKER_PRICE) return false;
  s.cash -= WORKER_PRICE; f.worker = true; return true;
}

export function buyFloor(s) {
  const cost = floorCost(s.floors.length);
  if (cost === null || s.cash < cost) return false;
  s.cash -= cost; s.floors.push(newFloor(s.floors.length)); return true;
}
