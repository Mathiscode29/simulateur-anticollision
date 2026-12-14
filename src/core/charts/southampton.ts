/**
 * Southampton et ses abords : Spithead, Ryde Middle, banc de la Bramble, Thorn Channel, Calshot Reach, Southampton Water,
 * jusqu'à Town Quay (quai des transbordeurs) et l'Upper Swinging Ground.
 *
 * Sources :
 *  - fonds : MNT EMODnet Bathymetry (LAT), CC-BY 4.0 ; épaves et obstructions : UKHO (Open Government Licence v3.0),
 *    voir southampton-fonds.ts (généré par scripts/cartes/compiler-uk.ts) ;
 *  - trait de côte (Test et Itchen compris), bouées et feux, contours des chenaux balisés, bâtiments, réservoirs et grues :
 *    © contributeurs OpenStreetMap / OpenSeaMap (ODbL), voir southampton-osm.ts (généré) ;
 *  - profondeur d'entretien du chenal : ABP Southampton, « Passage Planning Depths » (1er avril 2026 : bords du chenal relevés
 *    entre 12,8 et 13 m) et chenal principal à 12,6 m au minimum (PBO, projet d'approfondissement de 2015) : 12,6 m retenus.
 * Axe du chenal, quartiers générés et relief sont schématiques : carte non destinée à la navigation.
 */
import type { ChartSource, LL, Relief, UrbanZone } from './types';
import { SOT_BLOCKS, SOT_BUOYS, SOT_CHANNELS, SOT_LAND } from './southampton-osm';
import { SOT_DANGERS, SOT_DEPTH } from './southampton-fonds';

/** Position d'une marque d'OpenSeaMap, par son nom. */
const buoy = (name: string): LL => {
  const b = SOT_BUOYS.find((m) => m.name === name);
  if (!b) throw new Error(`marque absente : ${name}`);
  return [b.lat, b.lon];
};
const mid = (a: string, b: string): LL => { const p = buoy(a), q = buoy(b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };

/** Profondeur d'entretien retenue pour le chenal principal (m, LAT). */
export const SOT_DREDGED = 12.6;

/**
 * Axe du chenal, dans le sens de l'entrée : passage entre Prince Consort et South Bramble, virage d'environ 130° sur tribord
 * en arrondissant la cardinale ouest West Bramble, Thorn Channel (Thorn Knoll / Bourne Gap, North Thorn), virage de Calshot
 * (environ 65° sur bâbord), Calshot Reach (Reach / Black Jack), Hook, Fawley Deep, Southampton Water (Cadland / Greenland,
 * Lains Lake / Hound, Deans Elbow / NW Netley, Test / Weston Shelf), Hythe, Gymp, jusqu'au droit de Town Quay.
 * Les points hors des paires de bouées sont placés au milieu des contours des chenaux balisés d'OpenSeaMap (contrôlé par
 * coupes perpendiculaires à l'axe : écart au milieu du chenal inférieur à 0,01 NM).
 */
/**
 * Route en eau profonde du Nab à Spithead (points tournants, pas un chenal R9) : chenal du Nab entre New Grounds (E) et les
 * bouées jaunes N 1 … N 7, puis milieux des portes Nab End / Horse Tail, Nab East / Horse Tail, St Helens / Dean Elbow,
 * Warner / Horse Elbow, passage entre les forts de No Man's Land et de Horse Sand, au sud d'Outer Spit, puis Spithead.
 * Positions des bouées : OpenSeaMap (ODbL) ; fonds EMODnet ≥ 15 m le long de la route.
 */
export const NAB_ROUTE: LL[] = [
  [50.7040, -0.9620], [50.7135, -0.9888], [50.7174, -1.0086], [50.7254, -1.0356], [50.7345, -1.0656],
  [50.7450, -1.0838], [50.7540, -1.1100], [50.7655, -1.1450],
];

export const SOT_AXIS: LL[] = [
  mid('Prince Consort', 'South Bramble'),
  // virage de la Bramble : arc de 0,35 NM de rayon, tangent à la route 270° et à l'axe de Thorn Channel (041°),
  // à 0,2–0,25 NM à l'ouest de West Bramble, en eau libre de 13 à 21 m (EMODnet)
  [50.77831, -1.3086], [50.77891, -1.31269], [50.7806, -1.31593], [50.78301, -1.31766], [50.78566, -1.31751], [50.788, -1.31552],
  mid('Thorn Knoll', 'Bourne Gap'),
  // virage de Calshot : arc de 0,35 NM tangent à Thorn Channel (041°) et à Calshot Reach (335°), entre le feu flottant
  // de Calshot Spit et la cardinale nord Calshot, recentré dans le contour OpenSeaMap du chenal
  [50.80378, -1.29306], [50.80576, -1.29106], [50.80812, -1.29003], [50.81058, -1.29073],
  mid('Reach', 'Black Jack'),
  [50.8275, -1.3075], // à l'ouest de Hook
  [50.8396, -1.3209], // au sud-ouest de Fawley Deep
  mid('Cadland', 'Greenland'),
  mid('Lains Lake', 'Hound'),
  mid('Deans Elbow', 'NW Netley'),
  mid('Test', 'Weston Shelf'),
  [50.8820, -1.3962], // Hythe
  [50.88684, -1.40281], // Gymp
  [50.8910, -1.4078], // Upper Swinging Ground, au droit du quai des transbordeurs de Town Quay (0,15 NM au sud du bassin)
];
/** Prolongement pour le trafic entrant : Upper Swinging Ground puis Test (terminal à conteneurs). */
const SOT_INNER: LL[] = [[50.8995, -1.4185], [50.9036, -1.4300]];

const URBAN: UrbanZone[] = [
  { name: 'Southampton, centre', pts: [[50.8960, -1.4050], [50.8975, -1.3930], [50.9150, -1.3880], [50.9200, -1.4100], [50.9050, -1.4150]], h: [8, 16], step: 110, col: '#d4cdbb' },
  { name: 'Woolston', pts: [[50.8930, -1.3800], [50.8850, -1.3650], [50.8950, -1.3500], [50.9050, -1.3700]], h: [6, 11], step: 130, col: '#cbbfa8' },
  { name: 'Hythe', pts: [[50.8730, -1.4040], [50.8620, -1.3960], [50.8600, -1.4100], [50.8700, -1.4150]], h: [6, 10], step: 130, col: '#ddd4c2' },
  { name: 'Cowes', pts: [[50.7660, -1.3050], [50.7560, -1.2980], [50.7520, -1.3120], [50.7620, -1.3200]], h: [6, 12], step: 110, col: '#ddd4c2' },
  { name: 'East Cowes', pts: [[50.7650, -1.2880], [50.7560, -1.2820], [50.7540, -1.2950], [50.7620, -1.2960]], h: [6, 12], step: 120, col: '#cbbfa8' },
  { name: 'Ryde', pts: [[50.7330, -1.1700], [50.7290, -1.1450], [50.7200, -1.1500], [50.7230, -1.1750]], h: [7, 13], step: 110, col: '#d4cdbb' },
  { name: 'Gosport', pts: [[50.7980, -1.1200], [50.7850, -1.1250], [50.7870, -1.1550], [50.8000, -1.1500]], h: [6, 12], step: 120, col: '#cbbfa8' },
  { name: 'Portsmouth et Southsea', pts: [[50.8050, -1.1000], [50.7850, -1.1000], [50.7800, -1.0700], [50.7900, -1.0400], [50.8100, -1.0500]], h: [8, 16], step: 110, col: '#d4cdbb' },
  { name: 'Lee-on-the-Solent', pts: [[50.8080, -1.2050], [50.7990, -1.1900], [50.8040, -1.1800], [50.8120, -1.1950]], h: [6, 10], step: 130, col: '#ddd4c2' },
];

/** Relief schématique (sommets et hauteurs approchés) : collines de l'île de Wight, Portsdown Hill, New Forest. */
const RELIEF: Relief[] = [
  [50.858, -1.100, 120, 2.5, false], // Portsdown Hill
  [50.693, -1.205, 130, 1.6, false], // Ashey Down (île de Wight)
  [50.672, -1.130, 110, 1.2, false], // Brading Down
  [50.720, -1.320, 60, 2.2, false], // forêt de Parkhurst
  [50.830, -1.420, 35, 3.0, false], // New Forest, bord de Southampton Water
];

export const SOUTHAMPTON: ChartSource = {
  key: 'sot', name: 'Southampton et ses abords (Spithead, Thorn Channel, Southampton Water)',
  lat0: 50.80, lon0: -1.25,
  bbox: [50.62, 50.93, -1.52, -0.88],
  gridStep: 0.03,
  land: SOT_LAND,
  lanes: [], zones: [], lines: [], itz: [], dw: [],
  fairways: [
    { id: 'SOT', name: 'Chenal de Southampton', axis: SOT_AXIS, inner: SOT_INNER, width: 0.12, depth: SOT_DREDGED,
      src: 'axe recalé sur les bouées et les chenaux balisés d\'OpenSeaMap ; largeur schématique ; profondeur d\'entretien ABP (12,6 m)' },
  ],
  // contours des chenaux balisés d'OpenSeaMap, dragués à la profondeur d'entretien du chenal principal
  dredged: SOT_CHANNELS.map((c) => ({ name: c.name || 'Chenal balisé', pts: c.pts, depth: SOT_DREDGED, src: 'contour OpenSeaMap ; profondeur ABP' })),
  marks: SOT_BUOYS,
  banks: [],
  anch: [{ name: 'Mouillage de St Helens Road (indicatif)', lat: 50.700, lon: -1.035, r: 0.8, src: 'position indicative, non relevée' }],
  baseDepth: 18, coastScale: 0.8,
  depthGrid: SOT_DEPTH,
  dangers: SOT_DANGERS,
  landBase: 6,
  relief: RELIEF,
  urban: URBAN,
  landmarks: SOT_BLOCKS,
  attribution: 'Fonds : EMODnet Bathymetry (CC-BY 4.0) · épaves : © UKHO (OGL v3.0) · côte, balisage, bâtiments : © contributeurs OpenStreetMap (ODbL) · chenal et quartiers schématiques',
};
