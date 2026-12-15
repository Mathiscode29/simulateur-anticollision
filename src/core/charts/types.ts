/** Types communs des cartes (données sourcées, coordonnées WGS 84 en degrés décimaux). */

/** [latitude, longitude] */
export type LL = [number, number];
/** Degrés + minutes décimales → degrés décimaux (négatif : saisir des degrés négatifs pour W / S). */
export const dm = (d: number, m: number): number => (d < 0 || Object.is(d, -0) ? d - m / 60 : d + m / 60);
export const P = (latD: number, latM: number, lonD: number, lonM: number): LL => [dm(latD, latM), dm(lonD, lonM)];

/** lh : phare à terre (pas d'écho radar propre, feu de grande portée) ; port : feu de port (musoir de jetée ou de digue). */
export type MarkKind = 'N' | 'S' | 'E' | 'W' | 'special' | 'safe' | 'lv' | 'light' | 'lh' | 'port' | 'lr' | 'lg';
/** lr / lg : bouées latérales de chenal, bâbord (rouge, cylindrique) et tribord (verte, conique), région A de l'AISM. */
export interface ChartMark { id: string; name: string; lat: number; lon: number; kind: MarkKind; light?: string; range?: number; elev?: number; approx?: boolean; racon?: boolean; src: string }
export interface ChartBank { name: string; lat: number; lon: number; len: number; wid: number; orient: number; min: number; src: string }
export interface TssZone { id: string; name: string; pts: LL[] }
/** Voie de circulation : un ou plusieurs polygones, et l'axe orienté dans le sens du trafic (suivi des cibles). */
export interface TssLane { id: string; name: string; polys: LL[][]; axis: LL[] }
/** Relief schématique de la vue extérieure : sommet, hauteur (m), rayon (NM), falaise claire ou non. */
export type Relief = [number, number, number, number, boolean];

export interface ChartSource {
  key: string; name: string; lat0: number; lon0: number;
  /** Emprise de la grille bathymétrique : latitude min/max, longitude min/max. */
  bbox: [number, number, number, number];
  land: number[][];
  lanes: TssLane[]; zones: TssZone[]; lines: LL[][]; itz: TssZone[]; dw: LL[][];
  /** Zones de prudence (precautionary areas). */
  prec?: TssZone[];
  marks: ChartMark[]; banks: ChartBank[];
  anch?: ChartAnchorage[];
  /** Profondeur de référence hors bancs et hors côte (m), et échelle de remontée vers la côte (NM), modèle schématique. */
  baseDepth: number; coastScale?: number;
  /** Relief : altitude de base des terres (m) et sommets notables. */
  landBase?: number; relief?: Relief[];
  /** Terre-pleins portuaires [lat, lon, rayon (NM), altitude (m)] : le relief schématique y retombe à la hauteur des quais. */
  flats?: [number, number, number, number][];
  attribution: string;
  /** Pas de la grille de profondeur (NM), 0,2 par défaut ; plus fin pour une carte de port. */
  gridStep?: number;
  /** Chenaux balisés : axe dans le sens de l'entrée, largeur et profondeur draguée (règle 9). */
  fairways?: Fairway[];
  /** Zones draguées (bassins, souilles) : profondeur imposée. */
  dredged?: Dredged[];
  /** Ville et ouvrages pour la vue extérieure : quartiers en blocs générés et repères ponctuels. */
  urban?: UrbanZone[];
  landmarks?: Landmark[];
  /** Grille de profondeur réelle (prioritaire sur le modèle schématique là où elle est renseignée ; les bancs schématiques sont alors ignorés). */
  depthGrid?: DepthGridSource;
  /** Épaves et obstructions ponctuelles de brassiage connu : la profondeur est ramenée au brassiage à moins de 0,03 NM. */
  dangers?: ChartDanger[];
  /** Atlas de courants de marée (grille régulière, heures par rapport à la BM ou la PM du port de référence). */
  tide?: TideAtlasSource;
}

/**
 * Atlas de courants de marée : mailles (lat0 + j·dlat, lon0 + i·dlon), rangées du sud au nord ; pour chaque coefficient
 * (coefs, en général 45 et 95) et chaque heure (hours, par rapport à la BM ou la PM de `port`), U puis V en base64,
 * un octet signé par maille : vitesse = octet × 0,025 m/s, 127 = terre ou sans donnée. Ordre : [coef][heure][j][i].
 */
export interface TideAtlasSource {
  src: string; port: string; ref: 'BM' | 'PM'; coefs: number[]; hours: number[];
  lat0: number; dlat: number; ny: number; lon0: number; dlon: number; nx: number; u: string; v: string;
}

/** Épave ou obstruction : brassiage minimal (m, zéro hydrographique ; négatif = découvrant). */
export interface ChartDanger { lat: number; lon: number; depth: number; kind: 'wreck' | 'obstn'; src: string }

/**
 * Grille de profondeur relevée, en degrés : maille (lat1, lon0) = centre de la maille nord-ouest, pas `step`, nx × ny mailles,
 * rangées du nord au sud. `data` : base64, 1 octet par maille, profondeur = octet / 4 − 10 m (négatif = découvrant), 255 = sans donnée.
 */
export interface DepthGridSource { lat1: number; lon0: number; step: number; nx: number; ny: number; data: string; src: string }

/** Chenal étroit (R9) : axe orienté vers l'intérieur du port, largeur (NM), profondeur draguée (m). */
export interface Fairway { id: string; name: string; axis: LL[]; width: number; depth: number; src: string; inner?: LL[] }
/* inner : prolongement de l'axe à l'intérieur du port, suivi par le trafic (hors chenal au sens de R9). */
export interface Dredged { name: string; pts: LL[]; depth: number; src: string }
/** Quartier : blocs générés sur une trame de `step` m, hauteurs tirées dans h (m). */
export interface UrbanZone { name: string; pts: LL[]; h: [number, number]; step: number; col?: string }
export type UrbanKind = 'bld' | 'tower' | 'crane' | 'tank' | 'pylon' | 'deck';
/** Repère : emprise w × d (m), hauteur h (m) au-dessus de z0, orientation rot (° vrais du grand côté). */
export interface Landmark { name: string; lat: number; lon: number; kind: UrbanKind; w: number; d: number; h: number; z0?: number; rot?: number; col?: string; approx?: boolean; src: string }

/** Zone de mouillage circulaire (centre, rayon en NM). */
export interface ChartAnchorage { name: string; lat: number; lon: number; r: number; src: string }

/**
 * Ligne décalée de d NM (d > 0 : à droite du sens de parcours) d'une polyligne géographique,
 * en projection équirectangulaire locale (suffisante à l'échelle d'un détroit), avec raccord en onglet.
 */
export function offsetLine(pts: LL[], d: number): LL[] {
  const la0 = pts[0][0], k = Math.cos((la0 * Math.PI) / 180);
  const xy = pts.map(([la, lo]) => [lo * 60 * k, la * 60]);
  const nrm = (i: number): number[] => {
    const a = xy[i], b = xy[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; // normale à droite
  };
  return xy.map((p, i) => {
    let n: number[];
    if (i === 0) n = nrm(0);
    else if (i === xy.length - 1) n = nrm(i - 1);
    else {
      const n1 = nrm(i - 1), n2 = nrm(i), s = [n1[0] + n2[0], n1[1] + n2[1]], c = (s[0] * n1[0] + s[1] * n1[1]) / Math.hypot(...s);
      n = [s[0] / Math.hypot(...s) / c, s[1] / Math.hypot(...s) / c];
    }
    return [(p[1] + n[1] * d) / 60, (p[0] + n[0] * d) / (60 * k)] as LL;
  });
}
/** Zone de séparation de largeur w NM centrée sur une polyligne. */
export const band = (pts: LL[], w: number): LL[] => [...offsetLine(pts, w / 2), ...offsetLine(pts, -w / 2).reverse()];
/** Milieu de deux positions. */
export const mid = (a: LL, b: LL): LL => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
