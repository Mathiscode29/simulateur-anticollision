/**
 * Prédicteur de position du porteur (« predictor » des ECDIS et des aides à l'accostage).
 *
 * On intègre le même modèle que la simulation (MMG 3 DDL ou Nomoto, appareil à gouverner, machine, propulseur d'étrave,
 * vent et courant du moment) sur une copie de l'état du porteur, en gardant les ordres en cours : angle de barre
 * ordonné ou pilote automatique, transmetteur, propulseur. La trajectoire obtenue est donc celle que suivrait le
 * navire si personne ne touchait aux commandes. Pas de DOM : utilisable en test.
 */
import { S, type OwnShip } from '../core/state';
import { stepShip } from './physics';

export interface PredPose { t: number; x: number; y: number; hdg: number; stw: number }

/** Pas d'intégration du prédicteur (s). */
export const PRED_DT = 0.5;

/**
 * Trajectoire prédite sur `horizon` secondes, une pose toutes les `every` secondes (la première à t = 0).
 * Le porteur réel n'est pas modifié.
 */
export function predict(horizon: number, every = 5, own: OwnShip = S.own): PredPose[] {
  const c: OwnShip = { ...own };
  const out: PredPose[] = [{ t: 0, x: c.x, y: c.y, hdg: c.hdg, stw: c.stw }];
  const n = Math.round(horizon / PRED_DT), k = Math.max(1, Math.round(every / PRED_DT));
  for (let i = 1; i <= n; i++) {
    stepShip(c, PRED_DT, S.t + i * PRED_DT);
    if (i % k === 0 || i === n) out.push({ t: i * PRED_DT, x: c.x, y: c.y, hdg: c.hdg, stw: c.stw });
  }
  return out;
}

let cache: { key: string; poses: PredPose[] } | null = null;
/** Prédiction mise en cache : recalculée seulement si le temps simulé, les ordres ou l'horizon ont changé. */
export function predicted(horizon = S.ecdis.pred): PredPose[] {
  const o = S.own;
  const key = `${S.t}|${horizon}|${o.tele}|${o.ap ? o.cmdHdg : 'm' + o.manRud}|${o.rudLim}|${o.thr ?? 0}|${o.x}|${o.y}`;
  if (!cache || cache.key !== key) cache = { key, poses: horizon > 0 ? predict(horizon) : [] };
  return cache.poses;
}

/**
 * Trajectoire du porteur pour la manœuvre d'essai (trial, MSC.192(79) 5.31), avec le délai de réponse du navire :
 * les ordres en cours sont gardés jusqu'à la fin du décompte, puis le pilote automatique vient au cap d'essai
 * (limite de barre du moment) et la machine au régime de la vitesse d'essai. Le navire met alors un certain temps
 * à prendre le nouveau cap et la nouvelle vitesse : giration, perte d'erre, inertie, selon son modèle.
 * `done` : instant (s après maintenant) où la manœuvre est achevée (cap à 1° près, giration arrêtée, vitesse à 0,5 kn près
 * ou stabilisée), au plus `TRIAL_HORIZON` s après le décompte. Au-delà, le navire est supposé garder sa vitesse finale.
 */
export interface TrialPath {
  /** positions (NM, repère local) toutes les TRIAL_EVERY s, à partir de maintenant */
  poses: { t: number; x: number; y: number }[];
  /** fin de la manœuvre (s après maintenant) */
  done: number;
  /** vitesse fond finale (kn) */
  vx: number; vy: number;
  /** temps de réponse : durée entre l'exécution de l'ordre et la fin de la manœuvre (s) */
  resp: number;
}

export const TRIAL_HORIZON = 20 * 60;
export const TRIAL_EVERY = 5;

export function trialPath(delay: number, hdg: number, spd: number, own: OwnShip = S.own): TrialPath {
  const c: OwnShip = { ...own };
  const poses: TrialPath['poses'] = [{ t: 0, x: c.x, y: c.y }];
  const k = Math.round(TRIAL_EVERY / PRED_DT), nMax = Math.round((delay + TRIAL_HORIZON) / PRED_DT);
  let done = NaN, ordered = false, lastStw = c.stw, steadyFor = 0;
  for (let i = 1; i <= nMax; i++) {
    const t = i * PRED_DT;
    if (!ordered && t > delay) {
      ordered = true;
      c.ap = true; c.cmdHdg = hdg; c.teleF = Math.max(0, spd) / c.ship.max;
    }
    stepShip(c, PRED_DT, S.t + t);
    if (i % k === 0) poses.push({ t, x: c.x, y: c.y });
    if (ordered) {
      // vitesse stabilisée : variation < 0,05 kn par minute pendant 30 s
      steadyFor = Math.abs(c.stw - lastStw) < (0.05 / 60) * PRED_DT ? steadyFor + PRED_DT : 0;
      lastStw = c.stw;
      const hdgOk = Math.abs(((hdg - c.hdg + 540) % 360) - 180) < 1 && Math.abs(c.rot) < 0.05;
      const spdOk = Math.abs(c.stw - spd) < 0.5 || steadyFor >= 30;
      if (hdgOk && spdOk) {
        done = t;
        if (i % k !== 0) poses.push({ t, x: c.x, y: c.y });
        break;
      }
    }
  }
  if (isNaN(done)) { done = nMax * PRED_DT; if (poses[poses.length - 1].t < done) poses.push({ t: done, x: c.x, y: c.y }); }
  return { poses, done, vx: c.vx, vy: c.vy, resp: Math.max(0, done - delay) };
}

let trialCache: { key: string; path: TrialPath } | null = null;
/** Trajectoire d'essai mise en cache : recalculée toutes les 2 s de temps simulé ou au changement des réglages d'essai. */
export function trialPathCached(): TrialPath {
  const o = S.own, R = S.radar, rem = Math.max(0, R.trialDelay * 60 - (S.t - R.trialT0));
  const key = `${Math.floor(S.t / 2)}|${R.trialHdg}|${R.trialSpd}|${R.trialDelay}|${R.trialT0}|${o.tele}|${o.ap ? o.cmdHdg : 'm' + o.manRud}|${o.rudLim}|${o.ship.short}`;
  if (!trialCache || trialCache.key !== key) trialCache = { key, path: trialPath(rem, R.trialHdg, R.trialSpd) };
  return trialCache.path;
}
