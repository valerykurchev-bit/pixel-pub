// Tiny WebAudio sounds and a jukebox loop. Audio starts only after the player's first click or key.

let ac = null, master = null;

export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination);
  } catch (e) { ac = null; }
}

function tone(freq, dur, type = 'square', vol = 0.3, when = 0, slide = 0, out = master) {
  if (!ac) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.2, hp = 800) {
  if (!ac) return;
  const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  s.buffer = buf; s.connect(f); f.connect(g); g.connect(master); s.start();
}

export const sfx = {
  clink() { tone(1760, 0.25, 'triangle', 0.25); tone(2637, 0.3, 'triangle', 0.18, 0.03); },
  pour() { noise(0.6, 0.12, 1500); },
  sip() { tone(220, 0.08, 'sine', 0.2, 0, -80); },
  thunk() { noise(0.08, 0.35, 300); tone(140, 0.1, 'square', 0.15); },
  tap() { tone(520 + Math.random() * 80, 0.05, 'square', 0.12); },
  good() { tone(660, 0.1, 'square', 0.2); tone(990, 0.15, 'square', 0.2, 0.1); },
  bad() { tone(220, 0.25, 'sawtooth', 0.15, 0, -100); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'square', 0.2, i * 0.1)); },
  beep() { tone(880, 0.08, 'square', 0.15); },
  chat() { tone(1200, 0.05, 'sine', 0.12); },
  note(n) { tone(440 * 2 ** ((n + 12 - 69) / 12), 0.25, 'triangle', 0.22); tone(440 * 2 ** ((n - 69) / 12), 0.25, 'square', 0.05); },
};

// The jukebox. Songs are MIDI note numbers: four chords (one per bar) and a melody of sixteen
// eighth notes over two bars, 0 = rest. A song is played from the moment someone picked it
// ("at", wall-clock ms), so everyone in the pub hears the same bar at about the same time.
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export const SONGS = [
  { name: 'Last Orders', note: 'The house tune', bpm: 112, lead: 'square', lv: 0.05,
    chords: [[57, 61, 64], [55, 59, 62], [53, 57, 60], [55, 59, 62]], mel: [76, 0, 74, 72, 74, 0, 71, 69, 72, 0, 71, 69, 67, 0, 69, 71] },
  { name: 'Snowfall Waltz', note: 'Slow and dreamy', bpm: 84, lead: 'triangle', lv: 0.12,
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], mel: [76, 79, 0, 76, 74, 72, 74, 0, 72, 74, 76, 0, 74, 72, 71, 0] },
  { name: 'Polka Night', note: 'Fast, for dancing', bpm: 150, lead: 'square', lv: 0.045,
    chords: [[53, 57, 60], [48, 52, 55], [48, 52, 55], [53, 57, 60]], mel: [72, 69, 72, 77, 76, 74, 72, 69, 70, 67, 70, 76, 74, 72, 70, 67] },
  { name: 'Neon Rain', note: 'Moody synth', bpm: 100, lead: 'sawtooth', lv: 0.035,
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], mel: [69, 0, 72, 0, 76, 74, 72, 0, 71, 0, 72, 71, 69, 0, 67, 0] },
  { name: 'Fireside Blues', note: 'Lazy and swinging', bpm: 88, lead: 'triangle', lv: 0.12, swing: true,
    chords: [[48, 52, 55, 58], [53, 57, 60, 63], [48, 52, 55, 58], [55, 59, 62, 65]], mel: [67, 70, 72, 0, 70, 67, 0, 63, 65, 67, 0, 65, 63, 60, 0, 0] },
];

let listening = false, current = { s: -1, at: 0 }, music = null;
function stopMusic() {
  if (!music) return;
  clearInterval(music.timer);
  const g = music.gain; try { g.gain.setTargetAtTime(0, ac.currentTime, 0.05); setTimeout(() => g.disconnect(), 400); } catch (e) {}
  music = null;
}
function startMusic() {
  stopMusic();
  const song = SONGS[current.s];
  if (!listening || !ac || !song) return;
  const beat = 60 / song.bpm, barLen = beat * 4, at = current.at / 1000;
  const gain = ac.createGain(); gain.gain.value = 1; gain.connect(master);
  music = { gain, bar: Math.max(0, Math.ceil((Date.now() / 1000 - at) / barLen)) };
  const m = music;
  const schedule = () => {
    if (music !== m) return;
    const now = Date.now() / 1000;
    while (at + m.bar * barLen < now + 1.5) {
      const t0 = at + m.bar * barLen - now;
      if (t0 > -0.05) {
        const ch = song.chords[m.bar % 4];
        for (let b = 0; b < 4; b++) {
          tone(hz(ch[0] - 12), beat * 0.9, 'triangle', 0.22, t0 + b * beat, 0, gain);
          if (b % 2) ch.forEach((n) => tone(hz(n), beat * 0.5, 'square', 0.03, t0 + b * beat, 0, gain));
          for (let h = 0; h < 2; h++) {
            const n = song.mel[(m.bar % 2) * 8 + b * 2 + h];
            if (n) tone(hz(n), beat * 0.4, song.lead, song.lv, t0 + b * beat + h * beat * (song.swing ? 0.66 : 0.5), 0, gain);
          }
        }
      }
      m.bar++;
    }
  };
  schedule(); m.timer = setInterval(schedule, 400);
}
// what the pub's jukebox is playing (s = -1: nothing)
export function setSong(s, at) { if (s === current.s && at === current.at) return; current = { s, at }; startMusic(); }
// whether this player wants to hear it
export function setListening(on) { unlock(); if (!ac) return false; listening = on; startMusic(); return listening; }
