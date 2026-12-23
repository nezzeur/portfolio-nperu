// Bomberman miniature : niveau tiré au sort, un adversaire qui fuit, pose et poursuit.
import { tactile, type Jeu } from './outils';

const C = 11;
const R = 9;
const VIDE = 0;
const MUR = 1;
const BRIQUE = 2;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
type Acteur = { x: number; y: number; ax: number; ay: number; t: number; vivant: boolean; bombes: number };
type Bombe = { x: number; y: number; reste: number; a: Acteur };
type Flamme = { x: number; y: number; reste: number };

const bombes: Jeu = (el) => {
  el.innerHTML = `
    <div class="j-arene">
      <canvas tabindex="0" role="img" aria-label="Grille de jeu. Flèches pour bouger, Espace pour poser une bombe."></canvas>
      <div class="j-voile"><p class="j-titre">Coince l'adversaire</p><button type="button" class="touche lime">Jouer</button><p>${tactile ? 'Croix pour bouger, bouton pour la bombe' : 'Flèches ou ZQSD, Espace pour la bombe'}</p></div>
    </div>
    <div class="j-manette" aria-hidden="true">
      <div class="j-croix">${[['up', '↑'], ['left', '←'], ['right', '→'], ['down', '↓']].map(([d, f]) => `<button type="button" tabindex="-1" class="touche ${d}" data-dir="${d}">${f}</button>`).join('')}</div>
      <button type="button" tabindex="-1" class="touche lime" data-dir="bombe">Bombe</button>
    </div>`;
  const toile = el.querySelector('canvas')!;
  const ecran = toile.getContext('2d', { alpha: false })!;
  // Le décor ne change qu'aux explosions : dessiné à part, puis recopié à chaque image.
  const decor = document.createElement('canvas');
  const fond = decor.getContext('2d', { alpha: false })!;
  let ctx = ecran;
  let decorAJour = false;
  const voile = el.querySelector<HTMLElement>('.j-voile')!;
  const bouton = voile.querySelector('button')!;

  let grille: number[][] = [];
  let moi: Acteur;
  let lui: Acteur;
  let posees: Bombe[] = [];
  let flammes: Flamme[] = [];
  let enCours = false;
  let visible = false;
  let avant = 0;
  let reflexion = 0;
  let fin = 0;
  const tenues: string[] = [];

  const acteur = (x: number, y: number): Acteur => ({ x, y, ax: x, ay: y, t: 1, vivant: true, bombes: 1 });
  function niveau() {
    grille = Array.from({ length: R }, (_, y) =>
      Array.from({ length: C }, (_, x) => {
        if (x % 2 && y % 2) return MUR;
        const coin = x + y < 3 || C - 1 - x + (R - 1 - y) < 3;
        return !coin && Math.random() < 0.55 ? BRIQUE : VIDE;
      }),
    );
    decorAJour = false;
    moi = acteur(0, 0);
    moi.bombes = 2;
    lui = acteur(C - 1, R - 1);
    posees = [];
    flammes = [];
    fin = 0;
  }

  const dedans = (x: number, y: number) => x >= 0 && y >= 0 && x < C && y < R;
  const libre = (x: number, y: number) => dedans(x, y) && grille[y][x] === VIDE && !posees.some((b) => b.x === x && b.y === y);
  function souffle(bx: number, by: number) {
    const cases: [number, number][] = [[bx, by]];
    for (const [dx, dy] of DIRS)
      for (let i = 1; i <= 2; i++) {
        const x = bx + dx * i;
        const y = by + dy * i;
        if (!dedans(x, y) || grille[y][x] === MUR) break;
        cases.push([x, y]);
        if (grille[y][x] === BRIQUE) break;
      }
    return cases;
  }
  function danger(plus?: [number, number]) {
    const d = new Set<number>();
    for (const b of posees) for (const [x, y] of souffle(b.x, b.y)) d.add(y * C + x);
    if (plus) for (const [x, y] of souffle(...plus)) d.add(y * C + x);
    for (const f of flammes) d.add(f.y * C + f.x);
    return d;
  }
  /** Premier pas vers la case la plus proche qui convient, ou null. */
  function chemin(a: Acteur, but: (x: number, y: number) => boolean, passe: (x: number, y: number) => boolean) {
    const vu = new Set([a.y * C + a.x]);
    let front: { x: number; y: number; pas: readonly [number, number] | null }[] = [{ x: a.x, y: a.y, pas: null }];
    while (front.length) {
      const suite: typeof front = [];
      for (const n of front) {
        if (but(n.x, n.y)) return n.pas ?? ([0, 0] as const);
        for (const d of DIRS) {
          const x = n.x + d[0];
          const y = n.y + d[1];
          if (!libre(x, y) || vu.has(y * C + x) || !passe(x, y)) continue;
          vu.add(y * C + x);
          suite.push({ x, y, pas: n.pas ?? d });
        }
      }
      front = suite;
    }
    return null;
  }

  function bouger(a: Acteur, dx: number, dy: number) {
    if (a.t < 1 || !libre(a.x + dx, a.y + dy) || (!dx && !dy)) return;
    a.ax = a.x;
    a.ay = a.y;
    a.x += dx;
    a.y += dy;
    a.t = 0;
  }
  function poser(a: Acteur) {
    if (!a.vivant || posees.filter((b) => b.a === a).length >= a.bombes || posees.some((b) => b.x === a.x && b.y === a.y)) return;
    posees.push({ x: a.x, y: a.y, reste: 1700, a });
  }
  function penser() {
    const d = danger();
    const sur = (x: number, y: number) => !d.has(y * C + x);
    if (!sur(lui.x, lui.y)) {
      const fuite = chemin(lui, sur, () => true);
      if (fuite) bouger(lui, ...fuite);
      return;
    }
    // Il creuse vers le joueur : la meilleure case est celle d'où une bombe rapproche le plus.
    const interet = (x: number, y: number) => {
      const loin = Math.abs(x - moi.x) + Math.abs(y - moi.y);
      const cases = souffle(x, y);
      if (cases.some(([cx, cy]) => cx === moi.x && cy === moi.y)) return loin - 4;
      return cases.some(([cx, cy]) => grille[cy][cx] === BRIQUE) ? loin : Infinity;
    };
    const issue = (x: number, y: number) => {
      const d2 = danger([x, y]);
      return !!chemin({ ...lui, x, y }, (cx, cy) => !d2.has(cy * C + cx), () => true);
    };
    let mieux = Infinity;
    chemin(lui, (x, y) => {
      const v = interet(x, y);
      if (v < mieux && issue(x, y)) mieux = v;
      return false;
    }, sur);
    if (mieux === Infinity) return;
    if (interet(lui.x, lui.y) <= mieux) return poser(lui);
    const vers = chemin(lui, (x, y) => interet(x, y) <= mieux && issue(x, y), sur);
    if (vers) bouger(lui, ...vers);
  }
  function exploser(b: Bombe) {
    posees = posees.filter((x) => x !== b);
    for (const [x, y] of souffle(b.x, b.y)) {
      if (grille[y][x] === BRIQUE) {
        grille[y][x] = VIDE;
        decorAJour = false;
      }
      flammes.push({ x, y, reste: 380 });
      const autre = posees.find((o) => o.x === x && o.y === y);
      if (autre) exploser(autre);
    }
  }

  function avancer(dt: number) {
    for (const a of [moi, lui]) a.t = Math.min(1, a.t + dt / (a === moi ? 125 : 210));
    const d = tenues.at(-1);
    if (d && moi.vivant) {
      const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[d]!;
      bouger(moi, dx, dy);
    }
    if ((reflexion += dt) > 230) {
      reflexion = 0;
      if (lui.vivant && !fin) penser();
    }
    for (const b of [...posees]) if ((b.reste -= dt) <= 0 && posees.includes(b)) exploser(b);
    flammes = flammes.filter((f) => (f.reste -= dt) > 0);
    for (const a of [moi, lui]) if (flammes.some((f) => f.x === a.x && f.y === a.y)) a.vivant = false;
    if (!fin && (!moi.vivant || !lui.vivant)) fin = 900;
    else if (fin && (fin -= dt) <= 0) finir();
  }
  function finir() {
    enCours = false;
    voile.hidden = false;
    voile.querySelector('.j-titre')!.textContent = moi.vivant ? 'Gagné !' : lui.vivant ? 'Touché !' : 'Égalité';
    bouton.textContent = 'Nouveau niveau';
  }

  /* ---------- Dessin ---------- */

  let u = 40;
  function dimensionner() {
    const k = Math.min(devicePixelRatio, 2);
    u = Math.round((toile.clientWidth * k) / C);
    toile.width = u * C;
    toile.height = u * R;
    decor.width = toile.width;
    decor.height = toile.height;
    decorAJour = false;
    dessiner(0);
  }
  const pave = (x: number, y: number, marge: number, rayon: number) => {
    ctx.beginPath();
    ctx.roundRect(x * u + marge, y * u + marge, u - marge * 2, u - marge * 2, rayon);
    ctx.fill();
  };
  function perso(a: Acteur, corps: string, oeil: string) {
    if (!a.vivant) return;
    const x = (a.ax + (a.x - a.ax) * a.t + 0.5) * u;
    const saut = Math.sin(a.t * Math.PI) * u * 0.09;
    const y = (a.ay + (a.y - a.ay) * a.t + 0.52) * u - saut;
    ctx.fillStyle = corps;
    ctx.beginPath();
    ctx.roundRect(x - u * 0.32, y - u * 0.38, u * 0.64, u * 0.76, u * 0.26);
    ctx.fill();
    const rx = Math.sign(a.x - a.ax) * u * 0.07;
    ctx.fillStyle = oeil;
    ctx.fillRect(x + rx - u * 0.15, y - u * 0.17, u * 0.09, u * 0.2);
    ctx.fillRect(x + rx + u * 0.06, y - u * 0.17, u * 0.09, u * 0.2);
  }
  function dessinerDecor() {
    ctx = fond;
    for (let y = 0; y < R; y++)
      for (let x = 0; x < C; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#2A2D31' : '#30343A';
        ctx.fillRect(x * u, y * u, u, u);
        if (grille[y][x] === MUR) {
          ctx.fillStyle = '#565B5F';
          pave(x, y, u * 0.05, u * 0.12);
          ctx.fillStyle = '#6C7276';
          ctx.fillRect(x * u + u * 0.12, y * u + u * 0.1, u * 0.76, u * 0.12);
        } else if (grille[y][x] === BRIQUE) {
          ctx.fillStyle = '#DADCD8';
          pave(x, y, u * 0.06, u * 0.08);
          ctx.fillStyle = '#A9ADAA';
          ctx.fillRect(x * u + u * 0.06, y * u + u * 0.46, u * 0.88, u * 0.07);
          ctx.fillRect(x * u + u * 0.46, y * u + u * 0.08, u * 0.07, u * 0.4);
          ctx.fillRect(x * u + u * 0.26, y * u + u * 0.5, u * 0.07, u * 0.42);
        }
      }
    ctx = ecran;
    decorAJour = true;
  }
  function dessiner(t: number) {
    if (!decorAJour) dessinerDecor();
    ctx.drawImage(decor, 0, 0);
    for (const f of flammes) {
      const k = Math.min(1, f.reste / 200);
      ctx.fillStyle = '#C6FF3D';
      pave(f.x, f.y, u * (0.5 - 0.48 * k), u * 0.2 * k);
      ctx.fillStyle = '#ffffff';
      pave(f.x, f.y, u * (0.5 - 0.24 * k), u * 0.2 * k);
    }
    for (const b of posees) {
      const s = 0.32 + Math.sin(t / 90) * 0.025 + (b.reste < 500 ? 0.03 : 0);
      ctx.fillStyle = '#0E0F10';
      ctx.beginPath();
      ctx.arc((b.x + 0.5) * u, (b.y + 0.55) * u, u * s, 0, 7);
      ctx.fill();
      ctx.fillStyle = Math.sin(t / 45) > 0 ? '#C6FF3D' : '#ffffff';
      ctx.beginPath();
      ctx.arc((b.x + 0.72) * u, (b.y + 0.2) * u, u * 0.09, 0, 7);
      ctx.fill();
    }
    perso(lui, '#F6F7F4', '#1B1D1F');
    perso(moi, '#C6FF3D', '#1B1D1F');
  }

  function boucle(t: number) {
    if (!enCours || !visible) return;
    const dt = Math.min(50, t - (avant || t));
    avant = t;
    avancer(dt);
    dessiner(t);
    requestAnimationFrame(boucle);
  }
  function relancer() {
    avant = 0;
    requestAnimationFrame(boucle);
  }

  bouton.addEventListener('click', () => {
    niveau();
    tenues.length = 0;
    enCours = true;
    voile.hidden = true;
    toile.focus({ preventScroll: true });
    relancer();
  });
  const TOUCHES: Record<string, string> = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Space: 'bombe',
  };
  const presser = (d: string) => {
    if (d === 'bombe') poser(moi);
    else if (!tenues.includes(d)) tenues.push(d);
  };
  const relacher = (d: string) => {
    const i = tenues.indexOf(d);
    if (i >= 0) tenues.splice(i, 1);
  };
  // Les flèches ne sont captées que pendant une partie, quand la grille a le focus.
  toile.addEventListener('keydown', (e) => {
    const d = TOUCHES[e.code];
    if (!d || !enCours) return;
    e.preventDefault();
    if (!e.repeat) presser(d);
  });
  toile.addEventListener('keyup', (e) => TOUCHES[e.code] && relacher(TOUCHES[e.code]));
  toile.addEventListener('blur', () => (tenues.length = 0));
  el.querySelectorAll<HTMLElement>('[data-dir]').forEach((b) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (enCours) presser(b.dataset.dir!);
    });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => relacher(b.dataset.dir!));
  });

  niveau();
  new ResizeObserver(dimensionner).observe(toile);
  return (v) => {
    const reprise = v && !visible && enCours;
    visible = v;
    if (reprise) relancer();
  };
};
export default bombes;
