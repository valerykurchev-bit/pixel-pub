// Tiny WebAudio sounds and a jukebox loop. Audio starts only after the player's first click or key.

let ac = null, master = null, music = null;

export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination);
  } catch (e) { ac = null; }
}

function tone(freq, dur, type = 'square', vol = 0.3, when = 0, slide = 0) {
  if (!ac) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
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
};

// A cosy chiptune loop: bass, chords and a little melody, scheduled a bar ahead.
const BPM = 112, BEAT = 60 / BPM;
const CHORDS = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [196, 247, 294]];
const MEL = [659, 0, 587, 523, 587, 0, 494, 440, 523, 0, 494, 440, 392, 0, 440, 494];
export function setMusic(on) {
  unlock();
  if (!ac) return false;
  if (!on) { if (music) { clearInterval(music.timer); music = null; } return false; }
  if (music) return true;
  music = { bar: 0, next: ac.currentTime + 0.1 };
  const schedule = () => {
    while (music && music.next < ac.currentTime + 1.5) {
      const ch = CHORDS[music.bar % 4], t0 = music.next - ac.currentTime;
      for (let b = 0; b < 4; b++) {
        tone(ch[0] / 2, BEAT * 0.9, 'triangle', 0.22, t0 + b * BEAT);
        if (b % 2) ch.forEach((f) => tone(f, BEAT * 0.5, 'square', 0.035, t0 + b * BEAT));
        for (let h = 0; h < 2; h++) { const f = MEL[((music.bar % 2) * 8 + b * 2 + h)]; if (f) tone(f, BEAT * 0.4, 'square', 0.05, t0 + b * BEAT + h * BEAT / 2); }
      }
      music.next += BEAT * 4; music.bar++;
    }
  };
  schedule(); music.timer = setInterval(schedule, 400);
  return true;
}
