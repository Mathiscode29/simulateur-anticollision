/**
 * Ouessant : ouvrages portuaires pour la vue extérieure (fichier généré par scripts/cartes/compiler-ouvrages.ts, ne pas modifier à la main).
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
  ["Tour du Stiff",48.47594,-5.05279,1,8,8,77,0,2,0],
  ["Réservoir",48.45788,-5.12307,3,28,28,1.2,175,0,0],
];
/** Grues, réservoirs, silos, cheminées et tours. */
export const OUE_OUVRAGES: Landmark[] = ROWS.map(([name, lat, lon, k, w, d, h, rot, c, est]) => ({
  name, lat, lon, kind: KINDS[k], w, d, h, rot, col: COLS[c], ...(k === 4 ? { z0: 8 } : {}), ...(est ? { approx: true } : {}), src: SRC,
}));
