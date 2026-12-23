// Un objet 3D par projet, construit en géométrie simple. Chaque objet tient dans un rayon d'environ 1.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lettre, type Matieres } from './matieres';

export type Objet = {
  groupe: THREE.Group;
  /** Inclinaison de repos. */
  repos: [number, number, number];
  /** t : temps en secondes. */
  anime?: (t: number) => void;
  /** Clic sur l'objet. Renvoie true si l'objet a réagi lui-même. */
  clic?: (cible: THREE.Object3D) => boolean;
};

const TAU = Math.PI * 2;
const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doux = (x: number) => { x = borne(x); return x * x * (3 - 2 * x); };

const boite = (l: number, h: number, p: number, m: THREE.Material, r = 0.05) =>
  new THREE.Mesh(new RoundedBoxGeometry(l, h, p, 3, Math.min(r, l / 2.01, h / 2.01, p / 2.01)), m);
const cylindre = (r1: number, r2: number, h: number, m: THREE.Material, seg = 48) =>
  new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);

const recettes: Record<string, (m: Matieres) => Objet> = {
  // Grille de devinette : les tuiles se retournent en cascade derrière un point d'interrogation.
  devinette(m) {
    const g = new THREE.Group();
    const tuiles: THREE.Mesh[] = [];
    const teintes = [m.graphite, m.fonte, m.graphite, m.beton, m.fonte];
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const t = boite(0.42, 0.42, 0.12, teintes[(x * 3 + y * 2) % 5], 0.05);
        t.position.set((x - 1.5) * 0.47, (1.5 - y) * 0.47, -0.1);
        g.add(t);
        tuiles.push(t);
      }
    const q = new THREE.Mesh(lettre('?', 260), m.blanc);
    q.scale.setScalar(0.00165);
    q.position.z = 0.42;
    g.add(q);
    return {
      groupe: g,
      repos: [0.12, -0.42, 0.04],
      anime(t) {
        tuiles.forEach((k, i) => {
          const p = (t * 0.45 - (i % 4) * 0.07 - Math.floor(i / 4) * 0.12) % 2;
          k.rotation.x = doux(borne((p < 0 ? p + 2 : p) * 2.2)) * Math.PI;
        });
        q.position.y = Math.sin(t * 1.6) * 0.05;
        q.rotation.y = Math.sin(t * 0.9) * 0.35;
      },
    };
  },

  // Blog musical : un vinyle et son bras de lecture.
  vinyle(m) {
    const g = new THREE.Group();
    const socle = boite(2, 0.22, 1.72, m.lime, 0.08);
    socle.position.y = -0.18;
    const disque = new THREE.Group();
    disque.add(cylindre(0.76, 0.76, 0.05, m.graphite, 80));
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.TorusGeometry(0.34 + i * 0.058, 0.007, 6, 80), m.fonte);
      s.rotation.x = Math.PI / 2;
      s.position.y = 0.027;
      disque.add(s);
    }
    const rond = cylindre(0.25, 0.25, 0.062, m.lime);
    const marque = boite(0.1, 0.02, 0.05, m.graphite, 0.01);
    marque.position.set(0.14, 0.036, 0);
    const axe = cylindre(0.025, 0.025, 0.16, m.blanc, 16);
    disque.add(rond, marque, axe);
    disque.position.x = -0.18;
    const bras = new THREE.Group();
    const pivot = cylindre(0.1, 0.12, 0.2, m.blanc, 24);
    const tige = cylindre(0.024, 0.024, 0.86, m.blanc, 12);
    tige.rotation.x = Math.PI / 2;
    tige.position.set(0, 0.1, 0.43);
    const tete = boite(0.1, 0.09, 0.2, m.graphite, 0.02);
    tete.position.set(0, 0.07, 0.9);
    bras.add(pivot, tige, tete);
    bras.position.set(0.8, 0.02, -0.56);
    g.add(socle, disque, bras);
    return {
      groupe: g,
      repos: [0.95, -0.35, 0.12],
      anime(t) {
        disque.rotation.y = -t * 2.4;
        bras.rotation.y = -0.44 + Math.sin(t * 0.7) * 0.05;
        bras.position.y = 0.03 + Math.sin(t * 9) * 0.003;
      },
    };
  },

  // Serveur e-mail : la lettre sort de l'enveloppe et y rentre.
  enveloppe(m) {
    const g = new THREE.Group();
    const dos = boite(1.9, 1.2, 0.06, m.beton, 0.03);
    dos.position.z = -0.1;
    const f = new THREE.Shape([new THREE.Vector2(-0.95, 0.6), new THREE.Vector2(-0.95, -0.6), new THREE.Vector2(0.95, -0.6), new THREE.Vector2(0.95, 0.6), new THREE.Vector2(0, -0.1)]);
    const devant = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelOffset: -0.015 }), m.blanc);
    devant.position.z = 0.08;
    const r = new THREE.Shape([new THREE.Vector2(-0.95, 0), new THREE.Vector2(0.95, 0), new THREE.Vector2(0, 0.74)]);
    const rabat = new THREE.Mesh(new THREE.ExtrudeGeometry(r, { depth: 0.04, bevelEnabled: false }), m.beton);
    rabat.position.set(0, 0.6, -0.12);
    rabat.rotation.x = -0.35;
    const papier = new THREE.Group();
    papier.add(boite(1.62, 1.1, 0.05, m.lime, 0.02));
    for (let i = 0; i < 4; i++) {
      const l = boite(i === 3 ? 0.6 : 1.2, 0.06, 0.02, m.graphite, 0.01);
      l.position.set(i === 3 ? -0.3 : 0, 0.34 - i * 0.17, 0.035);
      papier.add(l);
    }
    g.add(dos, rabat, papier, devant);
    g.position.y = -0.15;
    const e = new THREE.Group();
    e.add(g);
    return {
      groupe: e,
      repos: [0.1, 0.45, -0.06],
      anime(t) {
        const p = (t * 0.32) % 1;
        papier.position.y = 0.62 * (doux(p / 0.25) - doux((p - 0.7) / 0.2));
      },
    };
  },

  // Jeu de bombes : mèche allumée sur un damier.
  bombe(m) {
    const g = new THREE.Group();
    for (let x = 0; x < 3; x++)
      for (let z = 0; z < 3; z++) {
        const d = boite(0.56, 0.2, 0.56, (x + z) % 2 ? m.blanc : m.fonte, 0.04);
        d.position.set((x - 1) * 0.58, -0.86, (z - 1) * 0.58);
        g.add(d);
      }
    const b = new THREE.Group();
    b.add(new THREE.Mesh(new THREE.SphereGeometry(0.64, 48, 32), m.graphite));
    const col = cylindre(0.18, 0.2, 0.18, m.fonte, 32);
    col.position.y = 0.66;
    b.add(col);
    const courbe = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.72, 0), new THREE.Vector3(0.06, 0.95, 0), new THREE.Vector3(0.3, 1.02, 0.04), new THREE.Vector3(0.44, 0.88, 0.06)]);
    b.add(new THREE.Mesh(new THREE.TubeGeometry(courbe, 24, 0.035, 10), m.blanc));
    const feu = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    feu.position.set(0.45, 0.86, 0.06);
    b.add(feu);
    b.position.y = -0.1;
    g.add(b);
    return {
      groupe: g,
      repos: [0.38, -0.5, 0],
      anime(t) {
        const s = 1 + Math.sin(t * 7) * 0.025;
        b.scale.set(s, 2 - s, s);
        feu.scale.setScalar(0.8 + Math.abs(Math.sin(t * 17)) * 0.6);
        feu.rotation.set(t * 5, t * 7, 0);
      },
    };
  },

  // Gestion de stocks : des caisses sur palette, l'une d'elles change de pile.
  caisses(m) {
    const g = new THREE.Group();
    const caisse = (c: THREE.Material, ruban: THREE.Material) => {
      const k = new THREE.Group();
      k.add(boite(0.58, 0.58, 0.58, c, 0.03));
      const v = boite(0.12, 0.59, 0.59, ruban, 0.01);
      k.add(v);
      return k;
    };
    for (let i = 0; i < 4; i++) {
      const p = boite(1.9, 0.06, 0.24, m.fonte, 0.01);
      p.position.set(0, -0.86, (i - 1.5) * 0.36);
      g.add(p);
    }
    for (const x of [-0.8, 0, 0.8]) {
      const p = boite(0.16, 0.14, 1.3, m.fonte, 0.01);
      p.position.set(x, -0.96, 0);
      g.add(p);
    }
    const lieux: [number, number, number][] = [
      [-0.61, -0.53, 0.32], [0, -0.53, 0.32], [0.61, -0.53, 0.32], [-0.61, -0.53, -0.3], [0, -0.53, -0.3], [0.61, -0.53, -0.3], [-0.3, 0.06, 0], [0.32, 0.06, 0],
    ];
    lieux.forEach(([x, y, z], i) => {
      const k = caisse(i % 3 === 1 ? m.lime : i % 3 === 2 ? m.blanc : m.beton, i % 3 === 1 ? m.graphite : m.fonte);
      k.position.set(x, y, z);
      k.rotation.y = i > 5 ? (i - 6.5) * 0.24 : 0;
      g.add(k);
    });
    const mobile = caisse(m.lime, m.graphite);
    g.add(mobile);
    return {
      groupe: g,
      repos: [0.42, -0.62, 0],
      anime(t) {
        const p = (t * 0.4) % 2;
        const a = doux(borne(p / 0.6)) - doux(borne((p - 1) / 0.6));
        const saut = Math.sin(a * Math.PI);
        mobile.position.set(-0.3 + a * 0.62, 0.65 + saut * 0.36, 0);
        mobile.rotation.set(0, 0, -a * Math.PI / 2);
      },
    };
  },

  // Restaurant : la cloche se soulève sur le plat du jour.
  cloche(m) {
    const g = new THREE.Group();
    const assiette = cylindre(1, 0.72, 0.12, m.blanc, 80);
    assiette.position.y = -0.55;
    const creux = cylindre(0.72, 0.72, 0.02, m.beton, 64);
    creux.position.y = -0.485;
    const plat = new THREE.Group();
    const tas = new THREE.Mesh(new THREE.SphereGeometry(0.36, 40, 24, 0, TAU, 0, Math.PI / 2), m.graphite);
    plat.add(tas);
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), m.lime);
      p.position.set(Math.cos((i / 5) * TAU) * 0.46, 0.08, Math.sin((i / 5) * TAU) * 0.46);
      plat.add(p);
    }
    plat.position.y = -0.48;
    const cl = new THREE.Group();
    const cloche = new THREE.Mesh(new THREE.SphereGeometry(0.74, 64, 32, 0, TAU, 0, Math.PI / 2), m.lime.clone());
    (cloche.material as THREE.Material).side = THREE.DoubleSide;
    const bord = new THREE.Mesh(new THREE.TorusGeometry(0.745, 0.035, 12, 80), m.graphite);
    bord.rotation.x = Math.PI / 2;
    const bouton = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), m.graphite);
    bouton.position.y = 0.82;
    cl.add(cloche, bord, bouton);
    g.add(assiette, creux, plat, cl);
    return {
      groupe: g,
      repos: [0.42, -0.3, 0.05],
      anime(t) {
        const p = (t * 0.25) % 1;
        const o = doux((p - 0.15) / 0.18) - doux((p - 0.72) / 0.16);
        cl.position.set(o * 0.3, -0.45 + o * 0.62, 0);
        cl.rotation.z = -o * 0.5;
      },
    };
  },

  // Piano : une octave qui joue seule. Un clic sur une touche joue la note.
  piano(m) {
    const g = new THREE.Group();
    const caisson = boite(2.1, 0.3, 1.25, m.graphite, 0.06);
    caisson.position.set(0, -0.22, -0.08);
    const fond = boite(2.1, 0.5, 0.18, m.graphite, 0.05);
    fond.position.set(0, 0.12, -0.62);
    g.add(caisson, fond);
    const touches: { k: THREE.Mesh; demi: number; y: number; base: THREE.Material; appui: number }[] = [];
    [0, 2, 4, 5, 7, 9, 11].forEach((demi, i) => {
      const k = boite(0.265, 0.13, 1, m.blanc, 0.025);
      k.position.set((i - 3) * 0.28, 0, 0.04);
      touches.push({ k, demi, y: 0, base: m.blanc, appui: 0 });
    });
    [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5]].forEach(([demi, i]) => {
      const k = boite(0.16, 0.16, 0.62, m.fonte, 0.025);
      k.position.set((i - 2.5) * 0.28, 0.1, -0.15);
      touches.push({ k, demi, y: 0.1, base: m.fonte, appui: 0 });
    });
    touches.forEach((x) => g.add(x.k));
    const air = [0, 0, 0, 2, 4, 2, 0, 4, 2, 2, 0];
    let son: AudioContext | null = null;
    let dernier = -1;
    return {
      groupe: g,
      repos: [0.75, -0.42, 0.1],
      anime(t) {
        const n = Math.floor(t * 2.2) % (air.length + 3);
        if (n !== dernier) {
          dernier = n;
          const x = touches.find((q) => q.demi === air[n]);
          if (x) x.appui = 1;
        }
        for (const x of touches) {
          x.appui *= 0.93;
          const bas = Math.min(1, x.appui * 1.6);
          x.k.position.y = x.y - bas * 0.055;
          x.k.material = x.appui > 0.18 ? m.lime : x.base;
        }
      },
      clic(cible) {
        const x = touches.find((q) => q.k === cible);
        if (!x) return false;
        x.appui = 1;
        son ??= new AudioContext();
        const quand = son.currentTime;
        const v = son.createGain();
        v.gain.setValueAtTime(0.0001, quand);
        v.gain.exponentialRampToValueAtTime(0.22, quand + 0.012);
        v.gain.exponentialRampToValueAtTime(0.0001, quand + 1.1);
        v.connect(son.destination);
        const o = son.createOscillator();
        o.type = 'triangle';
        o.frequency.value = 261.63 * 2 ** (x.demi / 12);
        o.connect(v);
        o.start(quand);
        o.stop(quand + 1.2);
        return true;
      },
    };
  },

  // Auto-clicker : un pointeur martèle un bouton.
  curseur(m) {
    const g = new THREE.Group();
    const socle = boite(1.7, 0.26, 1.3, m.beton, 0.1);
    socle.position.y = -0.66;
    const bouton = cylindre(0.46, 0.5, 0.26, m.lime, 64);
    const f = new THREE.Shape([[0, 0], [0, -1.12], [0.27, -0.87], [0.45, -1.27], [0.65, -1.18], [0.47, -0.79], [0.83, -0.76]].map(([x, y]) => new THREE.Vector2(x, y)));
    const p = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), m.blanc);
    // La pointe vise le bouton.
    p.rotation.z = Math.PI * 0.86;
    const main = new THREE.Group();
    main.add(p);
    const ondes = [0, 1].map(() => {
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 64), new THREE.MeshBasicMaterial({ color: '#C6FF3D', transparent: true }));
      o.rotation.x = Math.PI / 2;
      o.position.y = -0.5;
      g.add(o);
      return o;
    });
    g.add(socle, bouton, main);
    return {
      groupe: g,
      repos: [0.35, -0.45, 0],
      anime(t) {
        const c = (t * 2.1) % 1;
        const appui = Math.max(0, 1 - Math.abs(c - 0.3) / 0.16);
        bouton.position.y = -0.44 - appui * 0.12;
        main.position.set(0.02, -0.16 - appui * 0.17 + (1 - appui) * 0.05, 0.02);
        ondes.forEach((o, i) => {
          const q = (c + 0.7 - i * 0.22 + 1) % 1;
          o.scale.setScalar(1 + q * 0.9);
          (o.material as THREE.MeshBasicMaterial).opacity = (1 - q) * 0.8;
        });
      },
    };
  },
};

export function creerObjet(nom: string, m: Matieres): Objet {
  const o = recettes[nom](m);
  o.groupe.traverse((x) => {
    if ((x as THREE.Mesh).isMesh && !((x as THREE.Mesh).material instanceof THREE.MeshBasicMaterial)) x.castShadow = x.receiveShadow = true;
  });
  return o;
}
