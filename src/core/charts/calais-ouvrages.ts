/**
 * Calais : ouvrages portuaires pour la vue extérieure (fichier généré par scripts/cartes/compiler-ouvrages.ts, ne pas modifier à la main).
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
  ["Passerelle ferry, poste 11",50.97784,1.87202,4,40,12,3,90,4,1],
  ["Passerelle ferry, poste 10",50.97643,1.87155,4,40,12,3,90,4,1],
  ["Réservoir",50.97248,1.85463,3,10,10,9,72,0,1],
  ["Réservoir",50.97247,1.86884,3,19,19,11,72,0,1],
  ["Réservoir",50.97194,1.8698,3,11,11,9,72,0,1],
  ["Silo",50.9709,1.85865,0,50,50,35,5,2,1],
  ["Grue",50.97059,1.86279,2,30,30,45,0,1,1],
  ["Silo",50.97024,1.85901,0,22,22,35,97,2,1],
  ["Passerelle ferry, poste 9",50.96808,1.86176,4,40,12,3,0,4,1],
  ["Tour d'embarquement (Calais, Poste 9 Piétons)",50.96776,1.86102,1,7,7,16,0,3,1],
  ["Tour d'embarquement (Calais, Poste 6 Piétons)",50.96747,1.84957,1,7,7,16,0,3,1],
  ["Passerelle ferry, poste 6",50.96747,1.85051,4,40,12,3,0,4,1],
  ["Passerelle ferry, poste 8",50.96732,1.85777,4,40,12,3,0,4,1],
  ["Passerelle ferry, poste 7",50.96721,1.85407,4,40,12,3,0,4,1],
  ["Tour d'embarquement (Calais, Poste 8 Piétons)",50.96716,1.85667,1,7,7,16,0,3,1],
  ["Tour d'embarquement (Calais, Poste 7 Piétons)",50.96712,1.85313,1,7,7,16,0,3,1],
  ["Tour d'embarquement (Calais, Poste 5 Piétons)",50.9668,1.84873,1,7,7,16,0,3,1],
  ["Passerelle ferry, poste 5",50.96675,1.84969,4,40,12,3,0,4,1],
  ["Grue",50.96393,1.85212,2,30,30,45,0,1,1],
  ["Grue",50.96339,1.854,2,30,30,45,0,1,1],
  ["Tour du guet",50.95893,1.84951,1,8,8,39,0,2,0],
  ["Mât",50.95719,1.87324,1,3,3,70,0,2,0],
  ["Château d'eau",50.95711,1.87616,1,8,8,44.5,0,2,0],
  ["Château d'eau",50.95694,1.81587,1,8,8,30,0,2,0],
  ["Château d'eau",50.95694,1.81588,1,8,8,25,0,2,1],
  ["Château d'eau",50.95384,1.847,1,8,8,40,0,2,0],
  ["Mât",50.94456,1.96304,1,3,3,40,0,2,0],
  ["Le belvédère",50.94454,1.84013,1,8,8,20,0,2,0],
  ["Réservoir",50.93966,1.74379,3,15,15,10,74,0,1],
  ["Réservoir",50.93466,1.96755,3,17,17,10,48,0,1],
  ["Château d'eau",50.93374,1.86053,1,8,8,46,0,2,0],
  ["Silo",50.93335,1.83463,0,14,14,35,85,2,1],
  ["Tour",50.93271,1.85809,1,8,8,28.9,0,2,0],
  ["Château d'eau",50.92629,1.79688,1,8,8,17,0,2,0],
  ["Mât",50.92416,1.87237,1,3,3,43,0,2,0],
  ["Mât",50.92345,1.80671,1,3,3,43,0,2,0],
  ["Mât",50.92211,1.72205,1,3,3,67,0,2,0],
];
/** Grues, réservoirs, silos, cheminées et tours. */
export const CAL_OUVRAGES: Landmark[] = ROWS.map(([name, lat, lon, k, w, d, h, rot, c, est]) => ({
  name, lat, lon, kind: KINDS[k], w, d, h, rot, col: COLS[c], ...(k === 4 ? { z0: 8 } : {}), ...(est ? { approx: true } : {}), src: SRC,
}));
