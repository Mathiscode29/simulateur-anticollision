/**
 * Répétiteurs du haut de la vue Passerelle (V4.3, demande de Mathis) : plaque d'instruments travaillée, pré-rendue une fois
 * par taille et palette (dégradé brossé, biseau, vis, logements en creux) ; seules les valeurs sont dessinées à chaque image.
 * - CAP : afficheur à segments rouges et règle mobile graduée, comme les répétiteurs gyro de passerelle ;
 * - VITESSE : afficheur à segments rouges (loch et GNSS) ;
 * - BARRE et ROT : échelles horizontales rétroéclairées, larges et lisibles (bâbord à gauche, tribord à droite) ;
 * - VENT : cadran bleu, silhouette du navire, rose simplifiée (N, NE… NW), vrai ou relatif d'un clic.
 * Présentation générique, sans charte de constructeur.
 */
import { MONO, SANS } from './theme';
import { S } from '../core/state';
import { D2R, brgOf, clamp, n360, p3 } from '../core/util';

type Ctx = CanvasRenderingContext2D;
/** Vent affiché en vrai (rose nord en haut) ou en relatif (navire étrave en haut). */
export const windCfg = { trueWind: false };

interface Bay { kind: 'wind' | 'rud' | 'hdg' | 'rot' | 'spd'; x: number; w: number }
interface Layout { x0: number; y0: number; w: number; h: number; pad: number; bays: Bay[] }
let lay: Layout | null = null;
let plate: { c: HTMLCanvasElement; key: string } | null = null;

/** Disposition : vent, barre, CAP au centre, ROT, vitesse. */
function layout(W: number, H: number): Layout {
  let h = clamp(H * 0.15, 86, 124);
  const rel: [Bay['kind'], number][] = [['wind', 1.12], ['rud', 2.35], ['hdg', 2.6], ['rot', 2.35], ['spd', 1.55]];
  const gap = 10, pad = 12;
  let tot = rel.reduce((s, [, k]) => s + k * h, 0) + gap * (rel.length - 1) + pad * 2;
  if (tot > W - 16) { const s = (W - 16) / tot; h *= s; tot = W - 16; }
  const x0 = Math.round(W / 2 - tot / 2);
  let x = x0 + pad;
  const bays = rel.map(([kind, k]) => { const b = { kind, x: Math.round(x), w: Math.round(k * h) }; x += k * h + gap; return b; });
  return { x0, y0: 0, w: Math.round(tot), h: Math.round(h), pad, bays };
}

const FACE = (night: boolean) => (night ? '#b9a98d' : '#efe6d4'); // fond rétroéclairé des échelles

/** Plaque pré-rendue : fond brossé, biseau, vis, logements en creux, graduations fixes des échelles. */
function buildPlate(L: Layout, night: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = L.w; c.height = L.h + 6;
  const g = c.getContext('2d')!;
  const h = L.h, r = 10;
  // ombre portée douce sous la plaque (pré-rendue)
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.roundRect(3, 0, L.w - 6, h + 5, [0, 0, r + 2, r + 2]); g.fill();
  const gr = g.createLinearGradient(0, 0, 0, h);
  if (night) { gr.addColorStop(0, '#24282c'); gr.addColorStop(0.5, '#181b1e'); gr.addColorStop(1, '#101214'); }
  else { gr.addColorStop(0, '#3a4148'); gr.addColorStop(0.5, '#2a3036'); gr.addColorStop(1, '#1d2125'); }
  g.fillStyle = gr; g.beginPath(); g.roundRect(0, 0, L.w, h, [0, 0, r, r]); g.fill();
  // brossage horizontal léger
  g.save(); g.beginPath(); g.roundRect(0, 0, L.w, h, [0, 0, r, r]); g.clip();
  for (let y = 1; y < h; y += 2) {
    const a = 0.025 + 0.02 * Math.abs(Math.sin(y * 12.9898) * 43758.5453 % 1);
    g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(0, y, L.w, 1);
  }
  g.restore();
  // biseau : arête claire en bas, filet sombre
  g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1; g.beginPath(); g.roundRect(1.5, -2, L.w - 3, h + 0.5, [0, 0, r - 1, r - 1]); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(0.5, -1, L.w - 1, h + 0.5, [0, 0, r, r]); g.stroke();
  // vis aux coins
  for (const x of [7, L.w - 7]) {
    const y = h - 8, sg = g.createRadialGradient(x - 1, y - 1, 0, x, y, 3.4);
    sg.addColorStop(0, '#9aa3ab'); sg.addColorStop(1, '#3a4046');
    g.fillStyle = sg; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.moveTo(x - 2, y - 1); g.lineTo(x + 2, y + 1); g.stroke();
  }
  // logements en creux
  const by = 7, bh = h - 16;
  for (const b of L.bays) {
    const bx = b.x - L.x0;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(bx - 1, by - 1, b.w + 2, bh + 2, 5); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(bx - 1.5, by - 1.5, b.w + 3, bh + 3, 6); g.stroke();
    const face = b.kind === 'rud' || b.kind === 'rot' ? FACE(night) : b.kind === 'wind' ? '#081a2c' : '#0a0505';
    g.fillStyle = face; g.beginPath(); g.roundRect(bx, by, b.w, bh, 4); g.fill();
    // reflet de vitre en haut du logement
    const rg = g.createLinearGradient(0, by, 0, by + bh * 0.45);
    rg.addColorStop(0, 'rgba(255,255,255,.10)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.beginPath(); g.roundRect(bx, by, b.w, bh * 0.45, [4, 4, 0, 0]); g.fill();
    if (b.kind === 'rud' || b.kind === 'rot') scaleTicks(g, bx, by, b.w, bh, b.kind === 'rud' ? 40 : 60, b.kind === 'rud' ? 10 : 20, night);
  }
  return c;
}

/** Graduations fixes d'une échelle horizontale symétrique (barre ±40°, ROT ±60°/min). */
function scaleTicks(g: Ctx, x: number, y: number, w: number, h: number, max: number, lab: number, night: boolean): void {
  const m = w * 0.08, sx = (u: number) => x + m + ((u + max) / (2 * max)) * (w - 2 * m), ty = y + h * 0.5;
  const ink = night ? '#1a1410' : '#1b1712', step = max / (lab === 10 ? 8 : 12);
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1.2;
  g.beginPath();
  for (let u = -max; u <= max + 1e-6; u += step) {
    const big = Math.abs(Math.round(u) % lab) < 1e-6, l = big ? h * 0.2 : h * 0.11;
    g.moveTo(sx(u), ty - l); g.lineTo(sx(u), ty);
  }
  g.moveTo(sx(-max), ty); g.lineTo(sx(max), ty);
  g.stroke();
  g.font = `600 ${Math.round(h * 0.17)}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'top';
  for (let u = -max; u <= max + 1e-6; u += lab) g.fillText(String(Math.abs(Math.round(u))), sx(u), ty + h * 0.05);
  // repères bâbord / tribord
  g.font = `700 ${Math.round(h * 0.13)}px ${SANS}`; g.textBaseline = 'bottom';
  g.fillStyle = '#b3261e'; g.textAlign = 'left'; g.fillText('BÂBORD', x + 6, y + h - 4);
  g.fillStyle = '#17783f'; g.textAlign = 'right'; g.fillText('TRIBORD', x + w - 6, y + h - 4);
}

// ---------------------------------------------------------------- afficheurs à segments

const SEGS: Record<string, number> = {
  '0': 0x3f, '1': 0x06, '2': 0x5b, '3': 0x4f, '4': 0x66, '5': 0x6d, '6': 0x7d, '7': 0x07, '8': 0x7f, '9': 0x6f, '-': 0x40, ' ': 0,
};
/** Chaîne en segments rouges (segments éteints visibles, comme un afficheur réel). Le point s'accole au chiffre précédent. */
function seg7(g: Ctx, x: number, y: number, h: number, s: string, on: string, off: string): number {
  const w = h * 0.52, t = h * 0.12, sk = h * 0.08, adv = w + h * 0.2;
  const P = (px: number, py: number): [number, number] => [x + px + sk * (1 - py / h), y + py];
  const seg = (k: number, lit: boolean) => {
    const hw = t / 2, m = h / 2;
    // a b c d e f g : polygones à pointes
    const S: [number, number][][] = [
      [[hw, 0], [w - hw, 0], [w - t, t], [t, t]],
      [[w, hw], [w, m - hw], [w - t, m - t / 2], [w - t, t]],
      [[w, m + hw], [w, h - hw], [w - t, h - t], [w - t, m + t / 2]],
      [[hw, h], [w - hw, h], [w - t, h - t], [t, h - t]],
      [[0, m + hw], [0, h - hw], [t, h - t], [t, m + t / 2]],
      [[0, hw], [0, m - hw], [t, m - t / 2], [t, t]],
      [[t * 0.7, m], [t, m - t / 2], [w - t, m - t / 2], [w - t * 0.7, m], [w - t, m + t / 2], [t, m + t / 2]],
    ];
    g.fillStyle = lit ? on : off;
    g.beginPath(); S[k].forEach(([px, py], i) => { const [X, Y] = P(px, py); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.fill();
  };
  let x0 = x;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '.') { const [X, Y] = P(-h * 0.13, h - t * 0.5); g.fillStyle = on; g.fillRect(X - t / 2, Y - t / 2, t, t); continue; }
    const bits = SEGS[ch] ?? 0;
    for (let k = 0; k < 7; k++) seg(k, !!(bits & (1 << k)));
    x += adv;
  }
  return x - x0;
}
const segW = (h: number, s: string) => s.replace(/\./g, '').length * (h * 0.52 + h * 0.2);

// ---------------------------------------------------------------- dessin

/** Plaque des répétiteurs : renvoie la hauteur occupée (px). */
export function drawRepeaters(g: Ctx, W: number, H: number, bf: number): number {
  const night = S.radar.palette === 'NIGHT';
  if (!lay || plate?.key !== `${W}x${H}${night}`) {
    lay = layout(W, H);
    plate = { c: buildPlate(lay, night), key: `${W}x${H}${night}` };
  }
  const L = lay;
  g.drawImage(plate.c, L.x0, L.y0);
  const o = S.own, by = 7, bh = L.h - 16;
  const RED = '#ff3b24', OFF = 'rgba(255,60,36,.075)', lbl = 'rgba(214,224,232,.62)';
  const label = (b: Bay, t: string, col = lbl) => { g.fillStyle = col; g.font = `700 ${Math.round(bh * 0.115)}px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(t, b.x + 6, by + 4); };
  for (const b of L.bays) {
    if (b.kind === 'hdg') {
      // valeur en segments rouges, règle mobile dessous (± 15°)
      label(b, 'CAP GYRO');
      const dh = bh * 0.4, txt = n360(o.hdg).toFixed(1).padStart(5, '0'), tw = segW(dh, txt);
      seg7(g, b.x + b.w / 2 - tw / 2, by + bh * 0.13, dh, txt, RED, OFF);
      const ty = by + bh * 0.66, half = 15, k = (b.w - 16) / (2 * half), cx = b.x + b.w / 2;
      g.save(); g.beginPath(); g.rect(b.x + 6, ty - 2, b.w - 12, bh * 0.34); g.clip();
      g.strokeStyle = RED; g.fillStyle = RED; g.lineWidth = 1.2;
      g.font = `600 ${Math.round(bh * 0.15)}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'top';
      g.beginPath();
      for (let d = Math.floor(o.hdg - half - 1); d <= o.hdg + half + 1; d++) {
        const x = cx + (d - o.hdg) * k, l = d % 10 === 0 ? 9 : d % 5 === 0 ? 6 : 3;
        g.moveTo(Math.round(x) + 0.5, ty); g.lineTo(Math.round(x) + 0.5, ty + l);
        if (d % 10 === 0) g.fillText(p3(n360(d)), x, ty + 10);
      }
      g.stroke(); g.restore();
      g.fillStyle = RED; g.beginPath(); g.moveTo(cx, ty - 1); g.lineTo(cx - 5, ty - 7); g.lineTo(cx + 5, ty - 7); g.fill();
    } else if (b.kind === 'spd') {
      label(b, 'VITESSE · kn');
      const sog = Math.hypot(o.vx, o.vy), dh = bh * 0.34;
      const a = o.stw.toFixed(1).padStart(4, ' '), c = sog.toFixed(1).padStart(4, ' ');
      const tw = segW(dh, a), x1 = b.x + b.w - 8 - tw;
      seg7(g, x1, by + bh * 0.2, dh, a, RED, OFF);
      seg7(g, b.x + b.w - 8 - segW(dh * 0.62, c), by + bh * 0.66, dh * 0.62, c, RED, OFF);
      g.fillStyle = lbl; g.font = `700 ${Math.round(bh * 0.11)}px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('LOCH', b.x + 6, by + bh * 0.2 + dh / 2); g.fillText('GNSS', b.x + 6, by + bh * 0.66 + dh * 0.31);
    } else if (b.kind === 'rud' || b.kind === 'rot') {
      const rud = b.kind === 'rud', max = rud ? 40 : 60, v = rud ? o.rud : o.rot * 60;
      const m = b.w * 0.08, sx = (u: number) => b.x + m + ((clamp(u, -max, max) + max) / (2 * max)) * (b.w - 2 * m), ty = by + bh * 0.5;
      const ink = '#16120d';
      g.fillStyle = ink; g.font = `700 ${Math.round(bh * 0.12)}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(rud ? 'ANGLE DE BARRE' : 'TAUX DE GIRATION °/min', b.x + b.w / 2, by + 4);
      // ordre de barre (repère creux en dessous)
      if (rud) {
        const xc = sx(o.ap ? (o.rudCmd ?? o.rud) : o.manRud);
        g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(xc, ty + 1); g.lineTo(xc - 5, ty + 9); g.lineTo(xc + 5, ty + 9); g.closePath(); g.stroke();
      }
      // aiguille : barre épaisse sombre qui descend jusqu'à l'échelle
      const xv = sx(v);
      g.fillStyle = Math.abs(v) < 0.5 ? ink : v < 0 ? '#b3261e' : '#17783f';
      g.fillRect(xv - 2.5, by + bh * 0.2, 5, ty - (by + bh * 0.2));
      g.beginPath(); g.moveTo(xv, ty + 1); g.lineTo(xv - 6, ty - 8); g.lineTo(xv + 6, ty - 8); g.fill();
      g.fillStyle = ink; g.font = `600 ${Math.round(bh * 0.15)}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
      const val = Math.round(Math.abs(v));
      g.fillText(val === 0 ? '0' : `${val} ${v < 0 ? 'Bd' : 'Td'}`, b.x + b.w / 2, by + bh - 4);
    } else {
      drawWind(g, b, by, bh, bf);
    }
  }
  return L.y0 + L.h;
}

let windHitBox: { x: number; y: number; w: number; h: number } | null = null;
/** Clic sur le cadran du vent : vrai / relatif. */
export function repeaterClick(x: number, y: number): boolean {
  const b = windHitBox;
  if (!b || x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) return false;
  windCfg.trueWind = !windCfg.trueWind;
  return true;
}

function drawWind(g: Ctx, b: Bay, by: number, bh: number, bf: number): void {
  windHitBox = { x: b.x, y: by, w: b.w, h: bh };
  const o = S.own, e = S.env, BLUE = '#5fb4ff', RING = '#2c79c2', TXT = '#a9d4ff';
  const cx = b.x + b.w / 2, cy = by + bh * 0.47, r = Math.min(b.w * 0.38, bh * 0.33);
  // vent vrai (d'où il vient) et vent relatif (apparent, par rapport à l'étrave)
  const wt = { x: Math.sin((e.windFrom + 180) * D2R) * e.windKn, y: Math.cos((e.windFrom + 180) * D2R) * e.windKn };
  const ax = wt.x - o.vx, ay = wt.y - o.vy, aspd = Math.hypot(ax, ay), arel = n360(brgOf(-ax, -ay) - o.hdg);
  const T = windCfg.trueWind, rose = T ? 0 : -o.hdg, ship = T ? o.hdg : 0, from = T ? e.windFrom : arel;
  g.strokeStyle = RING; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  g.font = `700 ${Math.max(8, Math.round(r * 0.24))}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((n, i) => {
    const a = (i * 45 + rose) * D2R, card = i % 2 === 0;
    g.fillStyle = n === 'N' ? '#ffffff' : TXT;
    if (card || r > 44) g.fillText(n, cx + Math.sin(a) * r * 1.0 * (card ? 0.74 : 0.76), cy - Math.cos(a) * r * (card ? 0.74 : 0.76));
    g.strokeStyle = RING; g.beginPath(); g.moveTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r); g.lineTo(cx + Math.sin(a) * r * 0.9, cy - Math.cos(a) * r * 0.9); g.stroke();
  });
  // silhouette du navire
  g.save(); g.translate(cx, cy); g.rotate(ship * D2R);
  const L = r * 0.56, B = r * 0.17;
  g.fillStyle = '#dfeaf3'; g.beginPath();
  g.moveTo(0, -L / 2); g.quadraticCurveTo(B, -L * 0.2, B, L * 0.1); g.lineTo(B * 0.85, L / 2); g.lineTo(-B * 0.85, L / 2); g.lineTo(-B, L * 0.1); g.quadraticCurveTo(-B, -L * 0.2, 0, -L / 2); g.fill();
  g.restore();
  // flèche du vent : vient du bord du cadran vers le navire
  const a = (from + (T ? 0 : 0)) * D2R, x1 = cx + Math.sin(a) * r * 0.98, y1 = cy - Math.cos(a) * r * 0.98, x2 = cx + Math.sin(a) * r * 0.42, y2 = cy - Math.cos(a) * r * 0.42;
  g.strokeStyle = BLUE; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  const ang = Math.atan2(y2 - y1, x2 - x1);
  g.fillStyle = BLUE; g.beginPath(); g.moveTo(x2 + Math.cos(ang) * 4, y2 + Math.sin(ang) * 4);
  g.lineTo(x2 - Math.cos(ang - 0.5) * 9, y2 - Math.sin(ang - 0.5) * 9); g.lineTo(x2 - Math.cos(ang + 0.5) * 9, y2 - Math.sin(ang + 0.5) * 9); g.fill();
  // mode et valeurs
  g.fillStyle = TXT; g.font = `700 ${Math.max(8, Math.round(bh * 0.1))}px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillText(T ? 'VRAI' : 'REL', b.x + 5, by + 4);
  g.textAlign = 'right'; g.fillText(`F${bf}`, b.x + b.w - 5, by + 4);
  g.font = `600 ${Math.max(8, Math.round(bh * 0.115))}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  g.fillStyle = '#e6f2ff';
  g.fillText(T ? `${p3(e.windFrom)}° ${Math.round(e.windKn)} kn` : `${Math.round(aspd)} kn ${arel <= 180 ? 'Td' : 'Bd'} ${Math.round(arel <= 180 ? arel : 360 - arel)}°`, cx, by + bh - 3);
}
