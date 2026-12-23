// Matières et formes partagées par toute la scène 3D : béton, lime, graphite, lettres F4llen.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import glyphes from '../data/glyphes.json';

type Glyphe = { l: number; b: number[]; p: number[][][] };
export const GLYPHES = glyphes as unknown as Record<string, Glyphe>;

/** Grain de béton dessiné dans un canvas : évite de télécharger une texture. */
function grain() {
  const t = 512;
  const c = document.createElement('canvas');
  c.width = c.height = t;
  const x = c.getContext('2d')!;
  x.fillStyle = '#e9ebe7';
  x.fillRect(0, 0, t, t);
  // Taches larges, puis grain fin, puis bulles d'air.
  for (let i = 0; i < 90; i++) {
    const r = 30 + Math.random() * 90;
    const px = Math.random() * t;
    const py = Math.random() * t;
    const ton = Math.random() > 0.5 ? '255,255,255' : '120,124,122';
    // Répété sur les bords pour que la texture se raccorde.
    for (const dx of [-t, 0, t])
      for (const dy of [-t, 0, t]) {
        const g = x.createRadialGradient(px + dx, py + dy, 0, px + dx, py + dy, r);
        g.addColorStop(0, `rgba(${ton},0.10)`);
        g.addColorStop(1, `rgba(${ton},0)`);
        x.fillStyle = g;
        x.fillRect(px + dx - r, py + dy - r, r * 2, r * 2);
      }
  }
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = Math.random() > 0.45 ? 'rgba(60,64,66,0.16)' : 'rgba(255,255,255,0.35)';
    x.fillRect(Math.random() * t, Math.random() * t, 1.4, 1.4);
  }
  for (let i = 0; i < 70; i++) {
    x.fillStyle = 'rgba(50,54,56,0.42)';
    x.beginPath();
    x.arc(Math.random() * t, Math.random() * t, 0.8 + Math.random() * 2.4, 0, 7);
    x.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function creerMatieres() {
  const tex = grain();
  const texLettre = tex.clone();
  // Les coordonnées des lettres extrudées sont en unités de police (0 à 1000).
  texLettre.repeat.set(1 / 900, 1 / 900);

  const beton = new THREE.MeshStandardMaterial({ color: '#DADCD8', map: tex, bumpMap: tex, bumpScale: 1.2, roughness: 0.92 });
  const betonLettre = new THREE.MeshStandardMaterial({
    color: '#E4E6E2', map: texLettre, bumpMap: texLettre, bumpScale: 2, roughness: 0.92,
  });
  const lime = new THREE.MeshPhysicalMaterial({ color: '#BDFF24', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const graphite = new THREE.MeshPhysicalMaterial({ color: '#1F2224', roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const fonte = new THREE.MeshStandardMaterial({ color: '#3C424A', roughness: 0.6 });
  const blanc = new THREE.MeshStandardMaterial({ color: '#F6F7F4', roughness: 0.55 });
  return { beton, betonLettre, lime, graphite, fonte, blanc };
}
export type Matieres = ReturnType<typeof creerMatieres>;

/** Lettre extrudée en unités de police, centrée sur sa boîte englobante. */
export function lettre(c: string, profondeur = 240) {
  const g = GLYPHES[c];
  const points = (r: number[]) => {
    const t: THREE.Vector2[] = [];
    for (let i = 0; i < r.length; i += 2) t.push(new THREE.Vector2(r[i], r[i + 1]));
    return t;
  };
  const formes = g.p.map(([dehors, ...trous]) => {
    const f = new THREE.Shape(points(dehors));
    f.holes.push(...trous.map((h) => new THREE.Path(points(h))));
    return f;
  });
  const geo = new THREE.ExtrudeGeometry(formes, {
    depth: profondeur, bevelEnabled: true, bevelThickness: 14, bevelSize: 10, bevelOffset: -10, bevelSegments: 3, curveSegments: 1,
  });
  geo.translate(-(g.b[0] + g.b[2]) / 2, -(g.b[1] + g.b[3]) / 2, -profondeur / 2);
  return toCreasedNormals(geo, 0.6);
}

/** Pastille 3D avec son texte en façade. */
export function pastille(texte: string, corps: number, fond: THREE.Material, encre: string) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  const police = (t: number) => `500 ${t}px F4llen, "Arial Black", sans-serif`;
  x.font = police(corps);
  const h = Math.round(corps * 2.15);
  const l = Math.round(x.measureText(texte).width + corps * 2.3);
  const k = 2.5;
  c.width = l * k;
  c.height = h * k;
  x.scale(k, k);
  x.font = police(corps);
  x.fillStyle = encre;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(texte, l / 2, h / 2 + corps * 0.05);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const r = h / 2;
  const f = new THREE.Shape();
  f.moveTo(-l / 2 + r, -r);
  f.lineTo(l / 2 - r, -r);
  f.absarc(l / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  f.lineTo(-l / 2 + r, r);
  f.absarc(-l / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  const ep = h * 0.42;
  const b = h * 0.12;
  const geo = new THREE.ExtrudeGeometry(f, {
    depth: ep, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 14,
  });
  geo.translate(0, 0, -ep / 2);
  const groupe = new THREE.Group();
  const corpsMesh = new THREE.Mesh(toCreasedNormals(geo, 0.6), fond);
  corpsMesh.castShadow = corpsMesh.receiveShadow = true;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(l, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  face.position.z = ep / 2 + b + 0.6;
  groupe.add(corpsMesh, face);
  return { groupe, l, h };
}
