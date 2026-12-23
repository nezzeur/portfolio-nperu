import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

// Défilement, recherche par techno et montée du parcours. La 3D arrive à part, dans scene.ts.
const racine = document.documentElement;
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- Défilement et 3D ---------- */

// Le défilement passe par le même fil que la 3D : objets et page avancent sur la même image.
const lenis = new Lenis({ lerp: 0.12, anchors: { duration: 1.3 }, stopInertiaOnNavigate: true });

let scene: Awaited<ReturnType<typeof import('./scene')['demarrerScene']>> | null = null;

async function charger() {
  const toile = document.querySelector<HTMLCanvasElement>('.toile')!;
  try {
    const [{ demarrerScene }] = await Promise.all([import('./scene'), document.fonts.load('500 20px F4llen')]);
    scene = await demarrerScene(toile, JSON.parse(toile.dataset.technos!), calme);
    racine.classList.add('en3d');
    scene.entrer();
  } catch (e) {
    console.warn('3D indisponible, version à plat affichée.', e);
  }
  racine.classList.remove('attend');
}
charger();

/* ---------- Stack : chaque touche lance une recherche dans les projets ---------- */

const requete = document.querySelector<HTMLElement>('.requete')!;
const mot = requete.querySelector<HTMLElement>('.mot')!;
const touches = [...requete.querySelectorAll<HTMLButtonElement>('[data-techno]')];
const reponse = requete.querySelector<HTMLElement>('.reponse')!;
const lignes = [...requete.querySelectorAll<HTMLElement>('.lignes li')].map((li) => ({
  li,
  stack: JSON.parse(li.dataset.stack!) as string[],
}));
let choisie = requete.dataset.depart!;
let frappe = 0;

/** Efface le mot affiché, puis tape le nouveau. */
function taper(texte: string) {
  clearTimeout(frappe);
  if (calme) {
    mot.textContent = texte;
    return;
  }
  let commun = 0;
  const avant = mot.textContent!;
  while (commun < avant.length && avant[commun] === texte[commun]) commun++;
  const pas = () => {
    const vu = mot.textContent!;
    if (vu.length > commun && !texte.startsWith(vu)) mot.textContent = vu.slice(0, -1);
    else if (vu.length < texte.length) mot.textContent = texte.slice(0, vu.length + 1);
    else return;
    frappe = window.setTimeout(pas, 26);
  };
  pas();
}

function choisir(techno: string) {
  if (techno === choisie) return;
  choisie = techno;
  for (const t of touches) t.setAttribute('aria-pressed', String(t.dataset.techno === techno));
  taper(techno);
  let n = 0;
  for (const { li, stack } of lignes) {
    const garde = stack.includes(techno);
    li.hidden = !garde;
    li.classList.remove('arrive');
    if (!garde) continue;
    li.style.setProperty('--rang', String(n++));
    // Relit la mise en page pour que l'animation reparte de zéro.
    void li.offsetWidth;
    li.classList.add('arrive');
  }
  requete.querySelector('.nombre')!.textContent = String(n);
  requete.querySelector('.unite')!.textContent = n > 1 ? 'lignes' : 'ligne';
  requete.querySelector<HTMLElement>('.lignes')!.hidden = !n;
  requete.querySelector<HTMLElement>('.vide')!.hidden = !!n;
}

// Démonstration : les touches s'enfoncent seules jusqu'au premier geste du visiteur.
let demo = 0;
let enVue = false;
let main = calme || matchMedia('(max-width: 44rem)').matches;
function prendreLaMain() {
  main = true;
  clearInterval(demo);
  reponse.setAttribute('aria-live', 'polite');
}
new IntersectionObserver(
  ([e]) => {
    enVue = e.isIntersecting;
    clearInterval(demo);
    if (enVue && !main) {
      const visite = ['Python', 'JavaScript', 'Laravel', 'Firebase', 'HTML et CSS', 'C#', 'Java'];
      demo = window.setInterval(() => choisir(visite[(visite.indexOf(choisie) + 1) % visite.length]), 2400);
    }
  },
  { threshold: 0.45 },
).observe(requete);

requete.addEventListener('click', (e) => {
  const t = (e.target as Element).closest<HTMLButtonElement>('.touche');
  if (!t) return;
  prendreLaMain();
  const autres = touches.filter((x) => x.dataset.techno !== choisie);
  choisir(t.dataset.techno ?? autres[Math.floor(Math.random() * autres.length)].dataset.techno!);
});
requete.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && prendreLaMain());

// Le vrai clavier marche aussi : une lettre passe d'une techno à l'autre parmi celles qui commencent par elle.
addEventListener('keydown', (e) => {
  if (!enVue || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
  const noms = touches.map((t) => t.dataset.techno!).filter((n) => n[0].toLowerCase() === e.key.toLowerCase());
  if (!noms.length) return;
  prendreLaMain();
  choisir(noms[(noms.indexOf(choisie) + 1) % noms.length]);
});

/* ---------- Parcours : la balle monte une marche par étape ---------- */

const montee = document.querySelector<HTMLElement>('.montee')!;
const marches = [...montee.querySelectorAll<HTMLElement>('.marche')];
const balle = montee.querySelector<HTMLElement>('.balle')!;
const plate = matchMedia('(max-width: 62rem)');

function dessinerMontee() {
  if (plate.matches || calme) {
    marches.forEach((x) => (x.style.transform = ''));
    return;
  }
  const c = montee.getBoundingClientRect();
  if (c.bottom < 0 || c.top > innerHeight) return;
  const p = borne((innerHeight * 0.45 - c.top) / (c.height - innerHeight * 0.75));
  const pos = p * marches.length;
  marches.forEach((x, i) => {
    const a = borne(pos - i, 0, 0.55) / 0.55;
    const e = 1 - (1 - a) ** 3;
    x.style.transform = `translateY(${(1 - e) * 102}%)`;
  });
  // Saut entre deux marches pendant la seconde moitié de chaque étape.
  const i = Math.min(marches.length - 1, Math.max(0, Math.floor(pos - 0.35)));
  const s = i === marches.length - 1 ? 0 : borne((pos - 0.35 - i - 0.55) / 0.45);
  const de = marches[i];
  const vers = marches[Math.min(marches.length - 1, i + 1)];
  const r = balle.offsetHeight;
  const haut = (x: HTMLElement) => x.offsetTop - r;
  const milieu = (x: HTMLElement) => x.offsetLeft + x.offsetWidth - r * 1.4;
  const x = milieu(de) + (milieu(vers) - milieu(de)) * s;
  const y = haut(de) + (haut(vers) - haut(de)) * s - Math.sin(s * Math.PI) * 130;
  const arrivee = borne((pos - 0.2) / 0.35);
  const tombe = (1 - arrivee) ** 2 * -innerHeight;
  const plat = Math.max(0, 1 - Math.min(s, 1 - s) / 0.12) * (s > 0 && s < 1 ? 0.22 : 0);
  balle.style.transform = `translate(${x}px, ${y + tombe}px) scale(${1 + plat}, ${1 - plat})`;
}

function boucle(t: number) {
  lenis.raf(t);
  scene?.image(t);
  dessinerMontee();
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);
