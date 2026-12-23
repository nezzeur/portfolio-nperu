// Boîte à rythmes : le vinyle lance la boucle, les cases la composent.
import { bruit, note, son, type Jeu } from './outils';

const PAS = 8;
const PISTES: { nom: string; motif: number[]; joue: (t: number, pas: number) => void }[] = [
  {
    nom: 'Kick', motif: [0, 3, 4],
    joue: (t) => {
      const o = note(150, 0.32, 0.7, t, 'sine');
      o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    },
  },
  { nom: 'Clap', motif: [2, 6], joue: (t) => bruit(0.17, 0.35, 1100, t) },
  { nom: 'Hat', motif: [1, 3, 5, 7], joue: (t) => bruit(0.05, 0.16, 7000, t) },
  { nom: 'Basse', motif: [0, 3, 6], joue: (t, p) => void note([55, 55, 65.4, 65.4, 82.4, 82.4, 73.4, 49][p], 0.26, 0.28, t, 'sawtooth') },
  { nom: 'Mélodie', motif: [2, 5, 7], joue: (t, p) => void note([440, 523.3, 659.3, 587.3, 523.3, 784, 659.3, 880][p], 0.4, 0.09, t, 'square') },
];

const sequenceur: Jeu = (el) => {
  el.innerHTML = `
    <div class="j-platine">
      <button type="button" class="j-vinyle" aria-label="Lancer la boucle" aria-pressed="false"><span>Play</span></button>
      <div>
        <p class="j-titre">Compose ta boucle</p>
        <label class="j-reglage">Tempo <input type="range" min="70" max="160" value="104" /><output>104</output></label>
      </div>
    </div>
    <div class="j-pistes">${PISTES.map((p, i) => `
      <div class="j-piste" role="group" aria-label="${p.nom}"><span>${p.nom}</span>${Array.from({ length: PAS }, (_, k) =>
        `<button type="button" data-p="${i}" data-k="${k}" aria-label="${p.nom}, temps ${k + 1}" aria-pressed="${p.motif.includes(k)}"></button>`).join('')}</div>`).join('')}
    </div>`;
  const vinyle = el.querySelector<HTMLButtonElement>('.j-vinyle')!;
  const tempo = el.querySelector<HTMLInputElement>('input')!;
  const cases = PISTES.map((_, i) => [...el.querySelectorAll<HTMLButtonElement>(`[data-p="${i}"]`)]);
  const actif = (i: number, k: number) => cases[i][k].getAttribute('aria-pressed') === 'true';
  let minuteur = 0;
  let pas = 0;
  let prochain = 0;

  // Les sons sont programmés un peu en avance : le rythme ne dépend pas de l'affichage.
  function avancer() {
    const c = son();
    while (prochain < c.currentTime + 0.12) {
      const p = pas;
      PISTES.forEach((x, i) => actif(i, p) && x.joue(prochain, p));
      setTimeout(() => {
        if (minuteur) cases.forEach((l) => l.forEach((b, k) => b.classList.toggle('tete', k === p)));
      }, Math.max(0, (prochain - c.currentTime) * 1000));
      prochain += 30 / +tempo.value;
      pas = (pas + 1) % PAS;
    }
  }
  function jouer(oui: boolean) {
    clearInterval(minuteur);
    minuteur = 0;
    vinyle.setAttribute('aria-pressed', String(oui));
    vinyle.setAttribute('aria-label', oui ? 'Arrêter la boucle' : 'Lancer la boucle');
    vinyle.firstElementChild!.textContent = oui ? 'Stop' : 'Play';
    if (oui) {
      pas = 0;
      prochain = son().currentTime + 0.05;
      minuteur = window.setInterval(avancer, 30);
    } else cases.flat().forEach((b) => b.classList.remove('tete'));
  }
  vinyle.addEventListener('click', () => jouer(!minuteur));
  tempo.addEventListener('input', () => (el.querySelector('output')!.textContent = tempo.value));
  el.querySelector('.j-pistes')!.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    const oui = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(oui));
    if (oui && !minuteur) PISTES[+b.dataset.p!].joue(son().currentTime, +b.dataset.k!);
  });
  return (visible) => {
    if (!visible && minuteur) jouer(false);
  };
};
export default sequenceur;
