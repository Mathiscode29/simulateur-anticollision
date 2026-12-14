/**
 * Écran du sondeur du pupitre de la vue Passerelle (V4.3, demande de Mathis) : échogramme des fonds sous la quille sur 15 min
 * (MSC.74(69) annexe 4, 5.1.3), échelles 20 / 50 / 100 / 200 m choisies automatiquement (5.1.2 : 20 m et 200 m au moins),
 * graduations au dixième de l'échelle et toutes les 5 min (6.2.1), tendance du fond (fond qui monte), et les deux seuils
 * réglables du pupitre : alarme petits fonds (sous quille, squat estimé déduit, 5.3.1) et profondeur de sécurité de l'ECDIS.
 * Redessiné 5 fois par seconde au plus : l'historique n'avance que toutes les 5 s.
 */
import { MONO, SANS } from './theme';
import { S, ownDraft } from '../core/state';
import { clamp } from '../core/util';
import { SOUNDER_SPAN } from '../sim/securite';

let cv: HTMLCanvasElement | null = null, g: CanvasRenderingContext2D | null = null, last = 0;
const RANGES = [20, 50, 100, 200];

/** Tendance des fonds sous la quille (m/min, négatif : le fond monte), sur la dernière minute. */
export function depthTrend(): number {
  const h = S.sondeur.hist, sd = S.sondeur;
  if (h.length < 3 || sd.depth >= 200) return 0;
  const ref = [...h].reverse().find((p) => S.t - p.t >= 55) ?? h[0];
  const dt = S.t - ref.t;
  return dt > 10 ? ((sd.depth - ref.d) / dt) * 60 : 0;
}

export function drawSounderScreen(): void {
  cv ??= document.getElementById('dkSnd') as HTMLCanvasElement | null;
  if (!cv || cv.offsetParent === null) return;
  const now = performance.now();
  if (now - last < 200) return;
  last = now;
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  g ??= cv.getContext('2d')!;
  const c = g, sd = S.sondeur, E = S.ecdis, draft = ownDraft(), deep = sd.depth >= 200;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#05101a'; c.fillRect(0, 0, W, H);
  const fs = clamp(H / 11, 9, 15), colW = Math.max(64, W * 0.34), ex = 0, ew = W - colW, top = fs * 1.3, eh = H - top - 2;
  const dbk = sd.depth - draft, shallowAt = E.ukcLim + sd.squat, safeAt = E.safetyDepth - draft;
  // échelle : la plus petite qui contient les fonds de la fenêtre
  let maxD = deep ? 200 : dbk;
  for (const p of sd.hist) if (S.t - p.t <= SOUNDER_SPAN) maxD = Math.max(maxD, Math.min(200, p.d - draft));
  const rng = RANGES.find((r) => r >= maxD * 1.12) ?? 200;
  const Y = (u: number) => top + (clamp(u, 0, rng) / rng) * eh, X = (t: number) => ex + ew - ((S.t - t) / SOUNDER_SPAN) * ew;
  // graduations : profondeur au dixième de l'échelle, temps toutes les 5 min
  c.strokeStyle = 'rgba(120,170,210,.18)'; c.lineWidth = 1; c.beginPath();
  for (let k = 1; k < 10; k++) { const y = Math.round(top + (eh * k) / 10) + 0.5; c.moveTo(ex, y); c.lineTo(ex + ew, y); }
  for (let m = 5; m < SOUNDER_SPAN / 60; m += 5) { const x = Math.round(X(S.t - m * 60)) + 0.5; c.moveTo(x, top); c.lineTo(x, top + eh); }
  c.stroke();
  // échogramme : le fond (rouge orangé) et l'écho sous le fond, quille en haut
  const pts = sd.hist.filter((p) => S.t - p.t <= SOUNDER_SPAN).map((p) => [X(p.t), Y(p.d - draft)] as [number, number]);
  pts.push([X(S.t), Y(dbk)]);
  if (pts.length > 1 && !deep) {
    const gr = c.createLinearGradient(0, top, 0, top + eh);
    gr.addColorStop(0, '#ff6a2b'); gr.addColorStop(0.5, '#c2410c'); gr.addColorStop(1, '#5a1d0a');
    c.fillStyle = gr; c.beginPath(); c.moveTo(pts[0][0], top + eh);
    for (const [x, y] of pts) c.lineTo(x, y);
    c.lineTo(pts[pts.length - 1][0], top + eh); c.closePath(); c.fill();
    c.strokeStyle = '#ffd0a8'; c.lineWidth = 1.5; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  }
  // seuils : alarme petits fonds (rouge) et profondeur de sécurité (ambre)
  c.setLineDash([5, 4]); c.lineWidth = 1.2;
  c.font = `600 ${fs * 0.72}px ${MONO}`; c.textAlign = 'left'; c.textBaseline = 'bottom';
  if (safeAt > 0 && safeAt < rng) { c.strokeStyle = '#ffbd37'; c.beginPath(); c.moveTo(ex, Y(safeAt)); c.lineTo(ex + ew, Y(safeAt)); c.stroke(); c.fillStyle = '#ffbd37'; c.fillText('SAFETY', ex + 3, Y(safeAt) - 1); }
  if (shallowAt < rng) { c.strokeStyle = '#ff4d4d'; c.beginPath(); c.moveTo(ex, Y(shallowAt)); c.lineTo(ex + ew, Y(shallowAt)); c.stroke(); c.fillStyle = '#ff4d4d'; c.textBaseline = 'top'; c.fillText('SHALLOW', ex + 3, Y(shallowAt) + 2); c.textBaseline = 'bottom'; }
  c.setLineDash([]);
  // quille et en-tête
  c.fillStyle = '#9fc6e6'; c.fillRect(ex, top - 1, ew, 1);
  c.font = `700 ${fs * 0.78}px ${SANS}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#9fc6e6';
  c.fillText('SONDEUR', ex + 3, top / 2);
  c.textAlign = 'right'; c.textBaseline = 'bottom'; c.font = `500 ${fs * 0.68}px ${MONO}`; c.fillText(`${rng} m · 15 min`, ex + ew - 3, top + eh - 2);
  // colonne de lecture
  const cx = ew + colW / 2, alarm = !deep && sd.ukc < E.ukcLim, blink = Math.floor(now / 500) % 2 === 0;
  c.fillStyle = alarm && blink ? '#7a1010' : '#0b1a28'; c.fillRect(ew, 0, colW, H);
  c.fillStyle = 'rgba(159,198,230,.35)'; c.fillRect(ew, 0, 1, H);
  c.textAlign = 'center'; c.fillStyle = '#9fc6e6'; c.font = `700 ${fs * 0.72}px ${SANS}`;
  c.fillText('SOUS QUILLE', cx, fs * 0.8);
  c.fillStyle = alarm ? '#ff6b6b' : '#e8f4ff'; c.font = `600 ${fs * 1.9}px ${MONO}`;
  c.fillText(deep ? '- - -' : dbk.toFixed(1), cx, fs * 2.5);
  c.font = `500 ${fs * 0.72}px ${MONO}`; c.fillStyle = '#9fc6e6';
  c.fillText(deep ? 'fonds > 200 m' : `fonds ${sd.depth.toFixed(1)} m`, cx, fs * 4.1);
  c.fillText(deep ? '' : `UKC ${sd.ukc.toFixed(1)} m`, cx, fs * 5.1);
  const tr = depthTrend();
  if (tr < -0.15) { c.fillStyle = '#ffbd37'; c.font = `700 ${fs * 0.72}px ${SANS}`; c.fillText(`▲ FOND QUI MONTE`, cx, fs * 6.3); c.font = `500 ${fs * 0.72}px ${MONO}`; c.fillText(`${(-tr).toFixed(1)} m/min`, cx, fs * 7.2); }
  else if (tr > 0.15) { c.fillStyle = '#9fc6e6'; c.font = `500 ${fs * 0.72}px ${SANS}`; c.fillText(`▼ fond qui descend`, cx, fs * 6.3); }
}
