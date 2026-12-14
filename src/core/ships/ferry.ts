/**
 * Ferry roulier à passagers (ro-pax) de 180 m, type « Piana » (La Méridionale, 2011) ou « Salamanca » (Brittany Ferries, 2022) :
 * deux lignes d'arbres à hélices à pas variable, deux safrans, deux propulseurs d'étrave, passerelle très sur l'avant.
 *
 * Dimensions et puissance publiées du Piana (armateur, presse spécialisée) : 180 m × 30,5 m, tirant d'eau 6,7 m,
 * 4 moteurs Wärtsilä 8L46 (38,4 MW), deux hélices à pas variable, 21 kn en service (24 kn en charge, 27 kn aux essais),
 * deux propulseurs d'étrave de 2 583 kW. Salamanca : 214,5 m × 27,8 m, tirant d'eau 6,4 m (Deltamarin).
 *
 * Modèle de Nomoto (src/sim/nomoto.ts). VALEURS ESTIMÉES (aucun essai publié du navire) :
 *  - déplacement : Cb ≈ 0,58 sur la longueur entre perpendiculaires (≈ 168 m) ;
 *  - résistance en service : 65 % de rendement propulsif × 75 % de la puissance installée à 22 kn ;
 *  - K', T', α', souffle, point pivot, perte de vitesse en giration, poussée en arrière : calés pour retrouver les ordres de
 *    grandeur des fiches pilotes de ferries de cette taille (diamètre tactique ≈ 2,5 L, arrêt d'urgence ≈ 4 à 5 L en ≈ 2 min) ;
 *  - poussée des propulseurs d'étrave : ≈ 0,12 kN par kW ; fardage d'après la silhouette.
 */
import type { NomotoParams } from '../../sim/nomoto';

export const FERRY: NomotoParams = {
  L: 180, B: 30.5, d: 6.7, displ: 19_900, Us: 22 * 0.514444,
  K: 2.6, T: 1.6, alpha: 1.5, wash: 0.55, xpp: 0.3,
  mx: 0.05, my: 0.6, jz: 0.6,
  Rs: 1.65e6, astern: 3, cT: 4,
  CyL: 0.35, CyQ: 0.8,
  AF: 760, AL: 3960, rho: 1025,
};
