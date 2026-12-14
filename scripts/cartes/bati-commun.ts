/**
 * Outils communs aux compilateurs du bâti (vue extérieure) : rectangle orienté d'une emprise et regroupement en îlots.
 * Utilisé par compiler-bati.ts (BD TOPO de l'IGN) et compiler-ouvrages.ts (OpenStreetMap).
 */
const K = 111320;
export const CELL = 80;
export const r5 = (v: number) => Math.round(v * 1e5) / 1e5;

/** Rectangle orienté d'un anneau [lon, lat][] (m) : grand côté w selon l'arête la plus longue, petit côté d, orientation vraie du grand côté. */
export function rect(ring: number[][]): { lat: number; lon: number; w: number; d: number; rot: number; area: number } {
  const la0 = ring[0][1], k = Math.cos((la0 * Math.PI) / 180) * K;
  const xy = ring.map(([lo, la]) => [(lo - ring[0][0]) * k, (la - la0) * K]);
  let area = 0, best = 0, ang = 0;
  for (let i = 0; i < xy.length - 1; i++) {
    const [x1, y1] = xy[i], [x2, y2] = xy[i + 1], L = Math.hypot(x2 - x1, y2 - y1);
    area += x1 * y2 - x2 * y1;
    if (L > best) { best = L; ang = Math.atan2(x2 - x1, y2 - y1); }
  }
  const u = [Math.sin(ang), Math.cos(ang)], v = [u[1], -u[0]];
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (const [x, y] of xy) { const a = x * u[0] + y * u[1], b = x * v[0] + y * v[1]; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
  const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, cx = ca * u[0] + cb * v[0], cy = ca * u[1] + cb * v[1];
  return { lat: la0 + cy / K, lon: ring[0][0] + cx / k, w: a1 - a0, d: b1 - b0, rot: ((ang * 180) / Math.PI + 360) % 180, area: Math.abs(area) / 2 };
}

/** Ligne de sortie : [lat, lon, genre, w, d, h (m), orientation (°), teinte]. */
export type BatiRow = [number, number, number, number, number, number, number, number];

/** Bâti réparti en volumes individuels (bâtiments hauts ou grands) et en îlots de CELL m pour le reste. */
export class Bati {
  rows: BatiRow[] = [];
  nInd = 0;
  private cells = new Map<string, { a: number; ah: number; x: number; y: number; c: number; s: number; cc: number[] }>();
  /** Ajoute un bâtiment : `big` = volume individuel, sinon versé dans son îlot. */
  add(q: ReturnType<typeof rect>, h: number, col: number, big: boolean): void {
    if (big) {
      const tower = h >= 40 && q.w < 60;
      this.rows.push([r5(q.lat), r5(q.lon), tower ? 1 : 0, Math.max(4, Math.round(q.w)), Math.max(4, Math.round(q.d)), Math.round(h * 10) / 10, Math.round(q.rot), col]);
      this.nInd++;
      return;
    }
    const k = Math.cos((q.lat * Math.PI) / 180) * K, key = `${Math.floor((q.lon * k) / CELL)},${Math.floor((q.lat * K) / CELL)}`;
    let c = this.cells.get(key);
    if (!c) this.cells.set(key, (c = { a: 0, ah: 0, x: 0, y: 0, c: 0, s: 0, cc: [0, 0, 0] }));
    c.a += q.area; c.ah += q.area * h; c.x += q.area * q.lon; c.y += q.area * q.lat; c.cc[col] += q.area;
    // orientation dominante (angle quadruplé : 0°, 90°, 180° et 270° se confondent)
    const t = (q.rot * 4 * Math.PI) / 180; c.c += q.area * Math.cos(t); c.s += q.area * Math.sin(t);
  }
  /** Îlots assez bâtis (≥ min, 20 % d'emprise par défaut) : surface bâtie réelle, hauteur moyenne pondérée, orientation dominante. */
  finish(min = 0.2): { ind: number; cells: number } {
    let n = 0;
    for (const c of this.cells.values()) {
      if (c.a < min * CELL * CELL) continue;
      const side = Math.min(CELL * 0.85, Math.sqrt(c.a) * 1.05), rot = ((Math.atan2(c.s, c.c) * 180) / Math.PI / 4 + 180) % 90;
      this.rows.push([r5(c.y / c.a), r5(c.x / c.a), 0, Math.round(side), Math.round(side), Math.round((c.ah / c.a) * 10) / 10, Math.round(rot), c.cc.indexOf(Math.max(...c.cc))]);
      n++;
    }
    this.rows.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    return { ind: this.nInd, cells: n };
  }
}
