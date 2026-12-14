/**
 * Surveillance de navigation, sans DOM (appelée toutes les secondes) :
 *  - alarmes ECDIS (inspirées de MSC.232(82)) : secteur anti-échouement sur la route fond (anticipation et ouverture
 *    réglables, sim/securite.ts), profondeur sous le porteur inférieure au contour de sécurité ;
 *  - sondeur : hauteur d'eau sous quille dynamique (squat estimé) inférieure à la limite choisie ;
 *  - échouement quand la profondeur devient inférieure au tirant d'eau (fin de l'exercice) ;
 *  - suivi de la règle 10 (DST) : voie et sens de circulation, traversées, zone de séparation, zone côtière ;
 *  - suivi de la règle 9 (chenal étroit) : côté tribord du chenal ;
 *  - contact de l'étrave ou de la poupe avec un quai, une digue ou la berge (manœuvres de port).
 */
import { S, logE, ownDraft, type AlertCat } from '../core/state';
import { adiff, brgOf, fMin } from '../core/util';
import { CHART, depthAt, fairwayAt, isLane, laneOf, projOnPolyline, tssAt } from './chart';
import { raiseEvent } from './alerts';
import { agCheck, sounderStep } from './securite';

const KIND_TXT: Record<string, string> = {
  sep: 'zone de séparation', itz: 'zone de navigation côtière', prec: 'zone de prudence', none: 'hors DST',
};
/** Libellé d'un élément du DST (« voie descendante (SW) », « voie ouest (vers l'Atlantique) »…). */
const kindTxt = (k: string): string => (isLane(k) ? laneTxt(k.slice(4)) : KIND_TXT[k] ?? k);
const laneTxt = (id: string): string => { const n = laneOf(id)?.name; return n ? n[0].toLowerCase() + n.slice(1) : `voie ${id}`; };

/** Direction de la voie la plus proche (pour juger une traversée de zone de séparation). */
function nearestLaneDir(x: number, y: number): number | null {
  let best: number | null = null, bd = Infinity;
  for (const l of CHART.lanes) {
    const p = projOnPolyline(l.axis, x, y);
    if (Math.abs(p.d) < bd) { bd = Math.abs(p.d); best = p.brg; }
  }
  return best;
}

/** Écart (°) entre le cap et la perpendiculaire à la direction de la voie. */
export const perpDev = (hdg: number, laneDir: number): number => Math.abs(90 - Math.abs(adiff(hdg, laneDir)));

export function navStep(dt: number): void {
  const o = S.own, cond: { id: string; cat: AlertCat; text: string }[] = [];
  S.navAlerts = cond;
  sounderStep(dt);
  S.sondeur.agHit = null;
  if (!CHART.grid) return;

  // ---- profondeur, contour de sécurité, échouement
  const draft = ownDraft(o), dHere = depthAt(o.x, o.y), sc = S.ecdis.safety;
  if (dHere < draft) {
    S.grounded = true;
    logE(`ÉCHOUEMENT par ${Math.max(0, dHere).toFixed(1)} m de fond (tirant d'eau ${draft.toFixed(1)} m)`, 'bad');
    return;
  }
  // étrave et poupe : heurt d'un quai, d'une digue ou de la berge
  for (const k of [0.48, -0.48]) {
    const a = (o.hdg * Math.PI) / 180, px = o.x + Math.sin(a) * (k * o.L) / 1852, py = o.y + Math.cos(a) * (k * o.L) / 1852;
    if (depthAt(px, py) < 0) {
      S.grounded = true; S.contact = k > 0 ? 'étrave' : 'poupe';
      logE(`HEURT : ${S.contact} contre un quai, une digue ou la berge`, 'bad');
      return;
    }
  }
  if (dHere < sc) cond.push({ id: 'ecdis-depth', cat: 'alarm', text: `ECDIS : fonds de ${dHere.toFixed(0)} m, inférieurs au contour de sécurité (${sc} m)` });
  else {
    // secteur anti-échouement : contour de sécurité, terre, épaves et obstructions dans l'anticipation choisie
    const hit = agCheck(), sog = Math.hypot(o.vx, o.vy);
    S.sondeur.agHit = hit;
    if (hit) {
      const what = hit.land ? 'terre ou ouvrage' : hit.depth < draft ? `fonds de ${Math.max(0, hit.depth).toFixed(1)} m (tirant d'eau ${draft.toFixed(1)} m)` : `contour de sécurité (${sc} m)`;
      const when = sog > 0.5 ? `dans ${fMin((hit.dist / sog) * 3600)}` : `à ${hit.dist.toFixed(2)} NM`;
      cond.push({ id: 'ecdis-sc', cat: 'alarm', text: `ECDIS anti-échouement : ${what} ${when} sur la route fond` });
    }
  }
  // sondeur : hauteur d'eau sous quille dynamique (squat estimé)
  const sd = S.sondeur;
  if (sd.depth < 200 && sd.ukc < S.ecdis.ukcLim)
    cond.push({ id: 'ukc', cat: sd.ukc < 0.5 * S.ecdis.ukcLim ? 'alarm' : 'warning', text: `Sondeur : ${sd.ukc.toFixed(1)} m sous la quille (squat estimé ${sd.squat.toFixed(1)} m), limite ${S.ecdis.ukcLim} m` });

  // ---- règle 9 : chenal étroit, se tenir du côté tribord (moitié droite dans le sens de la marche)
  const fwy = fairwayAt(o.x, o.y), sog9 = Math.hypot(o.vx, o.vy);
  if (fwy && sog9 > 2) {
    const pr = projOnPolyline(fwy.axis, o.x, o.y), inbound = Math.abs(adiff(brgOf(o.vx, o.vy), pr.brg)) < 90;
    const right = inbound ? pr.d : -pr.d; // > 0 : à droite de l'axe dans le sens de la marche
    S.tss.fw += dt;
    if (right < -fwy.width * 0.1) {
      S.tss.fwWrong += dt;
      cond.push({ id: 'fw-side', cat: 'caution', text: `${fwy.name} : vous êtes sur la moitié bâbord du chenal (R9a, se tenir près de la limite tribord)` });
    }
  }

  // ---- règle 10
  if (!CHART.lanes.length) return;
  const w = S.tss, info = tssAt(o.x, o.y);
  w.t += dt;
  if (info.kind !== w.kind) {
    if (w.cur && w.kind !== 'sep') { if (w.cur.t > 60) w.crossings.push(w.cur); w.cur = null; }
    if (info.kind !== 'none') logE(`Entrée : ${kindTxt(info.kind)}`);
    else if (w.kind !== 'none') logE('Sortie du DST');
    if (isLane(info.kind) && !isLane(w.kind)) raiseEvent(`tss-${info.kind}-${Math.round(S.t)}`, 'caution', `ECDIS : entrée dans le DST, ${kindTxt(info.kind)}`);
    if (info.kind === 'prec') raiseEvent(`tss-prec-${Math.round(S.t)}`, 'caution', `ECDIS : entrée dans la ${info.name.toLowerCase()}, naviguer avec une prudence particulière`);
    w.kind = info.kind;
  }
  if (isLane(info.kind) && info.dir !== null) {
    const dev = Math.abs(adiff(o.hdg, info.dir)), name = info.kind.slice(4);
    // ≤ 25° : suit la voie ; 25-45° : route oblique (une manœuvre d'évitement reste admise) ;
    // 45-135° : traversée, jugée sur l'écart à la perpendiculaire ; ≥ 155° : contresens.
    if (dev <= 25) w.inLane += dt;
    else if (dev >= 155) {
      w.wrong += dt;
      cond.push({ id: 'tss-wrong', cat: 'warning', text: `DST : cap opposé au sens de circulation de la ${kindTxt(info.kind)} (R10b)` });
    } else if (dev >= 45 && dev <= 135) {
      const pd = perpDev(o.hdg, info.dir);
      if (!w.cur || w.cur.lane !== name) w.cur = { lane: name, maxDev: 0, t: 0 };
      w.cur.maxDev = Math.max(w.cur.maxDev, pd); w.cur.t += dt;
    } else w.oblique += dt;
  } else if (info.kind === 'sep') {
    const ld = nearestLaneDir(o.x, o.y), dev = ld === null ? 0 : Math.abs(adiff(o.hdg, ld));
    if (!(dev >= 60 && dev <= 120)) {
      w.sep += dt;
      cond.push({ id: 'tss-sep', cat: 'caution', text: 'DST : navigation dans une zone de séparation (R10e)' });
    }
  } else if (info.kind === 'prec') {
    w.prec += dt;
  } else if (info.kind === 'itz') {
    w.itz += dt;
    cond.push({ id: 'tss-itz', cat: 'caution', text: 'DST : zone de navigation côtière (R10d)' });
  }
}

/** Messages de bilan relatifs à la règle 10 et pénalité associée. */
export function tssReport(): { pen: number; m: [ 'ok' | 'warn' | 'bad' | 'info', string][] } {
  const w = S.tss, m: ['ok' | 'warn' | 'bad' | 'info', string][] = [];
  let pen = 0;
  // règle 9
  if (w.fw > 60) {
    if (w.fwWrong > 60) { pen += w.fwWrong > 0.4 * w.fw ? 15 : 8; m.push(['warn', `Moitié bâbord du chenal suivie pendant ${fMin(w.fwWrong)} sur ${fMin(w.fw)} : R9a demande de se tenir aussi près que possible de la limite extérieure du chenal sur tribord.`]); }
    else m.push(['ok', `Chenal parcouru en se tenant sur tribord pendant ${fMin(w.fw)} : R9a.`]);
  }
  if (!CHART.lanes.length || w.t < 1) return { pen, m };
  const cr = [...w.crossings, ...(w.cur ? [w.cur] : [])];
  if (w.inLane > 60) m.push(['ok', `Voie suivie dans la direction générale du trafic pendant ${fMin(w.inLane)} : R10(b)(i).`]);
  if (w.wrong > 30) { pen += 30; m.push(['bad', `Navigation à contresens dans une voie pendant ${fMin(w.wrong)} : contraire à R10(b)(i).`]); }
  if (w.oblique > 300) { pen += 5; m.push(['warn', `Route oblique dans une voie pendant ${fMin(w.oblique)} : suivre la direction générale du trafic (R10(b)(i)), ou traverser à angle droit (R10(c)).`]); }
  for (const c of cr.filter((x) => x.t > 60)) {
    const v = `Traversée de la ${laneTxt(c.lane)} : cap à ${Math.round(c.maxDev)}° au plus de la perpendiculaire`;
    if (c.maxDev <= 15) m.push(['ok', `${v}, conforme à R10(c).`]);
    else if (c.maxDev <= 30) { pen += 5; m.push(['warn', `${v} : R10(c) demande un cap aussi proche que possible de la perpendiculaire.`]); }
    else { pen += 10; m.push(['bad', `${v} : traversée trop oblique, contraire à R10(c).`]); }
  }
  if (w.sep > 30) { pen += 10; m.push(['warn', `Présence dans une zone de séparation pendant ${fMin(w.sep)} sans la traverser : R10(e).`]); }
  if (w.prec > 60) m.push(['info', `Zone de prudence traversée pendant ${fMin(w.prec)} : naviguer avec une prudence particulière, en suivant le sens de circulation recommandé s'il existe (R10 et mesures d'organisation du trafic de l'OMI).`]);
  if (w.itz > 60) { pen += 5; m.push(['warn', `Zone de navigation côtière utilisée pendant ${fMin(w.itz)} : R10(d), un navire de cette taille doit utiliser la voie adjacente.`]); }
  return { pen, m };
}
