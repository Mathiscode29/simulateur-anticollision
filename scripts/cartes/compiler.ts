/**
 * Compilation des données ouvertes d'une zone (produites par scripts/cartes/telecharger.sh, branche donnees/<zone>)
 * en un module TypeScript compact : grille de profondeur réelle et balisage officiel.
 *
 * Usage : npx tsx scripts/cartes/compiler.ts <zone> <dossier des données découpées>
 *   ex. : npx tsx scripts/cartes/compiler.ts lh ../donnees-lh/lh/decoupe
 *         npx tsx scripts/cartes/compiler.ts cal ../donnees-cal/cal/decoupe
 *
 * Sources (Licence Ouverte 2.0) :
 *  - fonds : SHOM, MNT HOMONIM 0,001° au zéro hydrographique (PBMA), ou la grille fusionnée fonds-zh.asc
 *    (HOMONIM + Litto3D + sondes, produite par scripts/cartes/fusion_fonds.py) si elle existe ;
 *  - balisage : SHOM, base de données « Balisage maritime » (classes S-57 BOYLAT, BOYCAR, BOYSAW, BOYSPP, LIGHTS) ;
 *  - courants : SHOM, atlas de courants de marée 2D (courants.json, produit par scripts/cartes/courants.py).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [zone = 'lh', dir = 'donnees/lh/decoupe'] = process.argv.slice(2);
const FILES: Record<string, { out: string; outDangers: string; name: string; prefix: string }> = {
  lh: { out: 'src/core/charts/lehavre-shom.ts', outDangers: 'src/core/charts/lehavre-epaves.ts', name: 'LH', prefix: 'Le Havre' },
  cal: { out: 'src/core/charts/calais-shom.ts', outDangers: 'src/core/charts/calais-epaves.ts', name: 'CAL', prefix: 'Calais' },
};
const Z = FILES[zone];
if (!Z) throw new Error(`zone inconnue : ${zone}`);

// ------------------------------------------------------------------ fonds (ESRI ASCII Grid)
/** Encodage : 1 octet par maille, pas de 0,25 m, décalage de −10 m (−10 … +53,5 m de profondeur), 255 = sans donnée. */
function grid(file: string) {
  const txt = readFileSync(file, 'utf8').split(/\r?\n/);
  const h: Record<string, number> = {};
  let i = 0;
  for (; i < 6; i++) { const [k, v] = txt[i].trim().split(/\s+/); h[k.toLowerCase()] = Number(v); }
  const nx = h.ncols, ny = h.nrows, step = h.cellsize, nd = h.nodata_value;
  const out = new Uint8Array(nx * ny);
  let valid = 0, dmin = Infinity, dmax = -Infinity;
  for (let j = 0; j < ny; j++) {
    const row = txt[i + j].trim().split(/\s+/).map(Number);
    for (let k = 0; k < nx; k++) {
      const z = row[k];
      if (!Number.isFinite(z) || z === nd) { out[j * nx + k] = 255; continue; }
      const d = -z; // ZNEG : valeurs négatives sous le zéro hydrographique
      out[j * nx + k] = Math.max(0, Math.min(254, Math.round((d + 10) * 4)));
      valid++; dmin = Math.min(dmin, d); dmax = Math.max(dmax, d);
    }
  }
  // origine : coin nord-ouest (centre de la première maille)
  const lat1 = h.yllcorner + ny * step - step / 2, lon0 = h.xllcorner + step / 2;
  console.log(`fonds : ${nx} × ${ny} mailles de ${step}°, ${((100 * valid) / (nx * ny)).toFixed(1)} % renseignées, ${dmin.toFixed(1)} à ${dmax.toFixed(1)} m`);
  return { lat1: +lat1.toFixed(6), lon0: +lon0.toFixed(6), step, nx, ny, data: Buffer.from(out).toString('base64') };
}

// ------------------------------------------------------------------ balisage
interface Feat { geometry: { type: string; coordinates: number[] }; properties: Record<string, string | number | null> }
const load = (cls: string): Feat[] => {
  try { return JSON.parse(readFileSync(join(dir, `balisage-maritime-aides-a-la-navigation__${cls}.geojson`), 'utf8')).features; } catch { return []; }
};
const LIGHTS = new Map(load('LIGHTS').map((f) => [String(f.properties.inspireId), f.properties]));

/** Caractère S-57 (LITCHR) → notation des livres des feux. */
const CHR: Record<number, string> = { 1: 'F', 2: 'Fl', 3: 'LFl', 4: 'Q', 5: 'VQ', 6: 'UQ', 7: 'Iso', 8: 'Oc', 9: 'IQ', 10: 'IVQ', 12: 'Mo', 25: 'Q+LFl', 26: 'VQ+LFl', 28: 'Al' };
const COL: Record<string, string> = { 1: 'W', 3: 'R', 4: 'G', 6: 'Y', 11: 'Or' };

function lightOf(ids: string | number | null): { light?: string; range?: number; elev?: number } {
  if (!ids) return {};
  const p = String(ids).split(',').map((id) => LIGHTS.get(id.trim())).find((l) => l && l.LITCHR);
  if (!p) return {};
  const c = CHR[Number(p.LITCHR)] ?? 'Fl';
  const g = String(p.SIGGRP ?? '').replace(/[()]/g, ' ').trim();
  const grp = c === 'Mo' ? `(${g || 'A'})` : g && g !== '1' && !/^\s*$/.test(g) ? `(${g.replace(/\s+/g, '+')})` : '';
  const col = String(p.COLOUR ?? '').split(',').map((k) => COL[k.trim()] ?? '').join('');
  const per = p.SIGPER ? ` ${+Number(p.SIGPER).toFixed(1)}s` : '';
  return {
    light: `${c}${grp}${col ? ` ${col}` : ''}${per}`.trim(),
    range: p.VALNMR ? Number(p.VALNMR) : undefined,
    elev: p.HEIGHT ? Number(p.HEIGHT) : undefined,
  };
}

type Kind = 'lr' | 'lg' | 'N' | 'E' | 'S' | 'W' | 'safe' | 'special';
const marks: { id: string; name: string; lat: number; lon: number; kind: Kind; light?: string; range?: number; elev?: number }[] = [];
function add(cls: string, kindOf: (p: Feat['properties']) => Kind | null) {
  for (const f of load(cls)) {
    if (f.geometry?.type !== 'Point') continue;
    const p = f.properties, kind = kindOf(p);
    if (!kind) continue;
    const [lon, lat] = f.geometry.coordinates;
    marks.push({ id: `SHOM${p.numald ?? p.inspireId}`, name: String(p.OBJNAM ?? ''), lat: +lat.toFixed(6), lon: +lon.toFixed(6), kind, ...lightOf(p.lights) });
  }
}
// région A de l'AISM : CATLAM 1 = bâbord (rouge), 2 = tribord (vert) ; CATCAM 1 N, 2 E, 3 S, 4 W
add('BOYLAT', (p) => (Number(p.CATLAM) === 1 ? 'lr' : Number(p.CATLAM) === 2 ? 'lg' : null));
add('BOYCAR', (p) => (['N', 'E', 'S', 'W'] as const)[Number(p.CATCAM) - 1] ?? null);
add('BOYSAW', () => 'safe');
add('BOYSPP', () => 'special');
marks.sort((a, b) => a.id.localeCompare(b.id));
const count = marks.reduce<Record<string, number>>((o, m) => ((o[m.kind] = (o[m.kind] ?? 0) + 1), o), {});
console.log(`balisage : ${marks.length} bouées`, count, `· ${marks.filter((m) => m.light).length} avec feu`);

// ------------------------------------------------------------------ module
/** Grille fusionnée (HOMONIM + Litto3D + sondes, scripts/cartes/fusion_fonds.py) si présente, sinon HOMONIM seul. */
const fused = existsSync(join(dir, 'fonds-zh.asc'));
const g = grid(join(dir, fused ? 'fonds-zh.asc' : 'fonds-pbma.asc'));
console.log(`fonds : ${fused ? 'grille fusionnée HOMONIM + Litto3D + sondes' : 'HOMONIM seul'}`);
const DEPTH_DOC = fused
  ? ` *  - fonds : © SHOM, MNT bathymétrique de façade Atlantique (projet HOMONIM), maille 0,001° (≈ 111 m), complété et remplacé
 *    sur l'estran et les petits fonds par Litto3D Normandie 2016-2018 (© SHOM / IGN, MNT 5 m moyenné par maille, altitudes IGN69
 *    ramenées au zéro hydrographique : − 4,38 m au Havre) et par les sondes des levés du SHOM (plus faible sonde de la maille) ;
 *    profondeurs rapportées au zéro hydrographique (plus basses mers astronomiques) ;`
  : ` *  - fonds : © SHOM, MNT bathymétrique de façade Atlantique (projet HOMONIM), maille 0,001° (≈ 111 m),
 *    profondeurs rapportées au zéro hydrographique (plus basses mers astronomiques) ;`;
const DEPTH_SRC = fused ? 'SHOM, MNT HOMONIM, Litto3D 2016-2018 et levés (zéro hydrographique), Licence Ouverte 2.0' : 'SHOM, MNT HOMONIM (zéro hydrographique), Licence Ouverte 2.0';
/** Atlas de courants (produit par scripts/cartes/courants.py), facultatif. */
let tide: { src: string; coefs: number[]; hours: number[]; ref: string; nx: number; ny: number } | null = null;
try { tide = JSON.parse(readFileSync(join(dir, 'courants.json'), 'utf8')); console.log(`courants : ${tide!.src}`); } catch { console.log('courants : absents'); }
const strip = (o: object) => JSON.stringify(o, (_k, v) => (v === undefined ? undefined : v));
const src = `/**
 * ${Z.prefix} : données réelles compilées (fichier généré par scripts/cartes/compiler.ts, ne pas modifier à la main).
 *
 * Sources, sous Licence Ouverte 2.0 (Etalab) :
${DEPTH_DOC}
 *  - bouées : © SHOM, base « Balisage maritime » (aides à la navigation), mise à jour de juin 2026 ;
 *  - courants de marée : © SHOM, atlas de courants de marée 2D (vitesses de surface, coefficients 45 et 95).
 * Données d'entraînement, non destinées à la navigation.
 */
import type { ChartMark, DepthGridSource${tide ? ', TideAtlasSource' : ''} } from './types';

export const ${Z.name}_DEPTH: DepthGridSource = {
  lat1: ${g.lat1}, lon0: ${g.lon0}, step: ${g.step}, nx: ${g.nx}, ny: ${g.ny},
  src: '${DEPTH_SRC}',
  data: '${g.data}',
};

const SRC = 'SHOM, Balisage maritime (Licence Ouverte 2.0)';
${tide ? `
/** Courants de marée : ${tide.src} ; ${tide.coefs.join(' et ')} × ${tide.hours.length} heures (${tide.ref} ${tide.hours[0]} h à ${tide.ref} +${tide.hours[tide.hours.length - 1]} h), ${tide.ny} × ${tide.nx} mailles. */
export const ${Z.name}_TIDE: TideAtlasSource = ${JSON.stringify(tide)};
` : ''}
export const ${Z.name}_BUOYS: ChartMark[] = [
${marks.map((m) => `  ${strip(m).slice(0, -1)}, src: SRC },`).join('\n')}
];
`;
writeFileSync(Z.out, src);
console.log(`écrit : ${Z.out} (${(src.length / 1024).toFixed(0)} Kio)`);

// ------------------------------------------------------------------ épaves et obstructions (CC-BY-SA : fichier séparé)
/** Seuls les objets de brassiage connu (profondeur minimale au-dessus de l'objet, zéro hydrographique) sont retenus. */
const dangers: { lat: number; lon: number; depth: number; kind: 'wreck' | 'obstn' }[] = [];
for (const [cls, kind] of [['WRECKS_DIFF', 'wreck'], ['OBSTRN_DIFF', 'obstn']] as const) {
  let fs: Feat[] = [];
  try { fs = JSON.parse(readFileSync(join(dir, `epaves-et-obstructions-repertoriees-par-le-shom__${cls}.geojson`), 'utf8')).features; } catch { /* absent */ }
  for (const f of fs) {
    const b = f.properties.brassiage;
    if (b === null || b === undefined || f.geometry?.type !== 'Point') continue;
    const [lon, lat] = f.geometry.coordinates;
    dangers.push({ lat: +lat.toFixed(6), lon: +lon.toFixed(6), depth: +Number(b).toFixed(1), kind });
  }
}
dangers.sort((a, b) => b.lat - a.lat || a.lon - b.lon);
console.log(`dangers : ${dangers.length} épaves et obstructions de brassiage connu`);
const srcD = `/**
 * ${Z.prefix} : épaves et obstructions de brassiage connu (fichier généré par scripts/cartes/compiler.ts, ne pas modifier à la main).
 *
 * Source : © SHOM, « Épaves et obstructions répertoriées par le Shom », sous licence Creative Commons
 * Attribution - Partage dans les mêmes conditions (CC-BY-SA) : ce fichier reste sous cette licence (voir LICENSE).
 * depth : brassiage minimal connu (m, zéro hydrographique ; négatif = découvrant). Données non destinées à la navigation.
 */
import type { ChartDanger } from './types';

const SRC = 'SHOM, Épaves et obstructions (CC-BY-SA)';
export const ${Z.name}_DANGERS: ChartDanger[] = [
${dangers.map((d) => `  ${JSON.stringify(d).slice(0, -1)}, src: SRC },`).join('\n')}
];
`;
writeFileSync(Z.outDangers, srcD);
console.log(`écrit : ${Z.outDangers}`);
