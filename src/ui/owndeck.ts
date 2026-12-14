/**
 * Pont du porteur vu de la passerelle (V4.0, demande de Mathis : « nos propres navires », le pont du VLCC « fait un peu de la peine »).
 *
 * Style de la vue extérieure : volumes simples en aplats, mais les éléments qu'on voit réellement depuis une passerelle :
 * - coque en plan (avant fin ou plein selon le navire), tonture vers l'étrave, gaillard d'avant surélevé avec pavois,
 *   rambardes (lisses et chandeliers) le long du bord, passavants peints ;
 * - pétrolier : faisceau de tuyautages de cargaison sur supports, collecteur de gaz inerte, ligne incendie, passerelle de pont
 *   (catwalk) avec garde-corps, manifold au milieu avec bacs d'égouttures et grues à flexibles (flèches au repos vers l'arrière),
 *   trous d'homme et soupapes P/V des citernes, canons à mousse, treuils d'amarrage, guindeaux et chaînes, mât avant ;
 * - porte-conteneurs : piles par baie et par rangée (couleurs variées, joints d'étages et portes sur les faces tournées vers la
 *   passerelle), passerelle de saisissage, brise-lames et mât avant ;
 * - ferry : rebord de la passerelle, plage avant à haut pavois blanc, apparaux d'amarrage, mât ;
 * - caboteur : hiloires et panneaux de cale à nervures, pavois plein, gaillard, mât.
 * Embruns sur l'étrave par gros temps ; feu de tête de mât visible de nuit.
 * Coordonnées navire : a vers l'avant depuis le milieu, b vers tribord, z au-dessus de la flottaison (m).
 * Rien n'est pré-rendu : une centaine de polygones et de traits par image, sans flou ni ombre portée.
 */
import { clamp } from '../core/util';

export interface DeckKit {
  ctx: CanvasRenderingContext2D;
  W: number; F: number; cy0: number;
  /** Hauteur de l'œil (m) et position de la passerelle (m sur l'avant du milieu). */
  eye: number; eyeA: number;
  /** Relèvement relatif du regard (rad). */
  rel: number;
  kind: 'tanker' | 'pc' | 'ferry' | 'coaster';
  L: number; B: number;
  /** Teinte d'un élément de pont (éclairement jour / nuit / brume appliqué), k : assombrissement de face (1 = plein jour). */
  col: (c: string, k?: number) => string;
  night: boolean; t: number; bf: number; stw: number;
  /** Feu (halo) : x, y écran, couleur « r,g,b », intensité. */
  glow: (x: number, y: number, col: string, a: number, big: number) => void;
  /** Phase de tangage (−1…1) pour les embruns. */
  pitch: number;
}

type P3 = [number, number, number];

export function drawOwnDeck(k: DeckKit): void {
  const { ctx, W, F, cy0, eye, eyeA, rel } = k;
  const cr = Math.cos(rel), sr = Math.sin(rel);
  /** Point navire → écran [x, y, profondeur] ; null si trop près ou derrière. */
  const F3 = (a: number, b: number, z: number): P3 | null => {
    const da = a - eyeA, f = da * cr + b * sr;
    return f < 3 ? null : [W / 2 + ((-da * sr + b * cr) / f) * F, cy0 - ((z - eye) / f) * F, f];
  };
  /** Polygone découpé au plan proche (3 m). */
  const poly = (pts: P3[], fill: string | CanvasGradient): void => {
    const fz = (p: P3) => (p[0] - eyeA) * cr + p[1] * sr - 3, out: P3[] = [];
    for (let i = 0; i < pts.length; i++) {
      const A = pts[i], Bp = pts[(i + 1) % pts.length], fa = fz(A), fb = fz(Bp);
      if (fa >= 0) out.push(A);
      if (fa >= 0 !== fb >= 0) { const q = fa / (fa - fb); out.push([A[0] + (Bp[0] - A[0]) * q, A[1] + (Bp[1] - A[1]) * q, A[2] + (Bp[2] - A[2]) * q]); }
    }
    if (out.length < 3) return;
    ctx.fillStyle = fill; ctx.beginPath();
    for (let i = 0; i < out.length; i++) { const q = F3(out[i][0], out[i][1], out[i][2]) ?? F3(out[i][0] + 0.01, out[i][1], out[i][2]); if (!q) return; if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
    ctx.closePath(); ctx.fill();
  };
  /** Tube de diamètre wm (m), en tronçons pour que son épaisseur suive la perspective. */
  const pipe = (a: number, b: number, z: number, a2: number, b2: number, z2: number, wm: number, c: string): void => {
    const n = Math.max(1, Math.ceil(Math.hypot(a2 - a, b2 - b, z2 - z) / 18));
    ctx.strokeStyle = k.col(c);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const p = F3(a + (a2 - a) * t0, b + (b2 - b) * t0, z + (z2 - z) * t0), q = F3(a + (a2 - a) * t1, b + (b2 - b) * t1, z + (z2 - z) * t1);
      if (!p || !q) continue;
      ctx.lineWidth = clamp((wm * F) / ((p[2] + q[2]) / 2), 0.6, 18);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
  };
  /** Bloc : face tournée vers la passerelle (arrière), faces latérales vues et dessus. */
  const box = (a1: number, a2: number, b1: number, b2: number, z1: number, z2: number, c: string, top?: string): void => {
    if (b1 > 0) poly([[a1, b1, z1], [a2, b1, z1], [a2, b1, z2], [a1, b1, z2]], k.col(c, 0.72)); // face bâbord du bloc, vue depuis l'axe
    if (b2 < 0) poly([[a1, b2, z1], [a2, b2, z1], [a2, b2, z2], [a1, b2, z2]], k.col(c, 0.72));
    poly([[a1, b1, z1], [a1, b2, z1], [a1, b2, z2], [a1, b1, z2]], k.col(c, 0.86));
    if (z2 < eye) poly([[a1, b1, z2], [a2, b1, z2], [a2, b2, z2], [a1, b2, z2]], k.col(top ?? c));
  };
  /** Traits fins regroupés (rambardes, joints) : un seul tracé par couleur. */
  const lines = (segs: [P3, P3][], c: string, w = 1): void => {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
    for (const [p, q] of segs) { const u = F3(...p), v = F3(...q); if (u && v) { ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); } }
    ctx.stroke();
  };

  const { L, B, kind } = k;
  // géométrie de coque : franc-bord, longueur et finesse de l'avant, gaillard
  const G = {
    tanker: { fb: 9, bow: 0.13, full: 0.45, p: 2.4, fc: 26, fcH: 3, sheer: 1.5, deck: '#6c3a2d', walk: '#4c6a4c' },
    pc: { fb: 17, bow: 0.2, full: 0.85, p: 1.6, fc: 20, fcH: 2.5, sheer: 2.5, deck: '#5b5f60', walk: '#5b5f60' },
    ferry: { fb: 16, bow: 0.22, full: 0.9, p: 1.5, fc: 0, fcH: 0, sheer: 1.5, deck: '#4f6458', walk: '#4f6458' },
    coaster: { fb: 2.6, bow: 0.16, full: 0.75, p: 1.8, fc: 12, fcH: 2.4, sheer: 1, deck: '#6c3a2d', walk: '#6c3a2d' },
  }[kind];
  const a0 = eyeA + (kind === 'ferry' ? 6 : kind === 'coaster' ? 4 : kind === 'pc' ? 7 : 6), aP = L / 2 - G.bow * L, aF = L / 2 - G.fc;
  /** Demi-largeur du pont à l'abscisse a. */
  const half = (a: number): number => (a <= aP ? B / 2 : (B / 2) * Math.pow(Math.max(0, 1 - ((a - aP) / (L / 2 - aP)) ** G.p), G.full));
  /** Hauteur du pont principal (tonture vers l'avant). */
  const zd = (a: number): number => G.fb + G.sheer * Math.max(0, (a - aP) / (L / 2 - aP)) ** 2;
  const side = (from: number, to: number, n: number, z: (a: number) => number, s: number, inset = 0): P3[] => {
    const out: P3[] = [];
    for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; out.push([a, s * Math.max(0, half(a) - inset), z(a)]); }
    return out;
  };
  const outlinePoly = (from: number, to: number, z: (a: number) => number, inset = 0): P3[] => {
    const n = 14, st = side(from, to, n, z, 1, inset), pt = side(from, to, n, z, -1, inset).reverse();
    return [...st, ...pt];
  };
  const day = !k.night;

  // ---------------------------------------------------------------- pont principal
  const mainEnd = G.fc ? aF : L / 2;
  poly(outlinePoly(a0, mainEnd, zd), k.col(G.deck));
  // lumière rasante : plus clair vers l'avant (reflet du ciel), plus sombre au pied de la passerelle
  if (day) {
    const pf = F3(mainEnd, 0, zd(mainEnd)), pn = F3(a0 + 15, 0, G.fb);
    if (pf && pn && pn[1] > pf[1]) {
      const gd = ctx.createLinearGradient(0, pf[1], 0, pn[1]);
      gd.addColorStop(0, 'rgba(205,218,228,0.18)'); gd.addColorStop(0.55, 'rgba(205,218,228,0)'); gd.addColorStop(1, 'rgba(0,0,0,0.2)');
      poly(outlinePoly(a0, mainEnd, zd), gd);
    }
  }
  // passavants peints le long du bord (pétrolier) : bandes vertes antidérapantes
  if (kind === 'tanker') for (const s of [-1, 1]) {
    const w0 = B / 2 - 6, w1 = B / 2 - 3.5, to = Math.min(aP, aF - 4);
    poly([[a0, s * w0, G.fb + 0.02], [to, s * w0, G.fb + 0.02], [to, s * w1, G.fb + 0.02], [a0, s * w1, G.fb + 0.02]], k.col(G.walk));
  }

  // ---------------------------------------------------------------- gaillard d'avant (dessiné en premier : le plus loin)
  const drawForecastle = (): void => {
    if (!G.fc) return;
    const zf = (a: number) => zd(a) + G.fcH;
    poly(outlinePoly(aF, L / 2, zf), k.col(G.deck, 0.95));
    poly([[aF, -half(aF), zd(aF)], [aF, half(aF), zd(aF)], [aF, half(aF), zf(aF)], [aF, -half(aF), zf(aF)]], k.col('#d9dbd6', 0.8)); // fronteau
    // pavois du gaillard : face intérieure claire, lisse sombre
    for (const s of [-1, 1]) {
      const pts = side(aF, L / 2, 10, zf, s, 0.15);
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        poly([p, q, [q[0], q[1], q[2] + 1.4], [p[0], p[1], p[2] + 1.4]], k.col('#d4d6d0', 0.78));
      }
    }
    // guindeaux, chaînes vers les écubiers, bittes, mât avant
    const aw = L / 2 - Math.min(14, G.fc * 0.55), bw = Math.min(6.5, half(aw) * 0.45);
    for (const s of [-1, 1]) {
      box(aw - 1.8, aw + 1.8, s * bw - 1.6, s * bw + 1.6, zf(aw), zf(aw) + 1.6, '#3b4044', '#4a5056');
      pipe(aw + 1.8, s * bw, zf(aw) + 0.3, L / 2 - 4, s * Math.min(half(L / 2 - 4) - 1, bw + 3), zf(aw) + 0.2, 0.25, '#232628'); // chaîne
      for (const da of [-7, -3]) for (const db of [0, 1.2]) pipe(aw + da, s * (half(aw + da) - 2.2 + db), zf(aw), aw + da, s * (half(aw + da) - 2.2 + db), zf(aw) + 0.9, 0.55, '#2c3033');
    }
    const am = L / 2 - Math.min(7, G.fc * 0.3), zm = zf(am);
    pipe(am, 0, zm, am, 0, zm + (kind === 'coaster' ? 9 : 15), kind === 'coaster' ? 0.35 : 0.7, '#d9d6cc');
    pipe(am, -1.6, zm + (kind === 'coaster' ? 7 : 12), am, 1.6, zm + (kind === 'coaster' ? 7 : 12), 0.3, '#d9d6cc');
    if (k.night) { const q = F3(am, 0, zm + (kind === 'coaster' ? 9.4 : 15.5)); if (q) k.glow(q[0], q[1], '255,248,228', 0.9, 1.1); } // feu de tête de mât
  };

  if (kind === 'tanker') drawForecastle();

  // ---------------------------------------------------------------- équipement selon le navire
  if (kind === 'tanker') {
    const zf = G.fb;
    // treuils d'amarrage avant (pont principal, devant le fronteau)
    for (const s of [-1, 1]) {
      box(aF - 9, aF - 5, s * 11 - 2, s * 11 + 2, zf, zf + 1.8, '#3b4044', '#4a5056');
      box(aF - 9, aF - 5, s * 16 - 1.6, s * 16 + 1.6, zf, zf + 1.3, '#3b4044', '#4a5056');
    }
    // trous d'homme et dômes de lavage des citernes, soupapes P/V : rangées de part et d'autre de l'axe
    for (let a = aF - 22; a > a0 + 8; a -= 30) for (const b of [-21, -12, 12, 21]) box(a - 1.1, a + 1.1, b - 1.1, b + 1.1, zf, zf + 0.7, '#5a3027', '#7a4a3c');
    for (let a = aF - 36; a > a0 + 8; a -= 30) for (const b of [-17, 17]) { pipe(a, b, zf, a, b, zf + 3.2, 0.4, '#d2cdbf'); pipe(a, b - 0.5, zf + 3.2, a, b + 0.5, zf + 3.2, 0.7, '#d2cdbf'); }
    // supports du faisceau puis tuyautages : cargaison, gaz inerte, incendie
    for (let a = a0 + 6; a < aF - 4; a += 12) { pipe(a, -4.2, zf + 1.4, a, 4.2, zf + 1.4, 0.35, '#8f8a7e'); for (const b of [-4, 4]) pipe(a, b, zf, a, b, zf + 1.4, 0.3, '#8f8a7e'); }
    for (const b of [-3.2, -1.6, 0, 1.6, 3.2]) pipe(a0 + 2, b, zf + 1.9, aF - 4, b, zf + 1.9, 0.75, '#c3beb0');
    pipe(a0 + 2, -7.5, zf + 1.6, aF - 6, -7.5, zf + 1.6, 1.2, '#a3a8a6'); // collecteur de gaz inerte
    pipe(a0 + 2, 6.5, zf + 0.7, aF - 6, 6.5, zf + 0.7, 0.4, '#b23a2e'); // ligne incendie
    // manifold : traverses, colonnes, vannes, bacs d'égouttures
    for (const s of [-1, 1]) box(-16, 4, s * (B / 2 - 6.5), s * (B / 2 - 3), zf, zf + 0.6, '#4a4f52', '#3a3e40');
    for (const a of [-12, -8, -4, 0]) {
      pipe(a, -B / 2 + 5, zf + 2.2, a, B / 2 - 5, zf + 2.2, 0.65, '#cbc6b8');
      for (const s of [-1, 1]) { pipe(a, s * (B / 2 - 5), zf + 0.6, a, s * (B / 2 - 5), zf + 2.6, 0.6, '#cbc6b8'); box(a - 0.6, a + 0.6, s * 9 - 0.8, s * 9 + 0.8, zf + 2.2, zf + 3.4, '#3a6b8c'); }
    }
    // grues à flexibles : fût, flèche au repos vers l'arrière
    for (const s of [-1, 1]) {
      pipe(-6, s * 20, zf, -6, s * 20, zf + 11, 1.1, '#d8d3c4');
      box(-7.2, -4.8, s * 20 - 1.2, s * 20 + 1.2, zf + 11, zf + 13, '#d8d3c4');
      pipe(-6, s * 20, zf + 12.5, -30, s * 20, zf + 9, 0.6, '#d9a83a');
      pipe(-30, s * 20, zf, -30, s * 20, zf + 9, 0.35, '#8f8a7e'); // chevalet de repos
    }
    // treuils d'amarrage du milieu, canons à mousse
    for (const a of [28, -38]) for (const s of [-1, 1]) box(a - 2, a + 2, s * 17 - 2, s * 17 + 2, zf, zf + 1.8, '#3b4044', '#4a5056');
    for (const [a, b] of [[a0 + 3, -12], [a0 + 3, 12], [-22, -9], [-22, 9], [60, -9], [60, 9]] as [number, number][]) { pipe(a, b, zf, a, b, zf + 3.4, 0.45, '#c0392b'); pipe(a, b, zf + 3.4, a + 1.2, b, zf + 3.6, 0.35, '#c0392b'); }
    // passerelle de pont (catwalk) sur l'axe : plancher, montants et garde-corps
    const zc = zf + 3.6, segs: [P3, P3][] = [];
    for (let a = a0 + 4; a < aF - 4; a += 9) segs.push([[a, -0.7, zc], [a, -0.7, zc + 1.1]], [[a, 0.7, zc], [a, 0.7, zc + 1.1]]);
    for (const b of [-0.7, 0.7]) for (const dz of [0.55, 1.1]) segs.push([[a0 + 4, b, zc + dz], [aF - 4, b, zc + dz]]);
    poly([[a0 + 4, -0.8, zc], [aF - 4, -0.8, zc], [aF - 4, 0.8, zc], [a0 + 4, 0.8, zc]], k.col('#8e9497'));
    for (let a = a0 + 10; a < aF - 4; a += 14) pipe(a, 0, zf, a, 0, zc, 0.35, '#8f8a7e');
    lines(segs, k.col('#e2e0d8'), 1);
    // grues de vivres et mât de dégazage près du château
    for (const s of [-1, 1]) { pipe(a0 + 5, s * 24, zf, a0 + 5, s * 24, zf + 8, 0.6, '#d8d3c4'); pipe(a0 + 5, s * 24, zf + 7.5, a0 + 15, s * 20, zf + 9, 0.3, '#d9a83a'); }
    pipe(a0 + 14, 5, zf, a0 + 14, 5, zf + 15, 0.6, '#d2cdbf');
  } else if (kind === 'pc') {
    drawForecastle();
    const zf = G.fb, aEnd = aF - 8;
    // brise-lames : tôle en V, nervures verticales
    for (const s of [-1, 1]) {
      const bh = half(aEnd) - 1.5;
      poly([[aEnd, 0, zf], [aEnd - 3, s * bh, zf], [aEnd - 3, s * bh, zf + 9], [aEnd, 0, zf + 10]], k.col('#c2c5c1', 0.82));
    }
    const COLS = ['#8a2f28', '#2f4f6e', '#c9c3b5', '#3f5a32', '#a26a2a', '#5a5f66', '#b8b2a0', '#1f5f7a', '#a83c2c', '#24466b', '#24466b', '#6b6f73'];
    const bays: number[] = [];
    for (let a = a0 + 2; a + 13 <= aEnd - 4; a += 14.2) bays.push(a);
    const rowW = 2.5, nRow = Math.floor((B - 3) / rowW), seams: [P3, P3][] = [];
    const hsh = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.14) * 43758.5453) % 1;
    for (let kb = bays.length - 1; kb >= 0; kb--) {
      const a = bays[kb], w = half(a + 13) - 1.5, first = kb < 2;
      // rangées de l'extérieur vers l'axe (les rangées centrales recouvrent les faces latérales des autres)
      const order = Array.from({ length: nRow }, (_, i) => i).sort((u, v) => Math.abs(v - (nRow - 1) / 2) - Math.abs(u - (nRow - 1) / 2));
      for (const i of order) {
        const b1 = -B / 2 + 1.5 + i * rowW, b2 = b1 + rowW - 0.12;
        if (b1 < -w || b2 > w) continue;
        const outer = Math.min(i, nRow - 1 - i), tiers = Math.max(2, 9 - (outer < 2 ? 2 - outer : 0) - (kb >= bays.length - 2 ? 2 : 0) - Math.floor(hsh(kb * 31 + Math.floor(i / 2)) * 3));
        if (first) {
          // première baies : chaque conteneur de la pile a sa couleur
          for (let t = 0; t < tiers; t++) box(a, a + 12.2, b1, b2, zf + t * 2.6, zf + (t + 1) * 2.6 - 0.05, COLS[Math.floor(hsh(kb * 977 + i * 31 + t) * COLS.length)]);
          for (let t = 1; t < tiers; t++) seams.push([[a, b1, zf + t * 2.6], [a, b2, zf + t * 2.6]]);
          for (let t = 0; t < tiers; t++) seams.push([[a, (b1 + b2) / 2, zf + t * 2.6 + 0.2], [a, (b1 + b2) / 2, zf + (t + 1) * 2.6 - 0.2]]);
        } else box(a, a + 12.2, b1, b2, zf, zf + tiers * 2.6, COLS[Math.floor(hsh(kb * 977 + i * 31 + tiers) * COLS.length)], COLS[Math.floor(hsh(kb * 131 + i * 7) * COLS.length)]);
      }
      // passerelle de saisissage de la première baie
      if (kb === 0) {
        const lb = half(a) - 1.5, zl = zf + 5.2, ls: [P3, P3][] = [];
        poly([[a - 1.4, -lb, zl], [a - 1.4, lb, zl], [a - 1.4, lb, zl - 0.5], [a - 1.4, -lb, zl - 0.5]], k.col('#9aa0a2', 0.8));
        for (let b = -lb; b <= lb; b += 2.5) ls.push([[a - 1.4, b, zf], [a - 1.4, b, zl]]);
        ls.push([[a - 1.4, -lb, zl + 1.1], [a - 1.4, lb, zl + 1.1]]);
        lines(ls, k.col('#9aa0a2'), 1.2);
      }
    }
    lines(seams, k.night ? 'rgba(0,0,0,0.5)' : 'rgba(20,22,24,0.35)', 1);
  } else if (kind === 'ferry') {
    const zf = G.fb, ze = eye - 3.2;
    // plage avant : pont d'amarrage, haut pavois blanc, apparaux
    for (const s of [-1, 1]) {
      const pts = side(a0, L / 2, 12, zd, s, 0.15);
      for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; poly([p, q, [q[0], q[1], q[2] + 2.2], [p[0], p[1], p[2] + 2.2]], k.col('#e3e5e2', 0.8)); }
    }
    for (const s of [-1, 1]) {
      box(L / 2 - 14, L / 2 - 10.5, s * 4 - 1.6, s * 4 + 1.6, zf, zf + 1.5, '#3b4044', '#4a5056'); // guindeaux
      pipe(L / 2 - 10.5, s * 4, zf + 0.3, L / 2 - 3, s * 2.6, zf + 0.2, 0.18, '#232628');
      box(a0 + 6, a0 + 9.5, s * 8 - 1.8, s * 8 + 1.8, zf, zf + 1.6, '#3b4044', '#4a5056'); // treuils
      for (const da of [3, 13]) pipe(a0 + da, s * (half(a0 + da) - 2), zf, a0 + da, s * (half(a0 + da) - 2), zf + 0.9, 0.55, '#2c3033');
    }
    pipe(L / 2 - 4, 0, zf, L / 2 - 4, 0, zf + 6, 0.2, '#d9d6cc'); // mât de pavillon d'étrave
    if (k.night) { const q = F3(L / 2 - 4, 0, zf + 6.3); if (q) k.glow(q[0], q[1], '255,248,228', 0.9, 1.1); }
    // rebord de la passerelle juste sous les vitres : pont supérieur blanc et sa lisse
    const r0 = eyeA + 3.2, r1 = eyeA + 5.5, hb = B / 2 - 3;
    poly([[r0, -hb, ze], [r1, -hb, ze], [r1, hb, ze], [r0, hb, ze]], k.col('#d5d8d6'));
    poly([[r1, -hb, ze - 2.5], [r1, hb, ze - 2.5], [r1, hb, ze], [r1, -hb, ze]], k.col('#e8eae7', 0.85));
    lines([[[r1, -hb, ze + 1.1], [r1, hb, ze + 1.1]]], k.col('#f0f1ee'), 1.5);
  } else {
    // caboteur : gaillard, hiloires et panneaux de cale à nervures, pavois plein
    drawForecastle();
    const zf = G.fb, h0 = a0 + 3, h1 = aF - 3, hb = B / 2 - 1.6, zc = zf + 1.7;
    for (const s of [-1, 1]) poly([[h0, s * hb, zf], [h1, s * hb, zf], [h1, s * hb, zc], [h0, s * hb, zc]], k.col('#3c6a8c', 0.7));
    poly([[h0, -hb, zf], [h0, hb, zf], [h0, hb, zc], [h0, -hb, zc]], k.col('#3c6a8c', 0.85));
    poly([[h0, -hb, zc], [h1, -hb, zc], [h1, hb, zc], [h0, hb, zc]], k.col('#3c6a8c'));
    const rib: [P3, P3][] = [], seam: [P3, P3][] = [];
    for (let a = h0 + 1.5; a < h1; a += 1.5) rib.push([[a, -hb + 0.3, zc + 0.05], [a, hb - 0.3, zc + 0.05]]);
    for (let a = h0 + 11; a < h1; a += 11) seam.push([[a, -hb, zc + 0.08], [a, hb, zc + 0.08]]);
    lines(rib, k.col('#2f5674'), 1); lines(seam, k.col('#1d3447'), 1.5);
    for (const s of [-1, 1]) {
      const pts = side(a0, aF, 10, zd, s, 0.1);
      for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; poly([p, q, [q[0], q[1], q[2] + 1.1], [p[0], p[1], p[2] + 1.1]], k.col('#d4d6d0', 0.8)); }
    }
  }

  // rambardes le long du bord (pétrolier, porte-conteneurs) : lisses et chandeliers
  if (kind === 'tanker' || kind === 'pc') {
    const segs: [P3, P3][] = [], to = G.fc ? aF : L / 2;
    for (const s of [-1, 1]) {
      const pts = side(a0, to, 16, zd, s, 0.3);
      for (let i = 0; i < pts.length - 1; i++) for (const dz of [0.5, 1.05]) segs.push([[pts[i][0], pts[i][1], pts[i][2] + dz], [pts[i + 1][0], pts[i + 1][1], pts[i + 1][2] + dz]]);
      for (let a = a0 + 2; a < to; a += 4) { const z = zd(a); segs.push([[a, s * (half(a) - 0.3), z], [a, s * (half(a) - 0.3), z + 1.05]]); }
    }
    lines(segs, k.col('#e6e4dc'), 1);
  }

  // embruns sur l'étrave par gros temps : gerbe au moment où l'avant plonge, rabattue sous le vent
  if (k.bf >= 6 && k.stw > 4 && k.pitch > 0.55) {
    const q = F3(L / 2 - 2, 0, zd(L / 2) + G.fcH + 2);
    if (q) {
      const s = ((0.25 + 0.06 * (k.bf - 6)) * L * F) / q[2] * 0.12, a = clamp((k.pitch - 0.55) * 2.2, 0, 1) * (k.night ? 0.25 : 0.7);
      ctx.fillStyle = `rgba(238,243,246,${a})`;
      for (let i = 0; i < 7; i++) {
        const u = Math.sin(i * 2.3 + k.t * 0.7), v = Math.cos(i * 1.7);
        ctx.beginPath(); ctx.ellipse(q[0] + u * s * 0.9, q[1] - (0.3 + 0.5 * Math.abs(v)) * s * (k.pitch - 0.4) * 2, s * (0.5 + 0.2 * Math.abs(u)), s * (0.3 + 0.12 * Math.abs(v)), 0, 0, 7); ctx.fill();
      }
    }
  }
  ctx.lineWidth = 1;
}
