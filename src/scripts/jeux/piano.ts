// Une octave et demie, au clavier (disposition AZERTY, par position des touches) ou à la souris.
import { note, son, tactile, type Jeu } from './outils';

const BLANCHES = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const NOIRES: [demi: number, apres: number][] = [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5], [13, 7], [15, 8]];
const CODES: Record<string, number> = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16,
};
const LETTRES: Record<number, string> = { 0: 'Q', 1: 'Z', 2: 'S', 3: 'E', 4: 'D', 5: 'F', 6: 'T', 7: 'G', 8: 'Y', 9: 'H', 10: 'U', 11: 'J', 12: 'K', 13: 'O', 14: 'L', 15: 'P', 16: 'M' };
const SOLFEGE = ['do', 'do dièse', 'ré', 'ré dièse', 'mi', 'fa', 'fa dièse', 'sol', 'sol dièse', 'la', 'la dièse', 'si'];
// Hymne à la joie : demi-tons et durées en temps.
const AIR: [number, number][] = [[4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [4, 1.5], [2, 0.5], [2, 2], [4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [2, 1.5], [0, 0.5], [0, 2]];

const piano: Jeu = (el) => {
  const touche = (demi: number, classe: string, style = '') =>
    `<button type="button" class="${classe}" data-demi="${demi}" style="${style}" aria-label="${SOLFEGE[demi % 12]}"><kbd>${LETTRES[demi]}</kbd></button>`;
  el.innerHTML = `
    <div class="j-pupitre">
      <p class="j-titre">${tactile ? 'Joue ou glisse sur les touches' : 'Joue avec les touches de ton clavier'}</p>
      <button type="button" class="touche lime j-air">Hymne à la joie</button>
    </div>
    <div class="j-octave">
      ${BLANCHES.map((d) => touche(d, 'blanche')).join('')}
      ${NOIRES.map(([d, a]) => touche(d, 'noire', `left:${(a + 1) * (100 / BLANCHES.length)}%`)).join('')}
    </div>`;
  const octave = el.querySelector<HTMLElement>('.j-octave')!;
  const air = el.querySelector<HTMLButtonElement>('.j-air')!;
  const touches = new Map([...octave.querySelectorAll<HTMLElement>('button')].map((b) => [+b.dataset.demi!, b]));
  let visible = false;
  let suite = 0;

  function jouer(demi: number) {
    note(261.63 * 2 ** (demi / 12), 1.2, 0.24);
    note(523.25 * 2 ** (demi / 12), 0.5, 0.05, son().currentTime, 'sine');
    const b = touches.get(demi)!;
    b.classList.add('jouee');
    setTimeout(() => b.classList.remove('jouee'), 170);
  }
  function arreter() {
    clearTimeout(suite);
    suite = 0;
    air.textContent = 'Hymne à la joie';
  }
  function derouler(i: number) {
    if (i >= AIR.length) return arreter();
    jouer(AIR[i][0]);
    suite = window.setTimeout(() => derouler(i + 1), AIR[i][1] * 330);
  }
  air.addEventListener('click', () => {
    if (suite) return arreter();
    air.textContent = 'Arrêter';
    derouler(0);
  });

  // Glisser d'une touche à l'autre joue chaque note, comme sur un vrai clavier.
  let appui = false;
  const sous = (e: PointerEvent) => (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-demi]') as HTMLElement | null)?.dataset.demi;
  let derniere: string | undefined;
  octave.addEventListener('pointerdown', (e) => {
    octave.releasePointerCapture?.(e.pointerId);
    appui = true;
    derniere = sous(e);
    if (derniere) jouer(+derniere);
  });
  octave.addEventListener('pointermove', (e) => {
    if (!appui) return;
    const d = sous(e);
    if (d && d !== derniere && octave.contains(touches.get(+d)!)) jouer(+d);
    derniere = d;
  });
  addEventListener('pointerup', () => (appui = false));
  addEventListener('pointercancel', () => (appui = false));
  // Clic au clavier ou par lecteur d'écran : pas de pointeur, donc detail vaut 0.
  octave.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-demi]');
    if (b && e.detail === 0) jouer(+b.dataset.demi!);
  });
  addEventListener('keydown', (e) => {
    if (!visible || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !(e.code in CODES)) return;
    if ((e.target as Element).closest?.('input, textarea')) return;
    jouer(CODES[e.code]);
  });
  return (v) => {
    visible = v;
    if (!v && suite) arreter();
  };
};
export default piano;
