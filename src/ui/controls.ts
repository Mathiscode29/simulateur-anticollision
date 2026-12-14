/** Interface : commandes passerelle, réglages radar et ECDIS, vues, alertes, table des cibles, bilan, clavier et souris. */
import { setIcon } from './theme';
import { S, logE, ownDraft, type Compliance, type Faults, type RadarSettings, type Track, type Visibility } from '../core/state';
import { RANGES, RINGS, SHIPS, TELE } from '../core/data';
import { adiff, brgOf, clamp, fMin, fT, n360, p3, vec } from '../core/util';
import { LEVELS, SCEN, applyScenarioEnv, newScenario } from '../sim/scenarios';
import { legData } from '../sim/route';
import { ACQ_TIME, STABLE_TIME, SWP, acquire, cancelTrack, rainLevel, seaLevel, trialRemaining, tuneLevel } from '../sim/radar';
import { trialPathCached } from '../sim/predict';
import { ackAlert, ackAll, sortedAlerts, TRACK_CAPACITY } from '../sim/alerts';
import { finish } from '../sim/assessment';
import { visual } from '../sim/visual';
import { brgFromOwn, cursor, eblHandle, eblHit, eblText, eblUI, geo, hotAt, radarConsole, resetTM, type HotKey } from './render';
import { centreOnOwn, ecdisConsole, ecur, fromScr, mini, miniCycle, pan, pickAt as ecPickAt, pickedInfo, scrOnLand, setPicked, view as ecView, zoom as ecZoom } from './ecdis';
import { CHART, checkRoute, depthAt, tssAt } from '../sim/chart';
import { look, lookBy } from './outside';
import { beep, ensureAudio, hornCfg } from './audio';
import { ownSignal } from '../sim/sound';
import { RP, currentKey, openDebrief, seek, situationRows, stepKey, togglePlay } from './debrief';
import { fmtT } from '../sim/debrief';
import { fmtLat, fmtLon, toLL } from '../core/geo';
import { aisAssociated } from '../sim/ais';
import { CONTOURS, blockCoef, nextContour, squatOf, suggestedSafetyDepth } from '../sim/securite';
import { engineTxt } from '../sim/physics';

/** Vue affichée : la simulation tourne quelle que soit la vue. */
export type View = 'radar' | 'ecdis' | 'bridge' | 'debrief';
const VIEWS: View[] = ['radar', 'ecdis', 'bridge', 'debrief'];
/** Vues parcourues par la touche V (le débrief s'ouvre depuis le bilan). */
const CYCLE: View[] = ['radar', 'ecdis', 'bridge'];
export let currentView: View = 'radar';
/** Vue Passerelle (V3.9) : vue extérieure en pleine largeur, instruments en haut et pupitre en bas (écran radar, écran ECDIS,
 *  barre, transmetteur d'ordres). Le scope radar est déplacé dans l'écran du pupitre, puis remis dans la console radar. */
function placeRadar(v: View): void {
  const rw = $('radarWrap'), slot = $('dkRadarSlot');
  if (v === 'bridge') { if (rw.parentElement !== slot) slot.appendChild(rw); }
  else if (rw.parentElement === slot) $('rcon').insertBefore(rw, $('rcR'));
}
/** Volet du pupitre ouvert d'un clic (barre ou transmetteur d'ordres), un seul à la fois. */
type DeskPop = 'helm' | 'tele' | '';
let deskPop: DeskPop = '';
function setPop(p: DeskPop): void {
  deskPop = p;
  document.body.classList.remove('pop-helm', 'pop-tele');
  if (p) document.body.classList.add('pop-' + p);
}
function setView(v: View): void {
  if (v === 'debrief' && !RP.d && !(S.over && openDebrief())) { logE('Débrief : terminez d\'abord l\'exercice.', 'warn'); openOv('ovBilan'); return; }
  const was = currentView;
  currentView = v;
  if (v !== was) { closeDrawer(); setPop(''); }
  placeRadar(v);
  document.body.classList.remove(...VIEWS.map((x) => 'view-' + x));
  document.body.classList.add('view-' + v);
  if (v === 'debrief') showTab('debrief');
  else if (was === 'debrief') showTab('conduite');
}


/** Vue Radar sur ordinateur : le panneau de droite devient un volet ouvert par les touches de la console. */
let drawerTab = '';
function openDrawer(tab: string, to?: string): void {
  drawerTab = tab;
  document.body.classList.add('drawer-on');
  showTab(tab);
  if (to) {
    const el = document.getElementById(to);
    if (el instanceof HTMLDetailsElement) el.open = true;
    el?.scrollIntoView({ block: 'start' });
  }
}
function closeDrawer(): void { document.body.classList.remove('drawer-on'); drawerTab = ''; }
const consoleOn = () => currentView === 'radar' && window.matchMedia('(min-width: 1000px)').matches;
/** Vue Passerelle sur ordinateur : pupitre en bas, le panneau général devient un volet. */
const deskOn = () => currentView === 'bridge';
/** Vue ECDIS sur ordinateur : bandeau dédié à droite de la carte (le panneau général devient un volet). */
const ecConsoleOn = () => currentView === 'ecdis' && window.matchMedia('(min-width: 1000px)').matches;
/** Rubrique ouverte du bandeau ECDIS (une seule à la fois, ouverte d'un clic). */
type EcMenu = 'tools' | 'safety' | 'route' | 'chart' | '';
let ecMenu: EcMenu = 'tools';
/** Pas des réglages du bandeau ECDIS : contours de la carte pour les contours, 1 m / 0,5 m pour les profondeurs. */
function ecStep(key: string, d: number): void {
  const k = NUMS[key];
  if (!k || !d) return;
  const v = k.g();
  if (key === 'ecSafetyDepth') k.s(Math.max(0, Math.round(v) + d));
  else if (key === 'ecUkc') k.s(Math.max(0, Math.round(v * 2) / 2 + d * 0.5));
  else {
    const list = key === 'ecShallow' ? [0, ...CONTOURS] : CONTOURS;
    const nv = d > 0 ? list.find((c) => c > v + 1e-9) : [...list].reverse().find((c) => c < v - 1e-9);
    if (nv !== undefined) k.s(nv);
  }
}

/** Fenêtres (exercices, bilan, aide) et volet des réglages. */
let ovOpen: string | null = null;
function openOv(id: string): void {
  closeOv();
  document.getElementById(id)?.classList.add('on');
  ovOpen = id;
  if (id === 'ovExo') { selScen = S.scen; }
}
function closeOv(): void {
  document.querySelectorAll('.ov.on').forEach((e) => e.classList.remove('on'));
  ovOpen = null;
}
function toggleSettings(on = !document.body.classList.contains('set-open')): void { document.body.classList.toggle('set-open', on); }
/** Exercice sélectionné dans la fenêtre Exercices (lancé seulement par « Lancer »). */
let selScen = '';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const $in = (id: string) => document.getElementById(id) as HTMLInputElement;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function showTab(n: string): void {
  document.querySelectorAll<HTMLButtonElement>('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === n));
  document.querySelectorAll('.tab').forEach((s) => s.classList.toggle('on', s.id === 't-' + n));
}

let hdgT: number | undefined, rudT: number | undefined;
const rudTxt = (v: number) => (v === 0 ? 'à zéro' : (v < 0 ? 'bâbord ' : 'tribord ') + Math.abs(v) + '°');
const thrName = (v: number) => (v === 0 ? 'arrêt' : `étrave sur ${v < 0 ? 'bâbord' : 'tribord'} ${Math.round(Math.abs(v) * 100)} %`);
function setThr(v: number): void {
  const o = S.own;
  if (!o.ship.thruster) return;
  v = clamp(Math.round(v * 2) / 2, -1, 1);
  if (v !== (o.thr ?? 0)) { o.thr = v; logE(`Propulseur d'étrave : ${thrName(v)}`); }
}
function setManRud(v: number): void {
  const o = S.own;
  if (o.ap) { o.ap = false; logE('Barre manuelle'); }
  o.manRud = clamp(Math.round(v), -35, 35);
  clearTimeout(rudT);
  rudT = window.setTimeout(() => logE(`Barre ${rudTxt(S.own.manRud)}`), 700);
}
const R = () => S.radar;

function setPalette(p: RadarSettings['palette']): void {
  R().palette = p;
  document.body.classList.remove('pal-day', 'pal-night');
  document.body.classList.add(p === 'DAY' ? 'pal-day' : 'pal-night');
}
function setMotion(m: RadarSettings['motion']): void {
  R().motion = m;
  if (m === 'TM') { if (R().orient === 'HU') R().orient = 'NU'; resetTM(); }
}
function setOrient(o: RadarSettings['orient']): void {
  if (o === 'HU' && R().motion === 'TM') R().motion = 'RM'; // Head up : mouvement relatif seulement
  R().orient = o;
  if (o === 'CU') R().cuRef = Math.round(S.own.hdg);
}
function setTrial(on: boolean): void {
  R().trial = on;
  if (on) { R().trialHdg = Math.round(S.own.hdg); R().trialSpd = Math.round(S.own.stw); R().trialT0 = S.t; }
}

interface Seg { g: () => string; s: (v: string) => void }
const SEGS: Record<string, Seg> = {
  ts: { g: () => String(S.ts), s: (v) => (S.ts = +v) },
  palette: { g: () => R().palette, s: (v) => setPalette(v as RadarSettings['palette']) },
  ap: { g: () => (S.own.ap ? '1' : '0'), s: (v) => {
    const o = S.own; o.ap = v === '1';
    if (o.ap) { o.cmdHdg = Math.round(o.hdg); logE(`Pilote auto, cap ${p3(o.cmdHdg)}°`); } else { o.manRud = Math.round(o.rud); logE('Barre manuelle'); }
  } },
  rudLim: { g: () => String(S.own.rudLim), s: (v) => (S.own.rudLim = +v) },
  motion: { g: () => R().motion, s: (v) => setMotion(v as RadarSettings['motion']) },
  orient: { g: () => R().orient, s: (v) => setOrient(v as RadarSettings['orient']) },
  offMode: { g: () => R().offMode, s: (v) => { R().offMode = v as RadarSettings['offMode']; if (v === 'CUR') offAtCursor(); } },
  vec: { g: () => R().vec, s: (v) => (R().vec = v as RadarSettings['vec']) },
  vecMin: { g: () => String(R().vecMin), s: (v) => (R().vecMin = +v) },
  stab: { g: () => R().stab, s: (v) => (R().stab = v as RadarSettings['stab']) },
  trail: { g: () => R().trail, s: (v) => (R().trail = v as RadarSettings['trail']) },
  trailMin: { g: () => String(R().trailMin), s: (v) => (R().trailMin = +v) },
  pastMin: { g: () => String(R().pastMin), s: (v) => (R().pastMin = +v) },
  band: { g: () => R().band, s: (v) => { R().band = v as RadarSettings['band']; logE(`Radar bande ${v}`); } },
  seaAuto: { g: () => (R().seaAuto ? '1' : '0'), s: (v) => setVidAuto('sea', v === '1') },
  rainAuto: { g: () => (R().rainAuto ? '1' : '0'), s: (v) => setVidAuto('rain', v === '1') },
  tuneAuto: { g: () => (R().tuneAuto ? '1' : '0'), s: (v) => setVidAuto('tune', v === '1') },
  tool: { g: () => R().tool, s: (v) => (R().tool = v as RadarSettings['tool']) },
  eblRef: { g: () => R().eblRef, s: (v) => (R().eblRef = v as RadarSettings['eblRef']) },
  cpaLim: { g: () => String(R().cpaLim), s: (v) => (R().cpaLim = +v) },
  tcpaLim: { g: () => String(R().tcpaLim), s: (v) => (R().tcpaLim = +v) },
  zone: { g: () => String(R().zone), s: (v) => (R().zone = +v) },
  trial: { g: () => (R().trial ? '1' : '0'), s: (v) => setTrial(v === '1') },
  trialDelay: { g: () => String(R().trialDelay), s: (v) => { R().trialDelay = +v; R().trialT0 = S.t; } },
  vis: { g: () => S.env.vis, s: (v) => { S.env.vis = v as Visibility; logE(v === 'poor' ? 'Visibilité réduite' : 'Bonne visibilité'); } },
  rainEnv: { g: () => (S.env.rain ? '1' : '0'), s: (v) => { S.env.rain = v === '1'; if (!S.env.rain) S.rainCells = []; } },
  night: { g: () => (S.env.night ? '1' : '0'), s: (v) => (S.env.night = v === '1') },
  comp: { g: () => S.env.comp, s: (v) => (S.env.comp = v as Compliance) },
  faults: { g: () => S.env.faults, s: (v) => (S.env.faults = v as Faults) },
  // exercice en cours : la sélection (et son environnement imposé) ne s'applique qu'au lancement
  // navire porteur : appliqué au lancement de l'exercice
  ship: { g: () => S.shipKey, s: (v) => { if (SHIPS[v]) S.shipKey = v; } },
  scen: { g: () => selScen || S.scen, s: (v) => { selScen = v; if (!S.started || S.over) { S.scen = v; applyScenarioEnv(v); syncEnv(); } } },
  routeShow: { g: () => (S.route?.show ? '1' : '0'), s: (v) => { if (S.route) S.route.show = v === '1'; } },
  xteLim: { g: () => String(S.route?.xteLim ?? 1), s: (v) => { if (S.route) S.route.xteLim = +v; } },
  view: { g: () => currentView, s: (v) => setView(VIEWS.includes(v as View) ? (v as View) : 'bridge') },
  inst: { g: () => (look.inst ? '1' : '0'), s: (v) => (look.inst = v === '1') },
  pred: { g: () => String(S.ecdis.pred), s: (v) => (S.ecdis.pred = +v) },
  thr: { g: () => String(S.own.thr ?? 0), s: (v) => setThr(+v) },
  ecShades: { g: () => String(S.ecdis.shades), s: (v) => { S.ecdis.shades = +v === 2 ? 2 : 4; logE(`ECDIS : ${S.ecdis.shades} teintes de profondeur`); } },
  ecAg: { g: () => String(S.ecdis.agAngle), s: (v) => (S.ecdis.agAngle = +v) },
  ecLook: { g: () => String(S.ecdis.look), s: (v) => (S.ecdis.look = +v) },
  ecTool: { g: () => S.ecdis.tool, s: (v) => (S.ecdis.tool = v as typeof S.ecdis.tool) },
  aisRadar: { g: () => (S.ecdis.aisRadar ? '1' : '0'), s: (v) => (S.ecdis.aisRadar = v === '1') },
  fogAuto: { g: () => (S.snd.fogAuto ? '1' : '0'), s: (v) => { S.snd.fogAuto = v === '1'; logE(S.snd.fogAuto ? 'Signal de brume automatique en service (R35)' : 'Signal de brume automatique arrêté'); } },
  hornOn: { g: () => (hornCfg.on ? '1' : '0'), s: (v) => (hornCfg.on = v === '1') },
  dbSpeed: { g: () => String(RP.speed), s: (v) => (RP.speed = +v) },
  dbMode: { g: () => RP.mode, s: (v) => { RP.mode = v as typeof RP.mode; RP.view.fit = true; } },
  dbAuto: { g: () => (RP.autoPause ? '1' : '0'), s: (v) => (RP.autoPause = v === '1') },
};

/** Paramètres de sécurité saisis au clavier (champs numériques `data-num`). */
const NUMS: Record<string, { g: () => number; s: (v: number) => void }> = {
  ecShallow: { g: () => S.ecdis.shallow, s: (v) => { S.ecdis.shallow = clamp(v, 0, 200); logE(`ECDIS : contour peu profond ${S.ecdis.shallow} m`); } },
  ecSafety: { g: () => S.ecdis.safety, s: (v) => {
    const c = nextContour(v); S.ecdis.safety = c;
    logE(c !== v ? `ECDIS : contour de sécurité demandé ${v} m, contour de ${c} m retenu (contour disponible immédiatement plus profond)` : `ECDIS : contour de sécurité ${c} m`);
    routeCheck();
  } },
  ecDeep: { g: () => S.ecdis.deep, s: (v) => { S.ecdis.deep = clamp(v, 1, 200); logE(`ECDIS : contour profond ${S.ecdis.deep} m`); } },
  ecSafetyDepth: { g: () => S.ecdis.safetyDepth, s: (v) => { S.ecdis.safetyDepth = clamp(v, 0, 200); logE(`ECDIS : profondeur de sécurité ${S.ecdis.safetyDepth} m`); } },
  ecUkc: { g: () => S.ecdis.ukcLim, s: (v) => { S.ecdis.ukcLim = clamp(v, 0, 20); logE(`Sondeur : limite UKC ${S.ecdis.ukcLim} m`); } },
};

/** Profondeur et contour de sécurité déduits du tirant d'eau, du squat estimé à la vitesse actuelle et de la limite UKC. */
function ecAuto(): void {
  const E = S.ecdis, o = S.own, sdp = suggestedSafetyDepth(o.stw, E.ukcLim);
  E.safetyDepth = sdp; E.safety = nextContour(sdp);
  if (E.shallow >= E.safety) E.shallow = [...CONTOURS].reverse().find((c) => c < E.safety) ?? 0;
  if (E.deep <= E.safety) E.deep = CONTOURS.find((c) => c > E.safety) ?? E.safety;
  logE(`ECDIS : profondeur de sécurité ${sdp} m (TE ${ownDraft(o).toFixed(1)} m + squat ≈ ${squatOf(o.stw, true).toFixed(1)} m à ${o.stw.toFixed(1)} kn + UKC ${E.ukcLim} m), contour de sécurité ${E.safety} m`);
  routeCheck();
}

function routeCheck(): void {
  const r = S.route;
  if (!r || r.wps.length < 2) { S.ecdis.routeIssues = []; return; }
  S.ecdis.routeIssues = checkRoute(r.wps.slice(r.leg), S.ecdis.safety).map((i) => ({ ...i, leg: i.leg + r.leg }));
  const n = S.ecdis.routeIssues.length;
  if (n) logE(`Vérification de route : ${n} point(s) sous le contour de sécurité (${S.ecdis.safety} m), segment(s) ${[...new Set(S.ecdis.routeIssues.map((i) => i.leg))].join(', ')}`, 'warn');
  else logE(`Vérification de route : aucun danger sous le contour de sécurité (${S.ecdis.safety} m)`);
}

function stepTele(d: number): void {
  const o = S.own, n = clamp(o.tele + d, 0, TELE.length - 1);
  if (n !== o.tele) { o.tele = n; logE(`Machine : ${TELE[n].n}`); }
}
function stepHdg(d: number): void {
  const o = S.own;
  if (!o.ap) { o.ap = true; o.cmdHdg = Math.round(o.hdg); }
  o.cmdHdg = n360(Math.round(o.cmdHdg) + d);
  clearTimeout(hdgT);
  hdgT = window.setTimeout(() => logE(`Cap ordonné ${p3(S.own.cmdHdg)}°`), 1200);
}
function rangeStep(d: number): void {
  const i = clamp(RANGES.indexOf(R().range) + d, 0, RANGES.length - 1);
  R().range = RANGES[i];
}
/** Position du curseur, relative au porteur (NM). */
function cursorRel(): { x: number; y: number } | null {
  if (cursor.x === null || cursor.y === null) return null;
  const G = geo(), p = G.inv(cursor.x, cursor.y);
  return { x: p.x - S.own.x, y: p.y - S.own.y };
}
function offAtCursor(): void {
  const c = cursorRel();
  if (c) R().off = c;
}
function setEV(i: 0 | 1, rel: { x: number; y: number }): void {
  R().ebl[i] = brgOf(rel.x, rel.y); R().vrm[i] = Math.hypot(rel.x, rel.y);
}
let piNext = 0;
function setPI(rel: { x: number; y: number }): void {
  const b = S.own.hdg, n = vec(b + 90, 1);
  R().pi[piNext] = { b, d: rel.x * n.x + rel.y * n.y };
  piNext = (piNext + 1) % 4;
}
/** Cible (piste ou écho) la plus proche d'un point écran, à moins de 22 px. */
function pickAt(px: number, py: number): { tr?: number; tid?: number } | null {
  const G = geo();
  let best: { tr?: number; tid?: number } | null = null, bd = 22;
  for (const tr of S.tracks) {
    if (!tr.est) continue;
    const q = G.Wp(tr.est.x, tr.est.y), d = Math.hypot(q[0] - px, q[1] - py);
    if (d < bd) { bd = d; best = { tr: tr.n }; }
  }
  for (const t of S.targets) {
    if (!t.echo || S.t - t.echo.t > SWP * 1.1) continue;
    const q = G.Wp(t.echo.x, t.echo.y), d = Math.hypot(q[0] - px, q[1] - py);
    if (d < bd) { bd = d; best = { tid: t.id }; }
  }
  return best;
}
function acquireOrSelect(p: { tr?: number; tid?: number }): void {
  if (p.tr !== undefined) { S.sel = p.tr; return; }
  const ex = S.tracks.find((k) => k.tid === p.tid);
  if (ex) { S.sel = ex.n; return; }
  const t = S.targets.find((x) => x.id === p.tid);
  if (t) acquire(t, false);
}

const ACT: Record<string, (v: string, to?: string) => void> = {
  horn(v) { if (S.started && !S.over) ownSignal(v); },
  play() { if (S.over) newScenario(); S.started = true; S.paused = !S.paused; },
  hdg(v) { stepHdg(+v); },
  rud(v) { setManRud(+v); $in('rudSl').value = v; },
  pal() { setPalette(R().palette === 'DAY' ? 'NIGHT' : 'DAY'); },
  settings() { toggleSettings(); },
  ovExo() { openOv('ovExo'); },
  ovBilan() { openOv('ovBilan'); },
  ovHelp() { openOv('ovHelp'); },
  ovClose() { closeOv(); },
  fullscreen() { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); },
  // console radar (vue Radar sur ordinateur)
  hot(v) { HOT[v as HotKey]?.(); },
  vidAM(v) { const k = v as 'sea' | 'rain' | 'tune'; setVidAuto(k, !R()[`${k}Auto`]); },
  rings() { R().rings = R().rings === false; },
  past() { R().pastMin = cyc([0, 0.5, 1, 2], R().pastMin); },
  // CENTRE ↔ MAX VIEW (navire sur l'arrière du scope, vue maximale sur l'avant)
  centre() {
    const Rr = R(), o = S.own;
    if (Rr.motion === 'TM') {
      tmMode = tmMode === 'CENTRE' ? 'MAX' : 'CENTRE'; // MAX VIEW ou décentré → CENTRE ; CENTRE → MAX VIEW
      if (tmMode === 'MAX') resetTM(); else Rr.tmC = { x: o.x, y: o.y };
    } else if (Rr.offMode === 'OFF') Rr.offMode = 'FWD';
    else { Rr.offMode = 'OFF'; Rr.off = { x: 0, y: 0 }; }
  },
  motionCycle() {
    const Rr = R(), kind = Rr.trailKind ?? 'TRUE';
    if (Rr.motion === 'TM') { setMotion('RM'); setTrailKind('TRUE'); }
    else if (kind === 'TRUE') setTrailKind('REL');
    else { setTrailKind('TRUE'); setMotion('TM'); tmMode = 'MAX'; }
  },
  trailOn() { const Rr = R(); Rr.trail = Rr.trail === 'OFF' ? (Rr.trailKind ?? 'TRUE') : 'OFF'; },
  eblOn(v) {
    const i = +v as 0 | 1, Rr = R();
    if (Rr.ebl[i] === null) { Rr.ebl[i] = Math.round(S.own.hdg * 10) / 10; eblUI.sel = i; }
    else { Rr.ebl[i] = null; if (eblUI.sel === i) eblUI.sel = null; }
    if (Rr.tool === 'EV1' || Rr.tool === 'EV2') Rr.tool = 'NONE';
  },
  vrmOn(v) {
    const i = +v as 0 | 1, Rr = R();
    Rr.vrm[i] = Rr.vrm[i] === null ? Math.max(0.1, Math.round(Rr.range * 2.5) / 10) : null;
    if (Rr.tool === 'EV1' || Rr.tool === 'EV2') Rr.tool = 'NONE';
  },
  vrmStep(v, to) {
    const i = +v as 0 | 1, Rr = R(), r = Rr.vrm[i];
    if (r === null) return;
    Rr.vrm[i] = clamp(Math.round((r + 0.1 * Number(to ?? 0)) * 10) / 10, 0.1, Rr.range * 1.5);
  },
  evTool(v) { R().tool = R().tool === v ? 'NONE' : (v as RadarSettings['tool']); },
  trialKey() { setTrial(!R().trial); if (R().trial) openDrawer('radar', 'trialBox'); },
  goView(v) { closeDrawer(); SEGS.view.s(v); },
  drawer(v, to) { if (!v || (drawerTab === v && document.body.classList.contains('drawer-on') && !to)) closeDrawer(); else openDrawer(v, to); },
  journal() { ACT.drawer('journal'); },
  pop(v) { setPop(deskPop === v ? '' : (v as DeskPop)); },
  miniScale() { miniCycle(); },
  tele(v) { S.own.tele = +v; logE(`Machine : ${TELE[+v].n}`); },
  rng(v) { rangeStep(+v); },
  dropSel() { if (S.sel !== null) cancelTrack(S.sel); },
  dropAll() { for (const tr of [...S.tracks]) cancelTrack(tr.n); },
  trH(v) { R().trialHdg = n360(R().trialHdg + +v); },
  trS(v) { R().trialSpd = clamp(R().trialSpd + +v, 0, S.own.ship.max); },
  clrEbl() { R().ebl = [null, null]; R().vrm = [null, null]; },
  clrPi() { R().pi = [null, null, null, null]; piNext = 0; },
  randWx() {
    const e = S.env;
    e.windFrom = Math.round(Math.random() * 35) * 10; e.windKn = Math.round(4 + Math.random() * 28);
    e.curSet = Math.round(Math.random() * 35) * 10; e.curKn = Math.round(Math.random() * 25) / 10;
    syncEnv();
  },
  newRun() {
    if (selScen && SCEN[selScen] && S.scen !== selScen) { S.scen = selScen; applyScenarioEnv(selScen); syncEnv(); }
    newScenario(); S.started = true; S.paused = false; showTab('conduite');
    RP.d = null; RP.playing = false; dbKeysFor = null;
    closeOv(); selScen = '';
    if (currentView === 'debrief') setView('radar');
  },
  debrief() { if (S.over && openDebrief()) { dbKeysFor = null; closeOv(); setView('debrief'); } },
  dbPlay() { togglePlay(); },
  dbPrev() { stepKey(-1); },
  dbNext() { stepKey(1); },
  finish() { if (!S.over && S.started) finish(); else if (S.report) openOv('ovBilan'); },
  ackAll() { ackAll(); },
  silence() { S.silencedUntil = performance.now() + 30000; },
  look(v) { lookBy(+v); },
  lookFwd() { look.rel = 0; look.aft = false; },
  lookAft() { look.aft = !look.aft; look.rel = 0; },
  binoc() { look.binoc = !look.binoc; },
  inst() { look.inst = !look.inst; },
  ecZoom(v) { ecZoom(+v); },
  ecMenu(v) { ecMenu = ecMenu === v ? '' : (v as EcMenu); },
  ecStep(v, to) { ecStep(v, Number(to ?? 0)); },
  ecCenter() { centreOnOwn(); },
  ecClr() { S.ecdis.ebl = null; S.ecdis.vrm = null; },
  layer(v) { const L = S.ecdis.layers as Record<string, boolean>; L[v] = !L[v]; },
  ecAuto() { ecAuto(); },
  routeNew() {
    const o = S.own;
    S.route = { wps: [{ x: o.x, y: o.y }], leg: 0, xteLim: S.route?.xteLim ?? 1, show: true, maxXte: 0, tOver: 0 };
    S.ecdis.tool = 'ROUTE'; S.ecdis.routeIssues = [];
    logE('Nouvelle route : cliquez sur la carte ECDIS pour poser les points tournants');
  },
  routeUndo() {
    const r = S.route;
    if (r && r.wps.length > Math.max(1, r.leg + 2)) { r.wps.pop(); routeCheck(); }
  },
  routeCheck() { routeCheck(); },
};

/** Mouvement vrai : navire sur l'arrière (MAX VIEW) ou au centre. */
let tmMode: 'CENTRE' | 'MAX' | 'OFF' = 'MAX';
/** Tri du tableau des cibles de la console radar. */
type TgtSort = 'CPA' | 'TCPA' | 'ID';
let tgtSort: TgtSort = 'CPA';
/** Anti-clutter mer / pluie et accord : passage en manuel à partir de la valeur automatique en cours (pas de saut). */
function setVidAuto(k: 'sea' | 'rain' | 'tune', auto: boolean): void {
  const Rr = R();
  if (!auto && Rr[`${k}Auto`]) Rr[k] = Math.round((k === 'sea' ? seaLevel() * 100 : k === 'rain' ? rainLevel() * 100 : tuneLevel()));
  Rr[`${k}Auto`] = auto;
  logE(`Radar ${k === 'sea' ? 'anti-clutter mer' : k === 'rain' ? 'anti-clutter pluie' : 'accord'} ${auto ? 'AUTO' : 'MAN'}`);
}
/** RM(R) / RM(T) : type de sillages, appliqué aussi s'ils sont affichés. */
function setTrailKind(k: 'REL' | 'TRUE'): void { const Rr = R(); Rr.trailKind = k; if (Rr.trail !== 'OFF') Rr.trail = k; }

/** Inscriptions cliquables du scope radar : chaque clic passe à l'option suivante. */
const cyc = <T,>(list: readonly T[], v: T): T => list[(list.indexOf(v) + 1) % list.length];
const HOT: Record<HotKey, () => void> = {
  orient() { setOrient(cyc<RadarSettings['orient']>(R().motion === 'TM' ? ['NU', 'CU'] : ['NU', 'CU', 'HU'], R().orient)); },
  motion() { setMotion(R().motion === 'RM' ? 'TM' : 'RM'); },
  range() { rangeStep(1); },
  band() { R().band = R().band === 'X' ? 'S' : 'X'; logE(`Radar bande ${R().band}`); },
  sea() { setVidAuto('sea', !R().seaAuto); },
  vec() { R().vec = R().vec === 'REL' ? 'TRUE' : 'REL'; },
  vecMin() { R().vecMin = cyc([3, 6, 12, 20], R().vecMin); },
  stab() { R().stab = R().stab === 'GND' ? 'SEA' : 'GND'; },
  trail() { R().trail = cyc<RadarSettings['trail']>(['OFF', 'REL', 'TRUE'], R().trail); },
  trailMin() { R().trailMin = cyc([3, 6, 12], R().trailMin); },
  cpa() { R().cpaLim = cyc([0.5, 1, 1.5, 2], R().cpaLim); },
  tcpa() { R().tcpaLim = cyc([6, 12, 20], R().tcpaLim); },
  ais() { S.ecdis.aisRadar = !S.ecdis.aisRadar; },
  zone() { R().zone = cyc([0, 6, 12], R().zone); },
};

const BFT = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64];
const bft = (k: number) => { const i = BFT.findIndex((x) => k < x); return i < 0 ? 12 : i; };
function syncEnv(): void {
  const e = S.env;
  $in('wDir').value = String(e.windFrom); $in('wSpd').value = String(e.windKn);
  $in('cDir').value = String(e.curSet); $in('cSpd').value = String(Math.round(e.curKn * 10));
  envTxt();
}
function envTxt(): void {
  const e = S.env;
  $('windTxt').textContent = `du ${p3(e.windFrom)}°, ${e.windKn} kn (force ${bft(e.windKn)})`;
  $('curTxt').textContent = `portant au ${p3(e.curSet)}°, ${e.curKn.toFixed(1)} kn`;
}

/** Angle de barre au format des ordres : « Bd 10 », « Td 5 », « 0 ». */
const fmtR = (v: number) => { v = Math.round(v); return v === 0 ? '0' : (v < 0 ? 'Bd ' : 'Td ') + Math.abs(v); };

let reportShown: object | null = null;
function renderReport(): void {
  const Rp = S.report;
  if (!Rp || reportShown === Rp) return;
  reportShown = Rp;
  const col = Rp.score >= 85 ? 'var(--ok)' : Rp.score >= 70 ? 'var(--ac)' : Rp.score >= 50 ? 'var(--wn)' : 'var(--bd)';
  const msgs = (m: [string, string][]) => m.map((x) => `<div class="msg ${x[0]}">${esc(x[1])}</div>`).join('');
  let h = `<div class="card"><div class="score" style="color:${col}">${Rp.score}/100</div><div>${esc(Rp.grade)} · ${esc(Rp.scen)} · durée ${fT(Rp.duration)}</div>${msgs(Rp.global)}</div>`;
  if (!Rp.items.length) h += "<p class=\"dim\">Aucune situation de risque ne s'est établie (CPA toujours > 1 NM).</p>";
  for (const it of Rp.items) {
    h += `<div class="card"${it.tid !== undefined ? ` data-tid="${it.tid}" title="Cliquer pour revoir cette situation"` : ''}><b>${esc(it.label)}</b> <span class="dim">· ${esc(it.name)} ${it.L} m</span><div style="color:var(--ac);font-size:12px;margin:3px 0">${esc(it.role)}</div>${msgs(it.msgs)}<div class="msg info">L'autre navire : ${esc(it.other)}.</div></div>`;
  }
  $('report').innerHTML = h;
  openOv('ovBilan');
  upd();
}

let lastAlertsHTML = '';
function renderAlerts(): void {
  const list = sortedAlerts();
  const html = list.length
    ? list.map((a) => `<div class="al ${a.cat}${a.acked ? '' : ' unack'}${a.active ? '' : ' gone'}"><span class="ic">${a.cat === 'alarm' ? '▲' : a.cat === 'warning' ? '●' : '◆'}</span>`
      + `<span class="tx">${esc(a.text)}${a.active ? '' : ' — disparue'}</span><span class="tm">T+${fT(a.t0)}</span>${a.acked ? '' : `<button data-ack="${a.id}">ACQ</button>`}</div>`).join('')
    : '<div class="none">Aucune alerte</div>';
  if (html !== lastAlertsHTML) { $('alerts').innerHTML = html; lastAlertsHTML = html; }
  const unack = list.filter((a) => !a.acked).length;
  $('alertCount').textContent = list.length ? `${list.length} (${unack} non acquittée${unack > 1 ? 's' : ''})` : '';
}

const seenWarn = new Set<string>();
let tick = 0;
function soundTick(): void {
  tick++;
  if (S.paused || performance.now() < S.silencedUntil) return;
  if (S.alerts.some((a) => a.cat === 'alarm' && !a.acked) && tick % 2 === 0) { beep(880, 0.12); beep(880, 0.12, 0.2); }
  for (const a of S.alerts) if (a.cat === 'warning' && !a.acked && !seenWarn.has(a.id)) { seenWarn.add(a.id); beep(660, 0.25); }
}

let dbKeysFor: unknown = null;
/** Panneau du débrief : commandes, situation au curseur, moments clés, chronologie. */
function updDebrief(): void {
  const btn = $('dbOpen') as HTMLButtonElement;
  btn.disabled = !S.over || !S.rec;
  const d = RP.d;
  $('dbCtl').hidden = !d;
  if (!d) return;
  setIcon($('dbPlayBtn'), RP.playing ? 'pause' : 'play');
  $('dbTime').textContent = `${fmtT(RP.t)} / ${fmtT(d.t1)}`;
  const sl = $in('dbSlider');
  if (document.activeElement !== sl) sl.value = String(Math.round(((RP.t - d.t0) / Math.max(1, d.t1 - d.t0)) * 1000));
  const rows = situationRows();
  const sit = rows.length ? `<table class="t"><tr><th>Navire</th><th>Rlv</th><th>Dist</th><th>CPA</th><th>TCPA</th></tr>${rows.map((r) => `<tr data-tid="${r.id}" style="cursor:pointer${RP.focus === r.id ? ';background:rgba(90,169,230,.18)' : ''}"><td style="color:${r.col}">${esc(r.name)}</td><td>${p3(r.brg)}°</td><td>${r.r.toFixed(1)}</td><td class="${r.cpa < S.radar.cpaLim && r.tcpa > 0 ? 'dg' : ''}">${r.cpa.toFixed(2)}</td><td>${r.tcpa > 0 ? (r.tcpa / 60).toFixed(1) : '—'}</td></tr>${r.role ? `<tr><td colspan="5" class="dim" style="font-size:11px;padding-top:0">${esc(r.role)}</td></tr>` : ''}`).join('')}</table>` : '<p class="dim">Aucun navire à moins de 12 NM.</p>';
  if ($('dbSit').innerHTML !== sit) $('dbSit').innerHTML = sit;
  if (dbKeysFor !== d) {
    dbKeysFor = d;
    $('dbKeys').innerHTML = d.keys.map((k, i) => `<div class="k ${k.lvl}" data-i="${i}" data-t="${k.t}"${k.tid !== undefined ? ` data-tid="${k.tid}"` : ''}><span class="tm">${fmtT(k.t)}</span><span>${esc(k.text)}</span></div>`).join('') || '<p class="dim">Aucun moment clé.</p>';
    $('dbAll').innerHTML = d.ev.map((e) => `<div class="msg ${e.lvl}"><span class="tm">${fmtT(e.t)}</span> ${esc(e.text)}</div>`).join('');
  }
  const ci = currentKey();
  document.querySelectorAll<HTMLElement>('#dbKeys .k').forEach((el) => el.classList.toggle('cur', +el.dataset.i! === ci));
}

/** Fenêtre Exercices : exercice sélectionné, environnement, exercice en cours. */
function updExo(): void {
  const k = selScen || S.scen, sc = SCEN[k], e = S.env;
  $('exoName').textContent = S.started && !S.over ? SCEN[S.scen].n : 'Exercices';
  if (!ovOpen || ovOpen !== 'ovExo') return;
  $('scName').textContent = sc.n;
  $('scDesc').textContent = sc.d;
  $('scEnv').textContent = `Niveau ${sc.lvl} · ${LEVELS[sc.lvl]} · vent ${p3(e.windFrom)}°/${e.windKn} kn · courant →${p3(e.curSet)}°/${e.curKn.toFixed(1)} kn · ${e.vis === 'poor' ? 'brume' : 'bonne visibilité'} · ${e.night ? 'nuit' : 'jour'}${e.rain ? ' · grains' : ''}`;
  const cur = S.started && !S.over
    ? `<b>Exercice en cours :</b> ${esc(SCEN[S.scen].n)}, T+${fT(S.t)}.${k !== S.scen ? ' « Lancer » l\'abandonne pour le nouvel exercice.' : ''}<div class="row"><button class="red" data-act="finish">Terminer et évaluer</button><button data-act="ovClose">Reprendre</button></div>`
    : S.over && S.report ? `<b>Dernier exercice :</b> ${esc(SCEN[S.scen].n)} · ${S.report.score}/100<div class="row"><button data-act="ovBilan">Voir le bilan</button></div>` : '';
  if ($('curRun').innerHTML !== cur) $('curRun').innerHTML = cur;
}

/** Console radar : cartouches, EBL/VRM, alerte, cibles, vent et fonds, autour du scope. */
function updConsole(): void {
  // l'écran radar du pupitre (vue Passerelle) reprend la présentation de la console : scope seul, sans cartouches
  radarConsole.on = consoleOn() || deskOn();
  if (!consoleOn()) return;
  const Rr = R(), o = S.own, tx = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  const onOff = (id: string, on: boolean) => $(id).classList.toggle('on', on);
  tx('rcRng', `${Rr.range} NM`);
  tx('rcRings', Rr.rings === false ? 'RINGS OFF' : `RINGS ${RINGS[Rr.range]} NM`);
  tx('rcBand', `TX ${Rr.band} (${Rr.band === 'X' ? '3' : '10'} cm)`);
  tx('rcPast', Rr.pastMin ? `PAST POSN ${Rr.pastMin < 1 ? '30 S' : Rr.pastMin + ' MIN'}` : 'PAST POSN OFF');
  tx('rcAis', S.ecdis.aisRadar ? 'AIS ON' : 'AIS OFF');
  for (const k of ['sea', 'rain', 'tune'] as const) {
    const id = k[0].toUpperCase() + k.slice(1), a = Rr[`${k}Auto`];
    tx(`rc${id}AM`, a ? 'AUTO' : 'MAN'); $(`rc${id}Row`).classList.toggle('auto', a);
  }
  const vid: [string, number][] = [['rcGain', Rr.gain], ['rcRain', Math.round(rainLevel() * 100)], ['rcSea', Math.round(seaLevel() * 100)], ['rcTune', Math.round(tuneLevel())]];
  for (const [id, v] of vid) { const el = $in(id); if (document.activeElement !== el) el.value = String(v); tx(id + 'Txt', String(v)); }
  if (Rr.trail !== 'OFF') Rr.trailKind = Rr.trail;
  tx('rcMot', Rr.motion === 'RM' ? `RM(${(Rr.trailKind ?? 'TRUE') === 'REL' ? 'R' : 'T'})` : 'TM');
  const centred = Rr.motion === 'TM' ? tmMode === 'CENTRE' : Rr.offMode === 'OFF';
  const offc = Rr.motion === 'TM' ? tmMode === 'OFF' : Rr.offMode === 'CUR';
  tx('rcCentre', centred ? 'CENTRE' : offc ? 'OFF CENTRE' : 'MAX VIEW');
  onOff('rcCentre', !centred);
  tx('rcOri', Rr.orient === 'NU' ? 'N UP' : Rr.orient === 'CU' ? 'C UP' : 'H UP');
  const sog = Math.hypot(o.vx, o.vy), cog = sog > 0.3 ? brgOf(o.vx, o.vy) : o.hdg;
  tx('rcHdg', `${o.hdg.toFixed(1).padStart(5, '0')}°`);
  tx('rcCog', `COG ${cog.toFixed(1).padStart(5, '0')}°`);
  tx('rcSog', `${(Rr.stab === 'GND' ? sog : o.stw).toFixed(1)} KT`);
  tx('rcStab', Rr.stab === 'GND' ? 'GNSS' : 'LOG');
  tx('rcSogL', Rr.stab === 'GND' ? 'SOG' : 'STW');
  tx('rcVec', `${Rr.vec === 'REL' ? 'R' : 'T'} VECTORS`); tx('rcVecMin', `${Rr.vecMin.toFixed(1)} MIN`);
  tx('rcTrail', Rr.trail === 'OFF' ? 'TRAILS OFF' : `${Rr.trail === 'REL' ? 'R' : 'T'} TRAILS`); tx('rcTrailMin', `${Rr.trailMin} MIN`); onOff('rcTrail', Rr.trail !== 'OFF');
  tx('rcCpa', `CPA LIM ${Rr.cpaLim.toFixed(1)} NM`); tx('rcTcpa', `TCPA LIM ${Rr.tcpaLim} MIN`);
  for (let i = 0; i < 2; i++) {
    const b = Rr.ebl[i], r = Rr.vrm[i];
    tx(`rcE${i + 1}v`, b !== null ? eblText(b) : 'OFF');
    tx(`rcV${i + 1}v`, r !== null ? `${r.toFixed(2)} NM` : 'OFF');
    onOff(`rcE${i + 1}`, b !== null); onOff(`rcV${i + 1}`, r !== null); onOff(`rcV${i + 1}pm`, r !== null);
  }
  onOff('rcPi', Rr.tool === 'PI'); onOff('rcTrial', Rr.trial); onOff('rcAz', Rr.zone > 0);
  tx('rcAz', Rr.zone > 0 ? `AZ ${Rr.zone}` : 'AZ');
  // alerte la plus importante (non acquittée d'abord)
  const al = sortedAlerts(), top = al.find((a) => !a.acked) ?? al[0], ab = $('rcAlarm');
  tx('rcAlarm', top ? `${top.acked ? '' : '▲ '}${top.text}${al.length > 1 ? `  (+${al.length - 1})` : ''}` : 'NO ALARMS');
  ab.className = `rbox ralarm${top ? ' ' + top.cat : ''}${top && !top.acked ? ' unack' : ''}`;
  // cibles suivies : tri au choix (CPA, TCPA ou numéro d'acquisition) par clic sur l'en-tête de colonne
  const cpaK = (t: Track) => (t.state === 'TRK' ? t.cpa : 1e6 + t.n);
  const tcpaK = (t: Track) => (t.state === 'TRK' && isFinite(t.tcpa) && t.tcpa >= 0 ? t.tcpa : 1e9 + cpaK(t));
  const key = tgtSort === 'ID' ? (t: Track) => t.n : tgtSort === 'TCPA' ? tcpaK : cpaK;
  const trk = S.tracks.filter((t) => t.est).sort((a, b) => key(a) - key(b));
  tx('rcTgtH', `TARGET (${tgtSort})`);
  const th = (k: TgtSort | null, l: string) => `<th${k ? ` data-sort="${k}" class="srt${tgtSort === k ? ' on' : ''}" title="Trier par ${k === 'ID' ? "numéro d'acquisition" : k}"` : ''}>${l}</th>`;
  let h = `<table><tr>${th('ID', 'ID')}${th('CPA', 'CPA<br>NM')}${th('TCPA', 'TCPA<br>MIN')}${th(null, `${Rr.stab === 'GND' ? 'SOG' : 'STW'}<br>KT`)}${th(null, 'BRG<br>°')}${th(null, 'RNG<br>NM')}</tr>`;
  for (let i = 0; i < 6; i++) {
    const t = trk[i];
    if (!t) { h += '<tr class="e"><td>--</td><td>-.--</td><td>--.-</td><td>-.-</td><td>---</td><td>-.--</td></tr>'; continue; }
    const ok = t.state === 'TRK';
    h += `<tr data-n="${t.n}" class="${S.sel === t.n ? 'sel' : ''}${t.danger ? ' dg' : ''}"><td>${t.n}${t.state === 'LOST' ? '⚠' : t.state === 'ACQ' ? '…' : ''}</td><td>${ok ? t.cpa.toFixed(2) : '-.--'}</td><td>${ok && isFinite(t.tcpa) ? (t.tcpa / 60).toFixed(1) : '--.-'}</td><td>${ok ? t.spd.toFixed(1) : '-.-'}</td><td>${p3(t.brg)}</td><td>${t.range.toFixed(2)}</td></tr>`;
  }
  h += '</table>';
  if ($('rcTgt').innerHTML !== h) $('rcTgt').innerHTML = h;
  const s = S.tracks.find((k) => k.n === S.sel && k.est);
  const tg = s ? S.targets.find((x) => x.id === s.tid) : undefined;
  tx('rcSel', s ? `N°${s.n}${tg && aisAssociated(s) && tg.ais ? ' ' + tg.ais.name : ''} · ${s.brg.toFixed(1)}° ${s.range.toFixed(2)} NM${s.state === 'TRK' ? ` · ${p3(s.crs)}° ${s.spd.toFixed(1)} kn${s.bcr !== null ? ` · BCR ${s.bcr >= 0 ? 'Av' : 'Ar'} ${Math.abs(s.bcr).toFixed(2)}` : ''}` : ''}` : 'Cliquer sur une ligne ou un écho');
  tx('rcClock', `T+${fT(S.t)} · ${SCEN[S.scen].n}`);
}

/** Bandeau ECDIS : navigation, alerte, échelle et rubriques Tools / Safety parameters / Route / Chart. */
function updEcConsole(): void {
  ecdisConsole.on = ecConsoleOn();
  if (!ecdisConsole.on) return;
  const o = S.own, E = S.ecdis, tx = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  const sog = Math.hypot(o.vx, o.vy), cog = sog > 0.3 ? brgOf(o.vx, o.vy) : o.hdg, deg = (v: number) => `${v.toFixed(1).padStart(5, '0')}°`;
  tx('ecHdg', deg(o.hdg)); tx('ecCog', sog > 0.3 ? deg(cog) : '---.-°');
  tx('ecSog', `${sog.toFixed(1)} kn`); tx('ecStw', `${o.stw.toFixed(1)} kn`);
  const rot = Math.round(o.rot * 60);
  tx('ecRot', `${rot > 0 ? '+' : ''}${rot}`);
  const sd = S.sondeur, dep = depthAt(o.x, o.y);
  tx('ecDep', dep > 200 ? '> 200 m' : `${dep.toFixed(1)} m`);
  tx('ecUkc', dep > 200 ? '—' : `${sd.ukc.toFixed(1)} m`);
  $('ecDep').classList.toggle('over', dep < E.safety);
  $('ecUkc').classList.toggle('over', dep <= 200 && sd.ukc < E.ukcLim);
  const ll = toLL(o.x, o.y);
  tx('ecPos', `${fmtLat(ll.lat)} ${fmtLon(ll.lon)}`);
  const r = S.route, xb = $('ecXte');
  if (r && r.wps.length > 1) {
    const d = legData(r, o.x, o.y);
    tx('ecXte', `${Math.abs(d.xte).toFixed(2)}${Math.abs(d.xte) < 0.005 ? '' : d.xte > 0 ? ' Td' : ' Bd'}`);
    xb.classList.toggle('over', Math.abs(d.xte) > r.xteLim);
    tx('ecWpL', `NEXT WP · WP${r.leg + 1}`);
    tx('ecWp', `${p3(d.btw)}° · ${d.dtw.toFixed(1)} NM`);
  } else { tx('ecXte', '—'); xb.classList.remove('over'); tx('ecWpL', 'NEXT WP'); tx('ecWp', '—'); }
  const al = sortedAlerts(), top = al.find((a) => !a.acked) ?? al[0], ab = $('ecAlarm');
  tx('ecAlarm', top ? `${top.acked ? '' : '▲ '}${top.text}${al.length > 1 ? `  (+${al.length - 1})` : ''}` : 'Aucune alarme');
  ab.className = `ecalarm${top ? ' ' + top.cat : ''}${top && !top.acked ? ' unack' : ''}`;
  tx('ecScale', `${ecView.range} NM`);
  $('ecCtr').classList.toggle('on', ecView.follow);
  tx('ecCtr', ecView.follow ? 'Suit le navire' : 'Recentrer');
  document.querySelectorAll<HTMLButtonElement>('#ecR [data-act=ecMenu]').forEach((b) => b.classList.toggle('on', b.dataset.v === ecMenu));
  document.querySelectorAll<HTMLElement>('#ecR .ecpane').forEach((p) => p.classList.toggle('on', p.id === 'ecP-' + ecMenu));
  document.querySelectorAll<HTMLButtonElement>('#ecR .ecLay button').forEach((b) => b.classList.toggle('on', (E.layers as Record<string, boolean>)[b.dataset.v!]));
  if (ecMenu === 'tools') {
    tx('ecEv', `EBL ${E.ebl !== null ? E.ebl.toFixed(1) + '°' : '—'} · VRM ${E.vrm !== null ? E.vrm.toFixed(2) + ' NM' : '—'}`);
    const info = pickedInfo().filter(Boolean);
    const h = info.length ? info.map((s, i) => (i ? `<div>${esc(s)}</div>` : `<b>${esc(s)}</b>`)).join('') : '<span>Outil Info : cliquer sur une cible AIS, une piste radar, une bouée ou le navire.</span>';
    if ($('ecPick2').innerHTML !== h) $('ecPick2').innerHTML = h;
    // présentation de la carte (rarement modifiée) : sous-menu Avancées
    const pred = E.pred > 0 ? (E.pred >= 60 ? `${E.pred / 60} min` : `${E.pred} s`) : 'arrêté';
    const adv: [string, string][] = [
      ['Orientation', 'North up'], ['Mouvement', 'True motion'], ['Carte', CHART.name],
      ['Position de la carte', ecView.follow ? 'suit le navire' : 'déplacée'],
      ['Teintes', `${E.shades} shades`], ['Contours', E.shades === 4 ? `${Math.min(E.shallow, E.safety)} / ${E.safety} / ${Math.max(E.deep, E.safety)} m` : `${E.safety} m`],
      ['Anti-grounding', `${E.look} min ±${E.agAngle}°`], ['Prédicteur', pred], ['Zone', tssAt(o.x, o.y).name],
    ];
    const ah = adv.map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('');
    if ($('ecAdv').innerHTML !== ah) $('ecAdv').innerHTML = ah;
  } else if (ecMenu === 'safety') {
    const sc = E.shades === 4;
    tx('ecvShallow', sc ? `${Math.min(E.shallow, E.safety)} m` : '—'); tx('ecvSafety', `${E.safety} m`); tx('ecvDeep', sc ? `${Math.max(E.deep, E.safety)} m` : '—');
    tx('ecvSafetyDepth', `${E.safetyDepth} m`); tx('ecvUkc', `${E.ukcLim.toFixed(1)} m`);
    $('ecSteps').classList.toggle('two', !sc);
    tx('ecDraft2', `TE ${ownDraft(o).toFixed(1)} m${o.draft ? ' (exercice)' : ''} · Cb ${blockCoef(o).toFixed(2)} · squat ≈ ${sd.squat.toFixed(1)} m`);
  } else if (ecMenu === 'route') {
    tx('ecRouteTxt2', r ? `${r.wps.length} point(s) tournant(s), segment actif ${r.leg + 1}${E.routeIssues.length ? ` · ${E.routeIssues.length} danger(s) relevé(s)` : ' · aucun danger relevé'}${E.tool === 'ROUTE' ? ' · outil tracé actif' : ''}` : 'Aucune route');
  }
  tx('ecAttr', CHART.attribution);
  $('ecSounder').classList.toggle('off', !E.layers.sounder);
}

/** Lever du transmetteur d'ordres du pupitre : angle de chaque cran (arrière à gauche, stop en haut, avant à droite). */
const TELE_A = TELE.map((t, i) => (t.f < 0 ? -80 + 40 * i : t.f === 0 ? 0 : 16 * (i - TELE.findIndex((x) => x.f === 0))));
/** Pupitre de la vue Passerelle : barre, transmetteur d'ordres, alarme, et volets de commande (propulseur d'étrave). */
function updDesk(): void {
  const o = S.own, th = o.ship.thruster, act = o.thrAct ?? 0, tx = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  const side = (v: number) => (Math.round(v) === 0 ? '0°' : `${v < 0 ? 'Bd' : 'Td'} ${Math.abs(Math.round(v))}°`);
  tx('mRudTxt', side(o.ap ? (o.rudCmd ?? o.rud) : o.manRud));
  tx('mRudAct', `réel ${side(o.rud)}`);
  const sl = $in('mRudSl');
  if (document.activeElement !== sl) sl.value = String(Math.round(o.ap ? o.rud : o.manRud));
  tx('mRotTxt', `ROT ${(o.rot * 60 >= 0 ? '+' : '') + Math.round(o.rot * 60)}°/min · cap ${o.hdg.toFixed(1)}°`);
  tx('mTeleTxt', `${TELE[o.tele].n} · ${engineTxt(o)}${o.revUntil > 0 ? ` · renversement ${Math.max(0, Math.ceil(o.revUntil - S.t))} s` : ''}`);
  document.querySelectorAll<HTMLButtonElement>('#mTele button').forEach((b) => b.classList.toggle('on', +b.dataset.v! === o.tele));
  const f = $('mThrFill');
  f.style.left = `${50 + Math.min(0, act) * 50}%`; f.style.width = `${Math.abs(act) * 50}%`;
  const U = Math.hypot(o.u, o.v), eff = Math.round(100 / (1 + U * U));
  const txt = th ? `${act === 0 ? 'arrêt' : `${act < 0 ? 'Bd' : 'Td'} ${Math.round(Math.abs(act) * 100)} %`} · efficacité ≈ ${eff} %` : 'pas de propulseur';
  tx('mThrTxt', txt);
  $('thrTxt').textContent = th ? `${txt} · ${th.kW} kW` : '';
  if (!deskOn()) return;
  // pupitre : mode de barre, cap ordonné, axiomètre (réel en aplat, ordre en repère), transmetteur
  tx('dkMode', o.ap ? 'AUTO' : 'MANU');
  tx('dkCmd', o.ap ? `${p3(o.cmdHdg)}°` : side(o.manRud));
  tx('dkRudTxt', `barre ${side(o.rud)} · ROT ${(o.rot * 60 >= 0 ? '+' : '') + Math.round(o.rot * 60)}`);
  const rf = $('dkRudFill'), rc = $('dkRudCmd'), ra = clamp(o.rud / 35, -1, 1), rcmd = clamp((o.ap ? (o.rudCmd ?? o.rud) : o.manRud) / 35, -1, 1);
  rf.style.left = `${50 + Math.min(0, ra) * 50}%`; rf.style.width = `${Math.abs(ra) * 50}%`;
  rf.className = ra < 0 ? 'p' : 's';
  rc.style.left = `${50 + rcmd * 50}%`;
  $('dkAuto').style.display = o.ap ? '' : 'none';
  $('dkMan').style.display = o.ap ? 'none' : '';
  tx('dkCmd2', `${p3(o.cmdHdg)}°`);
  tx('dkHdg2', `cap ${o.hdg.toFixed(1)}°`);
  tx('dkTeleN', TELE[o.tele].n);
  tx('dkRpm', engineTxt(o) + (o.revUntil > S.t ? ' · renv.' : ''));
  const lv = $('dkLever'), tr = `rotate(${TELE_A[o.tele]}deg)`;
  if (lv.style.transform !== tr) lv.style.transform = tr;
  tx('dkEcScale', mini.mode === 'AUTO' ? 'AUTO' : `${mini.mode} NM`);
  const al = sortedAlerts(), top = al.find((a) => !a.acked) ?? al[0], ab = $('dkAlarm');
  tx('dkAlarm', top ? `${top.acked ? '' : '▲ '}${top.text}${al.length > 1 ? `  (+${al.length - 1})` : ''}` : 'Aucune alarme');
  ab.className = `dkunit dkalarm${top ? ' ' + top.cat : ''}${top && !top.acked ? ' unack' : ''}`;
  document.querySelectorAll<HTMLButtonElement>('.dkkeys [data-act=binoc]').forEach((b) => b.classList.toggle('on', look.binoc));
  document.querySelectorAll<HTMLButtonElement>('.dkkeys [data-act=lookAft]').forEach((b) => b.classList.toggle('on', look.aft));
  document.querySelectorAll<HTMLButtonElement>('.dkkeys [data-act=inst]').forEach((b) => b.classList.toggle('on', look.inst));
  $('dkHelm').classList.toggle('on', deskPop === 'helm');
  $('dkTeleU').classList.toggle('on', deskPop === 'tele');
}

export function upd(): void {
  updDebrief();
  updExo();
  updDesk();
  updConsole();
  updEcConsole();
  document.body.classList.toggle('has-report', !!S.report);
  $('palBtn').textContent = R().palette === 'DAY' ? 'Jour' : 'Nuit';
  const o = S.own, Rs = S.radar, e = S.env;
  $('clock').textContent = 'T+' + fT(S.t);
  setIcon($('play'), S.paused ? 'play' : 'pause');
  const sog = Math.hypot(o.vx, o.vy);
  $('nHdg').textContent = o.hdg.toFixed(1) + '°';
  {
    // dérive totale (vent + courant) : angle entre le cap et la route fond
    const cog = brgOf(o.vx, o.vy), dr = adiff(cog, o.hdg);
    $('nCog').innerHTML = sog > 0.2 ? `${cog.toFixed(1)}° <span class="sub">dérive ${Math.abs(dr) < 0.05 ? '0,0' : (dr < 0 ? 'Bd ' : 'Td ') + Math.abs(dr).toFixed(1).replace('.', ',')}°</span>` : '---';
  }
  $('nStw').textContent = o.stw.toFixed(1) + ' kn';
  $('nSog').textContent = sog.toFixed(1) + ' kn';
  $('nRud').textContent = fmtR(o.rud) + '°';
  $('nRot').textContent = (o.rot * 60 >= 0 ? '+' : '') + Math.round(o.rot * 60) + '°/min';
  $('nCmd').textContent = o.ap ? p3(o.cmdHdg) + '°' : 'manuel';
  $('nTel').textContent = `${TELE[o.tele].n} · ${engineTxt(o)}`;
  if (S.route && S.route.wps.length > 1) {
    const d = legData(S.route, o.x, o.y), xb = $('nXte');
    xb.textContent = `${Math.abs(d.xte).toFixed(2)} NM ${Math.abs(d.xte) < 0.005 ? '' : d.xte > 0 ? 'Td' : 'Bd'}`;
    xb.classList.toggle('over', Math.abs(d.xte) > S.route.xteLim);
    const nl = S.route.wps.length - 1;
    $('nLeg').textContent = nl > 1 ? `${p3(d.crs)}° · ${S.route.leg + 1}/${nl}` : `${p3(d.crs)}°`;
    $('nDtw').textContent = `${d.dtw.toFixed(1)} NM`;
    $('nBtw').textContent = `${p3(d.btw)}°`;
  }
  const ll = toLL(o.x, o.y), dep = depthAt(o.x, o.y), zone = tssAt(o.x, o.y);
  $('nPos').textContent = `${fmtLat(ll.lat)} ${fmtLon(ll.lon)}`;
  const db = $('nDep');
  db.textContent = dep > 200 ? '> 200 m' : `${dep.toFixed(0)} m · UKC ${S.sondeur.ukc.toFixed(1)} m`;
  db.classList.toggle('over', dep < S.ecdis.safety || (dep <= 200 && S.sondeur.ukc < S.ecdis.ukcLim));
  $('nZone').textContent = zone.name;
  $('ecRng').textContent = ecView.range + ' NM';
  $('ecDraft').textContent = `TE ${ownDraft(o).toFixed(1)} m${o.draft ? ' (exercice)' : ''} · Cb ${blockCoef(o).toFixed(2)} · squat ≈ ${S.sondeur.squat.toFixed(1)} m`;
  $('ecScTxt').textContent = S.ecdis.shades === 4 && (S.ecdis.shallow >= S.ecdis.safety || S.ecdis.deep <= S.ecdis.safety) ? 'contours peu profond / profond ramenés au contour de sécurité' : '';
  document.querySelectorAll<HTMLInputElement>('input[data-num]').forEach((el) => {
    const k = NUMS[el.dataset.num!];
    if (k && document.activeElement !== el) el.value = String(k.g());
  });
  document.querySelectorAll<HTMLButtonElement>('#ecLayers button, #ecLayers2 button').forEach((b) => b.classList.toggle('on', (S.ecdis.layers as Record<string, boolean>)[b.dataset.v!]));
  const info = pickedInfo().filter(Boolean);
  const pickHtml = info.length ? info.map((s, i) => (i ? `<div>${esc(s)}</div>` : `<b>${esc(s)}</b>`)).join('') : '<span class="dim">Outil Info : cliquez sur une cible AIS, une piste radar, une bouée ou le navire.</span>';
  if ($('ecPick').innerHTML !== pickHtml) $('ecPick').innerHTML = pickHtml;
  const rt = S.route;
  $('ecRouteTxt').textContent = rt ? `${rt.wps.length} point(s) tournant(s), segment actif ${rt.leg + 1}${S.ecdis.routeIssues.length ? ` · ${S.ecdis.routeIssues.length} danger(s) relevé(s)` : ''}${S.ecdis.tool === 'ROUTE' ? ' · outil tracé actif' : ''}` : '';
  $('nEnv').textContent = `Vent ${p3(e.windFrom)}°/${e.windKn} kn · Courant →${p3(e.curSet)}°/${e.curKn.toFixed(1)} kn · ${e.vis === 'poor' ? 'Brume' : 'Bonne visibilité'}${e.rain ? ' · Grains' : ''} · ${SCEN[S.scen].n}`;
  document.querySelectorAll<HTMLElement>('[data-seg]').forEach((sg) => {
    const k = SEGS[sg.dataset.seg!];
    if (!k) return;
    const v = k.g();
    sg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  });
  $('jrnBtn').classList.toggle('on', drawerTab === 'journal' && document.body.classList.contains('drawer-on'));
  document.querySelectorAll<HTMLButtonElement>('#tele button').forEach((b) => b.classList.toggle('on', +b.dataset.v! === o.tele));
  $('apBox').style.display = o.ap ? '' : 'none';
  $('manBox').style.display = o.ap ? 'none' : '';
  $('cmdTxt').textContent = p3(o.cmdHdg);
  $('rudTxt').textContent = fmtR(o.manRud) + '°';
  const sh = SHIPS[S.shipKey] ?? o.ship, eng = sh.engine;
  $('shipInfo').textContent = `${sh.n} · vitesse de service ${String(sh.max).replace('.', ',')} kn · `
    + (sh.mmg ? `modèle hydrodynamique MMG 3 DDL (${sh.src})` : `modèle de manœuvre de Nomoto (${sh.src})`)
    + (eng?.cpp ? '. Hélice à pas variable : passage en arrière sans arrêt de la machine.' : `. Renversement de marche : ${eng?.rev ?? 20} s d'attente moteur.`)
    + (sh.thruster ? ` ${sh.thruster.kW} kW au propulseur d'étrave (${sh.thruster.note}).` : '')
    + (sh !== o.ship ? ' Appliqué au lancement de l\'exercice.' : '');
  $('rngTxt').textContent = Rs.range + ' NM';
  $('trHTxt').textContent = p3(Rs.trialHdg) + '°';
  $('trSTxt').textContent = Rs.trialSpd + ' kn';
  const rem = trialRemaining();
  $('trCount').textContent = Rs.trial ? (rem > 0 ? `manœuvre dans ${fT(rem)}` : 'manœuvre immédiate') : '';
  $('trResp').textContent = Rs.trial ? `réponse du navire : ${fT(trialPathCached().resp)} pour prendre le cap et la vitesse d'essai` : '';
  const sliders: [string, number][] = [['gainSl', Rs.gain], ['seaSl', Math.round(seaLevel() * 100)], ['rainSl', Math.round(rainLevel() * 100)], ['tuneSl', Math.round(tuneLevel())]];
  for (const [id, val] of sliders) {
    const el = $in(id);
    if (document.activeElement !== el) el.value = String(val);
    $(id.replace('Sl', 'Txt')).textContent = String(val);
  }
  $('capTxt').textContent = `${S.tracks.length}/${TRACK_CAPACITY} cibles suivies`;

  // table des cibles
  if (!S.tracks.length) {
    $('arpaTable').innerHTML = "<p class=\"dim\">Aucune cible suivie. Cliquez sur un écho (ou touche A sous le curseur), ou activez une zone d'acquisition (onglet Radar).</p>";
  } else {
    let h = `<table class="t"><tr><th>N°</th><th>Src</th><th>Dist</th><th>Rlv</th><th>CPA</th><th>TCPA</th><th>BCR</th><th>Route</th><th>Vit</th>${Rs.trial ? '<th>CPA ess.</th>' : ''}</tr>`;
    for (const tr of [...S.tracks].sort((a, b) => a.n - b.n)) {
      if (!tr.est) continue;
      const ok = tr.state === 'TRK';
      h += `<tr data-n="${tr.n}" class="${S.sel === tr.n ? 'sel' : ''} ${tr.danger ? 'dg' : ''}"><td>${tr.n}${tr.state === 'ACQ' ? '…' : tr.state === 'LOST' ? ' ⚠' : ''}</td><td>${aisAssociated(tr) ? 'R+A' : 'RAD'}</td><td>${tr.range.toFixed(1)}</td><td>${p3(tr.brg)}</td>`
        + `<td>${ok ? tr.cpa.toFixed(2) : '—'}</td><td>${ok && isFinite(tr.tcpa) ? (tr.tcpa / 60).toFixed(1) : '—'}</td>`
        + `<td>${ok && tr.bcr !== null ? (tr.bcr >= 0 ? 'Av ' : 'Ar ') + Math.abs(tr.bcr).toFixed(1) : '—'}</td>`
        + `<td>${ok ? p3(tr.crs) : '—'}</td><td>${ok ? tr.spd.toFixed(1) : '—'}</td>`
        + (Rs.trial ? `<td>${ok && tr.trial ? (tr.trial.tcpa > 0 ? tr.trial.cpa.toFixed(2) : 'ouvre') : '—'}</td>` : '') + '</tr>';
    }
    $('arpaTable').innerHTML = h + '</table>';
  }
  const tr = S.tracks.find((k) => k.n === S.sel);
  if (tr && tr.est) {
    const t = S.targets.find((x) => x.id === tr.tid), ok = tr.state === 'TRK', age = S.t - tr.t0;
    const st = tr.state === 'ACQ' ? 'ACQUISITION' : tr.state === 'LOST' ? 'PERDUE' : age < STABLE_TIME ? 'TENDANCE' : 'PRÉDICTION';
    $('selCard').innerHTML = `<div class="card"><b>Cible ${tr.n}</b><span class="tag">${st}</span>
    <div class="kv"><span>Source</span><b>Radar (poursuite TT), suivie depuis ${fT(age)}${t && aisAssociated(tr) && t.ais ? ` · associée AIS ${esc(t.ais.name)} (MMSI ${t.ais.mmsi})` : ''}</b>
    <span>Distance / relèvement</span><b>${tr.range.toFixed(2)} NM / ${tr.brg.toFixed(1)}°T</b>
    <span>CPA / TCPA</span><b>${ok ? tr.cpa.toFixed(2) + ' NM / ' + (isFinite(tr.tcpa) ? fMin(tr.tcpa) : '—') : `disponible après ${ACQ_TIME} s`}</b>
    <span>Route / vitesse vraies</span><b>${ok ? p3(tr.crs) + '° / ' + tr.spd.toFixed(1) + ' kn (' + (Rs.stab === 'GND' ? 'fond' : 'surface') + ')' : '…'}</b>
    <span>Évolution du relèvement</span><b>${ok ? (tr.brate >= 0 ? '+' : '') + tr.brate.toFixed(2) + '°/min' : '…'}</b>
    <span>BCR / BCT</span><b>${ok && tr.bcr !== null && tr.bct !== null ? (tr.bcr >= 0 ? "sur l'avant " : "sur l'arrière ") + Math.abs(tr.bcr).toFixed(2) + ' NM / ' + fMin(tr.bct) : '—'}</b>
    ${Rs.trial && ok && tr.trial ? `<span style="color:var(--wn)">Essai CPA / TCPA</span><b style="color:var(--wn)">${tr.trial.tcpa > 0 ? tr.trial.cpa.toFixed(2) + ' NM / ' + fMin(tr.trial.tcpa) : 'distance croissante'}</b>` : ''}</div>
    <div style="margin-top:6px;font-size:12.5px"><span class="dim">Observation :</span> ${t ? esc(visual(t)) : '—'}</div></div>`;
  } else $('selCard').innerHTML = '';

  renderAlerts();
  $('log').innerHTML = S.log.slice(0, 60).map((l) => `<div class="${l.cls}">T+${fT(l.t)} ${esc(l.txt)}</div>`).join('');
  renderReport();
}

/** Souris sur la carte ECDIS : glisser pour déplacer, molette pour l'échelle, clic selon l'outil. */
function initEcdisInput(ec: HTMLCanvasElement): void {
  let down: { x: number; y: number; moved: boolean } | null = null;
  const pos = (ev: PointerEvent | WheelEvent) => { const rc = ec.getBoundingClientRect(); return { x: ev.clientX - rc.left, y: ev.clientY - rc.top }; };
  ec.addEventListener('pointerdown', (ev) => { const p = pos(ev); down = { ...p, moved: false }; ec.setPointerCapture(ev.pointerId); });
  ec.addEventListener('pointermove', (ev) => {
    const p = pos(ev); ecur.x = p.x; ecur.y = p.y;
    if (down && (down.moved || Math.hypot(p.x - down.x, p.y - down.y) > 5)) { pan(p.x - down.x, p.y - down.y); down = { ...p, moved: true }; }
  });
  ec.addEventListener('pointerleave', () => { ecur.x = null; ecur.y = null; });
  ec.addEventListener('pointerup', (ev) => {
    const p = pos(ev), d = down; down = null;
    if (!d || d.moved) return;
    const E = S.ecdis, w = fromScr(p.x, p.y), o = S.own;
    if (E.tool === 'INFO') setPicked(ecPickAt(p.x, p.y));
    else if (E.tool === 'EBL') { E.ebl = brgOf(w.x - o.x, w.y - o.y); E.vrm = Math.hypot(w.x - o.x, w.y - o.y); }
    else if (E.tool === 'ROUTE') {
      if (scrOnLand(p.x, p.y)) { logE('Point tournant refusé : à terre', 'warn'); return; }
      if (!S.route) S.route = { wps: [{ x: o.x, y: o.y }], leg: 0, xteLim: 1, show: true, maxXte: 0, tOver: 0 };
      S.route.wps.push(w);
      const ll = toLL(w.x, w.y);
      logE(`WP${S.route.wps.length - 1} ajouté : ${fmtLat(ll.lat)} ${fmtLon(ll.lon)}`);
      routeCheck();
    }
    upd();
  });
  ec.addEventListener('wheel', (ev) => { ev.preventDefault(); ecZoom(ev.deltaY > 0 ? 1 : -1); upd(); }, { passive: false });
}

export function initControls(canvas: HTMLCanvasElement, ec: HTMLCanvasElement): void {
  initEcdisInput(ec);
  document.querySelector('.lvgrid')!.innerHTML = Object.keys(LEVELS).map(Number).map((l) => {
    const list = Object.entries(SCEN).filter(([, s]) => s.lvl === l);
    return `<div class="lvcard"><div class="lvt">Niveau ${l} · ${esc(LEVELS[l])}</div><div class="lvn">${list.length} exercice${list.length > 1 ? 's' : ''}</div>`
      + list.map(([k, s]) => `<button data-v="${k}" title="${esc(s.d)}">${esc(s.n)}</button>`).join('') + '</div>';
  }).join('');
  $('tele').innerHTML = TELE.map((t, i) => `<button data-act="tele" data-v="${i}" class="${t.f < 0 ? 'ast' : ''}">${t.n}</button>`).reverse().join('');
  $('mTele').innerHTML = TELE.map((t, i) => `<button data-act="tele" data-v="${i}" class="${t.f < 0 ? 'ast' : t.f > 0 ? 'fw' : ''}">${t.n}</button>`).reverse().join('');
  // graduations du transmetteur du pupitre : un trait par cran
  $('dkTicks').innerHTML = TELE_A.map((a) => { const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180); return `<path d="M${(50 + s * 34).toFixed(1)} ${(52 - c * 34).toFixed(1)}L${(50 + s * 44).toFixed(1)} ${(52 - c * 44).toFixed(1)}"/>`; }).join('');
  setPalette(R().palette);
  // fenêtres : clic sur le fond pour fermer
  document.querySelectorAll<HTMLElement>('.ov').forEach((ov) => ov.addEventListener('pointerdown', (ev) => { if (ev.target === ov) closeOv(); }));
  $in('mRudSl').addEventListener('input', (e) => { setManRud(+(e.target as HTMLInputElement).value); $in('rudSl').value = String(S.own.manRud); upd(); });

  document.addEventListener('pointerdown', ensureAudio);
  document.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b) return;
    if (b.dataset.tab) { showTab(b.dataset.tab); return; }
    const sg = b.closest('[data-seg]') as HTMLElement | null;
    if (sg && b.dataset.v !== undefined && SEGS[sg.dataset.seg!]) { SEGS[sg.dataset.seg!].s(b.dataset.v); upd(); return; }
    if (b.dataset.act && ACT[b.dataset.act]) { ACT[b.dataset.act](b.dataset.v ?? '', b.dataset.to); upd(); }
  });
  // listes rafraîchies en continu : action dès l'appui
  $('arpaTable').addEventListener('pointerdown', (ev) => {
    const hd = (ev.target as HTMLElement).closest('th[data-sort]') as HTMLElement | null;
    if (hd) { tgtSort = hd.dataset.sort as TgtSort; upd(); return; }
    const tr = (ev.target as HTMLElement).closest('tr[data-n]') as HTMLElement | null;
    if (tr) { S.sel = +tr.dataset.n!; upd(); }
  });
  // débrief : moments clés, situation, cartes du bilan, curseur de temps
  const focusAt = (tid: number | undefined, t?: number) => {
    if (!RP.d) { if (!(S.over && openDebrief())) return; dbKeysFor = null; }
    if (tid !== undefined) RP.focus = tid;
    if (t !== undefined) { RP.playing = false; seek(t); }
    closeOv();
    if (currentView !== 'debrief') setView('debrief');
    upd();
  };
  $('dbKeys').addEventListener('pointerdown', (ev) => {
    const k = (ev.target as HTMLElement).closest('.k') as HTMLElement | null;
    if (k) focusAt(k.dataset.tid !== undefined ? +k.dataset.tid : undefined, +k.dataset.t!);
  });
  $('dbSit').addEventListener('pointerdown', (ev) => {
    const r = (ev.target as HTMLElement).closest('tr[data-tid]') as HTMLElement | null;
    if (r) { RP.focus = +r.dataset.tid!; upd(); }
  });
  $('report').addEventListener('pointerdown', (ev) => {
    const c = (ev.target as HTMLElement).closest('.card[data-tid]') as HTMLElement | null;
    if (!c) return;
    const tid = +c.dataset.tid!, e = S.enc[tid];
    focusAt(tid, e ? e.t0 : undefined);
  });
  $in('dbSlider').addEventListener('input', (ev) => {
    const d = RP.d;
    if (!d) return;
    RP.playing = false; seek(d.t0 + (+(ev.target as HTMLInputElement).value / 1000) * (d.t1 - d.t0));
  });
  $('alerts').addEventListener('pointerdown', (ev) => {
    const b = (ev.target as HTMLElement).closest('button[data-ack]') as HTMLElement | null;
    if (b) { ackAlert(b.dataset.ack!); upd(); }
  });
  $in('rudSl').addEventListener('input', (e) => { setManRud(+(e.target as HTMLInputElement).value); upd(); });
  $in('gainSl').addEventListener('input', (e) => { R().gain = +(e.target as HTMLInputElement).value; });
  $in('rcGain').addEventListener('input', (e) => { R().gain = +(e.target as HTMLInputElement).value; upd(); });
  $in('rcRain').addEventListener('input', (e) => { R().rain = +(e.target as HTMLInputElement).value; R().rainAuto = false; upd(); });
  $in('rcTune').addEventListener('input', (e) => { R().tune = +(e.target as HTMLInputElement).value; R().tuneAuto = false; upd(); });
  $in('rcSea').addEventListener('input', (e) => { R().sea = +(e.target as HTMLInputElement).value; R().seaAuto = false; upd(); });
  // HL : ligne de foi masquée tant que la touche est maintenue
  const hl = $('rcHL');
  hl.addEventListener('pointerdown', () => { R().hlOff = true; });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) hl.addEventListener(ev, () => { R().hlOff = false; });
  $('rcTgt').addEventListener('pointerdown', (ev) => {
    const hd = (ev.target as HTMLElement).closest('th[data-sort]') as HTMLElement | null;
    if (hd) { tgtSort = hd.dataset.sort as TgtSort; upd(); return; }
    const tr = (ev.target as HTMLElement).closest('tr[data-n]') as HTMLElement | null;
    if (tr) { S.sel = +tr.dataset.n!; upd(); }
  });
  window.addEventListener('resize', () => upd());
  $in('seaSl').addEventListener('input', (e) => { R().sea = +(e.target as HTMLInputElement).value; R().seaAuto = false; });
  $in('rainSl').addEventListener('input', (e) => { R().rain = +(e.target as HTMLInputElement).value; R().rainAuto = false; });
  $in('tuneSl').addEventListener('input', (e) => { R().tune = +(e.target as HTMLInputElement).value; R().tuneAuto = false; });
  document.querySelectorAll<HTMLInputElement>('input[data-num]').forEach((el) => el.addEventListener('change', () => {
    const k = NUMS[el.dataset.num!], v = parseFloat(el.value.replace(',', '.'));
    if (k && Number.isFinite(v)) k.s(v);
    el.blur(); upd();
  }));
  for (const id of ['wDir', 'wSpd', 'cDir', 'cSpd']) {
    $in(id).addEventListener('input', () => {
      const e = S.env;
      e.windFrom = +$in('wDir').value; e.windKn = +$in('wSpd').value; e.curSet = +$in('cDir').value; e.curKn = +$in('cSpd').value / 10;
      envTxt();
    });
  }

  // scope : curseur, clic, molette
  const setCursor = (ev: PointerEvent | MouseEvent) => {
    const rc = canvas.getBoundingClientRect();
    cursor.x = ev.clientX - rc.left; cursor.y = ev.clientY - rc.top;
  };
  const nearHandle = () => {
    if (eblUI.sel === null) return false;
    const h = eblHandle(eblUI.sel);
    return !!h && Math.hypot(h[0] - cursor.x!, h[1] - cursor.y!) < 14;
  };
  canvas.addEventListener('pointermove', (ev) => {
    setCursor(ev);
    if (eblUI.drag && eblUI.sel !== null) { R().ebl[eblUI.sel] = brgFromOwn(cursor.x!, cursor.y!); canvas.style.cursor = 'grabbing'; return; }
    canvas.style.cursor = hotAt(cursor.x!, cursor.y!) ? 'pointer' : nearHandle() ? 'grab' : eblHit(cursor.x!, cursor.y!) !== null ? 'pointer' : '';
  });
  const endDrag = () => { if (eblUI.drag) { eblUI.drag = false; upd(); } };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  // clic droit : le navire vient à l'endroit du clic (décentrage)
  canvas.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    setCursor(ev);
    const G = geo(), K = G.inv(cursor.x!, cursor.y!), C = G.inv(G.cx, G.cy), Rr = R(), o = S.own;
    if (Math.hypot(cursor.x! - G.cx, cursor.y! - G.cy) > G.Rr) return;
    if (Rr.motion === 'TM') { Rr.tmC = { x: o.x - K.x + C.x, y: o.y - K.y + C.y }; tmMode = 'OFF'; }
    else { Rr.offMode = 'CUR'; Rr.off = { x: C.x - K.x, y: C.y - K.y }; }
    upd();
  });
  canvas.addEventListener('pointerleave', () => { cursor.x = null; cursor.y = null; });
  canvas.addEventListener('pointerdown', (ev) => {
    setCursor(ev);
    const hs = hotAt(cursor.x!, cursor.y!);
    if (hs) { HOT[hs](); upd(); return; }
    if (ev.button !== 0) return;
    // EBL : saisir la poignée pour l'orienter, ou cliquer sur le trait pour faire apparaître la poignée
    if (nearHandle()) { eblUI.drag = true; canvas.setPointerCapture(ev.pointerId); upd(); return; }
    const hit = eblHit(cursor.x!, cursor.y!);
    if (hit !== null) { eblUI.sel = hit; upd(); return; }
    eblUI.sel = null;
    const p = pickAt(cursor.x!, cursor.y!);
    if (p) acquireOrSelect(p);
    else {
      const rel = cursorRel(), tool = R().tool;
      if (rel) {
        if (tool === 'EV1' && !radarConsole.on) setEV(0, rel);
        else if (tool === 'EV2' && !radarConsole.on) setEV(1, rel);
        else if (tool === 'PI') setPI(rel);
      }
    }
    upd();
  });
  canvas.addEventListener('wheel', (ev) => { ev.preventDefault(); rangeStep(ev.deltaY > 0 ? 1 : -1); upd(); }, { passive: false });

  // clavier
  document.addEventListener('keydown', (ev) => {
    const tg = ev.target as HTMLElement;
    if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'SELECT' || tg.tagName === 'TEXTAREA')) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    ensureAudio();
    const k = ev.key;
    let done = true;
    if (k === 'Escape') { if (ovOpen) closeOv(); else if (document.body.classList.contains('set-open')) toggleSettings(false); else if (deskPop) setPop(''); else closeDrawer(); ev.preventDefault(); upd(); return; }
    if (k === '?') { if (ovOpen === 'ovHelp') closeOv(); else openOv('ovHelp'); ev.preventDefault(); return; }
    if (ovOpen) return; // fenêtre ouverte : pas de raccourcis
    if (currentView === 'debrief' && RP.d && [' ', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) {
      if (k === ' ') togglePlay();
      else if (k === 'ArrowLeft') { if (ev.shiftKey) seek(RP.t - 30); else stepKey(-1); }
      else if (k === 'ArrowRight') { if (ev.shiftKey) seek(RP.t + 30); else stepKey(1); }
      else if (k === 'Home') seek(RP.d.t0);
      else seek(RP.d.t1);
      ev.preventDefault(); upd(); return;
    }
    if (k === ' ') ACT.play('');
    else if (k === 'ArrowLeft') { if (S.own.ap) stepHdg(ev.shiftKey ? -10 : -1); else setManRud(S.own.manRud - (ev.shiftKey ? 10 : 5)); }
    else if (k === 'ArrowRight') { if (S.own.ap) stepHdg(ev.shiftKey ? 10 : 1); else setManRud(S.own.manRud + (ev.shiftKey ? 10 : 5)); }
    else if (k === 'w' || k === 'W') setThr((S.own.thr ?? 0) - 0.5);
    else if (k === 'c' || k === 'C') setThr((S.own.thr ?? 0) + 0.5);
    else if (k === 'ArrowUp') stepTele(1);
    else if (k === 'ArrowDown') stepTele(-1);
    else if (k === '+' || k === '=') rangeStep(1);
    else if (k === '-' || k === '_') rangeStep(-1);
    else if (k === 'a' || k === 'A') { if (cursor.x !== null && cursor.y !== null) { const p = pickAt(cursor.x, cursor.y); if (p) acquireOrSelect(p); } }
    else if (k === 'Delete' || k === 'Backspace') ACT.dropSel('');
    else if (k === '1' || k === '2') { const c = cursorRel(); if (c) setEV(k === '1' ? 0 : 1, c); }
    else if (k === 'p' || k === 'P') { const c = cursorRel(); if (c) setPI(c); }
    else if (k === 'o' || k === 'O') { if (R().offMode === 'OFF') { R().offMode = 'CUR'; offAtCursor(); } else R().offMode = 'OFF'; }
    else if (k === 'm' || k === 'M') setMotion(R().motion === 'RM' ? 'TM' : 'RM');
    else if (k === 'n' || k === 'N') { const seq: RadarSettings['orient'][] = R().motion === 'TM' ? ['NU', 'CU'] : ['NU', 'CU', 'HU']; setOrient(seq[(seq.indexOf(R().orient) + 1) % seq.length]); }
    else if (k === 't' || k === 'T') setTrial(!R().trial);
    else if (k === 'Enter') ackAll();
    else if (k === 'v' || k === 'V') setView(CYCLE[(Math.max(-1, CYCLE.indexOf(currentView)) + 1) % CYCLE.length]);
    else if (k === 'q' || k === 'Q') lookBy(ev.shiftKey ? -2 : -10);
    else if (k === 'd' || k === 'D') lookBy(ev.shiftKey ? 2 : 10);
    else if (k === 'z' || k === 'Z') { look.rel = 0; look.aft = false; }
    else if (k === 'x' || k === 'X') { look.aft = !look.aft; look.rel = 0; }
    else if (k === 'b' || k === 'B') look.binoc = !look.binoc;
    else if (k === 'i' || k === 'I') look.inst = !look.inst;
    else if (k === 'e' || k === 'E') centreOnOwn();
    else done = false;
    if (done) { ev.preventDefault(); upd(); }
  });

  setInterval(soundTick, 1000);
  syncEnv();
  // écran de départ : choix de l'exercice
  openOv('ovExo');
}
