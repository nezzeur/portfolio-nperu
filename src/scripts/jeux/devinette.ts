// LoLdle miniature : trouver un champion en comparant ses caractéristiques.
import { hasard, type Jeu } from './outils';

type Champion = [nom: string, role: string, ressource: string, portee: string, region: string, sortie: number];
const CHAMPIONS: Champion[] = [
  ['Ahri', 'Milieu', 'Mana', 'Distance', 'Ionia', 2011],
  ['Akali', 'Milieu', 'Énergie', 'Mêlée', 'Ionia', 2010],
  ['Ashe', 'Bas', 'Mana', 'Distance', 'Freljord', 2009],
  ['Caitlyn', 'Bas', 'Mana', 'Distance', 'Piltover', 2011],
  ['Darius', 'Haut', 'Mana', 'Mêlée', 'Noxus', 2012],
  ['Ekko', 'Jungle', 'Mana', 'Mêlée', 'Zaun', 2015],
  ['Garen', 'Haut', 'Aucune', 'Mêlée', 'Demacia', 2010],
  ['Jinx', 'Bas', 'Mana', 'Distance', 'Zaun', 2013],
  ['Katarina', 'Milieu', 'Aucune', 'Mêlée', 'Noxus', 2009],
  ['Lee Sin', 'Jungle', 'Énergie', 'Mêlée', 'Ionia', 2011],
  ['Lux', 'Milieu', 'Mana', 'Distance', 'Demacia', 2010],
  ['Nautilus', 'Support', 'Mana', 'Mêlée', 'Bilgewater', 2012],
  ['Teemo', 'Haut', 'Mana', 'Distance', 'Bandle', 2009],
  ['Thresh', 'Support', 'Mana', 'Distance', 'Îles obscures', 2013],
  ['Vi', 'Jungle', 'Mana', 'Mêlée', 'Piltover', 2012],
  ['Yasuo', 'Milieu', 'Flux', 'Mêlée', 'Ionia', 2013],
];
const ESSAIS = 5;

const devinette: Jeu = (el) => {
  el.innerHTML = `
    <p class="j-titre" aria-live="polite"></p>
    <div class="j-grille-lol" role="table" aria-label="Essais">
      <div class="j-essai j-tetes" role="row">${['Nom', 'Rôle', 'Ressource', 'Portée', 'Région', 'Sortie'].map((t) => `<span role="columnheader">${t}</span>`).join('')}</div>
      <div class="j-essais" role="rowgroup"></div>
    </div>
    <div class="j-noms">${CHAMPIONS.map(([n], i) => `<button type="button" class="touche" data-i="${i}">${n}</button>`).join('')}</div>
    <button type="button" class="touche lime j-rejouer" hidden>Rejouer</button>`;
  const titre = el.querySelector<HTMLElement>('.j-titre')!;
  const essais = el.querySelector<HTMLElement>('.j-essais')!;
  const noms = el.querySelector<HTMLElement>('.j-noms')!;
  const rejouer = el.querySelector<HTMLButtonElement>('.j-rejouer')!;
  let secret = CHAMPIONS[0];
  let n = 0;

  function commencer() {
    secret = CHAMPIONS[hasard(CHAMPIONS.length)];
    n = 0;
    titre.textContent = 'Quel champion se cache ici ?';
    essais.innerHTML = Array.from({ length: ESSAIS }, () => `<div class="j-essai" role="row">${'<span role="cell"></span>'.repeat(6)}</div>`).join('');
    noms.querySelectorAll('button').forEach((b) => (b.disabled = false));
    noms.hidden = false;
    rejouer.hidden = true;
  }

  noms.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    const c = CHAMPIONS[+b.dataset.i!];
    b.disabled = true;
    [...essais.children[n].children].forEach((case_, k) => {
      const juste = c[k] === secret[k];
      const fleche = k === 5 && !juste ? (secret[5] > c[5] ? '↑ ' : '↓ ') : '';
      case_.textContent = fleche + c[k];
      case_.className = juste ? 'juste' : 'faux';
      (case_ as HTMLElement).style.setProperty('--k', String(k));
    });
    n++;
    const gagne = c === secret;
    if (!gagne && n < ESSAIS) {
      titre.textContent = `Encore ${ESSAIS - n} essai${ESSAIS - n > 1 ? 's' : ''}.`;
      return;
    }
    titre.textContent = gagne ? `${secret[0]}, trouvé en ${n} essai${n > 1 ? 's' : ''} !` : `Perdu, c'était ${secret[0]}.`;
    noms.hidden = true;
    rejouer.hidden = false;
    rejouer.focus({ preventScroll: true });
  });
  rejouer.addEventListener('click', commencer);
  commencer();
};
export default devinette;
