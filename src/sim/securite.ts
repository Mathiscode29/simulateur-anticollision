/**
 * Paramètres de sécurité de l'ECDIS, sans DOM : teintes de profondeur (« four shades »), contour et profondeur de sécurité,
 * secteur anti-échouement (look-ahead) et sondeur (hauteur d'eau sous quille, squat estimé).
 *
 * Repères : MSC.232(82) (contour de sécurité choisi par l'officier ; s'il n'existe pas dans la carte, le contour
 * immédiatement plus profond est utilisé ; alarme quand le navire va franchir le contour de sécurité dans un délai
 * choisi) ; présentation des fonds inspirée de S-52 (deux teintes de part et d'autre du contour de sécurité, ou
 * quatre teintes avec les contours peu profond et profond ; sondes plus faibles que la profondeur de sécurité
 * renforcées). Squat : formule empirique de Barrass (Cb·V²/100 en eau libre, Cb·V²/50 en chenal), une estimation
 * d'entraînement, pas une valeur mesurée. La détection de l'échouement (nav.ts) reste fondée sur le tirant d'eau
 * statique.
 */
import { S, ownDraft, type EcdisSettings, type OwnShip } from '../core/state';
export type { AgHit, Sounder } from '../core/state';
import type { AgHit } from '../core/state';
import { brgOf } from '../core/util';
import { CHART, depthAt, fairwayAt, type XY } from './chart';

/** Isobathes disponibles dans les cartes (m), sur le modèle des contours usuels des ENC. */
export const CONTOURS = [2, 5, 10, 15, 20, 30, 50, 100, 200];

/** Contour disponible immédiatement plus profond que la valeur demandée (MSC.232(82)). */
export function nextContour(v: number): number {
  return CONTOURS.find((c) => c >= v - 1e-9) ?? CONTOURS[CONTOURS.length - 1];
}

/** Teinte d'une profondeur : terre, estran, très petits fonds, petits fonds, fonds moyens, grands fonds. */
export type Shade = 'land' | 'it' | 'vs' | 'ms' | 'md' | 'dw';

/**
 * Classement d'une profondeur selon les paramètres de sécurité.
 * Quatre teintes : < peu profond (vs), < sécurité (ms), < profond (md), au-delà (dw).
 * Deux teintes : < sécurité (vs), au-delà (dw). L'estran (fonds découvrants) et la terre restent distincts.
 */
export function shadeOf(d: number, E: Pick<EcdisSettings, 'safety' | 'shallow' | 'deep' | 'shades'>): Shade {
  if (d <= -5) return 'land';
  if (d < 0) return 'it';
  const sc = E.safety;
  if (E.shades === 2) return d < sc ? 'vs' : 'dw';
  const sh = Math.min(E.shallow, sc), dp = Math.max(E.deep, sc);
  return d < sh ? 'vs' : d < sc ? 'ms' : d < dp ? 'md' : 'dw';
}

/** Coefficient de bloc du porteur (déplacement / L·B·T). */
export function blockCoef(o: OwnShip = S.own): number {
  const m = (o.ship.mmg ?? o.ship.nomoto)!, cb = m.displ / (m.L * m.B * m.d);
  return Math.min(0.9, Math.max(0.5, cb));
}

/** Squat estimé (m) par la formule de Barrass, vitesse surface en nœuds ; doublé en chenal (blocage). */
export function squatOf(stwKn: number, confined: boolean, o: OwnShip = S.own): number {
  const v = Math.max(0, stwKn);
  return (blockCoef(o) * v * v) / (confined ? 50 : 100);
}

/** Hauteur d'eau sous quille au point : fonds, squat, UKC dynamique (fonds − tirant d'eau − squat). */
export function ukcAt(o: OwnShip = S.own): { depth: number; draft: number; squat: number; ukc: number; confined: boolean } {
  const depth = depthAt(o.x, o.y), draft = ownDraft(o), confined = !!fairwayAt(o.x, o.y);
  const squat = squatOf(o.stw, confined, o);
  return { depth, draft, squat, ukc: depth - draft - squat, confined };
}

/** Profondeur de sécurité conseillée : tirant d'eau + squat à la vitesse donnée + marge sous quille (arrondie au mètre). */
export function suggestedSafetyDepth(stwKn: number, ukcMargin: number, o: OwnShip = S.own): number {
  return Math.ceil(ownDraft(o) + squatOf(stwKn, true, o) + ukcMargin);
}

// ---------------------------------------------------------------- secteur anti-échouement

export interface AgSector {
  /** Axe (route fond, ou cap à très faible vitesse), longueur (NM), demi-largeur à l'origine et à l'extrémité (NM). */
  axis: number; len: number; w0: number; w1: number;
  /** Polygone du secteur (plan local, NM) pour l'affichage. */
  poly: XY[];
}

/** Secteur de veille devant le navire : longueur = distance parcourue en `look` minutes (au moins 2 longueurs), ouverture ± agAngle. */
export function agSector(o: OwnShip = S.own, E: EcdisSettings = S.ecdis): AgSector {
  const sog = Math.hypot(o.vx, o.vy), axis = sog > 0.5 ? brgOf(o.vx, o.vy) : o.hdg;
  const len = Math.max((sog * E.look) / 60, (2 * o.L) / 1852);
  const w0 = Math.max(o.ship.B / 1852, 0.02), w1 = w0 + len * Math.tan((E.agAngle * Math.PI) / 180);
  const u = { x: Math.sin((axis * Math.PI) / 180), y: Math.cos((axis * Math.PI) / 180) }, n = { x: u.y, y: -u.x };
  const at = (s: number, l: number): XY => ({ x: o.x + u.x * s + n.x * l, y: o.y + u.y * s + n.y * l });
  return { axis, len, w0, w1, poly: [at(0, -w0), at(len, -w1), at(len, w1), at(0, w0)] };
}

/**
 * Premier point du secteur (en partant du navire) où la profondeur est inférieure au contour de sécurité :
 * pas de 0,05 NM le long de l'axe, 5 points en travers (bords, quarts, axe). Les épaves et obstructions
 * sont prises en compte par depthAt.
 */
export function agCheck(o: OwnShip = S.own, E: EcdisSettings = S.ecdis): AgHit | null {
  if (!CHART.grid) return null;
  const sec = agSector(o, E), u = { x: Math.sin((sec.axis * Math.PI) / 180), y: Math.cos((sec.axis * Math.PI) / 180) }, n = { x: u.y, y: -u.x };
  const step = Math.min(0.05, sec.len / 8);
  for (let s = step; s <= sec.len + 1e-9; s += step) {
    const w = sec.w0 + ((sec.w1 - sec.w0) * s) / sec.len;
    for (const f of [0, -0.5, 0.5, -1, 1]) {
      const x = o.x + u.x * s + n.x * w * f, y = o.y + u.y * s + n.y * w * f, d = depthAt(x, y);
      if (d < E.safety) return { x, y, dist: s, depth: d, land: d <= -5 };
    }
  }
  return null;
}

// ---------------------------------------------------------------- sondeur

/** Cadence d'enregistrement du sondeur (s) et durée affichée (s). */
export const SOUNDER_DT = 5, SOUNDER_SPAN = 900; // 15 min affichées au moins (MSC.74(69) annexe 4, 5.1.3)

/** Mise à jour du sondeur (appelée par navStep). */
export function sounderStep(dt: number): void {
  const sd = S.sondeur, m = ukcAt();
  sd.depth = m.depth; sd.squat = m.squat; sd.ukc = m.ukc;
  if (m.depth < 200) sd.minUkc = Math.min(sd.minUkc, m.ukc);
  sd.acc += dt;
  if (sd.acc >= SOUNDER_DT || !sd.hist.length) {
    sd.acc = 0;
    sd.hist.push({ t: S.t, d: m.depth, sq: m.squat });
    while (sd.hist.length && sd.hist[0].t < S.t - SOUNDER_SPAN) sd.hist.shift();
  }
}

/**
 * Remet les paramètres de sécurité en cohérence après un changement du contour de sécurité ou du tirant d'eau :
 * contour peu profond < contour de sécurité < contour profond, profondeur de sécurité = tirant d'eau + limite UKC.
 */
export function fitSafetyParams(E: EcdisSettings, draft: number): void {
  E.safety = nextContour(E.safety);
  if (E.shallow >= E.safety) E.shallow = [...CONTOURS].reverse().find((c) => c < E.safety) ?? 0;
  if (E.deep <= E.safety) E.deep = CONTOURS.find((c) => c > E.safety) ?? E.safety;
  E.safetyDepth = Math.ceil(draft + E.ukcLim);
}
