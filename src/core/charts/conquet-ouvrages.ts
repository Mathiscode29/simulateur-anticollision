/**
 * Le Conquet : ouvrages portuaires pour la vue extérieure (fichier généré par scripts/cartes/compiler-ouvrages.ts, ne pas modifier à la main).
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
  ["Réservoir",48.39954,-4.73901,3,17,17,10,175,0,1],
  ["Réservoir",48.39953,-4.74159,3,17,17,10,8,0,1],
  ["Réservoir",48.3957,-4.7094,3,12,12,9,142,0,1],
  ["Réservoir",48.39493,-4.73889,3,18,18,11,121,0,1],
  ["Réservoir",48.39477,-4.70436,3,17,17,10,116,0,1],
  ["Réservoir",48.39466,-4.7036,3,19,19,11,17,0,1],
  ["Réservoir",48.39403,-4.71801,3,17,17,10,74,0,1],
  ["Réservoir",48.38807,-4.72617,3,20,20,11,144,0,1],
  ["Réservoir",48.38749,-4.75661,3,27,27,13,132,0,1],
  ["Réservoir",48.38747,-4.75716,3,43,43,17,84,0,1],
  ["Réservoir",48.38731,-4.75919,3,14,14,10,36,0,1],
  ["Réservoir",48.38727,-4.75896,3,15,15,10,168,0,1],
  ["Réservoir",48.38717,-4.74423,3,14,14,10,134,0,1],
  ["Réservoir",48.38634,-4.71952,3,17,17,10,11,0,1],
  ["Réservoir",48.38591,-4.7577,3,25,25,12,94,0,1],
  ["Réservoir",48.38012,-4.74173,3,12,12,9,113,0,1],
  ["Réservoir",48.37728,-4.74326,3,13,13,9,19,0,1],
  ["Réservoir",48.37656,-4.69992,3,13,13,9,38,0,1],
  ["Réservoir",48.37238,-4.71275,3,15,15,10,21,0,1],
  ["Réservoir",48.37229,-4.73367,3,17,17,10,48,0,1],
  ["Réservoir",48.37212,-4.71295,3,27,27,13,24,0,1],
  ["Mât",48.37008,-4.74893,1,3,3,53,0,2,0],
  ["Château d'eau",48.37008,-4.74893,1,8,8,53.1,0,2,0],
  ["Réservoir",48.36864,-4.73002,3,13,13,9,61,0,1],
  ["Réservoir",48.36811,-4.70573,3,15,15,10,41,0,1],
  ["Réservoir",48.36352,-4.70542,3,19,19,11,65,0,1],
  ["Réservoir",48.35995,-4.71651,3,10,10,9,63,0,1],
  ["Réservoir",48.35988,-4.7168,3,13,13,9,13,0,1],
  ["Réservoir",48.35927,-4.71532,3,16,16,10,177,0,1],
  ["Réservoir",48.35927,-4.70106,3,13,13,9,23,0,1],
  ["Réservoir",48.35919,-4.71565,3,13,13,9,78,0,1],
  ["Réservoir",48.35896,-4.71533,3,30,30,14,164,0,1],
  ["Réservoir",48.35763,-4.72174,3,18,18,11,158,0,1],
  ["Réservoir",48.35408,-4.76003,3,12,12,9,14,0,1],
  ["Mât",48.3507,-4.72264,1,3,3,44,0,2,0],
  ["Réservoir",48.35028,-4.74172,3,16,16,10,9,0,1],
  ["Réservoir",48.35004,-4.74947,3,17,17,10,17,0,1],
  ["Réservoir",48.34445,-4.75215,3,12,12,9,137,0,1],
  ["Réservoir",48.34442,-4.74929,3,11,11,9,144,0,1],
  ["Réservoir",48.34271,-4.75205,3,10,10,9,61,0,1],
  ["Réservoir",48.34262,-4.75146,3,16,16,10,175,0,1],
  ["Réservoir",48.34244,-4.75315,3,15,15,10,75,0,1],
  ["Réservoir",48.34186,-4.75499,3,15,15,10,26,0,1],
  ["Réservoir",48.34154,-4.73702,3,10,10,9,100,0,1],
  ["Réservoir",48.33937,-4.76113,3,16,16,10,155,0,1],
  ["Réservoir",48.33853,-4.75745,3,17,17,10,104,0,1],
  ["Réservoir",48.33547,-4.75246,3,15,15,10,134,0,1],
  ["Goazel ar Hovel Zoun",48.33435,-4.77181,2,30,30,45,0,1,1],
];
/** Grues, réservoirs, silos, cheminées et tours. */
export const CQT_OUVRAGES: Landmark[] = ROWS.map(([name, lat, lon, k, w, d, h, rot, c, est]) => ({
  name, lat, lon, kind: KINDS[k], w, d, h, rot, col: COLS[c], ...(k === 4 ? { z0: 8 } : {}), ...(est ? { approx: true } : {}), src: SRC,
}));
