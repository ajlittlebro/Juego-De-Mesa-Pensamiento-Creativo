// Sounds and music, generated while playing. Nothing sounds until the player switches it on.
let context = null;
let noteTimer = 0;
let master = null;
export const audio = { sound: false, music: false };

function ready() {
  context ??= new (window.AudioContext || window.webkitAudioContext)();
  if (context.state === 'suspended') void context.resume();
  return context;
}

function tone(frequency, { type = 'sine', after = 0, length = 0.12, volume = 0.2, to = null, target = null, soft = 0.005 }) {
  const c = ready();
  const start = c.currentTime + after;
  const oscillator = c.createOscillator();
  const gain = c.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (to) oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + soft);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(target ?? c.destination);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
}

const effects = {
  step: () => tone(440, { length: 0.08, volume: 0.12, to: 352 }),
  die: () => [300, 400, 350, 500].forEach((f, i) => tone(f, { type: 'square', after: i * 0.09, length: 0.05, volume: 0.06 })),
  right: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', after: i * 0.1, length: 0.18 })),
  wrong: () => tone(196, { type: 'triangle', length: 0.4, to: 131 }),
};

export function play(name) {
  if (audio.sound) effects[name]();
}

/** A slow melody in D minor over a deep second voice, repeated for as long as the music is on. */
const MELODY = [293.66, 349.23, 440, 587.33, 523.25, 392, 329.63, 440];
const BASS = [73.42, 87.31, 98, 110];
const BEAT = 2.4;

function phrase() {
  MELODY.forEach((f, i) => {
    tone(f, { after: i * BEAT, length: BEAT * 1.5, volume: 0.06, soft: 0.4, target: master });
    tone(f * 1.5, { after: i * BEAT + 0.6, length: BEAT, volume: 0.02, soft: 0.4, target: master });
    if (i % 4 === 0) tone(BASS[Math.floor(Math.random() * BASS.length)], { type: 'triangle', after: i * BEAT, length: BEAT * 4, volume: 0.08, soft: 0.6, target: master });
  });
  noteTimer = window.setTimeout(phrase, MELODY.length * BEAT * 1000);
}

export function setMusic(on) {
  if (on === audio.music) return;
  audio.music = on;
  if (on) {
    master = ready().createGain();
    master.gain.value = 0.7;
    master.connect(context.destination);
    phrase();
  } else {
    clearTimeout(noteTimer);
    const old = master;
    old.gain.setTargetAtTime(0, context.currentTime, 0.3);
    setTimeout(() => old.disconnect(), 2000);
  }
}
