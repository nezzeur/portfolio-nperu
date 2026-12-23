import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

// Défilement et montée du parcours. La 3D arrive à part, dans scene.ts.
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
