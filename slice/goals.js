// Goals: a hand-written path that teaches the game, then an endless ladder so there is always something to chase.
// Finishing one and tapping Claim gives XP. Each level up earns one reward: free bags to sell, or cash. No dailies.
import { isOpen, drugOf } from './rules.js?v=1798549463';

const st = (s, k) => s.st?.[k] ?? 0;
const pots = (s, ri) => s.rooms[ri]?.pots.length ?? 0;
const top = (list) => list.reduce((a, b) => Math.max(a, b), 0);
const potLvl = (s) => top(s.rooms.flatMap(r => r.pots.map(p => p.lvl)));
const machLvl = (s) => top(s.rooms.flatMap(r => r.machines.map(m => m.lvl)));
const open = (s, ri) => (s.rooms[ri] && isOpen(s.rooms[ri], Date.now()) ? 1 : 0);
const hired = (s, ri) => (s.rooms[ri]?.worker ? 1 : 0);

// [id, text, xp, progress(s), need]
const PATH = [
  ['sell1', 'Sell your first bags', 20, s => s.sold, 1],
  ['pot2', 'Own 2 weed pots', 30, s => pots(s, 0), 2],
  ['fair3', 'Make 3 fair deals', 30, s => st(s, 'fair'), 3],
  ['potlv', 'Level up a pot', 30, s => potLvl(s), 2],
  ['sold25', 'Sell 25 bags', 40, s => s.sold, 25],
  ['machlv', 'Level up a machine', 40, s => machLvl(s), 2],
  ['hire1', 'Hire a worker for the weed room', 60, s => hired(s, 0), 1],
  ['earn1k', 'Earn $1,000 at the door', 60, s => st(s, 'earned'), 1000],
  ['pot4', 'Own 4 weed pots', 60, s => pots(s, 0), 4],
  ['shroom', 'Fix up the shroom room', 100, s => open(s, 1), 1],
  ['shsold', 'Sell 10 bags of shrooms', 80, s => st(s, 'sold_shrooms'), 10],
  ['hire2', 'Hire a worker for the shroom room', 100, s => hired(s, 1), 1],
  ['potlv5', 'Get a pot to level 5', 120, s => potLvl(s), 5],
];
// after the path: three ladders that keep climbing
const LADDERS = [
  ['sell', k => `Sell ${100 * 2 ** (k - 1)} bags`, k => 80 + 40 * k, s => s.sold, k => 100 * 2 ** (k - 1)],
  ['earn', k => `Earn $${(5000 * 2 ** (k - 1)).toLocaleString('en-US')} at the door`, k => 80 + 40 * k, s => st(s, 'earned'), k => 5000 * 2 ** (k - 1)],
  ['fair', k => `Make ${10 * k + 5} fair deals`, k => 60 + 30 * k, s => st(s, 'fair'), k => 10 * k + 5],
];
function goal(id) {
  const p = PATH.find(g => g[0] === id);
  if (p) return { id, text: p[1], xp: p[2], at: p[3], need: p[4] };
  const [, name, k] = id.match(/^(\w+)#(\d+)$/) ?? [], L = LADDERS.find(l => l[0] === name);
  return L && { id, text: L[1](+k), xp: L[2](+k), at: L[3], need: L[4](+k) };
}
// the goals on the board now: the first three not yet claimed (the path first, then one rung of each ladder)
export function board(s) {
  const done = new Set(s.goals ?? []), out = PATH.map(g => g[0]).filter(id => !done.has(id)).slice(0, 3);
  for (const [name] of LADDERS) {
    if (out.length >= 3) break;
    let k = 1; while (done.has(`${name}#${k}`)) k++;
    out.push(`${name}#${k}`);
  }
  return out.map(id => { const g = goal(id), at = Math.min(g.at(s), g.need); return { ...g, at, ready: at >= g.need }; });
}
export const xpNeed = (lvl) => 100 + 60 * (lvl - 1);
export const lvlOf = (s) => s.lvl ?? 1;
// claim a finished goal: XP in, level up as many times as it reaches, one reward owed per level
export function claim(s, id) {
  const g = board(s).find(x => x.id === id);
  if (!g?.ready) return 0;
  (s.goals ??= []).push(id);
  s.xp = (s.xp ?? 0) + g.xp; s.lvl = lvlOf(s);
  let ups = 0;
  while (s.xp >= xpNeed(s.lvl)) { s.xp -= xpNeed(s.lvl); s.lvl++; ups++; }
  s.perks = (s.perks ?? 0) + ups;
  return ups;
}
// what one reward is worth at a level: cash, or a little more value in bags you still have to sell
export const perkCash = (lvl) => Math.round(150 * Math.pow(lvl, 1.3));
export const perkBags = (lvl, drug) => Math.max(3, Math.round(perkCash(lvl) * 1.2 / drugOf(drug).fair));
export function perkChoices(s, now) {
  const lvl = lvlOf(s), out = [{ kind: 'cash', n: perkCash(lvl) }];
  for (const r of s.rooms) if (isOpen(r, now)) out.unshift({ kind: 'bags', drug: r.drug, n: perkBags(lvl, r.drug) });
  return out;
}
export function takePerk(s, choice, now) {
  if (!(s.perks > 0)) return false;
  const c = perkChoices(s, now).find(x => x.kind === choice.kind && x.drug === choice.drug);
  if (!c) return false;
  if (c.kind === 'cash') s.cash += c.n; else s.rooms.find(r => r.drug === c.drug).stash += c.n;
  s.perks--;
  return c;
}
