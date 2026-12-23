// Gestion de stock : préparer les commandes en sortant les bonnes caisses du rayon.
import { attendre, calme, hasard, type Jeu } from './outils';

const SORTES = ['ronds', 'croix', 'barres'] as const;
const SINGULIER = { ronds: 'rond', croix: 'croix', barres: 'barre' };
type Sorte = (typeof SORTES)[number];
const COL = 6;
const LIG = 4;

const stock: Jeu = (el) => {
  el.innerHTML = `
    <div class="j-bon"><p class="j-titre" aria-live="polite"></p><ul></ul></div>
    <div class="j-rayon"></div>
    <p class="j-suivi">Aucune commande expédiée</p>`;
  const titre = el.querySelector<HTMLElement>('.j-titre')!;
  const liste = el.querySelector('ul')!;
  const rayon = el.querySelector<HTMLElement>('.j-rayon')!;
  const suivi = el.querySelector('.j-suivi')!;
  let numero = 100 + hasard(800);
  let faites = 0;
  let besoin: Record<Sorte, number>;
  let occupe = false;

  const caisse = (s: Sorte = SORTES[hasard(3)]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `j-caisse ${s}`;
    b.dataset.sorte = s;
    b.setAttribute('aria-label', `Caisse ${s}`);
    return b;
  };
  for (let k = 0; k < COL; k++) {
    const c = document.createElement('div');
    for (let i = 0; i < LIG; i++) c.append(caisse());
    rayon.append(c);
  }

  function afficher() {
    liste.replaceChildren(
      ...SORTES.filter((s) => besoin[s] !== undefined).map((s) => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="j-caisse ${s}" aria-hidden="true"></span><span>${besoin[s] ? `${besoin[s]} ${besoin[s] > 1 ? s : SINGULIER[s]}` : 'Complet'}</span>`;
        li.classList.toggle('complet', !besoin[s]);
        return li;
      }),
    );
  }
  function commander() {
    const sortes = [...SORTES].sort(() => Math.random() - 0.5).slice(0, 2);
    besoin = {} as Record<Sorte, number>;
    for (const s of SORTES) if (sortes.includes(s)) besoin[s] = 1 + hasard(3);
    titre.textContent = `Commande ${++numero}`;
    // Le rayon contient toujours de quoi répondre.
    for (const s of sortes) {
      while (rayon.querySelectorAll(`[data-sorte="${s}"]`).length < besoin[s]) {
        const autre = [...rayon.querySelectorAll<HTMLElement>('button')].find((b) => !sortes.includes(b.dataset.sorte as Sorte))!;
        autre.replaceWith(caisse(s));
      }
    }
    afficher();
  }

  rayon.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b || occupe) return;
    const s = b.dataset.sorte as Sorte;
    if (!besoin[s]) {
      b.classList.remove('refus');
      void b.offsetWidth;
      b.classList.add('refus');
      return;
    }
    occupe = true;
    besoin[s]--;
    afficher();
    const colonne = b.parentElement!;
    const place = [...colonne.children].indexOf(b);
    if (!calme) {
      b.classList.add('sortie');
      await attendre(170);
    }
    const neuve = caisse();
    b.remove();
    colonne.prepend(neuve);
    // Les caisses du dessus descendent d'un cran.
    if (!calme) {
      const pas = neuve.offsetHeight + 6;
      [...colonne.children].slice(0, place + 1).forEach((x) =>
        x.animate([{ transform: `translateY(${-pas}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.35,.5,1)' }),
      );
    }
    if (Object.values(besoin).every((n) => !n)) {
      suivi.textContent = `${++faites} commande${faites > 1 ? 's expédiées' : ' expédiée'}`;
      titre.textContent = 'Expédiée !';
      await attendre(700);
      commander();
    }
    occupe = false;
  });
  commander();
};
export default stock;
