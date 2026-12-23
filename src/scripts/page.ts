// Chargement, stack élastique et montée du parcours. La 3D arrive à part, dans scene.ts.
const racine = document.documentElement;
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------- Chargement ---------- */

const rideau = document.querySelector<HTMLElement>('.chargement')!;
const compteur = rideau.querySelector<HTMLElement>('.compteur')!;
const toile = document.querySelector<HTMLCanvasElement>('.toile')!;

let cible = 0;
let affiche = 0;
let arrive: () => void;
const cent = new Promise<void>((r) => (arrive = r));

/** Le nombre s'élargit avec la progression, jusqu'à remplir l'écran à 100. */
let vu = 0;
function compter(t: number) {
  // Calé sur le temps, pas sur le nombre d'images : même durée sur une machine lente.
  const f = vu ? Math.min((t - vu) / 16.7, 12) : 1;
  vu = t;
  affiche += Math.max(0.35 * f, (cible - affiche) * (1 - 0.925 ** f));
  affiche = Math.min(affiche, cible);
  const n = Math.floor(affiche);
  const texte = String(n);
  if (compteur.textContent !== texte) compteur.innerHTML = [...texte].map((c) => `<span>${c}</span>`).join('');
  const plein = rideau.clientWidth * 0.95;
  const part = 0.16 + 0.84 * (affiche / 100) ** 1.4;
  compteur.style.transform = `scaleX(${(plein * part) / compteur.offsetWidth})`;
  if (n >= 100) arrive();
  else requestAnimationFrame(compter);
}

async function charger() {
  const anime = racine.classList.contains('charge');
  await document.fonts.load('800 100px F4llen').catch(() => {});
  cible = 18;
  if (anime) requestAnimationFrame(compter);
  let scene: { entrer: () => void } | null = null;
  try {
    await document.fonts.load('500 20px F4llen');
    cible = 34;
    const { demarrerScene } = await import('./scene');
    cible = 72;
    // Laisse le compteur se dessiner avant le montage, qui bloque un court instant.
    await attendre(60);
    scene = demarrerScene(toile, JSON.parse(toile.dataset.technos!), calme);
    racine.classList.add('en3d');
  } catch (e) {
    console.warn('3D indisponible, version à plat affichée.', e);
  }
  cible = 100;
  if (anime) {
    await cent;
    await attendre(180);
    rideau.classList.add('tombe');
    await attendre(420);
  }
  scene?.entrer();
  if (anime) {
    await attendre(500);
    racine.classList.remove('charge');
  }
}
charger();

/* ---------- Stack élastique ---------- */

const rangs = [...document.querySelectorAll<HTMLElement>('.rang')].map((el) => ({
  el,
  mots: [...el.children].map((li) => ({
    li: li as HTMLElement,
    texte: li.firstElementChild as HTMLElement,
    n: 0,
    poids: 1,
  })),
  large: 0,
  souris: null as number | null,
  dernier: -1,
}));
const petit = matchMedia('(max-width: 44rem)');

function mesurerRangs() {
  for (const r of rangs) {
    r.el.classList.remove('elastique');
    r.el.style.fontSize = '';
    for (const q of r.mots) {
      q.li.style.width = '';
      q.texte.style.transform = '';
    }
    if (petit.matches) continue;
    r.el.classList.add('elastique');
    r.el.style.fontSize = '100px';
    const brut = r.mots.map((q) => q.texte.offsetWidth);
    r.large = r.el.clientWidth;
    const corps = (100 * r.large) / (brut.reduce((a, b) => a + b, 0) * 1.09);
    r.el.style.fontSize = `${corps}px`;
    r.mots.forEach((q, i) => (q.n = (brut[i] * corps) / 100));
    r.dernier = -1;
  }
}

function dessinerRangs() {
  if (petit.matches) return;
  for (const r of rangs) {
    const c = r.el.getBoundingClientRect();
    if (c.bottom < 0 || c.top > innerHeight) continue;
    // Au défilement, une vague traverse la ligne puis s'éteint ; la souris prend le relais.
    const p = borne((innerHeight - c.top) / (innerHeight * 0.62));
    const vague = calme ? 0 : 1 - p;
    let total = 0;
    let x = 0;
    let agite = 0;
    for (const q of r.mots) {
      const centre = (x + q.n / 2) / r.large;
      x += q.n;
      let v = 1 + 2.6 * vague * Math.exp(-((centre - p * 1.1) ** 2) / 0.03);
      if (r.souris !== null) v = 1 + 0.95 * Math.exp(-((centre - r.souris) ** 2) / 0.02);
      agite += Math.abs(v - q.poids);
      q.poids += (v - q.poids) * 0.16;
      total += q.n * q.poids;
    }
    if (agite < 0.003 && r.dernier === r.large) continue;
    r.dernier = r.large;
    const espace = (r.large * 0.09) / 1.09 / Math.max(1, r.mots.length - 1);
    const dispo = r.large - espace * (r.mots.length - 1);
    for (const q of r.mots) {
      const l = (dispo * q.n * q.poids) / total;
      q.li.style.width = `${l}px`;
      q.texte.style.transform = `scaleX(${l / q.n})`;
    }
  }
}
for (const r of rangs) {
  r.el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || calme) return;
    const c = r.el.getBoundingClientRect();
    r.souris = (e.clientX - c.left) / c.width;
  });
  r.el.addEventListener('pointerleave', () => (r.souris = null));
}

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

function boucle() {
  dessinerRangs();
  dessinerMontee();
  requestAnimationFrame(boucle);
}
document.fonts.ready.then(() => {
  mesurerRangs();
  boucle();
});
let delai = 0;
addEventListener('resize', () => {
  clearTimeout(delai);
  delai = window.setTimeout(mesurerRangs, 140);
});
