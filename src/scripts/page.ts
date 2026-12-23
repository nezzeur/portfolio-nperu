import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { monter } from './jeux';

// Défilement, recherche par techno, graphe du parcours et contact. La 3D arrive à part, dans scene.ts.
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

/* ---------- Projets : chaque panneau reçoit sa démo, puis tombe en place ---------- */

const panneaux = [...document.querySelectorAll<HTMLElement>('.place')];
panneaux.forEach(monter);

function poserPanneaux() {
  if (calme) return;
  for (const p of panneaux) {
    const c = p.parentElement!.getBoundingClientRect();
    if (c.top > innerHeight * 1.2 || c.bottom < 0) continue;
    const k = borne((c.top / innerHeight - 0.12) / 0.75);
    const chute = k * k;
    p.style.transform = chute ? `translateY(${-chute * 16}vh) rotate(${chute * 7}deg)` : '';
  }
}

/* ---------- Parcours : la trace descend de commit en commit ---------- */

const depot = document.querySelector<HTMLElement>('.depot')!;
const graphe = depot.querySelector<SVGSVGElement>('.graphe')!;
const trace = graphe.querySelector<SVGPathElement>('.trace')!;
const tete = graphe.querySelector<SVGCircleElement>('.tete')!;
const noeuds = [...depot.querySelectorAll<HTMLElement>('.journal > li')].map((li, i) => ({
  li,
  rond: graphe.querySelectorAll<SVGCircleElement>('.noeud')[i],
  x: 0,
  y: 0,
}));
let longueur = 0;
/** Table hauteur vers longueur de tracé, pour retrouver vite où en est la tête. */
let paliers: { l: number; x: number; y: number }[] = [];

function dessinerGraphe() {
  const largeur = graphe.clientWidth;
  const voies = [largeur * 0.2, largeur * 0.68];
  for (const n of noeuds) {
    n.x = voies[+n.li.dataset.voie!];
    n.y = n.li.offsetTop + parseFloat(getComputedStyle(n.li).getPropertyValue('--axe')) * parseFloat(getComputedStyle(n.li).fontSize);
  }
  for (const n of noeuds) {
    n.rond.setAttribute('cx', String(n.x));
    n.rond.setAttribute('cy', String(n.y));
  }
  let d = `M${noeuds[0].x} ${noeuds[0].y}`;
  noeuds.slice(1).forEach((n, i) => {
    const a = noeuds[i];
    // Un changement de voie se fait en courbe, au plus près du commit.
    const r = Math.min(46, (n.y - a.y) * 0.8);
    if (a.x === n.x) d += `L${n.x} ${n.y}`;
    else if (n.x > a.x) d += `C${a.x} ${a.y + r * 0.7} ${n.x} ${a.y + r * 0.3} ${n.x} ${a.y + r}L${n.x} ${n.y}`;
    else d += `L${a.x} ${n.y - r}C${a.x} ${n.y - r * 0.3} ${n.x} ${n.y - r * 0.7} ${n.x} ${n.y}`;
  });
  const tronc = noeuds.filter((n) => n.x === voies[0]);
  graphe.querySelector('.tronc')!.setAttribute('d', `M${voies[0]} ${tronc[0].y}V${tronc.at(-1)!.y}`);
  graphe.querySelector('.fond')!.setAttribute('d', d);
  trace.setAttribute('d', d);
  longueur = trace.getTotalLength();
  trace.style.strokeDasharray = `${longueur}`;
  paliers = Array.from({ length: 401 }, (_, i) => {
    const l = (longueur * i) / 400;
    const p = trace.getPointAtLength(l);
    return { l, x: p.x, y: p.y };
  });
  position = -1;
}

let position = -1;
function suivreGraphe() {
  if (!paliers.length) return;
  const c = depot.getBoundingClientRect();
  if (c.top > innerHeight || c.bottom < 0) return;
  const y = calme ? Infinity : innerHeight * 0.62 - c.top;
  if (y === position) return;
  position = y;
  let i = paliers.findIndex((p) => p.y >= y);
  if (i < 0) i = paliers.length - 1;
  const b = paliers[i];
  const a = paliers[Math.max(0, i - 1)];
  const k = b.y > a.y ? borne((y - a.y) / (b.y - a.y)) : 1;
  trace.style.strokeDashoffset = `${longueur - (a.l + (b.l - a.l) * k)}`;
  tete.setAttribute('cx', String(a.x + (b.x - a.x) * k));
  tete.setAttribute('cy', String(a.y + (b.y - a.y) * k));
  for (const n of noeuds) {
    n.li.classList.toggle('fait', n.y <= y + 4);
    n.rond.classList.toggle('fait', n.y <= y + 4);
  }
}
new ResizeObserver(dessinerGraphe).observe(depot);

/* ---------- Contact : la requête ouvre un e-mail déjà rempli ---------- */

const appel = document.querySelector<HTMLFormElement>('.appel')!;
appel.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(appel);
  const lire = (n: string) => String(f.get(n) ?? '').trim();
  const statut = appel.querySelector<HTMLElement>('.statut')!;
  const champ = appel.elements.namedItem('message') as HTMLTextAreaElement;
  const vide = !lire('message');
  champ.setAttribute('aria-invalid', String(vide));
  statut.classList.toggle('erreur', vide);
  if (vide) {
    statut.textContent = '400 Bad Request : il manque le message.';
    champ.focus();
    return;
  }
  const corps = lire('message') + (lire('de') ? `\n\n${lire('de')}` : '');
  statut.textContent = "202 Accepted : il reste à l'envoyer depuis ton logiciel de mail.";
  location.href = `${appel.getAttribute('action')}?subject=${encodeURIComponent(lire('sujet'))}&body=${encodeURIComponent(corps)}`;
});

function boucle(t: number) {
  lenis.raf(t);
  scene?.image(t);
  poserPanneaux();
  suivreGraphe();
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);
