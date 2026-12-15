/**
 * Bâtiments réels d'une zone française pour la vue extérieure (fichier source : BD TOPO de l'IGN, produite par
 * scripts/cartes/telecharger.sh, étape ign, branche donnees/<zone>).
 *
 * Usage : npx tsx scripts/cartes/compiler-bati.ts <zone> <dossier des données découpées>
 *   ex. : npx tsx scripts/cartes/compiler-bati.ts lh ../donnees-lh/lh/decoupe
 *
 * Méthode (le rendu reste léger : quelques milliers de volumes par port) :
 *  - bâtiments hauts (≥ 18 m) et grandes emprises (≥ 2 500 m², hangars, entrepôts, gares maritimes) : un volume chacun,
 *    rectangle orienté de l'emprise réelle et hauteur BD TOPO ;
 *  - le reste du bâti (maisons, petits immeubles) est regroupé en îlots de 80 m : un volume par maille assez bâtie
 *    (≥ 20 % d'emprise), d'emprise égale à la surface bâtie de la maille, de hauteur moyenne pondérée par la surface et
 *    orienté comme le bâti de la maille. Les îlots donnent la densité et le gabarit réels de la ville, pas chaque maison.
 * Source : IGN, BD TOPO® (bâtiments : géométrie, hauteur, nature, usage), Licence Ouverte 2.0.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { Bati, CELL, rect } from './bati-commun';

const [zone = 'lh', dir = 'donnees/lh/decoupe'] = process.argv.slice(2);
/** min : part bâtie minimale d'un îlot (habitat dispersé des îles et du Léon : plus bas). */
const FILES: Record<string, { out: string; name: string; prefix: string; min?: number }> = {
  lh: { out: 'src/core/charts/lehavre-bati.ts', name: 'LH', prefix: 'Le Havre' },
  cal: { out: 'src/core/charts/calais-bati.ts', name: 'CAL', prefix: 'Calais' },
  bou: { out: 'src/core/charts/boulogne-bati.ts', name: 'BOU', prefix: 'Boulogne-sur-Mer' },
  dun: { out: 'src/core/charts/dunkerque-bati.ts', name: 'DUN', prefix: 'Dunkerque' },
  oue: { out: 'src/core/charts/ouessant-bati.ts', name: 'OUE', prefix: 'Ouessant', min: 0.06 },
  cqt: { out: 'src/core/charts/conquet-bati.ts', name: 'CQT', prefix: 'Le Conquet', min: 0.08 },
};
const Z = FILES[zone];
if (!Z) throw new Error(`zone inconnue : ${zone}`);

type Geom = { type: string; coordinates: any };
type Feat = { geometry: Geom; properties: Record<string, any> };
const outer = (g: Geom): number[][] | null => (!g ? null : g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null);

/** Teintes : 0 ville (défaut), 1 industriel / entrepôt, 2 pierre (église, fort, tour). */
const colOf = (p: Record<string, any>): number =>
  /Eglise|Chapelle|Fort|Tour|Château|Monument/.test(String(p.nature)) ? 2 : /Industriel/.test(String(p.nature)) || /Industriel/.test(String(p.usage_1)) ? 1 : 0;

const feats: Feat[] = JSON.parse(gunzipSync(readFileSync(join(dir, 'ign__batiments.geojson.gz'))).toString('utf8')).features;
const bati = new Bati();
for (const f of feats) {
  const r = outer(f.geometry);
  if (!r || r.length < 4) continue;
  const p = f.properties, h = Number(p.hauteur), q = rect(r);
  if (!Number.isFinite(h) || h < 3 || q.area < 20) continue;
  const col = colOf(p);
  bati.add(q, h, col, (h >= 18 && q.area >= 150) || (q.area >= 2500 && h >= 4) || (col === 2 && h >= 12));
}
const { ind, cells } = bati.finish(Z.min), rows = bati.rows;
console.log(`${Z.prefix} : ${feats.length} bâtiments BD TOPO → ${ind} volumes individuels + ${cells} îlots = ${rows.length}`);

const out = `/**
 * ${Z.prefix} : bâtiments réels pour la vue extérieure (fichier généré par scripts/cartes/compiler-bati.ts, ne pas modifier à la main).
 *
 * Source : IGN, BD TOPO® (bâtiments : emprise, hauteur, nature), Licence Ouverte 2.0.
 * Bâtiments hauts (≥ 18 m) et grandes emprises (≥ 2 500 m²) : rectangle orienté de l'emprise et hauteur réelles.
 * Reste du bâti : îlots de ${CELL} m (surface bâtie, hauteur moyenne et orientation réelles de la maille).
 */
import type { Landmark } from './types';

const SRC = 'IGN, BD TOPO (Licence Ouverte 2.0)';
const KINDS = ['bld', 'tower'] as const;
const COLS = ['#d6cfbf', '#c3c6c2', '#cfc6b2'];
/** [lat, lon, genre (0 bâtiment ou îlot, 1 tour), w, d, h (m), orientation (°), teinte (0 ville, 1 industriel, 2 pierre)]. */
type Row = [number, number, number, number, number, number, number, number];
const ROWS: Row[] = [
${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}
];
export const ${Z.name}_BATI: Landmark[] = ROWS.map(([lat, lon, k, w, d, h, rot, c]) => ({ name: '', lat, lon, kind: KINDS[k], w, d, h, rot, col: COLS[c], src: SRC }));
`;
writeFileSync(Z.out, out);
console.log(`écrit : ${Z.out} (${(out.length / 1024).toFixed(0)} Kio)`);
