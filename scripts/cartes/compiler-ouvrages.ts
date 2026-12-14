/**
 * Ouvrages portuaires d'une zone pour la vue extérieure, d'après OpenStreetMap (osm__ouvrages.json, produit par
 * scripts/cartes/telecharger.sh, étape ouvrages, branche donnees/<zone>) : grues et portiques, réservoirs, silos,
 * cheminées, tours, château ; à Douvres (pas de BD TOPO au Royaume-Uni), aussi le bâti, en îlots comme compiler-bati.ts.
 *
 * Usage : npx tsx scripts/cartes/compiler-ouvrages.ts <zone> <dossier des données découpées>
 *   ex. : npx tsx scripts/cartes/compiler-ouvrages.ts dov ../donnees-dov/dov/decoupe
 *
 * Source : © contributeurs OpenStreetMap, ODbL 1.0 (le fichier produit reste sous ODbL, voir LICENSE).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Bati, CELL, r5, rect } from './bati-commun';

const [zone = 'dov', dir = 'donnees/dov/decoupe'] = process.argv.slice(2);
/** berths : orientation (°) de la passerelle d'un poste ferry selon sa position (quai connu de la zone) ; absent = pas de passerelles. */
const FILES: Record<string, { out: string; name: string; prefix: string; bati: boolean; berths?: (lat: number, lon: number) => number }> = {
  lh: { out: 'src/core/charts/lehavre-ouvrages.ts', name: 'LH', prefix: 'Le Havre', bati: false },
  // Calais : postes 5 à 9 de l'avant-port est (navires étrave au sud), postes 10 à 12 de Calais Port 2015 (quai orienté nord-sud)
  cal: { out: 'src/core/charts/calais-ouvrages.ts', name: 'CAL', prefix: 'Calais', bati: false, berths: (la) => (la > 50.973 ? 90 : 0) },
  dov: { out: 'src/core/charts/douvres-osm.ts', name: 'DOV', prefix: 'Douvres', bati: true },
};
const Z = FILES[zone];
if (!Z) throw new Error(`zone inconnue : ${zone}`);

type El = { type: string; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[]; members?: { role: string; geometry?: { lat: number; lon: number }[] }[] };
const els: El[] = JSON.parse(readFileSync(join(dir, 'osm__ouvrages.json'), 'utf8')).elements;
/** Anneau [lon, lat][] d'un chemin fermé ou du premier contour extérieur d'une relation. */
const ring = (e: El): number[][] | null => {
  const g = e.type === 'way' ? e.geometry : e.members?.find((m) => m.role === 'outer' && m.geometry)?.geometry;
  if (!g || g.length < 4) return null;
  const r = g.map((p) => [p.lon, p.lat]);
  return r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r : null;
};
/** Point représentatif : le nœud, ou le centre du rectangle orienté. */
const at = (e: El): { lat: number; lon: number } | null => {
  if (e.type === 'node' && e.lat !== undefined) return { lat: e.lat, lon: e.lon! };
  const r = ring(e); if (r) { const q = rect(r); return { lat: q.lat, lon: q.lon }; }
  const g = e.geometry; if (g?.length) return { lat: g.reduce((s, p) => s + p.lat, 0) / g.length, lon: g.reduce((s, p) => s + p.lon, 0) / g.length };
  return null;
};
const num = (v: unknown): number => { const m = /[0-9]+(\.[0-9]+)?/.exec(String(v ?? '')); return m ? Number(m[0]) : NaN; };

// ------------------------------------------------------------------ ouvrages
type O = { name: string; lat: number; lon: number; kind: 'bld' | 'tower' | 'crane' | 'tank' | 'deck'; w: number; d: number; h: number; rot: number; col: number; est: boolean; z0?: number };
const ouv: O[] = [];
const seen = new Set<string>();
for (const e of els) {
  const t = e.tags ?? {}, mm = t.man_made ?? (t['seamark:type'] === 'crane' ? 'crane' : t['seamark:type'] === 'silo_tank' ? 'silo' : '');
  const h0 = num(t.height), p = at(e);
  if (!p) continue;
  const key = `${mm}${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const r = ring(e), q = r ? rect(r) : null;
  const push = (o: Omit<O, 'lat' | 'lon'>) => ouv.push({ ...o, lat: r5(p.lat), lon: r5(p.lon) });
  if (Z.berths && e.type === 'node' && t.amenity === 'ferry_terminal' && /embarkation tower/.test(t['wheelchair:description'] ?? '') && /Piétons/.test(t.name ?? '')) {
    // tour d'embarquement des piétons (rampe et ascenseur le long du navire), hauteur estimée
    push({ name: `Tour d'embarquement (${t.name})`, kind: 'tower', w: 7, d: 7, h: 16, rot: 0, col: 3, est: true });
  } else if (Z.berths && e.type === 'node' && t['seamark:type'] === 'berth' && t.amenity === 'ferry_terminal') {
    // passerelle (linkspan) du poste ferry : tablier à 8 m, orientation selon le quai de la zone
    push({ name: `Passerelle ferry, poste ${t['seamark:name'] ?? ''}`, kind: 'deck', w: 40, d: 12, h: 3, z0: 8, rot: Z.berths(p.lat, p.lon), col: 4, est: true });
  } else if (mm === 'crane') {
    // portique de quai (rail, emprise allongée) ou grue isolée ; hauteur OSM sinon 60 m (estimée)
    const portal = /portal|gantry|container/.test(`${t['crane:type']} ${t.description ?? ''}`) || (q !== null && q.w > 20);
    push({ name: t.name ?? (portal ? 'Portique' : 'Grue'), kind: 'crane', w: 30, d: 30, h: Number.isFinite(h0) ? h0 : portal ? 75 : 45, rot: q ? Math.round(q.rot) : 0, col: 1, est: !Number.isFinite(h0) });
  } else if (mm === 'storage_tank' || mm === 'silo' || mm === 'bunker_silo' || mm === 'gasometer') {
    if (!q || q.w < 6) continue;
    const D = Math.round((q.w + q.d) / 2), silo = mm === 'silo';
    push({ name: t.name ?? (silo ? 'Silo' : mm === 'gasometer' ? 'Gazomètre' : 'Réservoir'), kind: silo ? 'bld' : 'tank', w: silo ? Math.round(q.w) : D, d: silo ? Math.round(q.d) : D, h: Number.isFinite(h0) ? h0 : silo ? 35 : Math.round(Math.min(20, 6 + 0.25 * D)), rot: Math.round(q.rot), col: silo ? 2 : 0, est: !Number.isFinite(h0) });
  } else if ((mm === 'chimney' || mm === 'tower' || mm === 'water_tower') && t['tower:type'] !== 'communication' || mm === 'mast' && h0 >= 40) {
    const h = Number.isFinite(h0) ? h0 : mm === 'water_tower' ? 25 : NaN; // cheminée sans hauteur : souvent un puits d'aération, ignorée
    if (!Number.isFinite(h) || h < 15) continue;
    push({ name: t.name ?? (mm === 'chimney' ? 'Cheminée' : mm === 'water_tower' ? 'Château d\'eau' : mm === 'mast' ? 'Mât' : 'Tour'), kind: 'tower', w: mm === 'mast' ? 3 : 8, d: mm === 'mast' ? 3 : 8, h, rot: 0, col: 2, est: !Number.isFinite(h0) });
  }
}

// ------------------------------------------------------------------ trait de côte détaillé (Douvres) : jetées et digues du port
/**
 * Les polygones terrestres de la carte du détroit (maille ≈ 100 m) ignorent les ouvrages minces : Admiralty Pier, digue sud,
 * Eastern Arm, jetées des Eastern Docks. On assemble ici les chemins natural=coastline (terre à gauche) en une chaîne, fermée par
 * l'intérieur des terres, plus les îlots fermés (digue sud) et les jetées et quais cartographiés en surface.
 */
const land: number[][][] = [];
if (Z.bati) {
  const [S0, N0, W0, E0] = [51.08, 51.16, 1.20, 1.42];
  let chains: number[][][] = els.filter((e) => e.tags?.natural === 'coastline' && e.type === 'way' && e.geometry).map((e) => e.geometry!.map((q) => [q.lon, q.lat]));
  const same = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1];
  for (let joined = true; joined;) {
    joined = false;
    for (let i = 0; i < chains.length && !joined; i++) for (let j = 0; j < chains.length && !joined; j++) {
      if (i === j || same(chains[i][0], chains[i][chains[i].length - 1])) continue;
      if (same(chains[i][chains[i].length - 1], chains[j][0])) { chains[i] = [...chains[i], ...chains[j].slice(1)]; chains.splice(j, 1); joined = true; }
    }
  }
  for (const c of chains) {
    if (same(c[0], c[c.length - 1])) { land.push(c); continue; }
    // chaîne ouverte : de bord à bord d'emprise, terre à gauche (au nord-ouest de la côte du Kent) : fermée par les terres
    land.push([...c, [c[c.length - 1][0], N0 + 0.02], [W0 - 0.02, N0 + 0.02], [W0 - 0.02, c[0][1]], c[0]]);
  }
  for (const e of els) {
    const mm = e.tags?.man_made;
    if ((mm === 'pier' || mm === 'breakwater' || mm === 'quay') && e.type === 'way') { const r = ring(e); if (r) land.push(r); }
  }
  void S0; void E0;
  console.log(`trait de côte : ${land.length} anneaux (${land.reduce((n, r) => n + r.length, 0)} sommets)`);
}

// ------------------------------------------------------------------ bâti (Douvres) : hauteur OSM, étages × 3,2 m, sinon selon le type
const bati = new Bati();
let nb = 0, nest = 0;
if (Z.bati) {
  const SKIP = /^(garage|garages|shed|hut|roof|static_caravan|carport|construction|kiosk|toilets|greenhouse|air_shaft|ruins|bunker|container|cabin|service|transformer_tower)$/;
  const H: Record<string, number> = { apartments: 14, church: 16, cathedral: 22, hotel: 15, hospital: 14, school: 9, college: 10, commercial: 10, retail: 8, office: 12, industrial: 10, warehouse: 11, terrace: 8, house: 7, detached: 7, semidetached_house: 7, residential: 8, bungalow: 4.5, farm_auxiliary: 6, train_station: 10, public: 10, civic: 10 };
  for (const e of els) {
    const t = e.tags ?? {}, b = t.building;
    if (!b || SKIP.test(b) || t['building:part']) continue;
    const r = ring(e); if (!r) continue;
    const q = rect(r); if (q.area < 25) continue;
    let h = num(t.height), est = false;
    if (!Number.isFinite(h) && Number.isFinite(num(t['building:levels']))) { h = num(t['building:levels']) * 3.2 + 1; est = true; }
    if (!Number.isFinite(h)) { h = H[b] ?? (q.area >= 2500 ? 11 : q.area >= 600 ? 9 : 7); est = true; }
    if (est) nest++;
    const col = /church|cathedral|chapel|castle/.test(b) || t.historic ? 2 : /industrial|warehouse|hangar|transportation|port/.test(b) ? 1 : 0;
    bati.add(q, h, col, h >= 18 && q.area >= 150 || q.area >= 2500 || col === 2 && h >= 12);
    nb++;
  }
}
const st = bati.finish(0.1); // habitat plus lâche qu'au Havre ou à Calais (maisons individuelles)
// donjon du château de Douvres : la BD OSM donne l'emprise du Great Tower, pas sa hauteur (≈ 25 m, Historic England)
for (const e of els) {
  const t = e.tags ?? {};
  if (t.historic === 'castle' && t.name === 'The Great Tower') {
    const q = rect(ring(e)!);
    ouv.push({ name: 'Château de Douvres (donjon)', lat: r5(q.lat), lon: r5(q.lon), kind: 'bld', w: Math.round(q.w), d: Math.round(q.d), h: 25, rot: Math.round(q.rot), col: 2, est: true });
  }
}
ouv.sort((a, b) => b.lat - a.lat || a.lon - b.lon);
const cnt = ouv.reduce<Record<string, number>>((o, x) => ((o[x.kind] = (o[x.kind] ?? 0) + 1), o), {});
console.log(`${Z.prefix} : ouvrages`, cnt, Z.bati ? `· bâti : ${nb} bâtiments (${nest} de hauteur estimée) → ${st.ind} volumes + ${st.cells} îlots` : '');

const out = `/**
 * ${Z.prefix} : ouvrages portuaires${Z.bati ? ' et bâti' : ''} pour la vue extérieure (fichier généré par scripts/cartes/compiler-ouvrages.ts, ne pas modifier à la main).
 *
 * Source : © contributeurs OpenStreetMap (ODbL 1.0) ; ce fichier reste sous ODbL (voir LICENSE).
 * Grues et portiques, réservoirs, silos, cheminées et tours aux positions OSM ; hauteur OSM, sinon estimée (approx).${Z.bati ? `
 * Bâti : bâtiments hauts ou grands en volumes individuels, le reste en îlots de ${CELL} m (surface bâtie et orientation réelles) ;
 * hauteur OSM ou étages × 3,2 m, sinon estimée selon le type de bâtiment (maison 7 m, immeuble 14 m…).` : ''}
 */
import type { Landmark } from './types';

const SRC = '© contributeurs OpenStreetMap, ODbL';
const KINDS = ['bld', 'tower', 'crane', 'tank', 'deck'] as const;
const COLS = ['#e1ddd2', '#d9d6cc', '#cfc6b2', '#c8ccd0', '#9aa3ab'];
/** [nom, lat, lon, genre (0 bâtiment, 1 tour, 2 grue, 3 réservoir, 4 passerelle à 8 m), w, d, h (m), orientation (°), teinte, hauteur estimée (1)]. */
type Row = [string, number, number, number, number, number, number, number, number, number];
const ROWS: Row[] = [
${ouv.map((o) => `  ${JSON.stringify([o.name, o.lat, o.lon, KINDS_IDX(o.kind), o.w, o.d, o.h, o.rot, o.col, o.est ? 1 : 0])},`).join('\n')}
];
/** Grues, réservoirs, silos, cheminées et tours. */
export const ${Z.name}_OUVRAGES: Landmark[] = ROWS.map(([name, lat, lon, k, w, d, h, rot, c, est]) => ({
  name, lat, lon, kind: KINDS[k], w, d, h, rot, col: COLS[c], ...(k === 4 ? { z0: 8 } : {}), ...(est ? { approx: true } : {}), src: SRC,
}));
${Z.bati ? `
const BCOLS = ['#d8d0c0', '#c3c6c2', '#cfc6b2'];
/** Bâti : [lat, lon, genre (0 bâtiment ou îlot, 1 tour), w, d, h (m), orientation (°), teinte (0 ville, 1 industriel, 2 pierre)]. */
const BATI: [number, number, number, number, number, number, number, number][] = [
${bati.rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}
];
export const ${Z.name}_BATI: Landmark[] = BATI.map(([lat, lon, k, w, d, h, rot, c]) => ({ name: '', lat, lon, kind: KINDS[k], w, d, h, rot, col: BCOLS[c], approx: true, src: SRC }));

/** Trait de côte détaillé du port (jetées, digues, quais) : anneaux [lon, lat, lon, lat, …], terre à l'intérieur. */
export const ${Z.name}_LAND: number[][] = [
${land.map((r) => `  [${r.map(([lo, la]) => `${r5(lo)},${r5(la)}`).join(',')}],`).join('\n')}
];
` : ''}`;
function KINDS_IDX(k: string): number { return ['bld', 'tower', 'crane', 'tank', 'deck'].indexOf(k); }
writeFileSync(Z.out, out);
console.log(`écrit : ${Z.out} (${(out.length / 1024).toFixed(0)} Kio)`);
