/**
 * Le Havre et ses abords : chenal d'accès, avant-port, Port 2000, cap de la Hève, Antifer (carte schématique).
 *
 * Sources :
 *  - trait de côte : © SHOM, « Limite terre-mer » (Licence Ouverte 2.0), avant-port, bassins et Antifer compris, voir lehavre-land.ts ;
 *  - feux et bouée LHA : NGA Pub. 114 (2016), domaine public ;
 *  - repères de la ville : église Saint-Joseph (107 m, 49°29'27,5"N 0°06'04"E, Wikipedia / Structurae), hôtel de ville (≈ 72 m),
 *    Porte Océane, sémaphore (hauteurs : pss-archi), pont de Normandie (pylônes de 214,77 m, travée de 856 m, Structurae) ;
 *  - Port 2000 : darse et quai du Havre relevés sur la limite terre-mer IGN / SHOM (V4.1) ; avant-port et bassins schématiques ;
 *  - bâti : IGN BD TOPO (emprises et hauteurs réelles, îlots de 80 m pour le petit bâti) ; ouvrages (réservoirs, grues) OSM ;
 *  - fonds (MNT HOMONIM, Litto3D © SHOM / IGN, sondes) et bouées : © SHOM, Licence Ouverte 2.0, voir lehavre-shom.ts (généré par scripts/cartes/compiler.ts).
 * Profondeurs draguées des bassins, zone d'attente et quartiers sont schématiques (non relevés) : carte non destinée à la navigation.
 */
import type { ChartSource, Landmark, LL } from './types';
import { P, dm } from './types';
import { LH_LAND } from './lehavre-land';
import { LH_BUOYS, LH_DEPTH, LH_TIDE } from './lehavre-shom';
import { LH_DANGERS } from './lehavre-epaves';
import { LH_BATI } from './lehavre-bati';
import { LH_OUVRAGES } from './lehavre-ouvrages';

const ll = (p: LL) => ({ lat: p[0], lon: p[1] });
const N114 = 'NGA Pub. 114 (2016)';

/** Milieu d'une paire de bouées latérales du balisage SHOM. */
const buoy = (name: string): LL => { const b = LH_BUOYS.find((m) => m.name === name)!; return [b.lat, b.lon]; };
const mid = (a: string, b: string): LL => { const p = buoy(a), q = buoy(b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };

/**
 * Axe du chenal d'accès, recalé sur le balisage officiel du SHOM : bouée LHA → milieux des paires de bouées LH 3/4 … LH 13/14
 * → passe entre les musoirs des digues Nord et Sud → avant-port.
 */
const LH_AXIS: LL[] = [buoy('LHA'), mid('LH3', 'LH4'), mid('LH5', 'LH6'), mid('LH7', 'LH8'), mid('LH11', 'LH10'), mid('LH13', 'LH14'), [49.4858, 0.0870]];
const LH_INNER: LL[] = [[49.4832, 0.1000]];
/** Accès à Port 2000 : se détache du chenal principal après LH 13/14, laisse la cardinale ouest LH 2000 à l'est, suit LH 17 … LH 20. */
const P2_AXIS: LL[] = [mid('LH13', 'LH14'), mid('LH17', 'LH18'), mid('LH19', 'LH20'), [49.4638, 0.1030]];
const P2_INNER: LL[] = [[49.4600, 0.1300], [49.4560, 0.1650]];

/** Bouées du SHOM, sans celles qui doublent un feu déjà décrit à la main (LHA, à moins de 150 m). */
function shomBuoys(hand: ChartSource['marks']): ChartSource['marks'] {
  const near = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
    Math.hypot((a.lat - b.lat) * 60, (a.lon - b.lon) * 60 * Math.cos((a.lat * Math.PI) / 180)) < 0.08;
  return LH_BUOYS.filter((m) => !hand.some((h) => near(h, m)));
}

/** Quai du Havre (Port 2000), d'ouest en est : limite terre-mer IGN / SHOM (Licence Ouverte 2.0). */
const P2_QUAY: LL[] = [[49.4628, 0.1290], [49.4617, 0.1363], [49.4587, 0.1579], [49.4559, 0.1785]];
/**
 * Portiques à conteneurs le long du quai du Havre, à 25 m en retrait du bord à quai, flèche relevée vers la darse.
 * Leurs positions ne sont pas publiées en données ouvertes : espacement régulier d'environ 115 m, un poste sur quatre sans
 * portique (positions approchées).
 */
function cranes(): Landmark[] {
  const out: Landmark[] = [];
  let i = 0;
  for (let k = 0; k < P2_QUAY.length - 1; k++) {
    const [la0, lo0] = P2_QUAY[k], [la1, lo1] = P2_QUAY[k + 1];
    for (let lo = k ? lo0 : lo0 + 0.0008; lo < lo1 - 0.0006; lo += 0.0016, i++) {
      if (i % 4 === 3) continue;
      const lat = la0 + ((lo - lo0) / (lo1 - lo0)) * (la1 - la0) + 0.00022;
      out.push({ name: 'Portique', lat: +lat.toFixed(5), lon: +lo.toFixed(5), kind: 'crane', w: 30, d: 30, h: 76, col: i % 2 ? '#2f6fa8' : '#d9d6cc', approx: true, src: 'quai : limite terre-mer IGN / SHOM ; portiques : positions approchées' });
    }
  }
  return out;
}

/** Bâti réel (BD TOPO), sans les volumes doublant l'église Saint-Joseph décrite à la main. La hauteur BD TOPO sous-estime les tours
 * (hôtel de ville 42 m au lieu de 72 m, Porte Océane 22 m au lieu de 47,5 m) : leurs amers décrits à la main sont conservés. */
const nearHand = (b: Landmark) => Math.hypot(b.lat - 49.49097, (b.lon - 0.10111) * 0.65) < 0.0005;


const LANDMARKS: Landmark[] = [
  { name: 'Église Saint-Joseph (tour-lanterne)', lat: 49.49097, lon: 0.10111, kind: 'tower', w: 20, d: 20, h: 107, col: '#cfc7b4', src: 'Wikipedia / Structurae (107 m)' },
  { name: 'Église Saint-Joseph (nef)', lat: 49.49097, lon: 0.10111, kind: 'bld', w: 48, d: 48, h: 24, col: '#cfc7b4', src: 'Wikipedia' },
  { name: 'Hôtel de ville (tour)', lat: 49.4943, lon: 0.1069, kind: 'tower', w: 24, d: 16, h: 72, col: '#d6d0c0', src: 'pss-archi / Skyscraper Center (72 m) ; position : emprise BD TOPO' },
  { name: 'Hôtel de ville (aile)', lat: 49.4932, lon: 0.1073, kind: 'bld', w: 140, d: 22, h: 15, rot: 90, col: '#d6d0c0', approx: true, src: 'position approchée' },
  { name: 'Porte Océane nord', lat: 49.4953, lon: 0.0962, kind: 'tower', w: 30, d: 16, h: 47.5, col: '#d8d2c2', approx: true, src: 'pss-archi (47,5 m) ; position approchée' },
  { name: 'Porte Océane sud', lat: 49.4938, lon: 0.0962, kind: 'tower', w: 30, d: 16, h: 47.5, col: '#d8d2c2', approx: true, src: 'pss-archi (47,5 m) ; position approchée' },
  { name: 'Sémaphore', lat: 49.4878, lon: 0.0925, kind: 'tower', w: 10, d: 10, h: 53, col: '#e8e6e0', approx: true, src: 'pss-archi (53 m) ; position approchée' },
  { name: 'Feu d\'alignement postérieur', lat: dm(49, 28.7), lon: dm(0, 7.6), kind: 'tower', w: 6, d: 6, h: 78, col: '#e8e6e0', src: `${N114}, n° 8636` },
  { name: 'Pont de Normandie, pylône nord', lat: 49.4397, lon: 0.2740, kind: 'pylon', w: 14, d: 22, h: 214.8, col: '#d9d7d0', src: 'Structurae (214,77 m, travée de 856 m)' },
  { name: 'Pont de Normandie, pylône sud', lat: 49.4320, lon: 0.2749, kind: 'pylon', w: 14, d: 22, h: 214.8, col: '#d9d7d0', src: 'Structurae' },
  { name: 'Pont de Normandie, tablier', lat: 49.4358, lon: 0.2744, kind: 'deck', w: 1400, d: 24, h: 4, z0: 58, rot: 5, col: '#c9c6bd', src: 'Structurae (longueur 2 141 m, tirant d\'air 53 m)' },
  ...cranes(),
  ...LH_BATI.filter((b) => !nearHand(b)),
  ...LH_OUVRAGES,
];

const withShom = (hand: ChartSource['marks']): ChartSource['marks'] => [...hand, ...shomBuoys(hand)];

export const LE_HAVRE: ChartSource = {
  key: 'lh', name: 'Le Havre et ses abords (chenal, avant-port, Port 2000)',
  lat0: 49.5, lon0: 0.05,
  bbox: [49.36, 49.74, -0.22, 0.32],
  gridStep: 0.04,
  land: LH_LAND,
  lanes: [], zones: [], lines: [], itz: [], dw: [],
  fairways: [
    { id: 'LH', name: 'Chenal d\'accès du Havre', axis: LH_AXIS, inner: LH_INNER, width: 0.16, depth: 17.5, src: 'axe LHA – musoirs (NGA Pub. 114) ; largeur et profondeur schématiques' },
    { id: 'P2', name: 'Accès à Port 2000', axis: P2_AXIS, inner: P2_INNER, width: 0.14, depth: 17.5, src: 'schématique' },
  ],
  dredged: [
    { name: 'Avant-port', pts: [[49.4867, 0.0870], [49.4867, 0.0935], [49.4860, 0.0990], [49.4842, 0.1045], [49.4822, 0.1082], [49.4805, 0.1085], [49.4797, 0.1062], [49.4812, 0.1000], [49.4832, 0.0950], [49.4849, 0.0915], [49.4850, 0.0870]], depth: 16, src: 'schématique' },
    { name: 'Bassin Théophile-Ducrocq', pts: [[49.4806, 0.1028], [49.4797, 0.1062], [49.4800, 0.1140], [49.4812, 0.1250], [49.4838, 0.1262], [49.4842, 0.1170], [49.4826, 0.1090], [49.4818, 0.1040]], depth: 14, src: 'schématique' },
    { name: 'Port 2000', pts: [[49.4655, 0.1040], [49.4648, 0.1060], [49.4624, 0.1064], [49.4585, 0.1131], [49.4576, 0.1155], [49.4568, 0.1277], [49.4556, 0.1448], [49.4537, 0.1480], [49.4524, 0.1526], [49.4534, 0.1575], [49.4540, 0.1636], [49.4534, 0.1770], [49.4559, 0.1785], [49.4587, 0.1579], [49.4617, 0.1363], [49.4628, 0.1290], [49.4632, 0.1214], [49.4655, 0.1196], [49.4680, 0.1177], [49.4676, 0.1091]], depth: 17.5, src: 'darse : limite terre-mer IGN / SHOM ; profondeur schématique' },
  ],
  marks: withShom([
    { id: 'LHA', name: 'LHA', ...ll(P(49, 31.4, -0, 9.9)), lon: -dm(0, 9.9), kind: 'safe', light: 'Mo(A) 12s', src: `${N114}, n° 8608` },
    { id: 'HEVE', name: 'Cap de la Hève', ...ll(P(49, 30.7, 0, 4.2)), kind: 'lh', light: 'Fl 5s', range: 24, elev: 123, src: `${N114}, n° 8628 ; portée retenue 24 M (à vérifier)` },
    { id: 'LHDN', name: 'Le Havre, digue Nord', ...ll(P(49, 29.2, 0, 5.4)), kind: 'port', light: 'Fl R 5s', elev: 15, src: `${N114}, n° 8648` },
    { id: 'LHDS', name: 'Le Havre, digue Sud', ...ll(P(49, 29.1, 0, 5.4)), kind: 'port', light: 'VQ(3) G 2s', elev: 15, src: `${N114}, n° 8656` },
    { id: 'LHBN', name: 'Bassin Théophile-Ducrocq, môle N', ...ll(P(49, 28.8, 0, 6.3)), kind: 'port', light: 'Oc(2) R 6s', elev: 7, src: `${N114}, n° 8660` },
    { id: 'LHBS', name: 'Bassin Théophile-Ducrocq, môle S', ...ll(P(49, 28.8, 0, 6.2)), kind: 'port', light: 'Oc(2) G 6s', elev: 7, src: `${N114}, n° 8664` },
    { id: 'LHAF', name: 'Alignement du quai d\'escale, antérieur', ...ll(P(49, 28.9, 0, 6.5)), kind: 'port', light: 'F W', elev: 36, range: 10, src: `${N114}, n° 8632` },
    { id: 'LHAR', name: 'Alignement du quai d\'escale, postérieur', ...ll(P(49, 28.7, 0, 7.6)), kind: 'port', light: 'F W', elev: 78, range: 10, src: `${N114}, n° 8636` },
    { id: 'ANTDG', name: 'Antifer, digue principale', ...ll(P(49, 39.7, 0, 7.1)), kind: 'port', light: 'Q R', elev: 20, src: `${N114}, n° 8708` },
    { id: 'ANTIF', name: 'Cap d\'Antifer', ...ll(P(49, 41.0, 0, 9.9)), kind: 'lh', light: 'Fl 20s', range: 22, elev: 128, src: `${N114}, n° 8740 ; portée retenue 22 M (à vérifier)` },
  ]),
  banks: [
    { name: 'Hauts-fonds de l\'estuaire (schématique)', lat: 49.443, lon: 0.165, len: 7, wid: 1.4, orient: 75, min: 3, src: 'schématique (estuaire de la Seine)' },
  ],
  anch: [{ name: 'Zone d\'attente (indicative)', lat: 49.548, lon: -0.045, r: 1.0, src: 'position indicative, non relevée' }],
  baseDepth: 22, coastScale: 1.0,
  depthGrid: LH_DEPTH,
  dangers: LH_DANGERS,
  tide: LH_TIDE,
  landBase: 5,
  relief: [
    [49.512, 0.071, 95, 0.55, true], // falaises du cap de la Hève
    [49.516, 0.090, 60, 0.5, false], // coteau de Sainte-Adresse
    [49.540, 0.140, 95, 1.6, false], // rebord du plateau de Caux au nord de la ville
    [49.680, 0.160, 90, 3.0, true], // falaises d'Antifer
    [49.408, 0.232, 100, 1.2, false], // côte de Grâce (Honfleur)
  ],
  landmarks: LANDMARKS,
  attribution: '© contributeurs OpenStreetMap (ODbL) · trait de côte, fonds, bouées et courants : © SHOM, Litto3D © SHOM / IGN (Licence Ouverte 2.0) · feux : NGA Pub. 114 · bâti : IGN BD TOPO (Licence Ouverte 2.0) · bathymétrie de l\'avant-port et des bassins schématique',
};
