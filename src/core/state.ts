/** Types et état global de la simulation. Aucun accès au DOM ici. */
import { DEFAULT_SHIP, SHIPS } from './data';
import type { MMGParams } from '../sim/mmg';
import type { NomotoParams } from '../sim/nomoto';

/** anchor : navire au mouillage (R30, R35g). */
export type TargetType = 'power' | 'small' | 'fish' | 'sail' | 'nuc' | 'ram' | 'anchor';
/** anchor : le porteur s'écarte d'un navire au mouillage (R2, R8). */
export type Role = 'giveway' | 'standon' | 'headon' | 'overtaking' | 'overtaken' | 'giveway18' | 'standon18' | 'R19' | 'anchor';
export type Behaviour = 'good' | 'late' | 'passive' | 'wrong';
export type Visibility = 'good' | 'poor';
export type Compliance = 'disc' | 'real' | 'hostile';
export type MsgLevel = 'ok' | 'warn' | 'bad' | 'info';
export type Msg = [MsgLevel, string];

/**
 * Navire porteur : modèle MMG 3 DDL (src/sim/mmg.ts, coefficients publiés) ou modèle de Nomoto (src/sim/nomoto.ts,
 * valeurs d'entraînement estimées). max = vitesse de service (kn). L, B, d : longueur, largeur, tirant d'eau en charge (m).
 */
export interface ShipModel {
  n: string; L: number; B: number; d: number; max: number;
  /** Nom court pour le sélecteur de navire. */
  short: string;
  mmg?: MMGParams;
  nomoto?: NomotoParams;
  /** Machine : hélice à pas variable (pas d'attente au renversement), temps de zéro à pleine allure (s), attente au renversement (s), régime de l'arbre en allure mer (tr/min, hélice à pas fixe). */
  engine?: { cpp: boolean; ramp: number; rev: number; rpm?: number };
  /** Vitesse de l'appareil à gouverner (°/s, défaut 2,5). */
  rudRate?: number;
  /** Facteur sur le gain dérivé du pilote automatique (défaut 1). */
  apGain?: number;
  /** Passerelle : position de l'œil (fraction de L sur l'avant du milieu), hauteur de l'œil au-dessus de l'eau (m). */
  bridge: { x: number; eye: number };
  /** Pont vu de la passerelle (vue extérieure). */
  deck: 'tanker' | 'pc' | 'ferry' | 'coaster';
  /** Source des données, affichée dans l'interface. */
  src: string;
  /** Propulseur d'étrave : puissance (kW), poussée au point fixe (kN), position (fraction de L sur l'avant du milieu). */
  thruster?: { kW: number; kN: number; x: number; note: string };
}

export interface OwnShip {
  x: number; y: number; hdg: number; cmdHdg: number; stw: number; rot: number; rud: number;
  tele: number; ap: boolean; manRud: number; rudLim: number; ship: ShipModel; type: 'power'; L: number; vx: number; vy: number;
  /** Modèle MMG : vitesses surface dans le repère navire (m/s, rad/s), régime hélice (tr/s), fin de l'attente de renversement (s). */
  u: number; v: number; r: number; n: number; revUntil: number;
  /** Angle de barre ordonné (°, + = tribord) : pilote automatique ou barre manuelle ; o.rud suit à 2,5 °/s. */
  rudCmd?: number;
  /** Tirant d'eau d'exercice (m) : navire allégé pour un exercice portuaire ; défaut : celui du modèle MMG. */
  draft?: number;
  /** Propulseur d'étrave : ordre (−1 = pleine poussée étrave sur bâbord, +1 = sur tribord) et poussée réelle (même échelle). */
  thr?: number; thrAct?: number;
  /** Régime ordonné en fraction de l'allure mer, à la place du cran du transmetteur (manœuvre d'essai simulée). */
  teleF?: number;
}

/** Tirant d'eau effectif du porteur (m). */
export const ownDraft = (o: OwnShip = S.own): number => o.draft ?? o.ship.d;

/** Écho radar tel que peint au dernier passage du faisceau : position géographique (NM), relèvement et distance depuis le porteur. */
export interface Echo { x: number; y: number; b: number; r: number; t: number }

export interface TargetAI {
  state: 'transit' | 'avoid'; role: Role | null; cool: number; want?: number; actT?: number; info?: string; done?: string;
  /** Navire évité pendant l'état « avoid » : undefined = porteur, sinon identifiant de la cible. */
  vs?: number;
  /** Rôles vis-à-vis des autres cibles (figés au début de chaque rencontre). */
  rel?: Record<number, { role: Role; want: number; actT: number }>;
  /** Manœuvre d'urgence (dernière minute) en cours. */
  last?: boolean;
}

/** Avarie d'une cible : machine, barre, abordage entre cibles ; programmée (at) ou en cours (active). */
export interface Fault {
  kind: 'engine' | 'steering' | 'collision';
  active: boolean; at?: number; until?: number;
  prev?: TargetType; jam?: number; lane?: string;
}

/** Dernier message de position AIS reçu (classe A ou B). */
export interface AisReport { t: number; x: number; y: number; sog: number; cog: number; hdg: number }
/** Transpondeur AIS d'une cible : identifiant, classe, émission active ou non, prochaine émission. */
export interface Ais { mmsi: number; name: string; cls: 'A' | 'B'; on: boolean; next: number; rep: AisReport | null; status: string }

export interface Target {
  id: number; type: TargetType; name: string; L: number;
  x: number; y: number; hdg: number; stw: number; cmdHdg: number; cmdStw: number; baseHdg: number; baseStw: number; rot: number;
  maxRot: number; tau: number; acc: number; dec: number; wind: number; rcs: number;
  beh: Behaviour; ai: TargetAI; echo: Echo | null;
  /** Écho du tour d'antenne précédent (affichage continu du balayage : l'écran a un léger retard sur la simulation). */
  echoPrev?: Echo | null; nextFish: number; vx: number; vy: number;
  ais: Ais | null;
  /** Nom du navire (affiché par l'AIS, utilisé dans les messages). */
  vname: string;
  fault?: Fault;
  /** Navire qui suit une voie du DST : voie, sens (1 = sens réglementaire, −1 = contresens), décalage latéral (NM). */
  lane?: string; laneDir?: 1 | -1; laneOff?: number;
  /** Navire rendu au port au bout d'une voie d'entrée : amarré, position fixe (ni dérive au vent ni au courant). */
  berthed?: boolean;
  /** Appareillage différé (s, temps de simulation) : amarré jusque-là, il reprend ensuite sa voie à baseStw. */
  departAt?: number;
  /** Machine en arrière pour casser l'erre (arrivée au port trop vite) : décélération ≈ 3 fois plus forte. */
  astern?: boolean;
}

/** Manœuvre d'essai : CPA (NM), TCPA (s), position et vitesse relatives après la manœuvre, temps de réponse du porteur (s). */
export interface TrialResult { cpa: number; tcpa: number; px: number; py: number; rvx: number; rvy: number; resp: number }

export interface Track {
  n: number; tid: number; t0: number; obs: { t: number; x: number; y: number }[]; last: number;
  state: 'ACQ' | 'TRK' | 'LOST'; est: { x: number; y: number; vx: number; vy: number; vok: boolean } | null;
  lostT?: number; range: number; brg: number; cpa: number; tcpa: number; brate: number;
  bcr: number | null; bct: number | null; danger: boolean; crs: number; spd: number; trial?: TrialResult;
  /** Acquisition automatique (zone) : symbole d'acquisition rouge jusqu'à l'acquittement. */
  auto: boolean;
  /** Positions passées estimées (échantillonnées toutes les 15 s). */
  past: { t: number; x: number; y: number }[];
}

export interface ActionRec { t: number; tcpa: number; r: number; tb: number; tgtActed: boolean; dir?: number }

/** Suivi d'une situation de rapprochement entre le porteur et une cible (vérité terrain). */
export interface Encounter {
  tid: number; role: Role; t0: number; h0: number; v0: number; th0: number; tv0: number; tb0: number; weOvertake: boolean;
  minR: number; fc: (ActionRec & { dir: number }) | null; fs: ActionRec | null; maxDev: number; maxRed: number;
  crossedAhead: boolean; side: number | null; tgtActT: number | null; closed: boolean; tracked: boolean;
  /** Statut de la cible au début de la situation, et changement de statut constaté (avarie). */
  type0?: TargetType; chg?: string;
  res?: { pen: number; m: Msg[] };
}

/** Situation du porteur vis-à-vis du DST (règle 10) : temps cumulés (s) et traversées. */
export interface TssWatch {
  kind: string; t: number;
  inLane: number; wrong: number; oblique: number; sep: number; itz: number; prec: number;
  /** Règle 9 : temps passé dans un chenal, dont du mauvais côté (moitié bâbord dans le sens de la marche). */
  fw: number; fwWrong: number;
  crossings: { lane: string; maxDev: number; t: number }[];
  cur: { lane: string; maxDev: number; t: number } | null;
}

/** Réglages ECDIS : contour de sécurité, anticipation, outils et couches. */
export interface EcdisSettings {
  /** Contour de sécurité (m, un contour disponible : voir sim/securite.ts) et anticipation de l'alarme anti-échouement (min). */
  safety: number; look: number;
  /** Contours peu profond et profond (m) des quatre teintes, profondeur de sécurité (m, sondes renforcées). */
  shallow: number; deep: number; safetyDepth: number;
  /** Teintes de profondeur : deux (de part et d'autre du contour de sécurité) ou quatre. */
  shades: 2 | 4;
  /** Demi-ouverture du secteur anti-échouement (°). */
  agAngle: number;
  /** Limite d'alarme du sondeur : hauteur d'eau sous quille dynamique minimale (m). */
  ukcLim: number;
  ebl: number | null; vrm: number | null;
  tool: 'INFO' | 'EBL' | 'ROUTE';
  layers: { tss: boolean; depth: boolean; names: boolean; ais: boolean; arpa: boolean; soundings: boolean; sounder: boolean; ag: boolean };
  /** Symboles AIS superposés au radar. */
  aisRadar: boolean;
  /** Prédicteur de position (s) : intégration du modèle du porteur avec les ordres en cours ; 0 = arrêt. */
  pred: number;
  routeIssues: { leg: number; x: number; y: number; depth: number }[];
}

/** Échos de côte : distance d'entrée (r0) et de sortie (r1) par rayon de 0,5°, instant du dernier éclairement. */
/** Rayons de côte : t = instant du dernier passage du faisceau ayant donné un écho, tp = celui du passage précédent. */
export interface CoastRadar { ox: number; oy: number; r0: Float32Array; r1: Float32Array; t: Float32Array; tp: Float32Array; band: Float32Array }

export interface ReportItem { tid?: number; label: string; name: string; L: number; role: string; msgs: Msg[]; other: string }

/** Enregistrement de l'exercice pour le débrief (voir sim/debrief.ts). */
export interface RecShip { id: number; x: number; y: number; hdg: number; stw: number; vx: number; vy: number; type: TargetType }
export interface RecOwn { x: number; y: number; hdg: number; stw: number; vx: number; vy: number; rud: number; tele: number }
export interface RecFrame { t: number; o: RecOwn; s: RecShip[] }
export type EvKind = 'helm' | 'engine' | 'alert' | 'log' | 'key';
export interface RecEvent { t: number; kind: EvKind; text: string; lvl: MsgLevel; tid?: number }
export interface Recording {
  frames: RecFrame[]; ev: RecEvent[];
  ships: Record<number, { vname: string; name: string; L: number }>;
  // état de l'enregistreur
  acc: number; cmd: number; cmdT: number; cmdLast: number; tele: number; rud: number; rudT: number; rudLast: number;
  seenAlerts: Set<string>; lastLog: unknown;
}

export interface Report { score: number; grade: string; scen: string; duration: number; global: Msg[]; items: ReportItem[]; collided: boolean; grounded?: boolean }

export interface RadarSettings {
  range: number; orient: 'HU' | 'NU' | 'CU'; cuRef: number;
  /** Mouvement relatif ou vrai (MSC.192(79) 5.20). */
  motion: 'RM' | 'TM';
  /** Centre d'affichage en mouvement vrai (position géographique, NM). */
  tmC: { x: number; y: number };
  /** Décentrage en mouvement relatif : vecteur porteur → centre (NM). */
  offMode: 'OFF' | 'FWD' | 'CUR'; off: { x: number; y: number };
  vec: 'REL' | 'TRUE'; vecMin: number; stab: 'GND' | 'SEA';
  trail: 'OFF' | 'REL' | 'TRUE'; trailMin: number;
  /** Positions passées des cibles suivies : intervalle (min), 0 = masquées. */
  pastMin: number;
  /** Réglages vidéo (0-100), anti-clutter mer et pluie automatiques, accord (TUNE) automatique ou manuel, bande. */
  gain: number; sea: number; seaAuto: boolean; rain: number; rainAuto: boolean; tune: number; tuneAuto: boolean; band: 'X' | 'S';
  /** Deux EBL et deux VRM (MSC.192(79) 5.12, 5.15), relèvements vrais. */
  ebl: [number | null, number | null]; vrm: [number | null, number | null]; eblRef: 'T' | 'R';
  /** Quatre lignes parallèles indexées : relèvement de la ligne (°) et distance latérale signée (NM). */
  pi: ({ b: number; d: number } | null)[];
  /** Outil affecté au clic sur le scope. */
  tool: 'EV1' | 'EV2' | 'PI' | 'NONE';
  cpaLim: number; tcpaLim: number;
  /** Anneaux de distance affichés (défaut : oui) ; ligne de foi masquée tant que la touche HL est maintenue. */
  rings?: boolean; hlOff?: boolean;
  /** Type de sillages retenu quand ils sont affichés : RM(R) = relatifs, RM(T) = vrais. */
  trailKind?: 'REL' | 'TRUE';
  /** Zone d'acquisition automatique : rayon (NM), 0 = désactivée. */
  zone: number;
  trial: boolean; trialHdg: number; trialSpd: number; trialDelay: number; trialT0: number;
  palette: 'DAY' | 'NIGHT';
}

export type AlertCat = 'alarm' | 'warning' | 'caution';
/** Alerte de passerelle (logique inspirée de la gestion des alertes de passerelle, MSC.302(87)). */
export interface Alert { id: string; cat: AlertCat; text: string; t0: number; active: boolean; acked: boolean; event: boolean }

/** Fréquence des avaries aléatoires des cibles. */
export type Faults = 'off' | 'rare' | 'freq';
/** tide : courant de marée de l'atlas de la carte, heure par rapport à la BM (ou PM) du port de référence au début de l'exercice et coefficient. */
export interface Env { windFrom: number; windKn: number; curSet: number; curKn: number; vis: Visibility; night: boolean; comp: Compliance; rain: boolean; faults: Faults; tide?: { hour: number; coef: number } | null }
/**
 * Grain (cellule de pluie) : centre et rayon (NM), intensité k de 0 à 1 (≈ 0,3 averse, 0,6 forte averse, ≥ 0,85 gros grain
 * de 30 à 50 mm/h). follow : identifiant d'une cible que le grain accompagne (simplification d'exercice).
 */
export interface RainCell { x: number; y: number; r: number; k?: number; follow?: number }
/** Route prévue : points tournants (NM), segment actif, demi-largeur du couloir (NM) et statistiques d'écart. */
export interface Route { wps: { x: number; y: number }[]; leg: number; xteLim: number; show: boolean; maxXte: number; tOver: number }

export interface ClutterPt { b: number; r: number; s: number; t: number }
export interface HistPt { t: number; ox: number; oy: number; p: Record<number, [number, number]> }
export interface LogEntry { t: number; txt: string; cls: string }

export interface State {
  t: number; ts: number; paused: boolean; started: boolean; over: boolean;
  own: OwnShip; targets: Target[]; tracks: Track[]; clutter: ClutterPt[]; hist: HistPt[];
  enc: Record<number, Encounter>; log: LogEntry[]; sweep: number; sel: number | null; trackSeq: number; nextTid: number;
  aiAcc: number; encAcc: number; histAcc: number; spdPoor: [number, number]; shipKey: string; scen: string;
  collided: number | null; report: Report | null; env: Env; radar: RadarSettings;
  alerts: Alert[]; rainCells: RainCell[]; silencedUntil: number;
  route: Route | null;
  /** Carte courante (« open » = large sans terre, « pdc » = Pas-de-Calais, « gib » = Gibraltar). */
  chart: string;
  coast: CoastRadar | null;
  /** Dernier éclairement radar des bouées et bateaux-feux (par identifiant). */
  /** Échos des bouées : instant du dernier passage du faisceau (t) et du précédent (tp). */
  markEcho: Record<string, { t: number; tp: number }>;
  /** Trace du porteur (toutes les 10 s) pour l'ECDIS. */
  ownTrack: { t: number; x: number; y: number }[];
  tss: TssWatch;
  ecdis: EcdisSettings;
  grounded: boolean;
  /** Partie du navire qui a heurté un ouvrage ou la berge (manœuvres de port), sinon null. */
  contact?: 'étrave' | 'poupe' | null;
  /** Alertes de condition de navigation (ECDIS, DST) recalculées chaque seconde. */
  navAlerts: { id: string; cat: AlertCat; text: string }[];
  rec: Recording | null;
  /** Signaux sonores (R34, R35) : file des signaux émis, réglage du signal de brume automatique du porteur, suivi R35. */
  snd: SoundState;
  /** Sondeur et secteur anti-échouement (sim/securite.ts). */
  sondeur: Sounder;
}

/** Point du secteur anti-échouement où la profondeur passe sous le contour de sécurité. */
export interface AgHit { x: number; y: number; dist: number; depth: number; land: boolean }
/** Sondeur : historique des fonds sous le navire, dernière mesure, UKC minimal de l'exercice. */
export interface Sounder {
  hist: { t: number; d: number; sq: number }[];
  acc: number;
  depth: number; squat: number; ukc: number; minUkc: number;
  agHit: AgHit | null;
}
export function newSounder(): Sounder {
  return { hist: [], acc: 1e9, depth: 2000, squat: 0, ukc: Infinity, minUkc: Infinity, agHit: null };
}

/** Signal sonore : P = son prolongé (≈ 5 s), C = son bref (≈ 1 s), B = cloche (5 s), G = gong (5 s). */
export interface SoundSig {
  id: number; src: number; t: number; pat: string;
  /** fog : signal de brume (R35) ; man : signal de manœuvre (R34a ou c) ; doubt : signal de doute (R34d). */
  kind: 'fog' | 'man' | 'doubt';
  /** Position de la source (NM) à l'émission ; longueur du navire (fréquence et portée, annexe III). */
  x: number; y: number; L: number;
}
export interface SoundState {
  seq: number; list: SoundSig[];
  /** Signal de brume automatique du porteur (R35a ou b). */
  fogAuto: boolean;
  /** Dernier signal de brume du porteur, temps cumulé en visibilité réduite sans signal à jour (s). */
  lastFog: number; missed: number;
  /** Dernier signal de brume et dernier signal de manœuvre de chaque cible. */
  tFog: Record<number, number>; tMan: Record<number, number>; cmd: Record<number, number>;
  /** Signaux émis par le porteur pendant l'exercice (évaluation R34). */
  own: { t: number; pat: string }[];
}
export function newSoundState(): SoundState {
  return { seq: 1, list: [], fogAuto: false, lastFog: -1e9, missed: 0, tFog: {}, tMan: {}, cmd: {}, own: [] };
}

export function newTssWatch(): TssWatch {
  return { kind: 'none', t: 0, inLane: 0, wrong: 0, oblique: 0, sep: 0, itz: 0, prec: 0, fw: 0, fwWrong: 0, crossings: [], cur: null };
}

function defaultOwn(): OwnShip {
  const ship = SHIPS[DEFAULT_SHIP];
  return { x: 0, y: 0, hdg: 0, cmdHdg: 0, stw: 0, rot: 0, rud: 0, tele: 2, ap: true, manRud: 0, rudLim: 20, ship, type: 'power', L: ship.L, vx: 0, vy: 0, u: 0, v: 0, r: 0, n: 0, revUntil: 0 };
}

export const S: State = {
  t: 0, ts: 1, paused: true, started: false, over: false,
  own: defaultOwn(), targets: [], tracks: [], clutter: [], hist: [], enc: {}, log: [], sweep: 0, sel: null, trackSeq: 1, nextTid: 1,
  aiAcc: 0, encAcc: 0, histAcc: 0, spdPoor: [0, 0], shipKey: DEFAULT_SHIP, scen: 'r15', collided: null, report: null,
  env: { windFrom: 240, windKn: 18, curSet: 90, curKn: 1.2, vis: 'good', night: true, comp: 'real', rain: false, faults: 'rare' },
  radar: {
    range: 6, orient: 'NU', cuRef: 0, motion: 'RM', tmC: { x: 0, y: 0 }, offMode: 'OFF', off: { x: 0, y: 0 },
    vec: 'TRUE', vecMin: 6, stab: 'SEA', trail: 'REL', trailMin: 6, pastMin: 1,
    gain: 60, sea: 35, seaAuto: true, rain: 0, rainAuto: true, tune: 50, tuneAuto: true, band: 'X',
    ebl: [null, null], vrm: [null, null], eblRef: 'T', pi: [null, null, null, null], tool: 'EV1',
    cpaLim: 1, tcpaLim: 12, zone: 0, trial: false, trialHdg: 0, trialSpd: 0, trialDelay: 0, trialT0: 0, palette: 'NIGHT',
  },
  alerts: [], rainCells: [], silencedUntil: 0, route: null,
  chart: 'open', coast: null, markEcho: {}, ownTrack: [], tss: newTssWatch(), grounded: false, navAlerts: [], rec: null, snd: newSoundState(), sondeur: newSounder(),
  ecdis: {
    safety: 30, look: 6, shallow: 10, deep: 50, safetyDepth: 30, shades: 4, agAngle: 5, ukcLim: 2,
    ebl: null, vrm: null, tool: 'INFO',
    layers: { tss: true, depth: true, names: true, ais: true, arpa: true, soundings: true, sounder: true, ag: true }, aisRadar: true, routeIssues: [], pred: 120,
  },
};

/** Journal de passerelle (le plus récent en tête). */
export function logE(txt: string, cls = ''): void {
  S.log.unshift({ t: S.t, txt, cls });
  if (S.log.length > 200) S.log.pop();
}
