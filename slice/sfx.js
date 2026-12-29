// Sound: short Kenney CC0 effects (sfx/*.mp3) through Web Audio, plus a quiet room hum made from filtered noise.
// Browsers keep audio locked until the first tap, so everything starts on the first pointerdown.
const NAMES = ['knock', 'text', 'tap', 'send', 'back', 'coins', 'latch', 'load', 'snip', 'up', 'error', 'step', 'paper', 'slam', 'raid', 'bag', 'done'];
const VOL = { tap: 0.35, step: 0.5, paper: 0.5, knock: 0.9, slam: 0.6 };
const KEY = 'highrise.slice.mute';
let ctx = null, out = null, hum = null; const buf = {};
export let muted = localStorage.getItem(KEY) === '1';

function start() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ctx.destination);
  for (const n of NAMES) fetch(`sfx/${n}.mp3`).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => { buf[n] = b; }).catch(() => {});
  // room tone: two seconds of brown noise, looped through a low-pass, barely there
  const len = ctx.sampleRate * 2, nb = ctx.createBuffer(1, len, ctx.sampleRate), d = nb.getChannelData(0);
  let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
  hum = ctx.createGain(); hum.gain.value = 0.12; src.connect(lp).connect(hum).connect(out); src.start();
}
addEventListener('pointerdown', start, { capture: true });

export function play(name, { at = 0, vol = 1, rate = 1 } = {}) {
  if (!ctx || muted || !buf[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[name]; s.playbackRate.value = rate * (0.95 + Math.random() * 0.1);   // a little pitch wobble so repeats don't sound copied
  g.gain.value = (VOL[name] ?? 0.8) * vol; s.connect(g).connect(out); s.start(ctx.currentTime + at);
}
export const knock = () => { play('knock', { rate: 1.1 }); play('knock', { at: 0.17, rate: 1.05 }); };

export function setMuted(m) {
  muted = m; localStorage.setItem(KEY, m ? '1' : '0');
  if (out) out.gain.value = m ? 0 : 1;
}
