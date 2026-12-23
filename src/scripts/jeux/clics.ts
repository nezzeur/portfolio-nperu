// Auto-clicker : un bouton, un intervalle, un raccourci.
import { calme, type Jeu } from './outils';

const clics: Jeu = (el) => {
  el.innerHTML = `
    <div class="j-tableau"><output class="j-total">0</output><p><span class="j-debit">0</span> clics par seconde</p></div>
    <button type="button" class="touche lime j-cible">Clique</button>
    <div class="j-commandes">
      <label class="j-reglage">Intervalle <input type="range" min="20" max="1000" step="10" value="200" /><output class="j-inter">200 ms</output></label>
      <button type="button" class="touche j-auto" aria-pressed="false">Automatique <kbd>F6</kbd></button>
    </div>`;
  const total = el.querySelector<HTMLElement>('.j-total')!;
  const debit = el.querySelector<HTMLElement>('.j-debit')!;
  const cible = el.querySelector<HTMLButtonElement>('.j-cible')!;
  const inter = el.querySelector<HTMLInputElement>('input')!;
  const auto = el.querySelector<HTMLButtonElement>('.j-auto')!;
  let n = 0;
  let recents: number[] = [];
  let boucle = 0;
  let mesure = 0;
  let visible = false;

  function clic() {
    total.textContent = String(++n);
    recents.push(performance.now());
    if (!calme) {
      cible.classList.add('enfoncee');
      setTimeout(() => cible.classList.remove('enfoncee'), Math.min(90, +inter.value / 2));
    }
  }
  function regler(oui: boolean) {
    clearInterval(boucle);
    boucle = oui ? window.setInterval(clic, +inter.value) : 0;
    auto.setAttribute('aria-pressed', String(oui));
  }
  cible.addEventListener('click', clic);
  auto.addEventListener('click', () => regler(!boucle));
  inter.addEventListener('input', () => {
    el.querySelector('.j-inter')!.textContent = `${inter.value} ms`;
    if (boucle) regler(true);
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'F6' || !visible || e.repeat) return;
    e.preventDefault();
    regler(!boucle);
  });
  return (v) => {
    visible = v;
    clearInterval(mesure);
    if (!v) return regler(false);
    mesure = window.setInterval(() => {
      const t = performance.now();
      recents = recents.filter((x) => t - x < 1000);
      debit.textContent = String(recents.length);
    }, 200);
  };
};
export default clics;
