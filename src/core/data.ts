/** Données de référence : navires porteurs, transmetteur, types de cibles, textes. */
import type { Role, ShipModel, TargetType } from './state';
import { KVLCC2 } from './ships/kvlcc2';
import { FERRY } from './ships/ferry';
import { ULCS } from './ships/ulcs';
import { CABOTEUR } from './ships/caboteur';

/**
 * Navires porteurs, au choix à chaque exercice.
 *  - Pétrolier KVLCC2 : modèle MMG, coefficients publiés.
 *  - Ferry, porte-conteneurs géant et caboteur : modèle de Nomoto, valeurs d'entraînement estimées (voir src/core/ships/).
 * Projet de navire MMG suivant : porte-conteneurs KCS, dès qu'un jeu de coefficients publié complet est disponible.
 */
export const SHIPS: Record<string, ShipModel> = {
  vlcc: { n: 'Pétrolier VLCC 320 m (KVLCC2)', short: 'Pétrolier VLCC', L: 320, B: 58, d: 20.8, max: 15.5, mmg: KVLCC2,
    src: 'MMG standard method, Yasukawa & Yoshimura (2015), coefficients KVLCC2',
    bridge: { x: -0.5 + 50 / 320, eye: 32 }, deck: 'tanker',
    // Propulseur d'étrave ESTIMÉ : le KVLCC2 de référence n'en a pas (navire numérique de recherche) ; valeur d'entraînement
    // fondée sur l'ordre de grandeur courant des propulseurs en tunnel (≈ 0,12 kN de poussée au point fixe par kW).
    thruster: { kW: 2000, kN: 240, x: 0.44, note: 'propulseur d\'étrave estimé (absent du KVLCC2 de référence)' } },
  ferry: { n: 'Ferry roulier 180 m (type Piana / Salamanca)', short: 'Ferry', L: 180, B: 30.5, d: 6.7, max: 22, nomoto: FERRY,
    src: 'modèle de Nomoto, valeurs d\'entraînement estimées (dimensions et puissance du Piana)',
    engine: { cpp: true, ramp: 25, rev: 0 }, rudRate: 4.5, apGain: 1,
    bridge: { x: 0.22, eye: 28 }, deck: 'ferry',
    thruster: { kW: 2 * 2583, kN: 620, x: 0.42, note: 'deux propulseurs d\'étrave de 2 583 kW, poussée estimée' } },
  pc: { n: 'Porte-conteneurs 400 m, 24 000 EVP (type CMA CGM Notre Dame)', short: 'Porte-conteneurs', L: 400, B: 61.3, d: 16, max: 21, nomoto: ULCS,
    src: 'modèle de Nomoto, valeurs d\'entraînement estimées (dimensions publiées du CMA CGM Notre Dame)',
    engine: { cpp: false, ramp: 120, rev: 25, rpm: 80 }, rudRate: 2.5, apGain: 1,
    bridge: { x: 0.17, eye: 55 }, deck: 'pc',
    thruster: { kW: 6000, kN: 720, x: 0.44, note: 'deux propulseurs d\'étrave de 3 000 kW estimés' } },
  coaster: { n: 'Caboteur 90 m (3 500 tpl)', short: 'Caboteur', L: 90, B: 14, d: 5.5, max: 12, nomoto: CABOTEUR,
    src: 'modèle de Nomoto, valeurs d\'entraînement estimées (caboteur générique)',
    engine: { cpp: true, ramp: 20, rev: 0 }, rudRate: 3.5, apGain: 1,
    bridge: { x: -0.38, eye: 14 }, deck: 'coaster',
    thruster: { kW: 300, kN: 36, x: 0.43, note: 'propulseur d\'étrave de 300 kW estimé' } },
};
export const DEFAULT_SHIP = 'vlcc';

/** Transmetteur d'ordres : fraction de la vitesse max. */
export const TELE: readonly { n: string; f: number }[] = [
  { n: 'AR toute', f: -0.5 }, { n: 'AR demie', f: -0.3 }, { n: 'Stop', f: 0 }, { n: 'AV très lente', f: 0.25 },
  { n: 'AV lente', f: 0.4 }, { n: 'AV demie', f: 0.6 }, { n: 'AV toute', f: 0.8 }, { n: 'Allure mer', f: 1 },
];
export const TELE_SEA = TELE.length - 1;

export const TT: Record<TargetType, { n: string[]; L: [number, number] }> = {
  power: { n: ['Porte-conteneurs', 'Pétrolier', 'Vraquier', 'Cargo', 'Roulier', 'Méthanier', 'Transporteur de voitures', 'Ferry'], L: [110, 330] },
  small: { n: ['Caboteur', 'Navire de servitude', 'Cargo côtier'], L: [45, 95] },
  fish: { n: ['Chalutier en pêche'], L: [18, 45] },
  sail: { n: ['Voilier'], L: [10, 18] },
  nuc: { n: ['Navire non maître de sa manœuvre'], L: [90, 190] },
  ram: { n: ['Navire à capacité de manœuvre restreinte (câblier)'], L: [60, 130] },
  anchor: { n: ['Vraquier au mouillage', 'Pétrolier au mouillage', 'Porte-conteneurs au mouillage', 'Cargo au mouillage'], L: [120, 300] },
};
/** Longueurs propres à certains navires (m), à la place de celles du type : ferries ro-pax, porte-conteneurs jusqu'aux 24 000 EVP, caboteurs. */
export const TARGET_L: Record<string, [number, number]> = {
  Ferry: [150, 215], 'Porte-conteneurs': [170, 400], Caboteur: [70, 95],
};

/**
 * Dynamique simplifiée des cibles (physics.stepT) : taux de giration maximal (°/s), constante de temps de giration (s),
 * constantes de temps d'accélération et de décélération (s). Mêmes familles que les navires porteurs : un ferry vire
 * et casse son erre vite, un porte-conteneurs géant lentement ; à défaut, selon la longueur.
 * Valeurs d'entraînement estimées, cohérentes avec les modèles des porteurs (src/core/ships/).
 */
export function targetDyn(name: string, type: TargetType, L: number): { maxRot: number; tau: number; acc: number; dec: number } {
  if (name === 'Ferry' || name === 'Transbordeur') return { maxRot: 1.4, tau: 10, acc: 110, dec: 160 };
  if (name === 'Porte-conteneurs' && L > 300) return { maxRot: 0.4, tau: 30, acc: 300, dec: 480 };
  if (name === 'Transbordeur rapide') return { maxRot: 2, tau: 6, acc: 60, dec: 90 };
  if (name === 'Caboteur') return { maxRot: 1.6, tau: 8, acc: 70, dec: 100 };
  if (type === 'fish' || type === 'sail') return { maxRot: 2.5, tau: 6, acc: 60, dec: 90 };
  return { maxRot: L > 250 ? 0.45 : L > 150 ? 0.7 : L > 60 ? 1.1 : 2.5, tau: L > 150 ? 25 : L > 60 ? 14 : 6, acc: L > 150 ? 220 : 90, dec: L > 150 ? 380 : 130 };
}

/** Types bénéficiant de la règle 18 face à un navire à propulsion mécanique. */
export const SPECIAL: ReadonlySet<TargetType> = new Set<TargetType>(['fish', 'sail', 'nuc', 'ram']);

export const ROLE_TXT: Partial<Record<Role, string>> = {
  giveway: 'Croisement — vous êtes non privilégié (R15, R16)',
  standon: 'Croisement — vous êtes privilégié (R17)',
  headon: 'Rencontre de face (R14)',
  overtaking: 'Vous rattrapez (R13 : vous vous écartez)',
  overtaken: 'Vous êtes rattrapé (R13 / R17 : vous maintenez)',
  giveway18: 'Navire privilégié au titre de R18 : vous vous écartez',
  anchor: 'Navire au mouillage : vous l\'évitez largement (R2, R8)',
  R19: 'Visibilité réduite (R19) : ni privilégié ni non privilégié',
};

export const RANGES = [0.75, 1.5, 3, 6, 12, 24];
export const RINGS: Record<number, number> = { 0.75: 0.25, 1.5: 0.25, 3: 0.5, 6: 1, 12: 2, 24: 4 };

/**
 * Noms de navires fictifs (AIS, messages). Tirés sans doublon dans un exercice.
 * Commerce, pêche et plaisance ont chacun leur liste.
 */
export const SHIP_NAMES: Record<'merchant' | 'fish' | 'sail', string[]> = {
  merchant: ['ALCYON', 'AQUILA', 'ARGO', 'BOREAS', 'CALYPSO', 'CASSIOPEE', 'CORMORAN', 'DELPHINUS', 'EOLE', 'FULMAR',
    'GOELAND', 'HALCYON', 'IROISE', 'KESTREL', 'LYRA', 'MISTRAL', 'NEREIDE', 'ORION', 'PEGASE', 'PETREL', 'POLARIS',
    'SIRIUS', 'SKUA', 'TRITON', 'VEGA', 'ZEPHYR', 'NORD STAR', 'BALTIC WAVE', 'ATLANTIC DAWN', 'NORTH SEA TRADER',
    'CAP FREHEL', 'MERIDIAN', 'OCEAN PRIDE', 'SEA HARMONY', 'STELLA MARIS', 'TRADEWIND', 'ANDROMEDA', 'ALDEBARAN', 'ALTAIR', 'RIGEL'],
  fish: ['AR VAG', 'PEN HIR', 'MARIE-LOUISE', 'SAINT-GUENOLE', 'LES DEUX FRERES', 'KER ANNA', 'BREIZH IZEL', 'L\'ESPERANCE',
    'NOTRE-DAME', 'MOR BRAS', 'GWALARN', 'STEREDENN'],
  sail: ['ALIZE', 'SAMSARA', 'TANGAROA', 'KALLISTE', 'ODYSSEE', 'LIBERTALIA', 'NAUSICAA', 'FREYA', 'MELUSINE', 'SILLAGE'],
};
