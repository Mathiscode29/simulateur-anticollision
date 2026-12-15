/**
 * Boulogne-sur-Mer : ouvrages portuaires pour la vue extérieure (fichier généré par scripts/cartes/compiler-ouvrages.ts, ne pas modifier à la main).
 *
 * Source : © contributeurs OpenStreetMap (ODbL 1.0) ; ce fichier reste sous ODbL (voir LICENSE).
 * Grues et portiques, réservoirs, silos, cheminées et tours aux positions OSM ; hauteur OSM, sinon estimée (approx).
 */
import type { Landmark } from './types';

const SRC = '© contributeurs OpenStreetMap, ODbL';
const KINDS = ['bld', 'tower', 'crane', 'tank', 'deck'] as const;
const COLS = ['#e1ddd2', '#d9d6cc', '#cfc6b2', '#c8ccd0', '#9aa3ab'];
/** [nom, lat, lon, genre (0 bâtiment, 1 tour, 2 grue, 3 réservoir, 4 passerelle à 8 m), w, d, h (m), orientation (°), teinte, hauteur estimée (1)]. */
type Row = [string, number, number, number, number, number, number, number, number, number];
const ROWS: Row[] = [
  ["Grue",50.72506,1.59442,2,30,30,45,0,1,1],
  ["Grue",50.72486,1.57315,2,30,30,45,0,1,1],
  ["Grue",50.72409,1.57279,2,30,30,45,0,1,1],
  ["Grue",50.72371,1.57263,2,30,30,45,0,1,1],
  ["Grue",50.72123,1.5715,2,30,30,45,0,1,1],
  ["Grue",50.72107,1.57142,2,30,30,45,0,1,1],
  ["Grue",50.72096,1.57139,2,30,30,45,0,1,1],
  ["Grue",50.72076,1.57129,2,30,30,45,0,1,1],
  ["Cheminée",50.71657,1.59792,1,8,8,39.4,0,2,0],
];
/** Grues, réservoirs, silos, cheminées et tours. */
export const BOU_OUVRAGES: Landmark[] = ROWS.map(([name, lat, lon, k, w, d, h, rot, c, est]) => ({
  name, lat, lon, kind: KINDS[k], w, d, h, rot, col: COLS[c], ...(k === 4 ? { z0: 8 } : {}), ...(est ? { approx: true } : {}), src: SRC,
}));
