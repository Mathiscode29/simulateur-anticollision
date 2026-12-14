/**
 * Caboteur de 90 m (≈ 3 500 tpl) : une hélice à pas variable, un safran, un propulseur d'étrave, château à l'arrière.
 * Navire générique de cabotage européen, sans navire réel de référence.
 *
 * Modèle de Nomoto (src/sim/nomoto.ts). VALEURS ESTIMÉES :
 *  - 90 m × 14 m, tirant d'eau 5,5 m, Cb ≈ 0,72, 12 kn en service, ≈ 1 700 kW en service (rendement propulsif 60 %) ;
 *  - K', T', α', point pivot, perte de vitesse, poussée en arrière : ordres de grandeur des fiches pilotes de caboteurs
 *    (diamètre tactique ≈ 2,5 à 3 L, arrêt d'urgence ≈ 4 à 6 L en ≈ 1 min 30) ;
 *  - propulseur d'étrave 300 kW (≈ 0,12 kN par kW) ; fardage d'après la silhouette.
 */
import type { NomotoParams } from '../../sim/nomoto';

export const CABOTEUR: NomotoParams = {
  L: 90, B: 14, d: 5.5, displ: 4_770, Us: 12 * 0.514444,
  K: 2.3, T: 1.5, alpha: 2.0, wash: 0.5, xpp: 0.3,
  mx: 0.06, my: 0.7, jz: 0.6,
  Rs: 165e3, astern: 3, cT: 6,
  CyL: 0.35, CyQ: 0.8,
  AF: 170, AL: 810, rho: 1025,
};
