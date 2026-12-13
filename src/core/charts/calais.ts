/**
 * Calais et ses abords (accès ouest par les bouées CA, avant-port, bassin Calais Port 2015 et ses postes ferries).
 *
 * ⚠ Carte d'entraînement, NON DESTINÉE À LA NAVIGATION.
 *
 * Sources :
 *  - trait de côte, digue des Ridens et bassin Calais Port 2015 compris : © SHOM, « Limite terre-mer » (Licence Ouverte 2.0),
 *    voir calais-land.ts (généré par scripts/cartes/trait_de_cote.py) ;
 *  - fonds (MNT HOMONIM) et bouées : © SHOM, Licence Ouverte 2.0, voir calais-shom.ts (généré par scripts/cartes/compiler.ts) ;
 *  - épaves et obstructions : © SHOM, CC-BY-SA, voir calais-epaves.ts ;
 *  - feux de port, balises B1 à B6, cardinale P10 et amers (positions et hauteurs) : © SHOM, base « Balisage maritime »
 *    (classes S-57 LIGHTS, BCNLAT, BCNCAR, LNDMRK, SILTNK), juin 2026, Licence Ouverte 2.0 ;
 *  - cotes d'exploitation des bassins : Port Boulogne Calais, demande d'autorisation environnementale de dragage (2025),
 *    résumé non technique, tableau 1 : chenal et bassin Calais Port 2015 à 10 m, postes 10 à 12 à 11 m, avant-port à 9 m (CM).
 * Le MNT HOMONIM est antérieur au creusement du bassin Calais Port 2015 (mis en service en 2021) : le bassin y est imposé
 * à sa cote d'exploitation. Contours des zones draguées, quartiers et hauteurs des blocs de ville : schématiques.
 */
import type { ChartSource, Landmark, LL, UrbanZone } from './types';
import { CAL_LAND } from './calais-land';
import { CAL_BUOYS, CAL_DEPTH } from './calais-shom';
import { CAL_DANGERS } from './calais-epaves';

const SHOM = 'SHOM, Balisage maritime (Licence Ouverte 2.0)';
const COTES = 'Port Boulogne Calais, autorisation de dragage 2025 (cote d\'exploitation)';

/** Milieu d'une paire de bouées latérales du balisage SHOM. */
const buoy = (name: string): LL => { const b = CAL_BUOYS.find((m) => m.name === name)!; return [b.lat, b.lon]; };
const mid = (p: LL, q: LL): LL => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

/** Balises latérales du chenal intérieur du bassin Calais Port 2015 (SHOM, BCNLAT, feux LIGHTS). */
const B: Record<string, LL> = {
  B1: [50.97485, 1.84660], B2: [50.976915, 1.845467], B3: [50.97685, 1.854215],
  B4: [50.981646, 1.863415], B5: [50.97705, 1.86110], B6: [50.98138, 1.86927],
};

/**
 * Chenal d'accès ouest, recalé sur le balisage du SHOM : milieu de la porte CA 1 / CA 2 → au sud de CA 4 et de CA 6 (≈ 079°)
 * → entrée du bassin Calais Port 2015 entre le musoir de la jetée Est et l'extrémité ouest de la digue des Ridens, sur l'axe
 * du feu directionnel de la digue des Ridens (secteur blanc 070,25°–071,75°) → milieu de B 1 / B 2 → milieu de B 3 / B 4 → entre B 5 et B 6.
 */
const CAL_AXIS: LL[] = [mid(buoy('CA1'), buoy('CA2')), [50.9705, 1.8108], [50.9732, 1.8335], mid(B.B1, B.B2), mid(B.B3, B.B4), [50.9793, 1.8630]];
/** Devant les postes ferries 10 à 12, au fond du bassin. */
const CAL_INNER: LL[] = [[50.9790, 1.8655]];

/** Bouées du SHOM, sans celles qui doublent une marque décrite à la main (à moins de 150 m). */
function shomBuoys(hand: ChartSource['marks']): ChartSource['marks'] {
  const near = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
    Math.hypot((a.lat - b.lat) * 60, (a.lon - b.lon) * 60 * Math.cos((a.lat * Math.PI) / 180)) < 0.08;
  return CAL_BUOYS.filter((m) => !hand.some((h) => near(h, m)));
}
const withShom = (hand: ChartSource['marks']): ChartSource['marks'] => [...hand, ...shomBuoys(hand)];

const URBAN: UrbanZone[] = [
  { name: 'Calais-Nord (vieille ville)', pts: [[50.9545, 1.8430], [50.9555, 1.8590], [50.9625, 1.8580], [50.9632, 1.8440]], h: [10, 20], step: 90, col: '#d6cdb9' },
  { name: 'Calais-Sud (Saint-Pierre)', pts: [[50.9360, 1.8380], [50.9380, 1.8800], [50.9530, 1.8800], [50.9535, 1.8380]], h: [8, 16], step: 120, col: '#cdbfa6' },
  { name: 'Blériot-Plage', pts: [[50.9500, 1.8000], [50.9530, 1.8350], [50.9600, 1.8350], [50.9575, 1.8000]], h: [7, 12], step: 130, col: '#ddd4c2' },
  { name: 'Zone portuaire est', pts: [[50.9580, 1.8650], [50.9600, 1.8950], [50.9700, 1.8950], [50.9690, 1.8650]], h: [9, 20], step: 200, col: '#b9b4a8' },
];

/** Amers : positions SHOM (LNDMRK, SILTNK) ; hauteurs des édifices : pss-archi (les élévations SHOM sont au-dessus du zéro). */
const LANDMARKS: Landmark[] = [
  { name: 'Phare de Calais', lat: 50.961302, lon: 1.853642, kind: 'tower', w: 10, d: 10, h: 55, col: '#efeee8', src: 'SHOM LNDMRK ; pss-archi (55 m)' },
  { name: 'Beffroi de l\'hôtel de ville', lat: 50.952927, lon: 1.854304, kind: 'tower', w: 14, d: 14, h: 75, col: '#c9a982', src: 'SHOM LNDMRK ; pss-archi (75 m)' },
  { name: 'Hôtel de ville', lat: 50.95265, lon: 1.85430, kind: 'bld', w: 90, d: 40, h: 18, rot: 90, col: '#c9a982', approx: true, src: 'emprise schématique' },
  { name: 'Église Notre-Dame', lat: 50.958208, lon: 1.853188, kind: 'tower', w: 14, d: 14, h: 58, col: '#b8b0a0', src: 'SHOM LNDMRK ; pss-archi (≈ 58 m)' },
  { name: 'Église Saint-Pierre', lat: 50.944355, lon: 1.859271, kind: 'tower', w: 12, d: 12, h: 65, col: '#b8b0a0', src: 'SHOM LNDMRK ; pss-archi (65 m)' },
  { name: 'Église du Sacré-Cœur', lat: 50.948516, lon: 1.848276, kind: 'tower', w: 12, d: 12, h: 44, col: '#c4bcaa', src: 'SHOM LNDMRK ; pss-archi (≈ 44 m)' },
  { name: 'Tour du Guet', lat: 50.958939, lon: 1.849487, kind: 'tower', w: 9, d: 9, h: 39, col: '#bfb39b', src: 'SHOM LNDMRK (Vieux Beffroi) ; pss-archi (39 m)' },
  { name: 'Fort Risban', lat: 50.966814, lon: 1.845291, kind: 'bld', w: 110, d: 90, h: 12, col: '#a99e88', approx: true, src: 'SHOM LNDMRK ; emprise schématique' },
  { name: 'Silo du port', lat: 50.970904, lon: 1.858670, kind: 'tank', w: 30, d: 30, h: 56, col: '#d8d4ca', src: 'SHOM SILTNK (56 m)' },
  { name: 'Silo du port', lat: 50.970240, lon: 1.859004, kind: 'tank', w: 26, d: 26, h: 38, col: '#d8d4ca', src: 'SHOM SILTNK (38 m)' },
  { name: 'Château d\'eau', lat: 50.953841, lon: 1.847012, kind: 'tank', w: 18, d: 18, h: 43, col: '#cfcac0', src: 'SHOM SILTNK (43 m)' },
  { name: 'Château d\'eau', lat: 50.957121, lon: 1.876150, kind: 'tank', w: 18, d: 18, h: 38, col: '#cfcac0', src: 'SHOM SILTNK (38 m)' },
  { name: 'Château d\'eau de Blériot-Plage', lat: 50.956965, lon: 1.815907, kind: 'tank', w: 18, d: 18, h: 31, col: '#cfcac0', src: 'SHOM SILTNK (31 m)' },
  { name: 'Ancien phare de Walde', lat: 50.993502, lon: 1.914750, kind: 'tower', w: 6, d: 6, h: 17, col: '#3a3a3a', src: 'SHOM LNDMRK (17 m)' },
  { name: 'Mémorial de la Dover Patrol', lat: 50.924851, lon: 1.709893, kind: 'tower', w: 8, d: 8, h: 25, col: '#d0ccc2', approx: true, src: 'SHOM LNDMRK ; hauteur estimée' },
  // passerelles des postes ferries 10 à 12 (positions d'après le trait de côte SHOM, emprises schématiques)
  ...[50.9787, 50.97795, 50.9772].map((la, i) => ({ name: `Passerelle ferry P${10 + i}`, lat: la, lon: 1.8695, kind: 'deck' as const, w: 60, d: 12, h: 3, z0: 8, rot: 90, col: '#9aa3ab', approx: true, src: 'schématique' })),
];

export const CALAIS: ChartSource = {
  key: 'cal', name: 'Calais et ses abords (bouées CA, avant-port, Calais Port 2015)',
  lat0: 50.98, lon0: 1.83,
  bbox: [50.92, 51.10, 1.60, 2.05],
  gridStep: 0.04,
  land: CAL_LAND,
  lanes: [], zones: [], lines: [], itz: [], dw: [],
  fairways: [
    { id: 'CAL', name: 'Chenal d\'accès ouest et bassin Calais Port 2015', axis: CAL_AXIS, inner: CAL_INNER, width: 0.12, depth: 10,
      src: 'axe sur les bouées CA et les balises B 1 à B 6 (SHOM) ; largeur schématique ; cote 10 m (Port Boulogne Calais, 2025)' },
  ],
  dredged: [
    { name: 'Bassin Calais Port 2015', pts: [[50.9738, 1.8395], [50.9780, 1.8440], [50.9826, 1.8600], [50.9826, 1.8730], [50.9790, 1.8745], [50.9760, 1.8720], [50.9745, 1.8660], [50.9722, 1.8520], [50.9728, 1.8440]], depth: 10, src: `${COTES} ; contour schématique` },
    { name: 'Postes ferries 10 à 12', pts: [[50.9800, 1.8640], [50.9800, 1.8725], [50.9764, 1.8725], [50.9764, 1.8640]], depth: 11, src: `${COTES} ; contour schématique` },
    { name: 'Avant-port', pts: [[50.9722, 1.8395], [50.9725, 1.8440], [50.9718, 1.8520], [50.9700, 1.8530], [50.9690, 1.8470], [50.9700, 1.8405]], depth: 9, src: `${COTES} ; contour schématique` },
  ],
  marks: withShom([
    { id: 'CALAIS', name: 'Calais', lat: 50.961302, lon: 1.853642, kind: 'lh', light: 'Fl(4) 15s', range: 23, elev: 59, src: `${SHOM} (59,8 m, 23,5 M)` },
    { id: 'CALJW', name: 'Calais, jetée Ouest', lat: 50.970741, lon: 1.840048, kind: 'port', light: 'Iso G 4s', range: 10, elev: 12, src: SHOM },
    { id: 'CALJE', name: 'Calais, jetée Est', lat: 50.973243, lon: 1.840985, kind: 'W', light: 'Q(9) 15s', range: 10, elev: 12, src: `${SHOM} (balise cardinale ouest, feu Fl(2) 6s associé)` },
    { id: 'CALRW', name: 'Digue des Ridens, extrémité ouest', lat: 50.977425, lon: 1.845265, kind: 'port', light: 'Fl(4) 8s', src: SHOM },
    { id: 'CALRD', name: 'Digue des Ridens, feu directionnel 071°', lat: 50.98197, lon: 1.873233, kind: 'port', light: 'F WRG', range: 12, elev: 15, src: `${SHOM} (secteur blanc 070,25°–071,75°)` },
    { id: 'CALAP', name: 'Avant-port, feu directionnel 094°', lat: 50.970897, lon: 1.853202, kind: 'port', light: 'F WG', elev: 12, src: `${SHOM} (secteur blanc 093,7°–094,3°)` },
    { id: 'SANGT', name: 'Sangatte', lat: 50.953223, lon: 1.774953, kind: 'port', light: 'Oc WG 4s', range: 8, elev: 13, src: `${SHOM} (secteur blanc 089°–152°)` },
    { id: 'CALB1', name: 'B1', lat: B.B1[0], lon: B.B1[1], kind: 'lg', light: 'Fl G 4s', src: `${SHOM}, balise` },
    { id: 'CALB2', name: 'B2', lat: B.B2[0], lon: B.B2[1], kind: 'lr', light: 'Fl R 4s', src: `${SHOM}, balise` },
    { id: 'CALB3', name: 'B3', lat: B.B3[0], lon: B.B3[1], kind: 'lg', light: 'Fl(2) G 6s', src: `${SHOM}, balise` },
    { id: 'CALB4', name: 'B4', lat: B.B4[0], lon: B.B4[1], kind: 'lr', light: 'Fl(3) R 12s', src: `${SHOM}, balise` },
    { id: 'CALB5', name: 'B5', lat: B.B5[0], lon: B.B5[1], kind: 'lg', light: 'Fl(3) G 12s', src: `${SHOM}, balise` },
    { id: 'CALB6', name: 'B6', lat: B.B6[0], lon: B.B6[1], kind: 'lr', light: 'Fl R 4s', src: `${SHOM}, balise` },
    { id: 'CALP10', name: 'Cardinale P10', lat: 50.976265, lon: 1.86568, kind: 'N', light: 'Q 1.2s', src: `${SHOM}, balise` },
  ]),
  banks: [],
  baseDepth: 25, coastScale: 1.0,
  depthGrid: CAL_DEPTH,
  dangers: CAL_DANGERS,
  landBase: 6,
  relief: [
    [50.9235, 1.7140, 130, 0.9, true], // falaises du cap Blanc-Nez
    [50.9221, 1.7220, 140, 0.8, false], // mont d'Hubert (SHOM LNDMRK, 205 m au-dessus du zéro avec l'amer)
    [50.9320, 1.7700, 40, 1.2, false], // coteau de Sangatte – Coquelles
  ],
  urban: URBAN,
  landmarks: LANDMARKS,
  attribution: 'Trait de côte, fonds, bouées et feux : © SHOM (Licence Ouverte 2.0) · épaves : © SHOM (CC-BY-SA) · bassins dragués et ville schématiques',
};
