/**
 * Vue ECDIS (canvas 2D), nord en haut, mouvement vrai.
 *
 * Présentation inspirée de la bibliothèque de présentation S-52 (couleurs de fonds, terre chamois de jour,
 * magenta pour le DST, contour de sécurité renforcé), sans prétendre à la conformité : carte schématique
 * d'entraînement, non destinée à la navigation.
 *
 * Paramètres de sécurité (sim/securite.ts) : deux ou quatre teintes de fonds, contours peu profond / de sécurité /
 * profond, sondes plus faibles que la profondeur de sécurité renforcées, secteur anti-échouement, sondeur UKC.
 *
 * Fluidité : les couches lourdes sont précalculées une fois par carte / palette / contour de sécurité
 * (image des zones de profondeur, Path2D de la terre et des isobathes en coordonnées géographiques, dessinés
 * avec une seule transformation affine) ; seules les couches dynamiques sont recalculées à chaque image.
 */
import { MONO, SANS } from './theme';
import { lightColour } from '../sim/visual';
import { S, ownDraft } from '../core/state';
import { D2R, brgOf, clamp, n360, p3, vec } from '../core/util';
import { fmtLat, fmtLon, toLL, toXY } from '../core/geo';
import { CHART, contours, depthAt, inPoly, polyLength, pointAt, tssAt, type XY } from '../sim/chart';
import { legData } from '../sim/route';
import { trueV } from '../sim/radar';
import { aisAssociated, aisLost, aisPos } from '../sim/ais';
import { isUnackedDanger } from '../sim/alerts';
import { predicted } from '../sim/predict';
import { SOUNDER_SPAN, agSector, shadeOf } from '../sim/securite';

type PalKey = 'DAY' | 'NIGHT';
interface EPal {
  deep: string; md: string; ms: string; vs: string; it: string; land: string; coast: string; contour: string; safety: string;
  mag: string; text: string; dim: string; own: string; ais: string; arpa: string; route: string; danger: string;
  hud: string; hudTxt: string; grid: string; ebl: string;
}
/** Couleurs inspirées des tables S-52 (jour), adaptées pour la nuit. */
export const EPAL: Record<PalKey, EPal> = {
  DAY: { deep: '#d4eaee', md: '#bad5e1', ms: '#98c5f2', vs: '#73b6ef', it: '#83b295', land: '#c9b97a', coast: '#525a5c', contour: '#7d8b93', safety: '#1d2326',
    mag: '#c545c3', text: '#0b1a24', dim: '#3b4a55', own: '#000000', ais: '#1e1e1e', arpa: '#c76b00', route: '#e0521f', danger: '#e01f1f',
    hud: 'rgba(255,255,255,.86)', hudTxt: '#0b1a24', grid: 'rgba(60,80,95,.35)', ebl: '#0a6b3a' },
  NIGHT: { deep: '#1a1a1a', md: '#222a32', ms: '#2c3a4a', vs: '#385068', it: '#344638', land: '#584e34', coast: '#98a2a6', contour: '#6a7a88', safety: '#bed2e0',
    mag: '#d26ed0', text: '#e2ffff', dim: '#a4bed0', own: '#e8ffff', ais: '#e6feff', arpa: '#ffbd37', route: '#ff834d', danger: '#ff3b3b',
    hud: 'rgba(0,0,0,.86)', hudTxt: '#e2ffff', grid: 'rgba(80,95,105,.16)', ebl: '#92ffca' },
};

export const E_RANGES = [0.25, 0.5, 0.75, 1.5, 3, 6, 12, 24];

let cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D;
let W = 0, H = 0, DPR = 1;
/** Caméra : centre (NM), demi-hauteur affichée (NM), suivi du porteur, avance du centre sur la route (fraction de l'échelle). */
interface View { cx: number; cy: number; range: number; follow: boolean; lead: number }
export let view: View = { cx: 0, cy: 0, range: 6, follow: true, lead: 0.35 };
/** Dessin en cours dans l'ECDIS incrusté (vue visuelle). */
let isMini = false;
/** Vue ECDIS sur ordinateur : bandeau dédié à droite (controls.ts) ; la carte ne dessine plus les cartouches qu'il reprend. */
export const ecdisConsole = { on: false };
export const ecur: { x: number | null; y: number | null } = { x: null, y: null };
/** Objet sélectionné à la souris (outil Info). */
export let picked: { kind: 'ais' | 'arpa' | 'mark' | 'own'; id: string | number } | null = null;

export function initEcdis(canvas: HTMLCanvasElement): void {
  cv = canvas;
  ctx = canvas.getContext('2d')!;
  new ResizeObserver(resize).observe(cv);
  resize();
}

function resize(): void {
  const r = cv.getBoundingClientRect();
  DPR = window.devicePixelRatio || 1;
  W = r.width; H = r.height;
  cv.width = Math.max(1, Math.round(W * DPR)); cv.height = Math.max(1, Math.round(H * DPR));
}

/** Pixels par mille. */
const kpx = () => H / 2 / view.range;
/** Géographique (NM) → écran (px CSS). */
export function toScr(x: number, y: number): [number, number] {
  const k = kpx();
  return [W / 2 + (x - view.cx) * k, H / 2 - (y - view.cy) * k];
}
/** Écran (px CSS) → géographique (NM). */
export function fromScr(px: number, py: number): XY {
  const k = kpx();
  return { x: view.cx + (px - W / 2) / k, y: view.cy - (py - H / 2) / k };
}

export function zoom(d: number): void {
  const i = clamp(E_RANGES.indexOf(view.range) + d, 0, E_RANGES.length - 1);
  view.range = E_RANGES[i];
}
export function centreOnOwn(): void { view.follow = true; }
export function pan(dxPx: number, dyPx: number): void {
  const k = kpx();
  view.follow = false; view.cx -= dxPx / k; view.cy += dyPx / k;
}

// ---------------------------------------------------------------- caches

let cacheKey = '';
let depthImg: HTMLCanvasElement | null = null;
let landPath: Path2D | null = null, urbanPath: Path2D | null = null;
let isoPaths: { level: number; path: Path2D }[] = [];
let hatch: CanvasPattern | null = null;

function ensureCaches(pal: EPal, palKey: PalKey): void {
  const E = S.ecdis, key = `${CHART.key}|${palKey}|${E.safety}|${E.shallow}|${E.deep}|${E.shades}`;
  if (key === cacheKey) return;
  cacheKey = key;
  // terre
  landPath = new Path2D();
  for (const r of CHART.land) { r.forEach((p, i) => (i ? landPath!.lineTo(p.x, p.y) : landPath!.moveTo(p.x, p.y))); landPath.closePath(); }
  // zones bâties (teinte foncée de la terre)
  urbanPath = new Path2D();
  for (const u of CHART.urban) { u.poly.forEach((p, i) => (i ? urbanPath!.lineTo(p.x, p.y) : urbanPath!.moveTo(p.x, p.y))); urbanPath.closePath(); }
  // isobathes
  isoPaths = [];
  const levels = Array.from(new Set(E.shades === 4 ? [Math.min(E.shallow, E.safety), E.safety, Math.max(E.deep, E.safety), 10, 20] : [E.safety, 10, 20]))
    .filter((v) => v > 0).sort((a, b) => a - b);
  for (const lv of levels) {
    const seg = contours(lv), p = new Path2D();
    for (let i = 0; i < seg.length; i += 4) { p.moveTo(seg[i], seg[i + 1]); p.lineTo(seg[i + 2], seg[i + 3]); }
    isoPaths.push({ level: lv, path: p });
  }
  // zones de profondeur (image suréchantillonnée ×3 de la grille)
  depthImg = null;
  const g = CHART.grid;
  if (g) {
    const f = 3, w = (g.nx - 1) * f, h = (g.ny - 1) * f, c = document.createElement('canvas');
    c.width = w; c.height = h;
    const cx = c.getContext('2d')!, img = cx.createImageData(w, h);
    const rgb = (s: string) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    const C: Record<string, number[]> = { it: rgb(pal.it), vs: rgb(pal.vs), ms: rgb(pal.ms), md: rgb(pal.md), dw: rgb(pal.deep), land: rgb(pal.land) };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = g.x0 + (i / f) * g.dx, y = g.y0 + ((h - 1 - j) / f) * g.dx, d = depthAt(x, y);
      const col = C[shadeOf(d, E)];
      const o = (j * w + i) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    depthImg = c;
  }
  // hachures des zones de séparation
  const hc = document.createElement('canvas');
  hc.width = 10; hc.height = 10;
  const hx = hc.getContext('2d')!;
  hx.strokeStyle = pal.mag; hx.globalAlpha = 0.55; hx.lineWidth = 1.2;
  hx.beginPath(); hx.moveTo(0, 10); hx.lineTo(10, 0); hx.moveTo(-2, 2); hx.lineTo(2, -2); hx.moveTo(8, 12); hx.lineTo(12, 8); hx.stroke();
  hatch = ctx.createPattern(hc, 'repeat');
}

/** Transformation canvas : coordonnées géographiques (NM) → pixels physiques. */
function worldTransform(): void {
  const k = kpx();
  ctx.setTransform(DPR * k, 0, 0, -DPR * k, DPR * (W / 2 - view.cx * k), DPR * (H / 2 + view.cy * k));
}
function screenTransform(): void { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }

function polyPath(pts: XY[], close = true): void {
  ctx.beginPath();
  pts.forEach((p, i) => { const q = toScr(p.x, p.y); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
  if (close) ctx.closePath();
}
function line(a: [number, number], b: [number, number]): void { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }

// ---------------------------------------------------------------- dessin

export function drawEcdis(): void {
  if (!W || !H) return;
  const palKey = S.radar.palette, pal = EPAL[palKey], o = S.own, E = S.ecdis, k = kpx();
  ensureCaches(pal, palKey);
  if (view.follow) {
    const sog = Math.hypot(o.vx, o.vy), cog = sog > 0.5 ? brgOf(o.vx, o.vy) : o.hdg, v = vec(cog, view.range * view.lead);
    view.cx = o.x + v.x; view.cy = o.y + v.y;
  }
  const fs = clamp(Math.min(W, H) / 70, 10, 13);
  screenTransform();
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.deep; ctx.fillRect(0, 0, W, H);

  // zones de profondeur, isobathes, terre (coordonnées géographiques)
  const g = CHART.grid;
  if (g && depthImg && E.layers.depth) {
    const a = toScr(g.x0, g.y0 + (g.ny - 1) * g.dx);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(depthImg, a[0], a[1], (g.nx - 1) * g.dx * k, (g.ny - 1) * g.dx * k);
  }
  worldTransform();
  if (E.layers.depth) {
    for (const iso of isoPaths) {
      const sc = iso.level === E.safety;
      ctx.strokeStyle = sc ? pal.safety : pal.contour; ctx.lineWidth = (sc ? 2.2 : 0.8) / k;
      ctx.stroke(iso.path);
    }
  }
  if (landPath) {
    ctx.fillStyle = pal.land; ctx.fill(landPath, 'evenodd');
    ctx.strokeStyle = pal.coast; ctx.lineWidth = 1.2 / k; ctx.stroke(landPath);
    if (urbanPath && CHART.urban.length) { ctx.globalAlpha = 0.22; ctx.fillStyle = pal.coast; ctx.fill(urbanPath); ctx.globalAlpha = 1; }
  }
  screenTransform();

  drawGraticule(pal, fs);
  if (E.layers.tss) drawTss(pal, fs, k);
  drawBanks(pal, fs);
  if (E.layers.soundings && E.layers.depth) drawSoundings(pal, fs);
  drawDangers(pal, fs);
  drawMarks(pal, fs);
  drawRoute(pal, fs);
  drawTrack(pal);
  drawTargets(pal, fs);
  if (E.layers.ag && CHART.grid) drawAgSector(pal);
  drawOwn(pal, k);
  if (!isMini) drawEbl(pal, k);
  if (isMini) drawMiniHud(pal, fs);
  else {
    drawHud(pal, fs);
    // avec le bandeau, le sondeur quitte la carte pour l'onglet Safety du bandeau
    if (ecdisConsole.on) drawSounderPanel(pal, fs);
    else if (E.layers.sounder) {
      const w = clamp(W * 0.26, 210, 300), h = clamp(H * 0.2, 104, 150);
      drawSounder(pal, fs, 6, H - fs * 2.6 - 16 - h, w, h, pal.hud);
    }
  }
}

// ---------------------------------------------------------------- paramètres de sécurité

/**
 * Sondes (lues dans la grille de fonds, sur un quadrillage géographique fixe pour qu'elles ne glissent pas) :
 * celles qui sont plus faibles que la profondeur de sécurité en noir (texte), les autres en gris (S-52).
 */
function drawSoundings(pal: EPal, fs: number): void {
  const g = CHART.grid;
  if (!g || view.range > 3) return;
  const k = kpx(), step = [0.05, 0.1, 0.2, 0.25, 0.5, 1].find((v) => v * k >= fs * 7) ?? 1;
  const a = fromScr(0, H), b = fromScr(W, 0), sd = S.ecdis.safetyDepth;
  ctx.font = `${fs * 0.82}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let n = 0;
  for (let y = Math.ceil(a.y / step) * step; y <= b.y && n < 600; y += step) {
    for (let x = Math.ceil(a.x / step) * step; x <= b.x && n < 600; x += step) {
      // décalage d'une rangée sur deux pour un semis moins régulier
      const xx = x + (Math.round(y / step) % 2 ? step / 2 : 0), d = depthAt(xx, y);
      if (d <= 0 || d > 200) continue;
      const q = toScr(xx, y), shallow = d < sd;
      ctx.fillStyle = shallow ? pal.text : pal.dim; ctx.globalAlpha = shallow ? 1 : 0.7;
      ctx.font = `${shallow ? '600 ' : ''}${fs * 0.82}px ${MONO}`;
      ctx.fillText(d < 31 ? d.toFixed(1).replace('.', ',').replace(/,0$/, '') : d.toFixed(0), q[0], q[1]);
      n++;
    }
  }
  ctx.globalAlpha = 1;
}

/** Secteur anti-échouement : tireté, rouge quand un point du secteur passe sous le contour de sécurité. */
function drawAgSector(pal: EPal): void {
  const sec = agSector(), hit = S.sondeur.agHit;
  polyPath(sec.poly);
  ctx.strokeStyle = hit ? pal.danger : pal.dim; ctx.lineWidth = hit ? 1.6 : 1; ctx.setLineDash([6, 4]);
  ctx.stroke(); ctx.setLineDash([]);
  if (hit) {
    ctx.globalAlpha = 0.12; ctx.fillStyle = pal.danger; ctx.fill(); ctx.globalAlpha = 1;
    const q = toScr(hit.x, hit.y);
    ctx.strokeStyle = pal.danger; ctx.lineWidth = 2;
    line([q[0] - 6, q[1] - 6], [q[0] + 6, q[1] + 6]); line([q[0] - 6, q[1] + 6], [q[0] + 6, q[1] - 6]);
  }
}

/**
 * Sondeur (cartouche en bas à gauche) : hauteur d'eau sous la quille sur 10 min (quille en haut), squat estimé
 * en trait plein, limite UKC (squat + limite) en tireté, valeurs numériques.
 */
function drawSounder(pal: EPal, fs: number, x0: number, y0: number, w: number, h: number, bg: string, fg = pal.hudTxt): void {
  const sd = S.sondeur, E = S.ecdis, draft = ownDraft();
  const top = fs * 2.7, ph = h - top - 6;
  const alarm = sd.depth < 200 && sd.ukc < E.ukcLim;
  ctx.fillStyle = bg; ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = alarm ? pal.danger : pal.grid; ctx.lineWidth = alarm ? 2 : 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.font = `600 ${fs * 0.85}px ${MONO}`; ctx.fillStyle = alarm ? pal.danger : fg;
  const deep = sd.depth >= 200;
  ctx.fillText(deep ? 'SONDEUR  fonds > 200 m' : `SONDEUR  UKC ${sd.ukc.toFixed(1)} m`, x0 + 6, y0 + 4);
  ctx.font = `${fs * 0.78}px ${MONO}`; ctx.fillStyle = fg;
  ctx.fillText(deep ? `TE ${draft.toFixed(1)} m · limite UKC ${E.ukcLim} m` : `fonds ${sd.depth.toFixed(1)} · TE ${draft.toFixed(1)} · squat ≈ ${sd.squat.toFixed(1)} m`, x0 + 6, y0 + 4 + fs * 1.15);
  if (deep || sd.hist.length < 1) return;
  // échelle verticale sous la quille (comme un sondeur dont le transducteur est à la quille) : 0 en haut
  const px0 = x0 + 6, pw = w - 12, py0 = y0 + top;
  const maxU = Math.min(60, Math.max(2 * E.ukcLim + sd.squat + 1, ...sd.hist.map((p) => p.d - draft)) * 1.25);
  const Y = (u: number) => py0 + (clamp(u, 0, maxU) / maxU) * ph, X = (t: number) => px0 + pw - ((S.t - t) / SOUNDER_SPAN) * pw;
  ctx.save(); ctx.beginPath(); ctx.rect(px0, py0, pw, ph); ctx.clip();
  // fond
  ctx.beginPath(); ctx.moveTo(X(sd.hist[0].t), py0 + ph);
  for (const p of sd.hist) ctx.lineTo(X(p.t), Y(p.d - draft));
  ctx.lineTo(X(S.t), Y(sd.depth - draft)); ctx.lineTo(X(S.t), py0 + ph); ctx.closePath();
  ctx.fillStyle = pal.land; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = pal.coast; ctx.lineWidth = 1.2; ctx.stroke();
  // squat estimé (enfoncement sous la quille au repos) et limite UKC
  ctx.strokeStyle = pal.text; ctx.lineWidth = 1.4;
  ctx.beginPath(); sd.hist.forEach((p, i) => (i ? ctx.lineTo(X(p.t), Y(p.sq)) : ctx.moveTo(X(p.t), Y(p.sq)))); ctx.lineTo(X(S.t), Y(sd.squat)); ctx.stroke();
  ctx.strokeStyle = alarm ? pal.danger : pal.route; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
  line([px0, Y(sd.squat + E.ukcLim)], [px0 + pw, Y(sd.squat + E.ukcLim)]); ctx.setLineDash([]);
  ctx.restore();
  ctx.font = `${fs * 0.7}px ${MONO}`; ctx.fillStyle = pal.dim; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('quille', px0 + 2, py0 + 1);
  ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
  ctx.fillText(`${maxU.toFixed(0)} m sous quille · 10 min`, px0 + pw - 2, py0 + ph - 1);
}

/** Couleur d'une variable CSS de la palette (bandeau ECDIS), relue au changement de palette. */
const cssCache: Record<string, string> = {};
function cssVar(name: string): string {
  const k = S.radar.palette + name;
  return (cssCache[k] ??= getComputedStyle(document.body).getPropertyValue(name).trim() || '#808080');
}

/** Sondeur dans l'onglet Safety du bandeau ECDIS (canvas #ecSounder), aux couleurs du bandeau. */
const snd = { cv: null as HTMLCanvasElement | null, ctx: null as CanvasRenderingContext2D | null };
function drawSounderPanel(pal: EPal, fs: number): void {
  snd.cv ??= document.getElementById('ecSounder') as HTMLCanvasElement | null;
  const c = snd.cv;
  if (!c || c.offsetParent === null) return;
  const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (!r.width || !r.height) return;
  const pw = Math.round(r.width * dpr), ph = Math.round(r.height * dpr);
  if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
  snd.ctx ??= c.getContext('2d');
  const save = { ctx, W, H };
  ctx = snd.ctx!; W = r.width; H = r.height;
  try {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawSounder(pal, Math.max(fs, 12), 0, 0, W, H, cssVar('--pn2'), cssVar('--tx'));
  } finally { ({ ctx, W, H } = save); }
}

// ---------------------------------------------------------------- ECDIS incrusté (vue visuelle)

export const mini = { cv: null as HTMLCanvasElement | null, ctx: null as CanvasRenderingContext2D | null, W: 0, H: 0, DPR: 1,
  view: { cx: 0, cy: 0, range: 0.5, follow: true, lead: 0.12 } as View, mode: 'AUTO' as 'AUTO' | number };
const MINI_STEPS: ('AUTO' | number)[] = ['AUTO', 0.25, 0.5, 0.75, 1.5, 3];

export function initMini(canvas: HTMLCanvasElement): void {
  mini.cv = canvas; mini.ctx = canvas.getContext('2d')!;
  const rs = () => {
    // taille de mise en page (clientWidth) : l'écran du pupitre est incliné en perspective (V3.9)
    const r = { width: canvas.clientWidth, height: canvas.clientHeight };
    mini.DPR = Math.min(2, window.devicePixelRatio || 1); mini.W = r.width; mini.H = r.height;
    canvas.width = Math.max(1, Math.round(r.width * mini.DPR)); canvas.height = Math.max(1, Math.round(r.height * mini.DPR));
  };
  new ResizeObserver(rs).observe(canvas);
  rs();
}
/** Clic sur l'incrustation : échelle suivante (AUTO, puis échelles fixes). */
export function miniCycle(): void { mini.mode = MINI_STEPS[(MINI_STEPS.indexOf(mini.mode) + 1) % MINI_STEPS.length]; }
/** Échelle automatique de l'incrustation : zoom sur le navire quand il manœuvre à faible vitesse. */
export function miniAutoRange(sog: number): number { return sog < 2.5 ? 0.25 : sog < 5 ? 0.5 : sog < 9 ? 0.75 : 1.5; }

export function drawMini(): void {
  if (!mini.cv || !mini.ctx || mini.cv.offsetParent === null || !mini.W || !mini.H) return;
  const o = S.own;
  mini.view.range = mini.mode === 'AUTO' ? miniAutoRange(Math.hypot(o.vx, o.vy)) : mini.mode;
  const save = { cv, ctx, W, H, DPR, view };
  cv = mini.cv; ctx = mini.ctx; W = mini.W; H = mini.H; DPR = mini.DPR; view = mini.view; isMini = true;
  try { drawEcdis(); } finally { ({ cv, ctx, W, H, DPR, view } = save); isMini = false; }
}

function drawMiniHud(pal: EPal, fs: number): void {
  const o = S.own, E = S.ecdis, sog = Math.hypot(o.vx, o.vy);
  ctx.font = `600 ${fs * 0.85}px ${MONO}`;
  box(4, 4, [
    `ECDIS ${view.range} NM${mini.mode === 'AUTO' ? ' AUTO' : ''}`,
    `VF ${sog.toFixed(1)} kn  ROT ${(o.rot * 60 >= 0 ? '+' : '') + Math.round(o.rot * 60)}°/min`,
    E.pred > 0 ? `Prédicteur ${E.pred >= 60 ? E.pred / 60 + ' min' : E.pred + ' s'}` : 'Prédicteur arrêté',
  ], pal, fs * 0.85, 'left', pal.text);
  ctx.font = `${fs * 0.68}px ${SANS}`;
  box(4, H - fs * 1.3 - 6, ['CARTE SCHÉMATIQUE — NON DESTINÉE À LA NAVIGATION'], pal, fs * 0.68, 'left', pal.danger);
}

function drawGraticule(pal: EPal, fs: number): void {
  const tl = toLL(fromScr(0, 0).x, fromScr(0, 0).y), br = toLL(fromScr(W, H).x, fromScr(W, H).y);
  const spanMin = (tl.lat - br.lat) * 60, step = spanMin > 40 ? 10 : spanMin > 16 ? 5 : spanMin > 6 ? 2 : spanMin > 2.5 ? 1 : spanMin > 1 ? 0.5 : 0.2;
  ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.fillStyle = pal.dim;
  ctx.font = `${fs * 0.8}px ${MONO}`;
  const lat0 = Math.ceil((br.lat * 60) / step) * step, lon0 = Math.ceil((tl.lon * 60) / step) * step;
  const toS = (lat: number, lon: number) => { const p = toXY(lat, lon); return toScr(p.x, p.y); };
  ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  for (let m = lat0; m <= tl.lat * 60; m += step) {
    const y = toS(m / 60, tl.lon)[1];
    line([0, y], [W, y]);
    ctx.fillText(fmtLat(m / 60).replace(/,0+'/, "'"), 4, y - 1);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let m = lon0; m <= br.lon * 60; m += step) {
    const x = toS(tl.lat, m / 60)[0];
    line([x, 0], [x, H]);
    ctx.fillText(fmtLon(m / 60).replace(/,0+'/, "'"), x, H - fs * 3.2);
  }
}

function drawTss(pal: EPal, fs: number, k: number): void {
  // chenaux (R9) : limites en tirets gris, axe en pointillés, nom
  for (const f of CHART.fairways) {
    ctx.strokeStyle = pal.text; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.1; ctx.setLineDash([8, 6]);
    polyPath(f.poly); ctx.stroke();
    ctx.setLineDash([2, 6]); polyPath(f.axis, false); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (S.ecdis.layers.names) {
      const a = f.axis[0], b = f.axis[1], q = toScr((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.fillStyle = pal.text; ctx.font = `600 ${fs * 0.8}px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(`${f.name} (${f.depth} m)`, q[0], q[1] - 8);
    }
  }
  // zones de séparation : hachures magenta
  for (const z of CHART.zones) {
    polyPath(z.poly);
    if (hatch) { ctx.fillStyle = hatch; ctx.fill(); }
    ctx.strokeStyle = pal.mag; ctx.lineWidth = 1.3; ctx.setLineDash([]); ctx.stroke();
  }
  // limites des voies : tirets magenta ; ligne de séparation : trait large
  ctx.strokeStyle = pal.mag; ctx.lineWidth = 1.4; ctx.setLineDash([10, 6]);
  for (const l of CHART.lanes) for (const p of l.polys) { polyPath(p); ctx.stroke(); }
  ctx.setLineDash([]);
  // zones de prudence : limite en tirets longs, symbole « ! » au centre
  ctx.lineWidth = 1.2; ctx.setLineDash([14, 5, 3, 5]);
  for (const z of CHART.prec) {
    polyPath(z.poly); ctx.stroke();
    const c = z.poly.reduce((s, p) => ({ x: s.x + p.x / z.poly.length, y: s.y + p.y / z.poly.length }), { x: 0, y: 0 }), q = toScr(c.x, c.y), r = fs * 0.9;
    ctx.save(); ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(q[0], q[1] - r); ctx.lineTo(q[0] + r, q[1] + r * 0.75); ctx.lineTo(q[0] - r, q[1] + r * 0.75); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = pal.mag; ctx.font = `700 ${fs}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', q[0], q[1] + r * 0.15);
    if (S.ecdis.layers.names) { ctx.font = `600 ${fs * 0.8}px ${SANS}`; ctx.fillText(z.name, q[0], q[1] + r * 2); }
    ctx.restore();
  }
  // mouillages : cercle en tirets, ancre
  ctx.setLineDash([6, 4]);
  for (const a of CHART.anch) {
    const q = toScr(a.x, a.y), rr = a.r * k;
    ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(4, rr), 0, 7); ctx.stroke();
    ctx.save(); ctx.setLineDash([]); ctx.fillStyle = pal.mag; ctx.font = `700 ${fs * 1.1}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚓', q[0], q[1]); if (S.ecdis.layers.names) { ctx.font = `600 ${fs * 0.8}px ${SANS}`; ctx.fillText(a.name, q[0], q[1] + Math.max(4, rr) + fs * 0.8); }
    ctx.restore();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.55; ctx.lineWidth = 5;
  for (const pl of CHART.lines) { polyPath(pl, false); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // zones de navigation côtière
  ctx.lineWidth = 1.2; ctx.setLineDash([3, 5]);
  ctx.fillStyle = pal.mag; ctx.font = `600 ${fs * 0.85}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const z of CHART.itz) {
    const a = toScr(z.poly[0].x, z.poly[0].y), b = toScr(z.poly[1].x, z.poly[1].y);
    line(a, b);
    ctx.fillText('ZNC', (a[0] + b[0]) / 2 - 18, (a[1] + b[1]) / 2);
  }
  // route en eau profonde
  ctx.strokeStyle = pal.dim; ctx.setLineDash([6, 4]);
  for (const d of CHART.dw) {
    polyPath(d); ctx.stroke();
    const c = d.reduce((s, p) => ({ x: s.x + p.x / d.length, y: s.y + p.y / d.length }), { x: 0, y: 0 }), q = toScr(c.x, c.y);
    ctx.fillStyle = pal.dim; ctx.fillText('DW', q[0], q[1]);
  }
  ctx.setLineDash([]);
  // flèches de sens de circulation (contour magenta), tous les 3,5 NM
  const L = clamp(1.1 * k, 26, 64);
  ctx.strokeStyle = pal.mag; ctx.lineWidth = 1.5;
  for (const l of CHART.lanes) {
    const len = polyLength(l.axis);
    for (let s = 1.5; s < len; s += 3.5) {
      const p = pointAt(l.axis, s), q = toScr(p.x, p.y);
      if (q[0] < -L || q[1] < -L || q[0] > W + L || q[1] > H + L) continue;
      if (!l.polys.some((pl) => inPoly(pl, p.x, p.y))) continue; // l'axe se prolonge dans les zones de prudence
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(p.brg * D2R);
      const w = L * 0.11, hw = L * 0.26, hl = L * 0.38;
      ctx.beginPath();
      ctx.moveTo(-w, L / 2); ctx.lineTo(-w, -L / 2 + hl); ctx.lineTo(-hw, -L / 2 + hl); ctx.lineTo(0, -L / 2);
      ctx.lineTo(hw, -L / 2 + hl); ctx.lineTo(w, -L / 2 + hl); ctx.lineTo(w, L / 2); ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
  }
}

function drawBanks(pal: EPal, fs: number): void {
  if (!S.ecdis.layers.names) return;
  ctx.font = `italic ${fs * 0.9}px Georgia,serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const b of CHART.banks) {
    const q = toScr(b.x, b.y);
    if (q[0] < -50 || q[1] < -20 || q[0] > W + 50 || q[1] > H + 20) continue;
    ctx.fillStyle = pal.text; ctx.fillText(b.name, q[0], q[1] - fs);
    ctx.font = `${fs * 0.85}px ${MONO}`; ctx.fillStyle = pal.dim;
    ctx.fillText(b.min < 0 ? 'découvrant' : `≈ ${b.min} m`, q[0], q[1] + 2);
    ctx.font = `italic ${fs * 0.9}px Georgia,serif`;
  }
}

/** Épaves et obstructions (inspiré de S-52) : cercle pointillé, brassiage ; trait plein et couleur de danger sous le contour de sécurité. */
function drawDangers(pal: EPal, fs: number): void {
  if (!CHART.dangers.length || view.range > 6) return;
  const k = kpx(), r = Math.max(5, 0.03 * k);
  ctx.font = `${fs * 0.8}px ui-monospace,Menlo,monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const d of CHART.dangers) {
    const q = toScr(d.x, d.y);
    if (q[0] < -20 || q[1] < -20 || q[0] > W + 20 || q[1] > H + 20) continue;
    const bad = d.depth < S.ecdis.safety;
    ctx.strokeStyle = bad ? pal.danger : pal.dim; ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    if (d.kind === 'wreck') { line([q[0] - r * 0.7, q[1]], [q[0] + r * 0.7, q[1]]); line([q[0] - r * 0.25, q[1] - r * 0.4], [q[0] - r * 0.25, q[1] + r * 0.4]); line([q[0] + r * 0.25, q[1] - r * 0.4], [q[0] + r * 0.25, q[1] + r * 0.4]); }
    if (view.range <= 3) { ctx.fillStyle = bad ? pal.danger : d.depth < S.ecdis.safetyDepth ? pal.text : pal.dim; ctx.fillText(d.depth < 0 ? `${(-d.depth).toFixed(1)}↑` : d.depth.toFixed(1), q[0], q[1] + r + fs * 0.6); }
  }
}

const CARD: Record<string, [string, string, string]> = { N: ['#111', '#111', '#f4d000'], S: ['#f4d000', '#111', '#111'], E: ['#111', '#f4d000', '#111'], W: ['#f4d000', '#111', '#f4d000'] };

function drawMarks(pal: EPal, fs: number): void {
  const dim = 1;
  ctx.font = `600 ${fs * 0.8}px ${SANS}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  for (const m of CHART.marks) {
    const q = toScr(m.x, m.y);
    if (q[0] < -30 || q[1] < -30 || q[0] > W + 30 || q[1] > H + 30) continue;
    ctx.globalAlpha = dim;
    // feu : virgule magenta (rouge ou verte pour un feu rouge ou vert)
    const lc = lightColour(m.light);
    ctx.fillStyle = lc === 'R' ? '#d01c1c' : lc === 'G' ? '#16a34a' : pal.mag; ctx.beginPath(); ctx.ellipse(q[0] + 7, q[1] - 9, 3, 7, 0.6, 0, 7); ctx.fill();
    if (m.kind === 'lh') {
      // phare : étoile (point et cercle), feu de grande portée
      ctx.fillStyle = pal.text; ctx.strokeStyle = pal.text; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(q[0], q[1], 2.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(q[0], q[1], 5.5, 0, 7); ctx.stroke();
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; line([q[0] + Math.cos(a) * 5.5, q[1] + Math.sin(a) * 5.5], [q[0] + Math.cos(a) * 9, q[1] + Math.sin(a) * 9]); }
    } else if (m.kind === 'port') {
      // feu de port : point (structure) sous la virgule
      ctx.fillStyle = pal.text; ctx.beginPath(); ctx.arc(q[0], q[1], 2, 0, 7); ctx.fill();
    } else if (m.kind === 'lv') {
      ctx.fillStyle = '#d01c1c'; ctx.strokeStyle = pal.text; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(q[0] - 8, q[1] - 2); ctx.lineTo(q[0] + 8, q[1] - 2); ctx.lineTo(q[0] + 5, q[1] + 3); ctx.lineTo(q[0] - 5, q[1] + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      line([q[0], q[1] - 2], [q[0], q[1] - 10]);
    } else {
      const cols = m.kind in CARD ? CARD[m.kind] : m.kind === 'special' ? ['#f4d000', '#f4d000', '#f4d000'] : m.kind === 'lr' ? ['#d01c1c', '#d01c1c', '#d01c1c'] : m.kind === 'lg' ? ['#16a34a', '#16a34a', '#16a34a'] : ['#d01c1c', '#f2f2f2', '#d01c1c'];
      for (let i = 0; i < 3; i++) { ctx.fillStyle = cols[i]; ctx.fillRect(q[0] - 3, q[1] - 10 + i * 3.4, 6, 3.4); }
      ctx.strokeStyle = pal.text; ctx.lineWidth = 0.8; ctx.strokeRect(q[0] - 3, q[1] - 10, 6, 10.2);
      ctx.beginPath(); ctx.arc(q[0], q[1], 1.8, 0, 7); ctx.fillStyle = pal.text; ctx.fill();
      // voyant : cônes des cardinales, croix des marques spéciales
      ctx.strokeStyle = pal.text; ctx.lineWidth = 1.2;
      if (m.kind === 'special') { line([q[0] - 3, q[1] - 16], [q[0] + 3, q[1] - 12]); line([q[0] + 3, q[1] - 16], [q[0] - 3, q[1] - 12]); }
      else if (m.kind in CARD) {
        const up = (y0: number) => { ctx.beginPath(); ctx.moveTo(q[0] - 3, y0); ctx.lineTo(q[0] + 3, y0); ctx.lineTo(q[0], y0 - 4); ctx.closePath(); ctx.fillStyle = pal.text; ctx.fill(); };
        const dn = (y0: number) => { ctx.beginPath(); ctx.moveTo(q[0] - 3, y0 - 4); ctx.lineTo(q[0] + 3, y0 - 4); ctx.lineTo(q[0], y0); ctx.closePath(); ctx.fillStyle = pal.text; ctx.fill(); };
        if (m.kind === 'N') { up(q[1] - 16); up(q[1] - 11); } else if (m.kind === 'S') { dn(q[1] - 15); dn(q[1] - 11); }
        else if (m.kind === 'E') { up(q[1] - 16); dn(q[1] - 11); } else { dn(q[1] - 16); up(q[1] - 11); }
      }
    }
    ctx.globalAlpha = 1;
    if (S.ecdis.layers.names && ((m.kind !== 'port' && m.kind !== 'lr' && m.kind !== 'lg') || view.range <= 3)) {
      ctx.fillStyle = pal.text;
      ctx.fillText(`${m.approx ? '≈' : ''}${m.name}${m.light ? ' ' + m.light : ''}${m.range ? ' ' + m.range + 'M' : ''}${m.racon ? ' Racon' : ''}`, q[0] + 12, q[1] - 2);
    }
  }
}

function drawRoute(pal: EPal, fs: number): void {
  const r = S.route;
  if (!r || !r.wps.length) return;
  ctx.strokeStyle = pal.route; ctx.fillStyle = pal.route;
  for (let i = 0; i < r.wps.length - 1; i++) {
    ctx.lineWidth = i === r.leg ? 2.6 : 1.6; ctx.setLineDash(i < r.leg ? [6, 5] : []);
    line(toScr(r.wps[i].x, r.wps[i].y), toScr(r.wps[i + 1].x, r.wps[i + 1].y));
  }
  ctx.setLineDash([]);
  if (r.wps.length > 1) {
    const A = r.wps[r.leg], B = r.wps[r.leg + 1], n = vec(brgOf(B.x - A.x, B.y - A.y) + 90, r.xteLim);
    ctx.lineWidth = 1; ctx.setLineDash([3, 6]); ctx.globalAlpha = 0.8;
    for (const sg of [1, -1]) line(toScr(A.x + n.x * sg, A.y + n.y * sg), toScr(B.x + n.x * sg, B.y + n.y * sg));
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    // route et distance des segments
    ctx.font = `600 ${fs * 0.8}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    for (let i = 0; i < r.wps.length - 1; i++) {
      const a = r.wps[i], b = r.wps[i + 1], m = toScr((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.fillText(`${p3(brgOf(b.x - a.x, b.y - a.y))}° ${Math.hypot(b.x - a.x, b.y - a.y).toFixed(1)} NM`, m[0], m[1] - 4);
    }
  }
  ctx.font = `600 ${fs * 0.85}px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  r.wps.forEach((p, i) => {
    const q = toScr(p.x, p.y);
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(q[0], q[1], 6, 0, 7); ctx.stroke();
    ctx.fillText(i === 0 ? 'WP0' : `WP${i}`, q[0] + 9, q[1] - 9);
  });
  // points dangereux relevés par la vérification de route
  ctx.strokeStyle = pal.danger; ctx.fillStyle = pal.danger; ctx.lineWidth = 2.2;
  for (const is of S.ecdis.routeIssues) {
    const q = toScr(is.x, is.y);
    line([q[0] - 7, q[1] - 7], [q[0] + 7, q[1] + 7]); line([q[0] - 7, q[1] + 7], [q[0] + 7, q[1] - 7]);
    ctx.fillText(`${Math.max(0, is.depth).toFixed(0)} m`, q[0] + 10, q[1] + 8);
  }
}

function drawTrack(pal: EPal): void {
  const tr = S.ownTrack;
  if (tr.length < 1) return;
  ctx.strokeStyle = pal.own; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.4; ctx.setLineDash([2, 3]);
  ctx.beginPath();
  tr.forEach((p, i) => { const q = toScr(p.x, p.y); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
  const q = toScr(S.own.x, S.own.y); ctx.lineTo(q[0], q[1]); ctx.stroke();
  ctx.setLineDash([]);
  // repères de temps toutes les 6 min
  ctx.fillStyle = pal.own;
  for (const p of tr) if (Math.round(p.t) % 360 === 0) { const s = toScr(p.x, p.y); ctx.fillRect(s[0] - 1.5, s[1] - 1.5, 3, 3); }
  ctx.globalAlpha = 1;
}

/** Triangle AIS (SN.1/Circ.243) orienté selon le cap (à défaut la route fond). */
function aisTri(q: [number, number], hdg: number, size: number, fill: boolean): void {
  ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(hdg * D2R);
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.5, size * 0.6); ctx.lineTo(-size * 0.5, size * 0.6); ctx.closePath();
  if (fill) ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTargets(pal: EPal, fs: number): void {
  const L = S.ecdis.layers, vm = S.radar.vecMin / 60;
  ctx.font = `600 ${fs * 0.8}px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const assoc = new Set<number>();
  if (L.arpa) {
    for (const tr of S.tracks) {
      if (!tr.est) continue;
      const at = L.ais ? aisAssociated(tr) : null;
      if (at) { assoc.add(at.id); continue; } // priorité à l'AIS (MSC.192(79) 5.33)
      const q = toScr(tr.est.x, tr.est.y), col = tr.danger ? pal.danger : pal.arpa;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = tr.danger ? 2.4 : 1.4;
      if (tr.state !== 'LOST' && (!tr.danger || !isUnackedDanger(tr.n) || Math.floor(performance.now() / 450) % 2 === 0)) { ctx.beginPath(); ctx.arc(q[0], q[1], 6, 0, 7); ctx.stroke(); }
      if (tr.state === 'TRK' && tr.est.vok) { const t = trueV(tr), e = toScr(tr.est.x + t.x * vm, tr.est.y + t.y * vm); line(q, e); }
      ctx.fillText(String(tr.n), q[0] + 8, q[1] - 7);
    }
  }
  if (!L.ais) return;
  const o = S.own;
  for (const t of S.targets) {
    if (!t.ais?.rep) continue;
    const p = aisPos(t)!, q = toScr(p.x, p.y);
    if (q[0] < -20 || q[1] < -20 || q[0] > W + 20 || q[1] > H + 20) continue;
    const lost = aisLost(t), r = Math.hypot(p.x - o.x, p.y - o.y), rep = t.ais.rep;
    const tr = S.tracks.find((k) => k.tid === t.id), danger = !!tr && tr.danger && assoc.has(t.id);
    const active = r < 6 || assoc.has(t.id) || (picked?.kind === 'ais' && picked.id === t.id);
    ctx.strokeStyle = danger ? pal.danger : pal.ais; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = danger ? 2.2 : 1.3;
    if ((t.L / 1852) * kpx() > 16) { hullPath(p.x, p.y, rep.hdg, t.L, 0.16); ctx.stroke(); } // grande échelle : contour réel (position AIS au milieu)
    else aisTri(q, rep.hdg, active ? 11 : 8, false);
    if (lost) { line([q[0] - 9, q[1] - 9], [q[0] + 9, q[1] + 9]); line([q[0] - 9, q[1] + 9], [q[0] + 9, q[1] - 9]); continue; }
    if (active) {
      const v = vec(rep.cog, rep.sog * vm), e = toScr(p.x + v.x, p.y + v.y); line(q, e);
      const h = vec(rep.hdg, 1), hp = [q[0] + h.x * 22, q[1] - h.y * 22] as [number, number]; line(q, hp);
    }
    if (tr && assoc.has(t.id)) ctx.fillText(String(tr.n), q[0] + 10, q[1] - 8);
    if (S.ecdis.layers.names && (active || view.range <= 6)) { ctx.fillStyle = pal.dim; ctx.fillText(t.ais.name + (t.type === 'nuc' && t.ais.status.includes('non maître') ? ' · NUC' : ''), q[0] + 10, q[1] + 12); }
  }
}

/** Contour de coque à l'échelle (longueur L en m, largeur ≈ 0,17 L). */
function hullPath(x: number, y: number, hdg: number, Lm: number, beam = 0.17): void {
  const L = Lm / 1852, B = L * beam;
  const pts = [[0, L / 2], [B / 2, L / 4], [B / 2, -L / 2], [-B / 2, -L / 2], [-B / 2, L / 4]].map(([a, b]) => {
    const f = vec(hdg, b), s = vec(hdg + 90, a); return toScr(x + f.x + s.x, y + f.y + s.y);
  });
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
}

/**
 * Prédicteur : trajectoire du porteur si les ordres restent inchangés (modèle de la simulation), silhouettes à
 * intervalles réguliers et position finale étiquetée.
 */
function drawPredictor(pal: EPal, k: number): void {
  const E = S.ecdis, o = S.own;
  if (E.pred <= 0) return;
  const P = predicted(E.pred);
  if (P.length < 2) return;
  const Ln = (o.L / 1852) * k, every = E.pred <= 60 ? 15 : E.pred <= 180 ? 30 : 60;
  ctx.strokeStyle = pal.own; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]); ctx.globalAlpha = 0.85;
  ctx.beginPath();
  P.forEach((p, i) => { const q = toScr(p.x, p.y); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
  ctx.stroke(); ctx.setLineDash([]);
  for (const p of P) {
    if (p.t === 0 || (Math.round(p.t) % every !== 0 && p !== P[P.length - 1])) continue;
    const last = p === P[P.length - 1];
    ctx.globalAlpha = last ? 0.9 : 0.5;
    if (Ln > 10) { hullPath(p.x, p.y, p.hdg, o.L); ctx.lineWidth = last ? 1.6 : 1; ctx.stroke(); }
    else { const q = toScr(p.x, p.y), h = vec(p.hdg, 7); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(q[0], q[1], 2.5, 0, 7); ctx.stroke(); line(q, [q[0] + h.x, q[1] - h.y]); }
    if (last) {
      const q = toScr(p.x, p.y);
      ctx.globalAlpha = 1; ctx.fillStyle = pal.own; ctx.font = `600 11px ${MONO}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(`${E.pred >= 60 ? E.pred / 60 + ' min' : E.pred + ' s'} · ${p3(p.hdg)}° · ${p.stw.toFixed(1)} kn`, q[0] + Math.max(10, Ln * 0.3), q[1]);
    }
  }
  ctx.globalAlpha = 1;
}

function drawOwn(pal: EPal, k: number): void {
  const o = S.own, q = toScr(o.x, o.y), Ln = (o.L / 1852) * k;
  drawPredictor(pal, k);
  ctx.strokeStyle = pal.own; ctx.lineWidth = 1.6;
  // ligne de foi jusqu'au bord
  const hv = vec(o.hdg, view.range * 4); line(q, toScr(o.x + hv.x, o.y + hv.y));
  if (Ln > 14) {
    hullPath(o.x, o.y, o.hdg, o.L); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(q[0], q[1], 8, 0, 7); ctx.stroke();
  }
  // vecteur route fond / vitesse fond (stabilisé fond : double flèche), repères à la minute
  const T = S.ecdis.look, v = { x: (o.vx * T) / 60, y: (o.vy * T) / 60 }, e = toScr(o.x + v.x, o.y + v.y);
  ctx.lineWidth = 2; line(q, e);
  const b = brgOf(o.vx, o.vy);
  for (const back of [0, 7]) {
    const a1 = vec(b + 155, 1), a2 = vec(b - 155, 1), base = [e[0] - Math.sin(b * D2R) * back, e[1] + Math.cos(b * D2R) * back];
    line([base[0], base[1]], [base[0] + a1.x * 9, base[1] - a1.y * 9]); line([base[0], base[1]], [base[0] + a2.x * 9, base[1] - a2.y * 9]);
  }
  ctx.lineWidth = 1;
  for (let m = 1; m < T; m++) {
    const p = toScr(o.x + (o.vx * m) / 60, o.y + (o.vy * m) / 60), n = vec(b + 90, 1);
    line([p[0] - n.x * 4, p[1] + n.y * 4], [p[0] + n.x * 4, p[1] - n.y * 4]);
  }
}

function drawEbl(pal: EPal, k: number): void {
  const E = S.ecdis, o = S.own, q = toScr(o.x, o.y);
  ctx.strokeStyle = pal.ebl; ctx.lineWidth = 1.3; ctx.setLineDash([8, 5]);
  if (E.ebl !== null) { const v = vec(E.ebl, view.range * 4); line(q, toScr(o.x + v.x, o.y + v.y)); }
  if (E.vrm !== null) { ctx.beginPath(); ctx.arc(q[0], q[1], E.vrm * k, 0, 7); ctx.stroke(); }
  ctx.setLineDash([]);
}

function box(x: number, y: number, lines: string[], pal: EPal, fs: number, align: 'left' | 'right', first?: string, bg = pal.hud, fg = pal.hudTxt, edge?: string): void {
  const lh = fs * 1.3, w = Math.max(...lines.map((s) => ctx.measureText(s).width)) + 12, h = lines.length * lh + 8;
  const x0 = align === 'left' ? x : x - w;
  ctx.fillStyle = bg; ctx.fillRect(x0, y, w, h);
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y + 0.5, w - 1, h - 1); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  lines.forEach((s, i) => { ctx.fillStyle = i === 0 && first ? first : fg; ctx.fillText(s, x0 + 6, y + 4 + i * lh); });
}

function drawHud(pal: EPal, fs: number): void {
  const o = S.own, E = S.ecdis;
  ctx.font = `600 ${fs}px ${MONO}`;
  const ll = toLL(o.x, o.y), sog = Math.hypot(o.vx, o.vy), cog = sog > 0.2 ? brgOf(o.vx, o.vy) : o.hdg;
  const dep = depthAt(o.x, o.y), z = tssAt(o.x, o.y);
  if (!ecdisConsole.on) {
    // avec le bandeau, ces cartouches sont dans le bandeau (présentation : Tools › Avancées)
    box(6, 6, [
      'ECDIS — NORD EN HAUT, MOUV. VRAI',
      CHART.name,
      `Échelle ${view.range} NM · ${E.shades} teintes · contour de sécurité ${E.safety} m`,
      `Profondeur de sécurité ${E.safetyDepth} m · contours ${E.shades === 4 ? `${Math.min(E.shallow, E.safety)} / ${E.safety} / ${Math.max(E.deep, E.safety)} m` : `${E.safety} m`}`,
      `Anti-échouement ${E.look} min ±${E.agAngle}° · prédicteur ${E.pred > 0 ? (E.pred >= 60 ? E.pred / 60 + ' min' : E.pred + ' s') : 'arrêté'}${view.follow ? '' : ' · CARTE DÉPLACÉE'}`,
    ], pal, fs * 0.92, 'left', pal.text);
    box(W - 6, 6, [
      `${fmtLat(ll.lat)}  ${fmtLon(ll.lon)}`,
      `CAP ${o.hdg.toFixed(1)}°  RF ${cog.toFixed(1)}°  VF ${sog.toFixed(1)} kn`,
      `FONDS ${dep > 200 ? '> 200' : dep.toFixed(0)} m  ${z.name}`,
    ], pal, fs * 0.92, 'right');
    const r = S.route;
    if (r && r.wps.length > 1) {
      const d = legData(r, o.x, o.y);
      box(W - 6, 6 + fs * 5.2, [`WP${r.leg + 1} ${d.dtw.toFixed(1)} NM au ${p3(d.btw)}°`, `XTE ${Math.abs(d.xte).toFixed(2)} NM ${d.xte >= 0 ? 'Td' : 'Bd'}`], pal, fs * 0.92, 'right');
    }
  }
  // bas : avertissement et attribution, lecture curseur
  ctx.font = `${fs * 0.78}px ${SANS}`;
  // avec le bandeau : l'avertissement seul (l'attribution des sources est en bas du bandeau)
  if (ecdisConsole.on) box(6, H - fs * 1.3 - 14, ['CARTE SCHÉMATIQUE — NON DESTINÉE À LA NAVIGATION'], pal, fs * 0.78, 'left', pal.danger);
  else box(6, H - fs * 2.6 - 10, ['CARTE SCHÉMATIQUE — NON DESTINÉE À LA NAVIGATION', CHART.attribution], pal, fs * 0.78, 'left', pal.danger);
  if (ecur.x !== null && ecur.y !== null) {
    const p = fromScr(ecur.x, ecur.y), pl = toLL(p.x, p.y), dx = p.x - o.x, dy = p.y - o.y, dc = depthAt(p.x, p.y);
    ctx.font = `600 ${fs * 0.9}px ${MONO}`;
    box(W - 6, H - fs * 4.1 - 10, [
      `CURSEUR ${fmtLat(pl.lat)} ${fmtLon(pl.lon)}`,
      `${n360(brgOf(dx, dy)).toFixed(1)}°T  ${Math.hypot(dx, dy).toFixed(2)} NM  fonds ${dc > 200 ? '> 200' : Math.max(0, dc).toFixed(0)} m`,
      E.ebl !== null || E.vrm !== null ? `EBL ${E.ebl !== null ? E.ebl.toFixed(1) + '°T' : '---'}  VRM ${E.vrm !== null ? E.vrm.toFixed(2) + ' NM' : '---'}` : `Outil : ${E.tool === 'INFO' ? 'info' : E.tool === 'EBL' ? 'EBL/VRM' : 'tracé de route'}`,
    ], pal, fs * 0.9, 'right', undefined, ...(ecdisConsole.on ? [cssVar('--pn'), cssVar('--tx'), cssVar('--ln')] as const : []));
    ctx.strokeStyle = pal.text; ctx.lineWidth = 1;
    line([ecur.x - 10, ecur.y], [ecur.x - 3, ecur.y]); line([ecur.x + 3, ecur.y], [ecur.x + 10, ecur.y]);
    line([ecur.x, ecur.y - 10], [ecur.x, ecur.y - 3]); line([ecur.x, ecur.y + 3], [ecur.x, ecur.y + 10]);
  }
}

// ---------------------------------------------------------------- sélection

/** Objet le plus proche d'un point écran (cible AIS, piste ARPA, marque), à moins de 16 px. */
export function pickAt(px: number, py: number): typeof picked {
  let best: typeof picked = null, bd = 16;
  const test = (x: number, y: number, p: NonNullable<typeof picked>) => { const q = toScr(x, y), d = Math.hypot(q[0] - px, q[1] - py); if (d < bd) { bd = d; best = p; } };
  for (const t of S.targets) { const p = aisPos(t); if (p) test(p.x, p.y, { kind: 'ais', id: t.id }); }
  for (const tr of S.tracks) if (tr.est) test(tr.est.x, tr.est.y, { kind: 'arpa', id: tr.n });
  for (const m of CHART.marks) test(m.x, m.y, { kind: 'mark', id: m.id });
  test(S.own.x, S.own.y, { kind: 'own', id: 0 });
  return best;
}
export function setPicked(p: typeof picked): void { picked = p; }

/** Texte d'information sur l'objet sélectionné (panneau ECDIS). */
export function pickedInfo(): string[] {
  const p = picked, o = S.own;
  if (!p) return [];
  const rb = (x: number, y: number) => `${n360(brgOf(x - o.x, y - o.y)).toFixed(1)}°T, ${Math.hypot(x - o.x, y - o.y).toFixed(2)} NM`;
  if (p.kind === 'ais') {
    const t = S.targets.find((x) => x.id === p.id);
    if (!t?.ais?.rep) return ['Cible AIS disparue'];
    const a = t.ais, r = a.rep!, pos = aisPos(t)!, ll = toLL(pos.x, pos.y);
    return [`AIS classe ${a.cls} — ${a.name}`, `MMSI ${a.mmsi}`, `Statut : ${a.status}`, `Position ${fmtLat(ll.lat)} ${fmtLon(ll.lon)}`,
      `RF ${r.cog.toFixed(0)}°  VF ${r.sog.toFixed(1)} kn  cap ${r.hdg.toFixed(0)}°`, `Relèvement / distance : ${rb(pos.x, pos.y)}`,
      `Dernier message il y a ${Math.round(S.t - r.t)} s${aisLost(t) ? ' — CIBLE AIS PERDUE' : ''}`, `Zone : ${tssAt(pos.x, pos.y).name}`];
  }
  if (p.kind === 'arpa') {
    const tr = S.tracks.find((x) => x.n === p.id);
    if (!tr?.est) return ['Piste radar annulée'];
    return [`Piste radar ${tr.n} (${tr.state})`, `Relèvement / distance : ${rb(tr.est.x, tr.est.y)}`, tr.state === 'TRK' ? `CPA ${tr.cpa.toFixed(2)} NM  TCPA ${(tr.tcpa / 60).toFixed(1)} min` : 'CPA/TCPA en cours d’acquisition',
      tr.state === 'TRK' ? `Route ${p3(tr.crs)}°  vitesse ${tr.spd.toFixed(1)} kn` : ''];
  }
  if (p.kind === 'mark') {
    const m = CHART.marks.find((x) => x.id === p.id);
    if (!m) return [];
    const kinds: Record<string, string> = { N: 'cardinale Nord', S: 'cardinale Sud', E: 'cardinale Est', W: 'cardinale Ouest', special: 'marque spéciale', safe: 'eaux saines', lv: 'bateau-feu', light: 'bouée lumineuse', lh: 'phare', port: 'feu de port', lr: 'bouée latérale bâbord', lg: 'bouée latérale tribord' };
    return [`${m.name} — ${kinds[m.kind]}`, `${fmtLat(m.lat)} ${fmtLon(m.lon)}${m.approx ? ' (position approchée)' : ''}`, m.light ? `Feu ${m.light}${m.range ? `, portée ${m.range} M` : ''}` : m.range ? `Portée ${m.range} M (caractère non renseigné)` : '', `Relèvement / distance : ${rb(m.x, m.y)}`, `Source : ${m.src}`];
  }
  return ['Navire porteur', `${fmtLat(toLL(o.x, o.y).lat)} ${fmtLon(toLL(o.x, o.y).lon)}`, `Tirant d'eau ${ownDraft(o).toFixed(1)} m`];
}

/** Vrai si le point écran est à terre (pour refuser un point tournant à terre). */
export function scrOnLand(px: number, py: number): boolean {
  const p = fromScr(px, py);
  return CHART.land.some((r) => inPoly(r, p.x, p.y));
}
