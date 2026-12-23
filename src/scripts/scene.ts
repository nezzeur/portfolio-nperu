// Scène 3D unique, posée dans un canvas fixe au-dessus des fonds et sous les textes.
// Une unité vaut un pixel CSS au plan z = 0 : les objets se placent d'après des éléments de la page.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import Matter from 'matter-js';
import { creerMatieres, lettre, pastille, GLYPHES } from './matieres';
import { creerObjet, type Objet } from './objets';

const { Engine, Bodies, Body, Composite, Constraint, Sleeping, Query } = Matter;
const PAS = 1000 / 60;
const NOM = [[...'Noa'], [...'Peru']];
const PROFONDEUR = 240;

type Piece = {
  corps: Matter.Body;
  noeud: THREE.Object3D;
  tourne: THREE.Vector3;
  tours: THREE.Vector3;
  /** Pas physique précédent, pour interpoler sur les écrans à plus de 60 Hz. */
  av: { x: number; y: number; a: number };
};
const piece = (corps: Matter.Body, noeud: THREE.Object3D, vrille = 0): Piece => {
  const v = () => (Math.random() - 0.5) * vrille;
  const p = { corps, noeud, tours: new THREE.Vector3(), tourne: new THREE.Vector3(v(), v(), 0), av: { x: 0, y: 0, a: 0 } };
  retenir(p);
  return p;
};
const retenir = (p: Piece) => {
  p.av.x = p.corps.position.x;
  p.av.y = p.corps.position.y;
  p.av.a = p.corps.angle;
};

/** Rend la main au navigateur entre deux étapes du montage, pour ne pas figer la page. */
const souffler = () => new Promise<void>((r) => setTimeout(r));

export async function demarrerScene(canvas: HTMLCanvasElement, technos: string[], calme: boolean) {
  const rendu = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  rendu.toneMapping = THREE.NeutralToneMapping;
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(rendu);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(38, 1, 50, 8000);
  const soleil = new THREE.DirectionalLight('#ffffff', 2.3);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(1024, 1024);
  soleil.shadow.radius = 3;
  soleil.shadow.normalBias = 1.2;
  soleil.shadow.bias = -0.0004;
  scene.add(soleil, soleil.target);

  // Mur invisible qui reçoit les ombres : les objets semblent posés devant la page.
  const mur = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.32 }));
  mur.receiveShadow = true;
  scene.add(mur);

  const m = creerMatieres();
  const el = {
    piste: document.querySelector<HTMLElement>('.ouverture')!,
    ecran: document.querySelector<HTMLElement>('.ouverture-ecran')!,
    nom: document.querySelector<HTMLElement>('.nom')!,
    fin: document.querySelector<HTMLElement>('.cloture')!,
    sol: document.querySelector<HTMLElement>('.cloture .mention')!,
  };

  let L = 1;
  let H = 1;
  let finesse = Math.min(devicePixelRatio, 1.5);

  /* ---------- Lettres ---------- */

  const geos: Record<string, THREE.BufferGeometry> = {};
  for (const c of new Set(NOM.flat())) {
    geos[c] = lettre(c, PROFONDEUR);
    await souffler();
  }
  const maille = (c: string, mat: THREE.Material) => {
    const k = new THREE.Mesh(geos[c], mat);
    k.castShadow = k.receiveShadow = true;
    return k;
  };

  const heros = new THREE.Group();
  const lettres = NOM.flatMap((mot, i) =>
    mot.map((c, j) => {
      const noeud = maille(c, i ? m.lime : m.betonLettre);
      heros.add(noeud);
      return {
        c, i, j, noeud, g: GLYPHES[c],
        poids: 1, x: 0, y: 0, l: 1, h: 1, ech: 1, etire: 1,
        // Chute d'arrivée : décalage vertical, vitesse, écrasement à l'impact.
        dy: calme ? 0 : -9999, vy: 0, ecrase: 0, depart: 0,
        corps: null as Matter.Body | null,
      };
    }),
  );

  /* ---------- Pastilles ---------- */

  const etroit = () => L < 700;
  function creerPastilles(groupe: THREE.Group, n: number, taille: number, surLime = false) {
    return technos.slice(0, n).map((t, i) => {
      const styles: [THREE.Material, string][] = surLime
        ? [[m.graphite, '#C6FF3D'], [m.blanc, '#1B1D1F'], [m.fonte, '#F1F2EF']]
        : [[m.lime, '#1B1D1F'], [m.blanc, '#1B1D1F'], [m.fonte, '#F1F2EF']];
      const p = pastille(t, taille, ...styles[i % 3]);
      groupe.add(p.groupe);
      p.groupe.visible = false;
      return p;
    });
  }

  /* ---------- Physique ---------- */

  const moteur = () => {
    const e = Engine.create({ enableSleeping: true });
    e.gravity.y = 1.25;
    return e;
  };
  const melange = (n: number) => [...Array(n).keys()].sort(() => Math.random() - 0.5);

  const reveiller = (liste: Piece[]) => liste.forEach((p) => Sleeping.set(p.corps, false));
  const dorment = (liste: Piece[]) => liste.every((p) => p.corps.isSleeping);

  function poser(p: Piece, part: number, dz = 0) {
    const { x, y } = p.corps.position;
    const { av } = p;
    p.noeud.position.set(av.x + (x - av.x) * part - L / 2, H / 2 - av.y - (y - av.y) * part, dz);
    p.noeud.rotation.set(p.tours.x, p.tours.y, -av.a - (p.corps.angle - av.a) * part);
  }

  // Accueil
  const mA = moteur();
  let past: ReturnType<typeof creerPastilles> = [];
  let taillePast = 0;
  let pieces: Piece[] = [];
  let murs: Matter.Body[] = [];
  let etat: 'attente' | 'pose' | 'chute' = calme ? 'pose' : 'attente';
  let debutPast = Infinity;
  let pret = false;

  /** Recule le nom de sa demi-épaisseur : la face avant tombe pile sur les marges de la page. */
  const recul3D = () => lettres[0].ech * (PROFONDEUR / 2 + 14);

  /** Place les lettres pour remplir la largeur du bloc .nom, selon leur poids élastique. */
  function placerLettres() {
    const cadre = el.nom.getBoundingClientRect();
    const haut = cadre.top - el.ecran.getBoundingClientRect().top;
    const deux = etroit();
    const somme = (t: number[]) => t.reduce((a, b) => a + b, 0);
    const espace = deux ? 0 : 300;
    const chasse = (i: number) => somme(lettres.filter((q) => q.i === i).map((q) => q.g.l));
    let base = haut;
    for (const i of [0, 1]) {
      const groupe = lettres.filter((q) => q.i === i);
      const totalU = deux ? chasse(i) : chasse(0) + chasse(1) + espace;
      // Bord visible des lettres, sans leur approche, calé sur les marges.
      const ligne = deux ? groupe : lettres;
      const debut = ligne[0].g.b[0];
      const der = ligne[ligne.length - 1].g;
      const ech = cadre.width / (totalU - debut - (der.l - der.b[2]));
      const large = chasse(i) * ech;
      const s = somme(groupe.map((q) => q.g.l * q.poids));
      let x = cadre.left - debut * ech + (deux || i === 0 ? 0 : (chasse(0) + espace) * ech);
      if (deux) base += 765 * ech + (i ? 14 : 0);
      else base = haut + 765 * ech;
      for (const q of groupe) {
        const l = (large * q.g.l * q.poids) / s;
        const r = l / (q.g.l * ech);
        const [x0, y0, x1, y1] = q.g.b;
        q.ech = ech;
        q.etire = r;
        q.l = (x1 - x0) * ech * r;
        q.h = (y1 - y0) * ech;
        q.x = x + ((x0 + x1) / 2) * ech * r;
        q.y = base - ((y0 + y1) / 2) * ech;
        x += l;
        if (etat === 'pose' && q.corps) ajuster(q.corps, q.l * 0.96, q.h, q.x, q.y);
      }
    }
  }

  const dims = new WeakMap<Matter.Body, [number, number]>();
  function fixer(b: Matter.Body) {
    Object.assign(b, { mass: Infinity, inverseMass: 0, inertia: Infinity, inverseInertia: 0 });
  }
  function ajuster(b: Matter.Body, l: number, h: number, x: number, y: number) {
    const [l0, h0] = dims.get(b)!;
    if (Math.abs(l0 - l) > 0.05 || Math.abs(h0 - h) > 0.05) {
      Body.scale(b, l / l0, h / h0);
      dims.set(b, [l, h]);
      fixer(b);
    }
    Body.setPosition(b, { x, y });
  }

  function monterAccueil() {
    Composite.clear(mA.world, false);
    pieces = [];
    // Après une chute, les anciens corps ne correspondent plus aux lettres.
    for (const q of lettres) q.corps = null;
    // Les pastilles ne sont refaites que si leur taille change.
    const corpsPast = etroit() ? 12 : Math.round(Math.min(19, Math.max(13, L * 0.0125)));
    if (corpsPast !== taillePast) {
      taillePast = corpsPast;
      for (const p of past) heros.remove(p.groupe);
      past = calme ? [] : creerPastilles(heros, etroit() ? 9 : technos.length, corpsPast);
    }
    for (const p of past) p.groupe.visible = false;
    placerLettres();
    for (const q of lettres) {
      q.corps = Bodies.rectangle(q.x, q.y, q.l * 0.96, q.h, { isStatic: true, friction: 0.6 });
      dims.set(q.corps, [q.l * 0.96, q.h]);
      Composite.add(mA.world, q.corps);
      q.noeud.rotation.set(0, 0, 0);
    }
    // Les côtés suivent le nom : aucune pastille ne se coince entre une lettre et le bord.
    const bord = Math.max(0, el.nom.getBoundingClientRect().left - 6);
    const bas = Math.max(...lettres.map((q) => q.y + q.h / 2));
    murs = [
      Bodies.rectangle(L / 2, bas + 100, L * 3, 200, { isStatic: true }),
      Bodies.rectangle(bord - 100, 0, 200, H * 12, { isStatic: true }),
      Bodies.rectangle(L - bord + 100, 0, 200, H * 12, { isStatic: true }),
    ];
    Composite.add(mA.world, murs);
  }

  function lacherPastilles() {
    const rang = melange(past.length);
    past.forEach((p, i) => {
      const part = (rang[i] + 0.2 + 0.6 * Math.random()) / past.length;
      const corps = Bodies.rectangle(p.l / 2 + 8 + part * (L - p.l - 16), -80 - i * 75, p.l, p.h, {
        chamfer: { radius: p.h / 2 - 1 }, restitution: 0.35, friction: 0.45, frictionAir: 0.012, angle: (Math.random() - 0.5) * 0.9,
      });
      p.groupe.visible = true;
      pieces.push(piece(corps, p.groupe));
      Composite.add(mA.world, corps);
    });
  }

  /** Les lettres arrivent d'en haut, l'une après l'autre, puis les pastilles. */
  function entree(t: number) {
    etat = 'pose';
    monterAccueil();
    if (calme) return;
    const ordre = melange(lettres.length);
    lettres.forEach((q, i) => {
      q.dy = -H * 1.1;
      q.vy = 0;
      q.depart = t + ordre[i] * 75;
    });
    debutPast = t + 1250;
  }

  /** Le sol cède : lettres et pastilles deviennent libres et tombent hors de l'écran. */
  function ceder() {
    etat = 'chute';
    debutPast = Infinity;
    reveiller(pieces);
    Composite.remove(mA.world, murs[0]);
    for (const q of lettres) {
      Composite.remove(mA.world, q.corps!);
      const corps = Bodies.rectangle(q.x, q.y + q.dy, q.l * 0.9, q.h * 0.96, { frictionAir: 0.004, restitution: 0.2 });
      Body.setAngularVelocity(corps, (Math.random() - 0.5) * 0.09);
      Body.setVelocity(corps, { x: (Math.random() - 0.5) * 3, y: -2 - Math.random() * 7 });
      q.corps = corps;
      pieces.push(piece(corps, q.noeud, 0.09));
      Composite.add(mA.world, corps);
    }
  }

  /* ---------- Contact : tout ce qui est tombé arrive ici ---------- */

  const fin = new THREE.Group();
  const mC = moteur();
  let piecesC: Piece[] = [];
  let pretC = false;
  let lacheC = false;
  let nuC: THREE.Object3D[] = [];
  function monterContact() {
    Composite.clear(mC.world, false);
    nuC.forEach((n) => fin.remove(n));
    nuC = [];
    piecesC = [];
    pretC = true;
    lacheC = false;
    const f = el.fin.getBoundingClientRect();
    const sol = el.sol.getBoundingClientRect().top - f.top - 18;
    const fixe = { isStatic: true, friction: 0.8 };
    Composite.add(mC.world, [
      Bodies.rectangle(L / 2, sol + 150, L * 3, 300, fixe),
      Bodies.rectangle(-122, 0, 300, 20000, fixe),
      Bodies.rectangle(L + 122, 0, 300, 20000, fixe),
    ]);
    const ech = Math.min(L * 0.13, 200) / 1000 * (etroit() ? 1.35 : 1);
    const suite = NOM.flat();
    const rang = melange(suite.length);
    suite.forEach((c, i) => {
      const [x0, y0, x1, y1] = GLYPHES[c].b;
      const noeud = maille(c, i < 3 ? m.betonLettre : m.graphite);
      noeud.scale.setScalar(ech);
      fin.add(noeud);
      nuC.push(noeud);
      const corps = Bodies.rectangle(L * ((rang[i] + 0.5) / suite.length), -100 - i * 130, (x1 - x0) * ech * 0.95, (y1 - y0) * ech * 0.95, {
        restitution: 0.15, friction: 0.6, density: 0.003, angle: (Math.random() - 0.5) * 2,
      });
      piecesC.push(piece(corps, noeud));
    });
    const p = creerPastilles(fin, etroit() ? 7 : 14, etroit() ? 12 : 17, true);
    p.forEach((q, i) => {
      q.groupe.visible = true;
      nuC.push(q.groupe);
      const corps = Bodies.rectangle(L * (0.1 + 0.8 * Math.random()), -900 - i * 80, q.l, q.h, {
        chamfer: { radius: q.h / 2 - 1 }, restitution: 0.3, friction: 0.45, angle: Math.random(),
      });
      piecesC.push(piece(corps, q.groupe));
    });
    Composite.add(mC.world, piecesC.map((q) => q.corps));
  }

  /* ---------- Projets ---------- */

  const vitrine = new THREE.Group();
  const montrer = (article: HTMLElement) => {
    const objet: Objet = creerObjet(article.dataset.objet!, m);
    const pivot = new THREE.Group();
    pivot.add(objet.groupe);
    vitrine.add(pivot);
    return { article, place: article.querySelector<HTMLElement>('.place')!, objet, pivot, elan: 0, rx: 0, ry: 0, visible: false };
  };
  const projets: ReturnType<typeof montrer>[] = [];
  for (const article of document.querySelectorAll<HTMLElement>('.projet[data-objet]')) {
    projets.push(montrer(article));
    await souffler();
  }

  scene.add(heros, vitrine, fin);

  /* ---------- Pointeur ---------- */

  const souris = { x: 0, y: 0, dedans: false, nx: 0, ny: 0 };
  const vue = { x: 0, y: 0 };
  let prise: { monde: Matter.World; lien: Matter.Constraint; origine: HTMLElement } | null = null;
  let tournage: { p: (typeof projets)[number]; x: number; y: number } | null = null;
  const rayon = new THREE.Raycaster();

  function corpsSous(x: number, y: number) {
    for (const [origine, monde, liste] of [[el.fin, mC.world, piecesC], [el.ecran, mA.world, etat === 'pose' ? pieces : []]] as const) {
      const r = origine.getBoundingClientRect();
      if (y < r.top || y > r.bottom || !liste.length) continue;
      const p = { x: x - r.left, y: y - r.top };
      const b = Query.point(liste.map((q) => q.corps), p)[0];
      if (b) return { b, p, monde, origine };
    }
    return null;
  }
  function objetSous(x: number, y: number) {
    rayon.setFromCamera(new THREE.Vector2((x / L) * 2 - 1, 1 - (y / H) * 2), camera);
    for (const p of projets) {
      if (!p.visible) continue;
      const t = rayon.intersectObject(p.pivot, true)[0];
      if (t) return { p, cible: t.object };
    }
    return null;
  }
  const interactif = (e: Event) => !!(e.target as Element).closest?.('a, button');

  // La recherche de l'objet survolé coûte cher : une seule par image, faite dans la boucle.
  let survol = false;
  let aChercher = false;

  if (!calme) {
    addEventListener('pointermove', (e) => {
      souris.x = e.clientX;
      souris.y = e.clientY;
      souris.dedans = true;
      if (e.pointerType === 'mouse') {
        souris.nx = (e.clientX / L) * 2 - 1;
        souris.ny = (e.clientY / H) * 2 - 1;
      }
      if (prise) {
        const r = prise.origine.getBoundingClientRect();
        prise.lien.pointA = { x: e.clientX - r.left, y: e.clientY - r.top };
        if (prise.lien.bodyB) Sleeping.set(prise.lien.bodyB, false);
      } else if (tournage) {
        tournage.p.ry += (e.clientX - tournage.x) * 0.009;
        tournage.p.rx += (e.clientY - tournage.y) * 0.006;
        tournage.p.elan = (e.clientX - tournage.x) * 0.009;
        tournage.x = e.clientX;
        tournage.y = e.clientY;
      } else if (e.pointerType === 'mouse') {
        survol = !interactif(e);
        aChercher = true;
      }
    });
    addEventListener('pointerdown', (e) => {
      if (interactif(e) || e.button) return;
      const c = corpsSous(e.clientX, e.clientY);
      if (c) {
        Sleeping.set(c.b, false);
        const lien = Constraint.create({
          pointA: c.p, bodyB: c.b, pointB: { x: c.p.x - c.b.position.x, y: c.p.y - c.b.position.y }, length: 0, stiffness: 0.16, damping: 0.12,
        });
        Composite.add(c.monde, lien);
        prise = { monde: c.monde, lien, origine: c.origine };
        document.documentElement.classList.add('tenu');
        return;
      }
      const o = objetSous(e.clientX, e.clientY);
      if (!o) return;
      if (!o.p.objet.clic?.(o.cible) && e.pointerType !== 'mouse') o.p.elan = 0.22;
      if (e.pointerType === 'mouse') {
        tournage = { p: o.p, x: e.clientX, y: e.clientY };
        document.documentElement.classList.add('tenu');
      }
    });
    const lacher = (e: PointerEvent) => {
      if (prise) Composite.remove(prise.monde, prise.lien);
      prise = null;
      tournage = null;
      document.documentElement.classList.remove('tenu');
      if (e.pointerType !== 'mouse') souris.dedans = false;
    };
    addEventListener('pointerup', lacher);
    addEventListener('pointercancel', lacher);
    document.documentElement.addEventListener('pointerleave', () => (souris.dedans = false));
    // Pas de sélection de texte en tirant un objet, et sur écran tactile seule une pièce bloque le défilement.
    addEventListener('selectstart', (e) => (prise || tournage) && e.preventDefault());
    addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      if (!interactif(e) && corpsSous(t.clientX, t.clientY)) e.preventDefault();
    }, { passive: false });
  }

  /* ---------- Dimensions ---------- */

  function dimensionner() {
    const l = document.documentElement.clientWidth;
    const h = innerHeight;
    if (!l || !h) return;
    const large = l !== L;
    L = l;
    H = h;
    rendu.setPixelRatio(finesse);
    rendu.setSize(L, H, false);
    camera.aspect = L / H;
    const recul = H / 2 / Math.tan(THREE.MathUtils.degToRad(19));
    camera.near = recul * 0.2;
    camera.far = recul * 3;
    camera.userData.recul = recul;
    camera.updateProjectionMatrix();
    mur.scale.set(L * 3, H * 3, 1);
    soleil.position.set(-L * 0.28, H * 0.75, recul * 0.8);
    const o = soleil.shadow.camera;
    o.left = -L * 0.75;
    o.right = L * 0.75;
    o.top = H * 0.85;
    o.bottom = -H * 0.85;
    o.near = 10;
    o.far = recul * 3;
    o.updateProjectionMatrix();
    if (etat === 'pose') {
      monterAccueil();
      lettres.forEach((q) => (q.dy = 0));
      if (!calme && debutPast === -1) lacherPastilles();
    }
    if (large && pretC) monterContact();
    immobiles = 0;
  }
  let delai = 0;
  // Suit la largeur utile et non la fenêtre : une barre de défilement qui apparaît compte aussi.
  new ResizeObserver(() => {
    if (document.documentElement.clientWidth !== L) planifier();
  }).observe(document.documentElement);
  addEventListener('resize', planifier);
  function planifier() {
    // La barre d'adresse mobile change la hauteur en plein défilement : ignorée.
    if (document.documentElement.clientWidth === L && L < 900 && Math.abs(innerHeight - H) < 160) return;
    clearTimeout(delai);
    delai = window.setTimeout(dimensionner, 160);
  }

  /* ---------- Boucle ---------- */

  let avant = 0;
  let reste = 0;
  let vide = false;
  let immobiles = 0;
  let mesures: number[] = [];

  function image(t: number) {
    const ecoule = t - (avant || t);
    const dt = Math.min(ecoule, 100);
    avant = t;
    const f = dt / PAS;
    const s = t / 1000;

    const rE = el.ecran.getBoundingClientRect();
    const rP = el.piste.getBoundingClientRect();
    const rF = el.fin.getBoundingClientRect();
    const course = Math.max(1, rP.height - H);
    const avance = -rP.top / course;

    /* Accueil */
    heros.visible = rE.bottom > -H * 0.1 && etat !== 'attente';
    if (!calme && etat === 'pose' && avance > 0.3) ceder();
    // Arrivée directe plus bas dans la page : le nom attend qu'on remonte pour tomber.
    else if (pret && ((etat === 'attente' && avance < 0.3) || (etat === 'chute' && avance < 0.25))) entree(t);
    if (!calme && debutPast > 0 && t > debutPast) {
      debutPast = -1;
      lacherPastilles();
    }

    // Fin : la chute démarre quand la section occupe assez l'écran.
    if (pretC && !lacheC && rF.top < H * 0.55) {
      lacheC = true;
      // Départ juste au-dessus de l'écran, où que se trouve la section.
      const ecart = { x: 0, y: -Math.max(0, rF.top) };
      for (const p of piecesC) {
        Body.translate(p.corps, ecart);
        retenir(p);
      }
    }
    fin.visible = lacheC && rF.top < H;

    reste += dt;
    const nPas = Math.min(6, Math.floor(reste / PAS));
    reste -= nPas * PAS;
    for (let i = 0; i < nPas; i++) {
      if (heros.visible && !calme) {
        pieces.forEach(retenir);
        Engine.update(mA, PAS);
        if (etat === 'chute') for (const p of pieces) p.tours.add(p.tourne);
      }
      if (fin.visible) {
        piecesC.forEach(retenir);
        Engine.update(mC, PAS);
      }
    }
    const part = calme ? 1 : reste / PAS;
    if (aChercher && !prise && !tournage) {
      aChercher = false;
      const vise = survol && !!(corpsSous(souris.x, souris.y) || objetSous(souris.x, souris.y));
      document.documentElement.classList.toggle('saisissable', vise);
    }

    let anime = heros.position.y !== -rE.top || fin.position.y !== -rF.top;
    if (heros.visible) {
      heros.position.y = -rE.top;
      if (!dorment(pieces) || prise || debutPast > 0) anime = true;
      if (etat === 'pose') {
        const c = el.nom.getBoundingClientRect();
        const proche = souris.dedans && !prise && souris.y > c.top - 160 && souris.y < c.bottom + 120;
        let bouge = false;
        for (const q of lettres) {
          let v = 1;
          if (proche) {
            const d = (souris.x - q.x) / (etroit() ? L * 1.4 : L);
            v = 1 + Math.exp(-(d * d) / 0.035);
          }
          const e = v - q.poids;
          if (Math.abs(e) > 0.002) bouge = true;
          q.poids += e * (1 - Math.pow(0.87, f));
          if (t > q.depart && q.dy !== 0) {
            q.vy += 1.5 * f;
            q.dy += q.vy * f;
            if (q.dy >= 0) {
              q.ecrase = Math.min(0.3, q.vy / 130);
              q.dy = q.vy > 9 ? -0.01 : 0;
              q.vy *= -0.24;
            }
          }
          q.ecrase *= Math.pow(0.84, f);
        }
        if (bouge) {
          placerLettres();
          reveiller(pieces);
        }
        if (bouge || lettres.some((q) => q.dy !== 0 || q.ecrase > 0.001)) anime = true;
        for (const q of lettres) {
          const e = 1 - q.ecrase;
          q.noeud.scale.set(q.ech * q.etire * (1 + q.ecrase * 0.3), q.ech * e, q.ech);
          q.noeud.position.set(q.x - L / 2, H / 2 - (q.y + q.dy + (q.h * q.ecrase) / 2), -recul3D());
        }
      }
      for (const p of pieces) poser(p, part, -recul3D());
    }
    if (fin.visible) {
      fin.position.y = -rF.top;
      if (!dorment(piecesC) || prise) anime = true;
      piecesC.forEach((p, i) => poser(p, part, i < 7 ? 0 : 8));
    }

    /* Projets : le nouvel objet tombe d'en haut, l'ancien repart par le bas. */
    let nProjets = 0;
    for (const p of projets) {
      const r = p.article.getBoundingClientRect();
      const d = (r.top + r.height / 2 - H / 2) / H;
      p.visible = calme ? Math.abs(d) < 0.9 : Math.abs(d) < 0.86;
      p.pivot.visible = p.visible;
      if (!p.visible) continue;
      nProjets++;
      const q = p.place.getBoundingClientRect();
      const taille = Math.min(q.width, q.height) * 0.43;
      const k = Math.max(0, Math.abs(d) - 0.12) / 0.6;
      const chute = Math.sign(d) * Math.pow(k, 1.9) * H * 1.02;
      const repos = q.top + q.height / 2 - (calme ? 0 : r.top);
      p.pivot.position.set(q.left + q.width / 2 - L / 2, H / 2 - repos + (calme ? 0 : chute), 0);
      p.pivot.scale.setScalar(taille);
      if (tournage?.p !== p) {
        p.ry += p.elan * f;
        p.elan *= Math.pow(0.95, f);
        // Revient doucement de face une fois lâché.
        const tour = Math.round(p.ry / (Math.PI * 2)) * Math.PI * 2;
        if (Math.abs(p.elan) < 0.01) p.ry += (tour - p.ry) * (1 - Math.pow(0.97, f));
        p.rx *= Math.pow(0.95, f);
      }
      const [a, b, c] = p.objet.repos;
      const flotte = calme ? 0 : 1;
      p.pivot.rotation.set(
        a + p.rx + vue.y * 0.14 + (calme ? 0 : d * 1.5),
        b + p.ry + vue.x * 0.4 + Math.sin(s * 0.6) * 0.1 * flotte,
        c + (calme ? 0 : d * 1.1),
      );
      p.objet.anime?.(calme ? 1.2 : s);
    }
    vitrine.visible = nProjets > 0;

    /* Caméra : léger décalage selon la souris, le plan z = 0 reste calé sur la page. */
    vue.x += (souris.nx - vue.x) * (1 - Math.pow(0.93, f));
    vue.y += (souris.ny - vue.y) * (1 - Math.pow(0.93, f));
    if (Math.abs(souris.nx - vue.x) + Math.abs(souris.ny - vue.y) > 0.002) anime = true;
    const recul = camera.userData.recul;
    const dx = vue.x * L * 0.035;
    const dy = -vue.y * H * 0.035;
    camera.position.set(dx, dy, recul);
    // Projection décentrée : la profondeur bouge avec la souris, mais rien ne grossit ni ne déborde.
    const e = camera.projectionMatrix.elements;
    e[8] = (-e[0] * dx) / recul;
    e[9] = (-e[5] * dy) / recul;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    mur.position.z = vitrine.visible ? -Math.min(L, H) * 0.32 : -recul3D() * 2 - 12;

    // Rien ne bouge : l'image déjà affichée suffit. Aucune 3D à l'écran : la toile disparaît.
    immobiles = anime || vitrine.visible ? 0 : immobiles + 1;
    const utile = heros.visible || fin.visible || vitrine.visible;
    if (utile === vide) {
      vide = !utile;
      canvas.style.visibility = utile ? '' : 'hidden';
      immobiles = 0;
    }
    if (utile && immobiles < 3) {
      rendu.render(scene, camera);
      surveiller(ecoule);
    }
  }

  /** Machine lente : baisse la finesse, puis coupe les ombres. */
  function surveiller(dt: number) {
    if (dt <= 0 || dt >= 400) return;
    mesures.push(dt);
    if (mesures.length < 60) return;
    // Une image sur quatre en retard suffit à se voir.
    const lentes = mesures.filter((x) => x > 25).length;
    mesures = [];
    if (lentes < 15) return;
    if (finesse > 0.8) {
      finesse = finesse > 1 ? Math.max(1, finesse - 0.25) : 0.8;
      rendu.setPixelRatio(finesse);
      rendu.setSize(L, H, false);
    } else if (lentes > 40 && soleil.castShadow) soleil.castShadow = false;
    else return;
    // Changer la taille efface la toile : on redessine aussitôt.
    rendu.render(scene, camera);
  }

  dimensionner();
  await souffler();
  if (calme) monterAccueil();
  else {
    // Tout est construit et compilé d'avance : rien ne se monte pendant le défilement.
    monterAccueil();
    await souffler();
    monterContact();
    await souffler();
  }
  const caches: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (!o.visible) caches.push(o);
    o.visible = true;
  });
  await rendu.compileAsync(scene, camera);
  for (const o of caches) o.visible = false;
  const textures = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const t = ((o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined)?.map;
    if (t) textures.add(t);
  });
  for (const t of textures) {
    rendu.initTexture(t);
    await souffler();
  }

  return { image, entrer: () => void (pret = !calme) };
}
