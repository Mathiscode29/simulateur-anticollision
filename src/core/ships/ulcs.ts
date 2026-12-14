/**
 * Porte-conteneurs géant de 400 m (24 000 EVP), type « CMA CGM Notre Dame » (2024, propulsion GNL) : une ligne d'arbres
 * à hélice à pas fixe entraînée par un moteur lent deux temps, un safran, deux propulseurs d'étrave, château sur l'avant.
 *
 * Dimensions publiées (Bureau Veritas, CMA CGM) : 399,9 m × 61,3 m, 24 092 EVP.
 *
 * Modèle de Nomoto (src/sim/nomoto.ts). VALEURS ESTIMÉES (aucun essai publié du navire) :
 *  - tirant d'eau 16 m, Cb ≈ 0,65, vitesse de service 21 kn, ≈ 40 MW en service (rendement propulsif 70 %) ;
 *  - K', T', α', point pivot, perte de vitesse, poussée en arrière : ordres de grandeur des fiches pilotes de très grands
 *    porte-conteneurs (diamètre tactique ≈ 3 à 3,5 L, arrêt d'urgence ≈ 10 à 12 L) ;
 *  - machine à pas fixe : pleine allure en 120 s, 25 s d'attente au renversement ;
 *  - propulseurs d'étrave 2 × 3 000 kW (≈ 0,12 kN par kW) ; fardage avec une pontée complète.
 */
import type { NomotoParams } from '../../sim/nomoto';

export const ULCS: NomotoParams = {
  L: 400, B: 61.3, d: 16, displ: 245_000, Us: 21 * 0.514444,
  K: 1.9, T: 2.6, alpha: 2.5, wash: 0.5, xpp: 0.32,
  mx: 0.04, my: 0.75, jz: 0.7,
  Rs: 2.6e6, astern: 4, cT: 7,
  CyL: 0.35, CyQ: 0.8,
  AF: 3400, AL: 18_000, rho: 1025,
};
