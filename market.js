// market.js — the Deal step. Buyers, the haggle, reputation and heat.
//
// Two rules govern everything here, both decided in the interviews:
//   * QUALITY SETS PRICE, REPUTATION SETS ACCESS. Good product with no record earns well from basic
//     buyers; a trusted dealer with weak product gets in the room and is paid badly.
//   * NOTHING IS A DICE ROLL. What a buyer wants on a given day varies; whether they accept what you
//     ask NEVER does. Every refusal is readable off a number the player can see before committing.
//
// Heat is made ONLY here. Growing is numbers; selling is people, and people talk.
import { UNIT_PRICE, BASE_Q, strainById, rnd, stockUnits, stockQuality, takeStock,
  totalUnits, sealed, sealLeft, levelYield, STATIONS, getFloor } from './game.js?v=1798549142';

// ---------------------------------------------------------------- buyer tiers
// Reputation admits you to a tier. Higher tiers pay more, move more, and are far louder.
export const TIERS = [
  // budgetMul is ALWAYS > 1: a buyer with no headroom over fair price is a buyer you cannot haggle
  // with, which would leave the core interaction empty on the very first deal.
  { id: 'basic', name: 'Basic',        rep: 0,   budgetMul: 1.15, band: [2, 8],   heat: 1.0, patience: 2 },
  { id: 'mid',   name: 'Mid',          rep: 20,  budgetMul: 1.45, band: [6, 18],  heat: 1.7, patience: 1 },
  { id: 'high',  name: 'High',         rep: 75,  budgetMul: 1.90, band: [14, 34], heat: 2.6, patience: 1 },
  { id: 'top',   name: 'Top quality',  rep: 220, budgetMul: 2.50, band: [28, 60], heat: 3.6, patience: 0 },
];
export const tierOf = (id) => TIERS.find(t => t.id === id) ?? TIERS[0];

// One buyer is WRITTEN (decision 14: one named buyer at launch). The other three hold their tier open
// so reputation has somewhere to go; they are content stubs, not finished characters.
// The cast. Invented people written to feel real, in ONE register the whole way up: comic warmth,
// broad types written with affection, never contempt (section 6b). A top-tier buyer is not grim —
// she is funny in a way that makes you nervous, which is the risk gradient said in a voice instead
// of a tooltip.
//
// `says` is the mechanic, not decoration. The design asks the buyer's REACTION to be the heat
// warning, read off a face rather than a meter. The faces are not rendered yet, so the words carry
// it: every key below is a state the quote already computes, so a player learns where a buyer's
// limit is by being told off, long before they learn to read the numbers.
export const BUYERS = [
  { id: 'marcus', tier: 'basic', name: 'Marcus "Two-Bags" Okonkwo', written: true,
    who: 'Buys for his own house parties and genuinely believes he is a wholesaler.',
    line: 'Listen. Listen. What if — hear me out — what if I took two bags.',
    says: {
      fair:   'Yeah, no, that is the number. That is the number I had in my head as well.',
      firm:   'That is a bit more than last time. I am not saying no. I am saying I noticed.',
      greedy: 'Mate. MATE. I have a spreadsheet. It is not a good spreadsheet, but I have one.',
      over:   'No. No, see, now you have made it weird, and we were having such a nice time.',
      push:   'I did not ask for this, but I am a versatile guy. People say that about me.',
      nopush: 'I would not know what to do with that. I would look stupid. I would look SO stupid.',
    } },

  { id: 'priya', tier: 'mid', name: 'Priya "Headcount" Raghunathan', written: true,
    who: 'Runs a catering crew and buys by the headcount. Treats it as a staff benefit and ' +
         'haggles like the procurement officer she very nearly became.',
    line: '{N} on tonight, so I need {n}. Do not round that down and call it a favour.',
    says: {
      fair:   'Good. That is the number we agreed, and I have written it down, so it is now a policy.',
      firm:   'I can sign that off. I will not enjoy signing it off. But I can sign it off.',
      greedy: 'You have seen what I pay people and you have decided to come at me with THAT?',
      over:   'No. I have a budget, I showed you the budget, and you have gone straight past it.',
      push:   'Not what I ordered. The staff will adapt. The staff always adapt, that is their job.',
      nopush: 'Absolutely not. I am responsible for these people. Loosely. But I am responsible.',
    } },

  { id: 'desmond', tier: 'high', name: 'Desmond "Margins" Boateng', written: true,
    who: 'A reseller who has read one business book and will not stop quoting it. Every deal is ' +
         'a case study, and he is always the hero of it.',
    line: 'So I am looking for volume, and volume, as the book says, is just patience with a number on it.',
    says: {
      fair:   'Fair is fine. Fair is sustainable. Chapter six is entirely about sustainable.',
      firm:   'You are squeezing me. Good. I respect the squeeze. I am still going to remember it.',
      greedy: 'That is not a price, that is a position. And positions, my friend, can be exited.',
      over:   'No. I know what this costs, I know what you paid, and I know what you think I am.',
      push:   'Not my order, but I can move it. I can move anything. That is the whole brand.',
      nopush: 'I do not touch what I cannot explain to my people. Chapter nine. Look it up.',
    } },

  { id: 'val', tier: 'top', name: 'Valerie "Auntie Val" Nkemelu', written: true,
    who: 'Supplies a members\' club that does not advertise. Enormously warm, entirely unforgiving ' +
         'about quality, and never once raises her voice.',
    line: 'Sit down, sweetheart. Let me look at you. Now — show me what you have brought Auntie.',
    says: {
      fair:   'Lovely. See how easy that was? You and I are going to get on beautifully.',
      firm:   'Cheeky. I like cheeky. Cheeky is how my first husband started, mind you.',
      greedy: 'Oh, darling. You have got greedy in front of me. Everybody does it once.',
      over:   'No, my love. Go home, have a think, and come back when you remember who I am.',
      push:   'This is not what I asked for. I will take it. We will discuss it another time.',
      nopush: 'I did not ask for that, and I would very much like you to never offer it again.',
    } },
];

// Which line a buyer says RIGHT NOW, from the quote the deal screen already has. A shortfall in
// your own stock is not their business, so they say nothing about it.
// A greeting may name what they asked for today: {n} is the ask in words, {N} the same capitalised.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export function greeting(buyerId, qty) {
  const n = WORDS[qty] ?? String(qty), line = buyerOf(buyerId)?.line ?? '';
  return line.replaceAll('{n}', n).replaceAll('{N}', n[0].toUpperCase() + n.slice(1));
}

export function mood(q) {
  if (!q.ok) return q.why === 'push' ? 'nopush' : q.why === 'price' ? 'over' : null;
  if (q.pushed) return 'push';
  return q.greed > 0.55 ? 'greedy' : q.greed > 0.15 ? 'firm' : 'fair';
}
export function reaction(buyerId, q) {
  const b = buyerOf(buyerId), m = mood(q);
  return (b?.says && m) ? b.says[m] : null;
}
export const buyerOf = (id) => BUYERS.find(b => b.id === id) ?? null;
export const reachable = (s) => BUYERS.filter(b => s.rep >= tierOf(b.tier).rep);

// ---------------------------------------------------------------- trust, and what it buys
// Trust is PERMISSION TO PUSH, never a discount: it lifts a buyer's ceiling and softens a push.
export const TRUST_MIN = -3, TRUST_MAX = 5, TRUST_PER_POINT = 0.04;
export const trustOf = (s, buyerId) => s.trust[buyerId] ?? 0;
const bumpTrust = (s, buyerId, d) =>
  s.trust[buyerId] = Math.max(TRUST_MIN, Math.min(TRUST_MAX, trustOf(s, buyerId) + d));

// ---------------------------------------------------------------- heat
export const HEAT_MAX = 100, WATCH_AT = 70, WATCH_MS = 90_000;
// Going quiet is the decided counter-move to a warning, so it has to be able to WORK — but it must
// not be a free pass either, or the payoff has no reason to exist. At 10 a window of silence sheds
// 15 of the 30-point gap: stop when they start watching and you are fine, let the meter run all the
// way up first and only money gets you out. (The old 3.2 shed 4.8, so quiet could never save you;
// 20 shed the whole gap, so nothing could ever reach you.)
export const HEAT_DECAY_PER_MIN = 10;      // a quiet line cools; going dark is a real move
export const HEAT_PER_DEAL = 6.0;
// What a squeeze costs, per unit of markup over the fair price. Greed is priced on the MONEY you
// took them for, not on how close to their limit you got: squeezing a basic buyer with 15% headroom
// earns a tenth of what squeezing a top buyer with 150% headroom earns, so it must cost about a
// tenth as much. Pricing it on the fraction of the ceiling charged both the same, which made the
// whole top half of the haggle a trap.
export const GREED_HEAT = 7.0;
export const PUSH_TOLERANCE = 0.80;
// A buyer is not an infinite tap: they come back every so often. Without this, selling is limited
// only by how fast you can tap, and the volume bands below mean nothing.
//
// This is also what makes the tier ladder a THROUGHPUT ladder, not just a price one. A basic buyer
// takes at most 8 units a visit, which keeps pace with one level-1 floor and nothing more; five
// mature floors make ~3.5 units a second, which only the top band can absorb. So reputation is how
// you earn the right to sell what you can already make.
//
// shortcut: one cadence for every tier, picked so a basic buyer matches a starting floor. Tier-by-
// tier cadence is a tuning job for the sim once raids give heat consequences.
export const DEAL_COOLDOWN_MS = 30_000;
export const nextDealAt = (s, buyerId) => s.nextDeal?.[buyerId] ?? 0;
export const canDeal = (s, buyerId, now) => now >= nextDealAt(s, buyerId);         // they want what they asked for; a push gets a tighter budget

export const watched = (s, now) => now < (s.watchedUntil ?? 0);
// Decay runs off the same clock as everything else, so catchUp() cools heat over an absence too.
export function heatTick(s, now) {
  const last = s.heatAt ?? now;
  if (now > last) s.heat = Math.max(0, s.heat - HEAT_DECAY_PER_MIN * (now - last) / 60_000);
  s.heatAt = now;
  // The watched window has ONE owner: policeTick. It used to be opened here too, and the result
  // was that it renewed itself every time it expired, so a raid could never actually land.
  return s;
}

// ---------------------------------------------------------------- what a buyer wants today
export function offer(s, buyerId, now = 0) {
  const b = buyerOf(buyerId); if (!b) return null;
  if (!canDeal(s, buyerId, now)) return null;
  const t = tierOf(b.tier);
  // They ask for what you have (section 36): an ask for a strain you hold none of starved couriers,
  // who skip what they can't fill. With nothing in stock at all, any unlocked strain will do.
  const stocked = s.unlocked.filter(id => stockUnits(s, id) > 0);
  const pool = stocked.length ? stocked : s.unlocked;
  const strain = pool[Math.floor(rnd(s) * pool.length)] ?? pool[0];
  const qty = t.band[0] + Math.floor(rnd(s) * (t.band[1] - t.band[0] + 1));
  return { buyer: buyerId, strain, qty, tier: b.tier };
}

// The fair price per unit: what the goods are worth. QUALITY is the only thing that moves it.
export const fairUnit = (s, strainId) =>
  UNIT_PRICE * strainById(strainId).priceMul * stockQuality(s, strainId);

// The visible budget: the most this buyer will pay per unit. The player sees this BEFORE countering,
// which is the whole mechanic — a refusal is never a surprise.
export function ceilingUnit(s, o, strainId = o.strain) {
  const t = tierOf(o.tier);
  const push = strainId === o.strain ? 1 : PUSH_TOLERANCE;
  return fairUnit(s, strainId) * t.budgetMul * (1 + trustOf(s, o.buyer) * TRUST_PER_POINT) * push;
}

// Volume heat starts past this share of the top of a buyer's band. quietQty is the most you can
// sell them and add no volume heat.
export const QUIET_SHARE = 0.6;
// Greed heat starts past this share of a buyer's headroom over fair (section 35). Below it a
// counter is free, so someone standing there can haggle every deal without the meter climbing.
export const QUIET_GREED = 0.15;
export const quietUnit = (fair, ceil) => fair + Math.max(0, ceil - fair) * QUIET_GREED;
export const quietQty = (o) => Math.floor(tierOf(o.tier).band[1] * QUIET_SHARE);

// What a proposed deal would do, with nothing committed. `price` is per unit.
export function quote(s, o, { price, strain = o.strain, qty = o.qty } = {}) {
  const t = tierOf(o.tier);
  const have = stockUnits(s, strain);
  const ceil = ceilingUnit(s, o, strain), fair = fairUnit(s, strain);
  const ask = price ?? fair;
  const pushed = strain !== o.strain;
  const outOfBand = qty < t.band[0] || qty > t.band[1];

  // You choose how much of their order to fill (section 34): never more than they asked for, never
  // under the bottom of their band. Inside that, volume heat follows YOUR choice, not the roll.
  if (!Number.isInteger(qty) || qty > o.qty || qty < t.band[0]) return { ok: false, why: 'qty', ceil, fair, min: t.band[0], max: o.qty };
  if (have < qty) return { ok: false, why: 'stock', need: qty - have, ceil, fair };
  if (ask > ceil + 1e-9) return { ok: false, why: pushed ? 'push' : 'price', ceil, fair, ask };

  // Heat measures HOW you sell, never THAT you sell. A fair price for an ordinary order is free,
  // because the game offers ~11,500 deals a day: charge anything flat and the meter is pinned at
  // maximum by simply playing, which made every raid unearned and going quiet pointless.
  //   - greed costs by the MARKUP you charged over fair, so heat per extra pound is the same at
  //     every tier and a squeeze is worth it exactly where the headroom is worth having
  //   - volume only counts past the comfortable middle of their band: a big order is loud
  //   - selling outside the band at all is the loudest thing you can do
  //
  // The tier's own loudness multiplies volume and out-of-band, which are about WHO you are dealing
  // with, but NOT the markup: a top buyer already has ten times the headroom, so multiplying that
  // by their loudness too would charge them fifty times the heat for ten times the money.
  const greed = ceil > fair ? Math.max(0, (ask - fair) / (ceil - fair)) : 0;
  // Markup past the quiet price: the first QUIET_GREED of their headroom is a fair haggle and free.
  const markup = fair > 0 ? Math.max(0, (ask - quietUnit(fair, ceil)) / fair) : 0;
  const volume = Math.max(0, qty / t.band[1] - QUIET_SHARE);
  const heat = GREED_HEAT * markup
    + HEAT_PER_DEAL * t.heat * (1.2 * volume + (outOfBand ? 1.2 : 0));
  return { ok: true, cash: Math.round(ask * qty), heat: +heat.toFixed(2), greed: +greed.toFixed(2),
    qty, strain, ask, ceil, fair, pushed, outOfBand };
}

// Commit. A refused deal still costs you: a push they turn down spends a notch of trust.
export function sell(s, o, opts, now) {
  const q = quote(s, o, opts);
  if (!q.ok) {
    if (q.why === 'push') bumpTrust(s, o.buyer, -1);
    return q;
  }
  heatTick(s, now);
  const got = takeStock(s, q.strain, q.qty);
  if (!got) return { ok: false, why: 'stock' };
  s.dirty = (s.dirty ?? 0) + q.cash;                  // street money: wash it or burn it
  s.heat = Math.min(HEAT_MAX, s.heat + q.heat);
  // Reputation is a record of DEALS HONOURED, not of units shifted: counting units put a day of
  // play at ~163,000 against a top tier of 600, which made the whole ladder meaningless. One deal
  // is one point, halved if you squeezed them for everything they had.
  s.rep += q.greed > 0.9 ? 0.5 : 1;
  s.deals++;
  (s.nextDeal ??= {})[o.buyer] = now + DEAL_COOLDOWN_MS;
  bumpTrust(s, o.buyer, 1);
  return q;
}

// --------------------------------------------------------------------- couriers
// Couriers ARE the automation (decision 8). They are not bought with cash: you earn the right to
// delegate a buyer by dealing with them, and handing them over COSTS you the haggle on them — a
// courier takes the fair price and never counters. That is the price of not being there.
//
// The whole system turns on one idea from decision 4: YOU START BLIND AND BUY CLARITY. Every run's
// outcome is fixed the moment it is created. What you purchase is not luck, it is EYESIGHT — how
// honestly the run's tell reports what is already true. So the decision to let a run through is
// skill once you have paid for the information, and a coin-flip before. Nothing is rolled at the
// moment you choose, which is the rule the whole game is built on.

export const DELEGATE_TRUST = 3;          // the same notch that buys the right to push
export const RUN_WINDOW_MS = 12_000;      // how long a run waits for you before it goes ahead
export const BAD_RUN_ODDS = 0.22;         // how often a delegated run goes to the wrong person
export const BAD_RUN_HEAT = 14;           // what that costs you, on top of the deal's own heat

// Clarity is bought once and helps every courier. Each step buys a sharper pair of eyes.
export const CLARITY = [
  { id: 0, name: 'Blind',        cost: 0,       clarity: 0.00, says: 'You hear how it went afterwards, if at all.' },
  { id: 1, name: 'A vetter',     cost: 120_000, clarity: 0.55, says: 'Someone asks around about a buyer before your man goes.' },
  { id: 2, name: 'A lookout',    cost: 480_000, clarity: 0.90, says: 'Someone watches the meet and calls it in while it happens.' },
];
export const clarityOf = (s) => CLARITY[Math.min(s.clarity ?? 0, CLARITY.length - 1)];
export const nextClarity = (s) => CLARITY[(s.clarity ?? 0) + 1] ?? null;
export function buyClarity(s) {
  const step = nextClarity(s);
  if (!step || s.cash < step.cost) return false;
  s.cash -= step.cost; s.clarity = step.id;
  return true;
}

export const canDelegate = (s, buyerId) => trustOf(s, buyerId) >= DELEGATE_TRUST;
export const isDelegated = (s, buyerId) => !!(s.delegated ?? {})[buyerId];
export function delegate(s, buyerId, on = true) {
  if (on && !canDelegate(s, buyerId)) return false;
  (s.delegated ??= {})[buyerId] = on;
  if (!on) delete s.delegated[buyerId];
  return true;
}

const TELL_FINE = [
  'Same corner as always. Quiet.',
  'They paid up front, no questions.',
  'In and out in four minutes.',
];
const TELL_OFF = [
  'They brought someone your man has not met.',
  'New address, two streets off the usual.',
  'They counted the cash twice and asked where it came from.',
];
const pick = (s, list) => list[Math.floor(rnd(s) * list.length)];

// Create the runs that are due. A delegated buyer whose cooldown has elapsed sends your courier
// out; the run then sits waiting for you until RUN_WINDOW_MS, after which it goes ahead by itself.
export function runCouriers(s, now) {
  s.runs ??= [];
  for (const b of reachable(s)) {
    if (!isDelegated(s, b.id) || !canDeal(s, b.id, now)) continue;
    if (s.runs.some(r => r.buyer === b.id)) continue;
    const o = offer(s, b.id, now); if (!o) continue;
    if (stockUnits(s, o.strain) < o.qty) continue;          // nothing to send him out with
    const bad = rnd(s) < BAD_RUN_ODDS;
    s.runs.push({
      buyer: b.id, tier: o.tier, strain: o.strain, qty: o.qty, bad,
      // The tell is written NOW, from the outcome that is already decided. Clarity is the chance it
      // tells you the truth about a bad run; a good run always looks fine, because it is.
      tell: (bad && rnd(s) < clarityOf(s).clarity) ? pick(s, TELL_OFF) : pick(s, TELL_FINE),
      at: now, dueBy: now + RUN_WINDOW_MS,
    });
    (s.nextDeal ??= {})[b.id] = now + DEAL_COOLDOWN_MS;     // hold the buyer while the run is out
  }
  for (const r of [...s.runs]) if (now >= r.dueBy) resolveRun(s, r, 'go', now);
  return s;
}

// 'go' lets it happen, 'call_off' pulls your man out: no sale, no heat, no stock moved.
export function resolveRun(s, run, choice, now) {
  s.runs = (s.runs ?? []).filter(r => r !== run);
  if (choice === 'call_off') { s.calledOff = (s.calledOff ?? 0) + 1; return { ok: false, why: 'called_off' }; }

  // A courier takes the fair price. No haggle: that is what delegation costs you.
  const o = { buyer: run.buyer, tier: run.tier, strain: run.strain, qty: run.qty };
  const r = sell(s, o, { price: fairUnit(s, run.strain) }, now);
  if (r.ok && run.bad) {
    s.heat = Math.min(HEAT_MAX, s.heat + BAD_RUN_HEAT);     // sold to the wrong person
    s.badRuns = (s.badRuns ?? 0) + 1;
  }
  return { ...r, bad: run.bad, courier: true };
}

// Everything the market needs to keep running while the tab is shut. game.js takes these as
// catchUp's hooks, so the production rules never have to know buyers exist.
// True while a courier could still make a sale. Leftover stock BELOW a buyer's smallest order is
// not sellable by anybody, so "units remain" is not the same as "something can still happen": a
// single stranded unit would otherwise keep an absence stepping until the hard cap, burning the
// whole catch-up budget on nothing every time the player returns.
export function canStillSell(s) {
  let least = Infinity;
  for (const b of reachable(s)) if (isDelegated(s, b.id)) least = Math.min(least, tierOf(b.tier).band[0]);
  if (least === Infinity) return false;
  return Math.max(0, ...Object.keys(s.stock ?? {}).map(k => stockUnits(s, k))) >= least;
}

export const offlineHooks = {
  step: (s, t) => { heatTick(s, t); runCouriers(s, t); policeTick(s, t); washTick(s, t); },
  // Couriers go on selling long after the line jams at Pack, so an absence is bounded by STOCK,
  // not by the drain. Without this a delegated player would be quietly robbed of a long absence.
  active: canStillSell,
};

// ----------------------------------------------------------------------- raids
// A raid SEALS a floor and strips nothing (decision 11, which reversed the first interview's
// "stock seized"). You lose output and time; the gear, the work in the room, your cash, your
// buyers and every other floor survive. There is no wipe in this game and there never will be.
//
// The sequence is always the same, and every step of it is visible before it costs you anything:
//   heat crosses WATCH_AT  ->  the building is WATCHED for a grace window
//   still hot when the window closes  ->  one floor is sealed
// Inside the window you can go quiet, pay them off, or do nothing. Nothing is rolled at the moment
// you choose: whether a raid lands is decided by a number on screen. Only WHICH floor they pick is
// weighted, and that is a detail of the punishment, not of whether you earned it.

export const SEAL_MS = 4 * 60 * 1000;     // minutes-scale: sit it out in one session, not a wall
export const HEAT_AFTER_RAID = 0.30;      // they had their bust; the meter cannot re-fire at once
export const PAYOFF_BASE = 25_000;        // climbs for good, every time you use it
export const PAYOFF_STEP = 1.8;
export const SEAL_OFF_BASE = 60_000;      // the longer you wait it out, the less it costs to end
export const GUARD_COST = 90_000;         // per floor, never a global stat
export const GUARD_WEIGHT = 0.35;         // a guarded floor is picked far less often
export const GUARD_SEAL = 0.6;            // and comes back sooner when it is

export const payoffCost = (s) => Math.round(PAYOFF_BASE * Math.pow(PAYOFF_STEP, s.payoffs ?? 0));
export const sealOffCost = (s, f, now) =>
  Math.round(SEAL_OFF_BASE * Math.min(1, sealLeft(f, now) / SEAL_MS));
export const guarded = (f) => !!f.guard;

// Paying them off ALWAYS works — no roll — but the price climbs for good, so it is an escape hatch
// and never an income strategy (decision 13).
export function payOff(s, now) {
  const cost = payoffCost(s);
  if ((s.dirty ?? 0) < cost) return false;          // the police take dirty money, never clean
  s.dirty -= cost; s.payoffs = (s.payoffs ?? 0) + 1;
  s.heat = HEAT_MAX * HEAT_AFTER_RAID;
  s.watchedUntil = 0;
  return true;
}

export function buyGuard(s, floorId) {
  const f = s.floors.find(x => x.id === floorId);
  if (!f || f.guard || s.cash < GUARD_COST) return false;
  s.cash -= GUARD_COST; f.guard = true;
  return true;
}

export function buySealOff(s, floorId, now) {
  const f = s.floors.find(x => x.id === floorId);
  if (!f || !sealed(f, now)) return false;
  const cost = sealOffCost(s, f, now);
  if ((s.dirty ?? 0) < cost) return false;
  s.dirty -= cost; f.sealedUntil = 0;
  return true;
}

// What a floor is worth losing: how far it has been built up, and how much work is standing in it.
// They go where the money is, which is why upgrading everything evenly is not obviously right.
export const floorValue = (f) =>
  (levelYield(f.level) + f.slots.filter(Boolean).length * 4) * (f.guard ? GUARD_WEIGHT : 1);

export function raid(s, now) {
  const open = s.floors.filter(f => !sealed(f, now));
  if (!open.length) { s.heat = HEAT_MAX * HEAT_AFTER_RAID; s.watchedUntil = 0; return null; }
  // Weighted toward the floor holding the most value. A roll over WHICH floor, never over whether.
  const total = open.reduce((a, f) => a + floorValue(f), 0);
  let pin = rnd(s) * total, hit = open[0];
  for (const f of open) { pin -= floorValue(f); if (pin <= 0) { hit = f; break; } }

  hit.sealedUntil = now + Math.round(SEAL_MS * (hit.guard ? GUARD_SEAL : 1));
  s.heat = HEAT_MAX * HEAT_AFTER_RAID;
  s.watchedUntil = 0;
  s.raids = (s.raids ?? 0) + 1;
  (s.raidLog ??= []).push({ floor: hit.id, at: now, until: hit.sealedUntil });
  if (s.raidLog.length > 20) s.raidLog.shift();
  return hit;
}

// Call every step. Opens the watched window when heat crosses, and lands the raid when the window
// closes with the meter still hot. Going quiet inside the window genuinely saves you: heat decays
// the whole time, and dropping back under the mark calls it off.
export function policeTick(s, now) {
  if (s.heat >= WATCH_AT && !s.watchedUntil) s.watchedUntil = now + WATCH_MS;
  if (!s.watchedUntil) return null;
  if (s.heat < WATCH_AT) { s.watchedUntil = 0; return null; }   // you cooled off in time
  if (now < s.watchedUntil) return null;
  return raid(s, now);
}

// ------------------------------------------------------------------------------- laundering
// Decision 12: a progression track at rising scale — a person, then a floor you give up, then a
// front business. Every rung washes faster and takes a smaller cut. The cost of rung two is not
// its price, it is the floor: that floor grows nothing while it washes. Rung three takes the
// washing off-site and gives the floor back, which is what makes it worth saving for.
export const WASHERS = [
  { id: 0, name: 'Kev', cost: 0, perMin: 5_000, cut: 0.30, floor: false,
    says: 'Kev from the car wash. Slow, takes thirty percent, and talks the whole time.' },
  { id: 1, name: 'The back floor', cost: 40_000, perMin: 15_000, cut: 0.25, floor: true,
    says: 'Give a floor over to it. Three times Kev, but that floor grows nothing while it washes.' },
  { id: 2, name: 'A launderette', cost: 250_000, perMin: 60_000, cut: 0.20, floor: false,
    says: 'A real business with a real till. Fastest, cheapest, and you get your floor back.' },
];
export const washerOf = (s) => WASHERS[Math.min(s.washer ?? 0, WASHERS.length - 1)];
export const nextWasher = (s) => WASHERS[(s.washer ?? 0) + 1] ?? null;

// Continuous and time-based, so an absence washes too — and a catch-up that stops early still
// washes the whole gap on its final step, because the rate is applied to the time since washAt.
export function washTick(s, now) {
  const from = s.washAt ?? now; s.washAt = now;
  if (s.washing === false || !(s.dirty > 0) || now <= from) return 0;
  const w = washerOf(s);
  const moved = Math.min(s.dirty, w.perMin * (now - from) / 60_000);
  const clean = moved * (1 - w.cut);
  s.dirty -= moved; s.cash += clean; s.washed = (s.washed ?? 0) + clean;
  return clean;
}

// Rung two needs a floor to give up, and never your only one: a building with nothing growing
// in it would wash nothing forever.
export function buyWasher(s, floorId) {
  const next = nextWasher(s);
  if (!next || s.cash < next.cost) return false;
  if (next.floor) {
    const f = getFloor(s, floorId);
    if (!f || s.floors.length < 2) return false;
    f.laundry = true;
  } else for (const f of s.floors) f.laundry = false;      // the front gives the floor back
  s.cash -= next.cost; s.washer = next.id;
  return true;
}
