/**
 * Compilation des données ouvertes d'une zone britannique (produites par scripts/cartes/sources-uk.sh, branche donnees/<zone>)
 * en deux modules TypeScript, séparés par licence :
 *  - <zone>-fonds.ts : grille de profondeur EMODnet (CC-BY 4.0) et épaves / obstructions de l'UKHO (Open Government Licence v3.0) ;
 *  - <zone>-osm.ts   : trait de côte, balisage et chenaux balisés d'OpenStreetMap / OpenSeaMap (ODbL 1.0).
 *
 * Usage : npx tsx scripts/cartes/compiler-uk.ts <zone> <dossier des données découpées>
 *   ex. : npx tsx scripts/cartes/compiler-uk.ts sot ../donnees-sot/sot/decoupe
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const [zone = 'sot', dir = 'donnees/sot/decoupe'] = process.argv.slice(2);
interface Zone {
  name: string; prefix: string; outFonds: string; outOsm: string; bbox: [number, number, number, number];
  /** Chenaux balisés OSM (seamark:type=fairway) à ne pas retenir comme chenaux dragués du port. */
  skipFairways: string[];
}
const ZONES: Record<string, Zone> = {
  sot: {
    name: 'SOT', prefix: 'Southampton', outFonds: 'src/core/charts/southampton-fonds.ts', outOsm: 'src/core/charts/southampton-osm.ts',
    bbox: [50.62, 50.93, -1.52, -0.88],
    skipFairways: ['North Channel', 'Small Craft Channel', 'Inner Fairway'],
  },
};
const Z = ZONES[zone];
if (!Z) throw new Error(`zone inconnue : ${zone}`);
const r5 = (v: number) => +v.toFixed(5);
const r6 = (v: number) => +v.toFixed(6);

// ------------------------------------------------------------------ fonds EMODnet (ESRI ASCII Grid, altitude : négatif sous le LAT)
/** Encodage commun (types.ts) : 1 octet par maille, pas de 0,25 m, décalage de −10 m, 255 = sans donnée. */
function grid(file: string) {
  const txt = readFileSync(file, 'utf8').split(/\r?\n/);
  const h: Record<string, number> = {};
  let i = 0;
  for (; /^[a-z_]+\s/i.test(txt[i]); i++) { const [k, v] = txt[i].trim().split(/\s+/); h[k.toLowerCase()] = Number(v); }
  const nx = h.ncols, ny = h.nrows, step = h.cellsize, nd = h.nodata_value ?? NaN;
  const out = new Uint8Array(nx * ny);
  let valid = 0, dmin = Infinity, dmax = -Infinity;
  for (let j = 0; j < ny; j++) {
    const row = txt[i + j].trim().split(/\s+/).map(Number);
    for (let k = 0; k < nx; k++) {
      const z = row[k];
      if (!Number.isFinite(z) || z === nd) { out[j * nx + k] = 255; continue; }
      const d = -z;
      out[j * nx + k] = Math.max(0, Math.min(254, Math.round((d + 10) * 4)));
      valid++; if (d > 0) { dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); }
    }
  }
  const lat1 = h.yllcorner + ny * step - step / 2, lon0 = h.xllcorner + step / 2;
  console.log(`fonds : ${nx} × ${ny} mailles de ${step.toFixed(6)}°, ${((100 * valid) / (nx * ny)).toFixed(1)} % renseignées, en eau de ${dmin.toFixed(1)} à ${dmax.toFixed(1)} m`);
  return { lat1: r6(lat1), lon0: r6(lon0), step: +step.toFixed(10), nx, ny, data: Buffer.from(out).toString('base64') };
}

// ------------------------------------------------------------------ OSM
type Geom = { type: string; coordinates: any };
interface Feat { geometry: Geom; properties: Record<string, string | number | null> }
const fc = (f: string): Feat[] => { try { return JSON.parse(readFileSync(join(dir, f), 'utf8')).features; } catch { console.warn(`absent : ${f}`); return []; } };

/** Polygones extérieurs (et trous) d'une géométrie en anneaux [lon, lat, lon, lat…] arrondis à 1e-5°. */
function ringsOf(g: Geom, minArea = 0): number[][] {
  const polys: number[][][][] = !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  const out: number[][] = [];
  for (const p of polys) for (const r of p) {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
    if (Math.abs(a / 2) < minArea) continue;
    const flat: number[] = [];
    for (const [lo, la] of r) {
      const x = r5(lo), y = r5(la), n = flat.length;
      if (n && flat[n - 2] === x && flat[n - 1] === y) continue;
      flat.push(x, y);
    }
    if (flat.length >= 8) out.push(flat);
  }
  return out;
}

const terreFile = readdirSync(dir).includes('osm__terre-nette.geojson') ? 'osm__terre-nette.geojson' : 'osm__terre.geojson';
const land = fc(terreFile).flatMap((f) => ringsOf(f.geometry, 2e-7)); // îlots de moins de ≈ 1 500 m² ignorés
console.log(`terre (${terreFile}) : ${land.length} anneaux, ${land.reduce((s, r) => s + r.length / 2, 0)} sommets`);

const marine = fc('osm__marine.geojson');
// marques au large (Overpass) : les extraits Geofabrik des comtés s'arrêtent près de la côte (route du Nab absente)
if (readdirSync(dir).includes('osm__marques-overpass.json')) {
  const seen = new Set(marine.map((f) => String(f.properties['@id'] ?? '')));
  const els = JSON.parse(readFileSync(join(dir, 'osm__marques-overpass.json'), 'utf8')).elements as { type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string> }[];
  let n = 0;
  for (const e of els) {
    if (e.type !== 'node' || e.lat === undefined || e.lon === undefined || seen.has(String(e.id))) continue;
    marine.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [e.lon, e.lat] }, properties: { ...e.tags, '@id': e.id } } as unknown as Feat);
    n++;
  }
  console.log(`Overpass : ${n} marques ajoutées aux extraits Geofabrik`);
}
const P = (f: Feat, k: string) => (f.properties[k] ?? undefined) as string | undefined;

/** Feu OpenSeaMap → notation des livres des feux (ex. « Q(6)+LFl W 15s », « Fl(2) R 5s »). */
function lightOf(f: Feat): { light?: string; range?: number; elev?: number } {
  const pre = P(f, 'seamark:light:character') ? 'seamark:light:' : P(f, 'seamark:light:1:character') ? 'seamark:light:1:' : '';
  if (!pre) return {};
  const chr = P(f, `${pre}character`)!, grp = P(f, `${pre}group`), per = P(f, `${pre}period`);
  const COL: Record<string, string> = { white: 'W', red: 'R', green: 'G', yellow: 'Y', orange: 'Or', blue: 'Bu' };
  const col = (P(f, `${pre}colour`) ?? '').split(';').map((c) => COL[c.trim()] ?? '').join('');
  let c = chr;
  if (grp && grp !== '1') c = chr.includes('+') ? chr.replace('+', `(${grp})+`) : `${chr}(${grp})`;
  if (chr === 'Mo' && grp) c = `Mo(${grp})`;
  const range = Number(P(f, `${pre}range`)), elev = Number(P(f, `${pre}height`));
  return {
    light: `${c}${col ? ` ${col}` : ''}${per ? ` ${+Number(per).toFixed(1)}s` : ''}`,
    range: Number.isFinite(range) && range > 0 ? range : undefined,
    elev: Number.isFinite(elev) && elev > 0 ? elev : undefined,
  };
}

type Kind = 'lr' | 'lg' | 'N' | 'E' | 'S' | 'W' | 'safe' | 'special' | 'lv' | 'light';
const marks: { id: string; name: string; lat: number; lon: number; kind: Kind; light?: string; range?: number; elev?: number }[] = [];
for (const f of marine) {
  if (f.geometry?.type !== 'Point') continue;
  const t = P(f, 'seamark:type') ?? '', name = P(f, 'seamark:name') ?? P(f, 'name') ?? '', lit = lightOf(f);
  let kind: Kind | null = null;
  if (t === 'buoy_lateral' || (t === 'beacon_lateral' && lit.light && name)) {
    // couleur du feu ou de la marque d'abord (quelques marques OSM ont une catégorie contraire à leur couleur, ex. Dean Elbow)
    const c = P(f, `seamark:${t}:category`), col = `${P(f, 'seamark:light:colour') ?? ''};${P(f, `seamark:${t}:colour`) ?? ''}`;
    kind = /^red|;red$/.test(col) ? 'lr' : /^green|;green$/.test(col) ? 'lg' : c === 'port' ? 'lr' : c === 'starboard' ? 'lg' : null;
  } else if (t === 'buoy_cardinal' || t === 'beacon_cardinal') {
    kind = ({ north: 'N', east: 'E', south: 'S', west: 'W' } as const)[P(f, `seamark:${t}:category`) as 'north'] ?? null;
  } else if (t === 'buoy_safe_water') kind = 'safe';
  else if (t === 'buoy_special_purpose') {
    // marques de régate et coffres d'amarrage écartés : seules restent les bouées spéciales lumineuses de balisage
    const c = P(f, 'seamark:buoy_special_purpose:category') ?? '';
    kind = lit.light && !/yachting|mooring/.test(c) ? 'special' : null;
  } else if (t === 'light_float' || t === 'light_vessel') kind = 'lv';
  else if (t === 'light_major') kind = 'light';
  if (!kind) continue;
  const [lon, lat] = f.geometry.coordinates;
  marks.push({ id: `OSM${String(P(f, '@id') ?? `${lat},${lon}`).replace(/\D/g, '')}`, name, lat: r6(lat), lon: r6(lon), kind, ...lit });
}
marks.sort((a, b) => b.lat - a.lat || a.lon - b.lon);
const count = marks.reduce<Record<string, number>>((o, m) => ((o[m.kind] = (o[m.kind] ?? 0) + 1), o), {});
console.log(`balisage : ${marks.length} marques`, count, `· ${marks.filter((m) => m.light).length} avec feu`);

/** Chenaux balisés (contours OpenSeaMap) : retenus comme zones draguées du port, la profondeur étant fixée dans la carte. */
const channels = marine
  .filter((f) => P(f, 'seamark:type') === 'fairway' && f.geometry.type !== 'LineString' && !Z.skipFairways.includes(P(f, 'seamark:name') ?? ''))
  .map((f) => ({ name: P(f, 'seamark:name') ?? '', ring: ringsOf(f.geometry)[0] }))
  .filter((c) => c.ring)
  .sort((a, b) => b.ring[1] - a.ring[1]);
console.log(`chenaux : ${channels.map((c) => c.name || '(sans nom)').join(', ')}`);

// ------------------------------------------------------------------ vue extérieure : bâtiments, réservoirs, grues, cheminées
/** Nombre au début d'une étiquette OSM (« 12 m », « 4 ») ou NaN. */
const num = (v: unknown): number => { const m = /[0-9]+(\.[0-9]+)?/.exec(String(v ?? '')); return m ? Number(m[0]) : NaN; };
/** Rectangle orienté d'un anneau (m) : grand côté w selon l'arête la plus longue, petit côté d, orientation vraie du grand côté. */
function rect(ring: number[][]): { lat: number; lon: number; w: number; d: number; rot: number; area: number } {
  const la0 = ring[0][1], k = Math.cos((la0 * Math.PI) / 180) * 111320, K = 111320;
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
const outer = (g: Geom): number[][] | null => (!g ? null : g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null);
type Block = { name: string; lat: number; lon: number; kind: 'bld' | 'tower' | 'crane' | 'tank'; w: number; d: number; h: number; rot?: number; col?: string; approx?: boolean };
const blocks: Block[] = [];
const [bla0, bla1, blo0, blo1] = Z.bbox;
const inBox = (la: number, lo: number) => la >= bla0 && la <= bla1 && lo >= blo0 && lo <= blo1;
// bâtiments : hauteur ou étages renseignés (≥ 10 m), ou grande emprise (≥ 2 500 m², hauteur estimée selon l'usage)
try {
  const lines = gunzipSync(readFileSync(join(dir, 'osm__batiments.geojsonseq.gz'))).toString('utf8').split('\n');
  for (const l of lines) {
    if (!l.trim()) continue;
    const f: Feat = JSON.parse(l), r = outer(f.geometry);
    if (!r || r.length < 4) continue;
    const p = f.properties, q = rect(r);
    if (!inBox(q.lat, q.lon)) continue;
    let h = num(p.height), est = false;
    if (!Number.isFinite(h) && Number.isFinite(num(p['building:levels']))) { h = num(p['building:levels']) * 3.2; est = true; }
    if (Number.isFinite(h) && h >= 10) { /* retenu */ }
    else if (q.area >= 2500) { h = /industrial|warehouse|hangar|storage|transportation/.test(String(p.building)) ? 14 : Number.isFinite(h) ? h : 10; est = true; }
    else continue;
    blocks.push({ name: String(p.name ?? ''), lat: r6(q.lat), lon: r6(q.lon), kind: h >= 40 && q.w < 60 ? 'tower' : 'bld', w: Math.round(q.w), d: Math.max(4, Math.round(q.d)), h: +h.toFixed(1), rot: Math.round(q.rot), ...(est ? { approx: true } : {}) });
  }
} catch { console.warn('absent : osm__batiments.geojsonseq.gz'); }
// ouvrages : réservoirs (hauteur estimée d'après le diamètre si absente), grues, cheminées et tours
for (const f of marine) {
  const mm = P(f, 'man_made'); if (!mm) continue;
  const g = f.geometry, h0 = num(f.properties.height);
  if (mm === 'storage_tank' && g.type !== 'LineString' && g.type !== 'Point') {
    const q = rect(outer(g)!); if (!inBox(q.lat, q.lon) || q.w < 6) continue;
    const D = Math.round((q.w + q.d) / 2);
    blocks.push({ name: '', lat: r6(q.lat), lon: r6(q.lon), kind: 'tank', w: D, d: D, h: Number.isFinite(h0) ? h0 : Math.round(Math.min(20, 6 + 0.25 * D)), col: '#e1ddd2', ...(Number.isFinite(h0) ? {} : { approx: true }) });
  } else if (mm === 'crane' && g.type === 'Point') {
    const [lo, la] = g.coordinates; if (!inBox(la, lo)) continue;
    blocks.push({ name: 'Grue', lat: r6(la), lon: r6(lo), kind: 'crane', w: 30, d: 30, h: Number.isFinite(h0) ? h0 : 60, col: '#d9d6cc', ...(Number.isFinite(h0) ? {} : { approx: true }) });
  } else if ((mm === 'chimney' || mm === 'tower') && g.type !== 'LineString' && Number.isFinite(h0) && h0 >= 15) {
    const [lo, la] = g.type === 'Point' ? g.coordinates : [rect(outer(g)!).lon, rect(outer(g)!).lat]; if (!inBox(la, lo)) continue;
    blocks.push({ name: String(P(f, 'name') ?? (mm === 'chimney' ? 'Cheminée' : 'Tour')), lat: r6(la), lon: r6(lo), kind: 'tower', w: 8, d: 8, h: h0 });
  }
}
console.log(`vue extérieure : ${blocks.length} blocs`, blocks.reduce<Record<string, number>>((o, b) => ((o[b.kind] = (o[b.kind] ?? 0) + 1), o), {}));

// ------------------------------------------------------------------ UKHO : épaves et obstructions de brassiage connu
/** « 50 45.409 N » → degrés décimaux. */
const dmTxt = (s: string): number => { const m = /(\d+)\s+([\d.]+)\s*([NSEW])/.exec(s); if (!m) return NaN; const v = +m[1] + +m[2] / 60; return /[SW]/.test(m[3]) ? -v : v; };
const dangers: { lat: number; lon: number; depth: number; kind: 'wreck' | 'obstn' }[] = [];
for (const file of readdirSync(dir).filter((f) => /^ukho-.*Points\.geojson$/.test(f))) {
  for (const f of fc(file)) {
    const d = Number(f.properties.depth);
    if (f.properties.depth === null || !Number.isFinite(d)) continue;
    let lat = dmTxt(String(f.properties.latitude ?? '')), lon = dmTxt(String(f.properties.longitude ?? ''));
    if (!Number.isFinite(lat) && f.geometry?.type === 'Point') [lon, lat] = f.geometry.coordinates;
    const [la0, la1, lo0, lo1] = Z.bbox;
    if (!(lat >= la0 && lat <= la1 && lon >= lo0 && lon <= lo1)) continue;
    const kind = String(f.properties.obstructio ?? '') && !String(f.properties.wreck_cate ?? '') ? 'obstn' : 'wreck';
    dangers.push({ lat: r6(lat), lon: r6(lon), depth: +d.toFixed(1), kind });
  }
}
dangers.sort((a, b) => b.lat - a.lat || a.lon - b.lon);
console.log(`dangers : ${dangers.length} épaves et obstructions de brassiage connu`);

// ------------------------------------------------------------------ modules
const g = grid(join(dir, 'fonds-lat.asc'));
const strip = (o: object) => JSON.stringify(o, (_k, v) => (v === undefined ? undefined : v));
const fonds = `/**
 * ${Z.prefix} : fonds et dangers réels compilés (fichier généré par scripts/cartes/compiler-uk.ts, ne pas modifier à la main).
 *
 * Sources :
 *  - fonds : EMODnet Bathymetry Consortium, MNT EMODnet (service WCS, couverture « mean »), maille 1/16' (≈ 116 m × 73 m),
 *    profondeurs rapportées au LAT (plus basse mer astronomique) ; licence CC-BY 4.0 ;
 *  - épaves et obstructions de brassiage connu : © Crown copyright, UK Hydrographic Office (ADMIRALTY Marine Data Portal,
 *    « Wrecks and Obstructions »), Open Government Licence v3.0.
 * Données d'entraînement, non destinées à la navigation.
 */
import type { ChartDanger, DepthGridSource } from './types';

export const ${Z.name}_DEPTH: DepthGridSource = {
  lat1: ${g.lat1}, lon0: ${g.lon0}, step: ${g.step}, nx: ${g.nx}, ny: ${g.ny},
  src: 'EMODnet Bathymetry, MNT (LAT), CC-BY 4.0',
  data: '${g.data}',
};

const SRC = 'UKHO, Wrecks and Obstructions (Open Government Licence v3.0)';
export const ${Z.name}_DANGERS: ChartDanger[] = [
${dangers.map((d) => `  ${JSON.stringify(d).slice(0, -1)}, src: SRC },`).join('\n')}
];
`;
writeFileSync(Z.outFonds, fonds);
console.log(`écrit : ${Z.outFonds} (${(fonds.length / 1024).toFixed(0)} Kio)`);

const osm = `/**
 * ${Z.prefix} : trait de côte, balisage et chenaux balisés (fichier généré par scripts/cartes/compiler-uk.ts, ne pas modifier à la main).
 *
 * Source : © contributeurs OpenStreetMap (ODbL 1.0) — polygones terrestres osmdata.openstreetmap.de diminués des surfaces d'eau
 * intérieures (Test, Itchen, bassins), simplifiés à ≈ 5 m ; marques, feux et chenaux balisés d'OpenSeaMap (étiquettes seamark).
 * Bâtiments : emprises OSM ramenées à un rectangle orienté ; hauteur OSM (ou étages × 3,2 m), sinon estimée selon l'usage (approx).
 * Ce fichier reste sous ODbL (voir LICENSE). Données d'entraînement, non destinées à la navigation.
 */
import type { ChartMark, Landmark, LL } from './types';

/** Anneaux [lon, lat, lon, lat, …]. */
export const ${Z.name}_LAND: number[][] = [
${land.map((r) => `  [${r.join(',')}],`).join('\n')}
];

const SRC = '© contributeurs OpenStreetMap (OpenSeaMap), ODbL';
export const ${Z.name}_BUOYS: ChartMark[] = [
${marks.map((m) => `  ${strip(m).slice(0, -1)}, src: SRC },`).join('\n')}
];

const SRCB = '© contributeurs OpenStreetMap, ODbL';
const KINDS = ['bld', 'tower', 'crane', 'tank'] as const;
const COLS: Record<string, string> = { tank: '#e1ddd2', crane: '#d9d6cc' };
/** [nom, lat, lon, genre (0 bâtiment, 1 tour, 2 grue, 3 réservoir), w, d, h (m), orientation (°), hauteur estimée (1)]. */
type Row = [string, number, number, number, number, number, number, number, number];
const ROWS: Row[] = [
${blocks.map((b) => `  ${JSON.stringify([b.name, b.lat, b.lon, ['bld', 'tower', 'crane', 'tank'].indexOf(b.kind), b.w, b.d, b.h, b.rot ?? 0, b.approx ? 1 : 0])},`).join('\n')}
];
/** Bâtiments hauts ou de grande emprise, réservoirs, grues, cheminées et tours (vue extérieure). */
export const ${Z.name}_BLOCKS: Landmark[] = ROWS.map(([name, lat, lon, k, w, d, h, rot, est]) => ({
  name, lat, lon, kind: KINDS[k], w, d, h, rot, col: COLS[KINDS[k]], ...(est ? { approx: true } : {}), src: SRCB,
}));

/** Contours des chenaux balisés (seamark:type=fairway), [latitude, longitude]. */
export const ${Z.name}_CHANNELS: { name: string; pts: LL[] }[] = [
${channels.map((c) => `  { name: ${JSON.stringify(c.name)}, pts: [${Array.from({ length: c.ring.length / 2 }, (_, i) => `[${c.ring[2 * i + 1]}, ${c.ring[2 * i]}]`).join(', ')}] },`).join('\n')}
];
`;
writeFileSync(Z.outOsm, osm);
console.log(`écrit : ${Z.outOsm} (${(osm.length / 1024).toFixed(0)} Kio)`);
