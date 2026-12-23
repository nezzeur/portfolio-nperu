/** Un jeu remplit son panneau et renvoie, s'il en a besoin, de quoi se mettre en pause hors de l'écran. */
export type Jeu = (el: HTMLElement) => ((visible: boolean) => void) | void;

export const tactile = matchMedia('(pointer: coarse)').matches;
export const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const attendre = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const hasard = (n: number) => Math.floor(Math.random() * n);
export const melanger = <T>(t: T[]) => {
  const r = [...t];
  for (let i = r.length - 1; i > 0; i--) {
    const j = hasard(i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

/* ---------- Son : un seul contexte, créé au premier geste ---------- */

let contexte: AudioContext | null = null;
export function son() {
  contexte ??= new AudioContext();
  if (contexte.state === 'suspended') void contexte.resume();
  return contexte;
}

export function note(frequence: number, duree = 1, volume = 0.2, quand = son().currentTime, type: OscillatorType = 'triangle') {
  const c = son();
  const o = c.createOscillator();
  const v = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(frequence, quand);
  v.gain.setValueAtTime(0.0001, quand);
  v.gain.exponentialRampToValueAtTime(volume, quand + 0.01);
  v.gain.exponentialRampToValueAtTime(0.0001, quand + duree);
  o.connect(v).connect(c.destination);
  o.start(quand);
  o.stop(quand + duree + 0.05);
  return o;
}

let souffle: AudioBuffer | null = null;
export function bruit(duree: number, volume: number, aigu: number, quand = son().currentTime) {
  const c = son();
  if (!souffle) {
    souffle = c.createBuffer(1, c.sampleRate / 2, c.sampleRate);
    const d = souffle.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource();
  const f = c.createBiquadFilter();
  const v = c.createGain();
  s.buffer = souffle;
  f.type = 'highpass';
  f.frequency.value = aigu;
  v.gain.setValueAtTime(volume, quand);
  v.gain.exponentialRampToValueAtTime(0.0001, quand + duree);
  s.connect(f).connect(v).connect(c.destination);
  s.start(quand);
  s.stop(quand + duree);
}
