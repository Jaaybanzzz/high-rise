import assert from 'node:assert/strict';
import * as R from './rules.js';

// growing and the station line, weed room
const s = R.newState(0, 7), W = s.rooms[0];
assert.equal(R.harvest(s, 0, 0, 1_000), 0, 'unripe pot gives nothing');
const t = R.growMs(W, 1);
assert.equal(R.harvest(s, 0, 0, t), R.potYield(W, 1), 'ripe pot yields');
assert.equal(W.machines[0].in, 4, 'harvest lands in the dryer bin'); assert.equal(W.machines[0].job, null, 'nothing starts by itself');
assert.equal(R.load(s, 0, 1, t), 0, 'empty bin loads nothing');
assert.equal(R.load(s, 0, 0, t), 4, 'load the dryer'); assert.equal(W.machines[0].job.n, 4);
W.machines[0].in = 2; assert.equal(R.load(s, 0, 0, t), 0, 'a running machine takes no more'); W.machines[0].in = 0;
assert.equal(R.pass(s, 0, 0, t + 1), 0, 'cannot pass before it is done');
R.tick(s, t + R.stationMs(W, 0, 1));
assert.equal(R.pass(s, 0, 0, t + R.stationMs(W, 0, 1)), 4, 'dryer hands to trimmer');
assert.equal(W.machines[1].in, 4, 'it waits in the trimmer bin');
let now = t + R.stationMs(W, 0, 1); R.load(s, 0, 1, now);
now += R.stationMs(W, 1, 1); R.pass(s, 0, 1, now); R.load(s, 0, 2, now); now += R.stationMs(W, 2, 1); R.pass(s, 0, 2, now);
assert.equal(W.stash, 4, 'packer fills the weed stash');

// selling: text arrives, over-ceiling refused, fair accepted, knocks after the walk, door sells
const c = s.chats.find(x => x.state === 'asking'); assert.ok(c, 'a customer texted');
assert.equal(c.drug, 'weed', 'only an open room is asked for');
const b = R.reachable(s).find(x => x.id === c.buyer);
const [fair, , over] = R.askPrices(b, c.drug);
assert.ok(over > R.ceiling(b, c.drug));
const c2 = { ...c, id: 99 }; s.chats.push(c2);
assert.equal(R.reply(s, 99, over, now), 'over');
assert.equal(R.reply(s, c.id, fair, now), 'fair');
R.tick(s, now + R.WALK_MS);
assert.equal(s.door?.chat, c.id, 'they knock after the walk');
W.stash = 0; assert.equal(R.answerDoor(s, now + R.WALK_MS), 'short', 'no bags, no sale');
W.stash = 100; const cash = s.cash;
assert.equal(R.answerDoor(s, now + R.WALK_MS), 'sold');
assert.equal(s.cash - cash, c.qty * fair); assert.ok(s.heat > 0);

// one open conversation per buyer
{ const s3 = R.newState(0, 9); s3.rooms[0].stash = 1; for (let t = 0; t < 120_000; t += 1_000) R.tick(s3, t);
  const open = s3.chats.filter(c => c.state === 'asking').map(c => c.buyer);
  assert.equal(new Set(open).size, open.length, 'no buyer texts twice at once'); }

// the wrecked shroom room: every piece paid for and rebuilt before anything grows
{ const h = R.newState(0, 4), S = h.rooms[1]; h.cash = 2000; h.rooms[0].stash = 1;
  assert.ok(!R.isOpen(S, 0), 'starts wrecked');
  assert.equal(R.harvest(h, 1, 0, 10 ** 6), 0, 'nothing grows in a wreck');
  const pieces = R.drugOf('shrooms').pieces;
  for (const p of pieces) assert.ok(R.fixPiece(h, 1, p.id, 1), `fix ${p.id}`);
  assert.equal(R.fixPiece(h, 1, 'door', 2), false, 'a piece is paid once');
  assert.equal(h.cash, 2000 - pieces.reduce((n, p) => n + p.cost, 0));
  const done = 1 + Math.max(...pieces.map(p => p.ms));
  assert.ok(!R.isOpen(S, done - 2), 'open only when the slowest piece is done'); assert.ok(R.isOpen(S, done));
  R.tick(h, done);
  assert.ok(R.harvest(h, 1, 0, done + R.growMs(S, 1)) > 0, 'shrooms grow once open');
  let sawShrooms = false;
  for (let t = done; t < done + 600_000 && !sawShrooms; t += 5_000) {
    R.tick(h, t); for (const c of h.chats) if (c.state === 'asking') { sawShrooms ||= c.drug === 'shrooms'; c.state = 'declined'; } }
  assert.ok(sawShrooms, 'customers start asking for shrooms'); }
{ const h = R.newState(0, 4); h.cash = 100; assert.equal(R.fixPiece(h, 1, 'door', 1), false, 'cannot fix without the money'); }

// no texts before the first bag is made
{ const h = R.newState(0, 5); for (let t = 0; t < 60_000; t += 1_000) R.tick(h, t);
  assert.equal(h.chats.length, 0, 'nobody texts an empty house'); h.rooms[0].stash = 3; R.tick(h, 61_000);
  assert.equal(h.chats.length, 1, 'first bags bring the first text at once'); }

// heat: watched at 70, laying low lifts it, ignoring it raids
{ const h = R.newState(0, 3); h.heat = 75; R.tick(h, 1); assert.ok(h.watch > 0, 'watched past 70');
  R.tick(h, 1 + 60_000); assert.equal(h.watch, 0, 'quiet minute under watch lifts it'); assert.equal(h.raids, 0); }
{ const h = R.newState(0, 3), H = h.rooms[0]; H.stash = 9; H.machines[1].out = 4; h.cash = 1000;
  h.chats.push({ id: 1, buyer: 'dre', drug: 'weed', qty: 2, state: 'coming', at: 5 });
  h.heat = 100; R.tick(h, 1); const until = h.watch;
  R.tick(h, until); assert.equal(h.raids, 1, 'ignored watch ends in a raid');
  assert.equal(H.stash, 0, 'bags seized'); assert.equal(H.machines[1].out, 0, 'stock in the line seized');
  assert.equal(h.chats[0].state, 'raided'); assert.equal(H.pots.length, 1, 'gear kept');
  assert.ok(R.isSealed(h, until + 1)); assert.equal(R.harvest(h, 0, 0, until + R.growMs(H, 1) / 2), 0, 'no harvest while sealed');
  h.door = { drug: 'weed', qty: 1, price: 30 }; assert.equal(R.answerDoor(h, until + 2), 'sealed'); h.door = null;
  R.tick(h, until + 60_000); assert.equal(H.pots[0].at, until + 60_000, 'nothing grows behind the tape');
  const c = R.reopenCost(h, until + 60_000); assert.equal(c, 90, '$3 a second left');
  assert.ok(R.reopen(h, until + 60_000)); assert.equal(h.cash, 1000 - c); assert.ok(!R.isSealed(h, until + 60_001));
  R.tick(h, until + 60_000 + R.growMs(H, 1)); assert.ok(R.ripe(H, H.pots[0], until + 60_000 + R.growMs(H, 1)), 'grows again after reopening'); }
{ const h = R.newState(0, 3); h.cash = 1000; h.heat = 90; R.tick(h, 1);
  const c1 = R.payoffCost(h); assert.ok(R.payoff(h, 2)); assert.equal(h.watch, 0); assert.ok(h.heat < 51);
  assert.ok(R.payoffCost(h) > c1, 'each payoff costs more'); assert.equal(R.payoff(h, 3), false, 'nothing to pay off when not watched');
  h.heat = 90; R.tick(h, 4); R.tick(h, 4 + R.SEAL_MS * 10); assert.equal(h.raids, 0, 'a long absence cools off instead of raiding'); }

// a hired worker runs the whole line on its own, one chore every WORK_MS, slower than tapping
{ const h = R.newState(0, 8), H = h.rooms[0]; h.cash = 10_000; h.nextText = 10 ** 12;
  assert.ok(R.hire(h, 0, 0)); assert.equal(R.hire(h, 0, 0), false, 'one worker per room');
  assert.equal(h.cash, 10_000 - R.hireCost(H));
  R.tick(h, R.growMs(H, 1) - 1); assert.equal(H.worker.task.kind, 'idle', 'nothing ripe yet: idle');
  R.tick(h, 10 * 60_000);
  assert.ok(H.stash > 0, 'bags reach the crate with no taps');
  const solo = R.newState(0, 8); solo.nextText = 10 ** 12; R.tick(solo, 10 * 60_000);
  assert.equal(solo.rooms[0].stash, 0, 'without a worker nothing moves');
  const lvl = H.worker.lvl; assert.ok(R.upgradeWorker(h, 0, 10 * 60_000)); assert.equal(H.worker.lvl, lvl + 1);
  assert.ok(R.workMs(2) < R.workMs(1), 'levels make the worker faster');
  // the police tape stops the worker too
  h.sealed = 10 * 60_000 + R.SEAL_MS; const before = H.stash + H.machines.reduce((n, m) => n + m.in + m.out, 0);
  R.tick(h, 10 * 60_000 + 60_000); assert.equal(H.stash + H.machines.reduce((n, m) => n + m.in + m.out, 0), before, 'no work while sealed'); }

// the back-door line: arrivals queue in order, you serve the front, the next steps up, the impatient leave
{ const h = R.newState(0, 6); h.nextText = 10 ** 12; h.rooms[0].stash = 100;
  h.chats.push({ id: 1, buyer: 'dre', drug: 'weed', qty: 2, price: 30, state: 'coming', at: 1_000 },
               { id: 2, buyer: 'kev', drug: 'weed', qty: 3, price: 30, state: 'coming', at: 2_000 },
               { id: 3, buyer: 'bev', drug: 'weed', qty: 4, price: 30, state: 'coming', at: 3_000 });
  R.tick(h, 3_000);
  assert.deepEqual(R.queue(h).map(c => c.id), [1, 2, 3], 'all three wait in arrival order');
  assert.equal(h.door.chat, 1, 'front of the line is at the door');
  assert.equal(R.answerDoor(h, 3_000), 'sold'); R.tick(h, 3_001);
  assert.equal(h.door.chat, 2, 'next one steps up');
  R.tick(h, 2_000 + R.DOOR_WAIT_MS + 1);
  assert.equal(h.chats[1].state, 'left'); assert.equal(h.door.chat, 3, 'the impatient leave, the line moves on');
  R.tick(h, 3_000 + R.DOOR_WAIT_MS + 1); assert.equal(h.door, null, 'nobody left'); }

// a v1 save keeps its weed room, cash and heat
{ const old = { v: 1, cash: 550, heat: 12, sold: 80, rs: 5, t: 0, stash: 7, chats: [{ id: 1, buyer: 'marcus', state: 'asking' }],
    pots: [{ lvl: 3, at: 0 }], machines: [1, 2, 3].map(() => ({ lvl: 2, in: 0, job: null, out: 0 })), door: null, nextText: 0 };
  const n = R.upgrade(old, 1000);
  assert.equal(n.v, 2); assert.equal(n.cash, 550); assert.equal(n.rooms[0].stash, 7); assert.equal(n.rooms[0].pots[0].lvl, 3);
  assert.equal(n.chats.length, 0, 'old buyers dropped'); assert.ok(!R.isOpen(n.rooms[1], 1000));
  assert.equal(R.upgrade({ v: 0 }, 0), null); }
console.log('slice checks passed');
{ // a new game starts with one pot, and each extra pot costs more than the last
  const s = R.newState(0), r = s.rooms[0];
  assert.equal(r.pots.length, 1, 'one pot to start');
  const p1 = R.newPotCost(r); s.cash = 1e6; R.buyPot(s, 0, 0);
  const p2 = R.newPotCost(r); R.buyPot(s, 0, 0);
  assert.ok(p1 === 120 && p2 > p1 && R.newPotCost(r) > p2, `pot prices climb: ${p1}, ${p2}, ${R.newPotCost(r)}`);
  console.log('pot prices:', p1, p2, R.newPotCost(r));
}
{ // goals: the board shows three, a finished one claims once for XP, levels owe a reward you pick
  const G = await import('./goals.js');
  const s = R.newState(0);
  let b = G.board(s); assert.equal(b.length, 3); assert.equal(b[0].id, 'sell1'); assert.ok(!b[0].ready);
  assert.equal(G.claim(s, 'sell1'), 0, 'unfinished goal claims nothing'); assert.equal(s.xp ?? 0, 0);
  s.sold = 1; assert.ok(G.board(s)[0].ready);
  G.claim(s, 'sell1'); assert.equal(s.xp, 20); assert.equal(G.claim(s, 'sell1'), 0, 'claims once');
  assert.ok(!G.board(s).some(g => g.id === 'sell1'), 'claimed goal leaves the board');
  s.xp = 95; s.st = { fair: 3 }; const ups = G.claim(s, 'fair3');
  assert.equal(ups, 1); assert.equal(s.lvl, 2); assert.equal(s.xp, 25); assert.equal(s.perks, 1);
  const ch = G.perkChoices(s, 0); assert.ok(ch.some(c => c.kind === 'cash') && ch.some(c => c.kind === 'bags' && c.drug === 'weed'));
  assert.ok(!ch.some(c => c.drug === 'shrooms'), 'no bags of a drug whose room is still wrecked');
  const before = s.rooms[0].stash, got = G.takePerk(s, { kind: 'bags', drug: 'weed' }, 0);
  assert.equal(s.rooms[0].stash, before + got.n); assert.equal(s.perks, 0); assert.equal(G.takePerk(s, { kind: 'cash' }, 0), false, 'no reward owed');
  // past the hand-written path the ladders never run out
  s.goals = ['sell1', 'pot2', 'fair3', 'potlv', 'sold25', 'machlv', 'hire1', 'earn1k', 'pot4', 'shroom', 'shsold', 'hire2', 'potlv5', 'sell#1', 'sell#2'];
  b = G.board(s); assert.deepEqual(b.map(g => g.id), ['sell#3', 'earn#1', 'fair#1']); assert.equal(b[0].need, 400);
  console.log('goal checks passed');
}
