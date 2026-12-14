import { describe, expect, it } from 'vitest';
import { S } from '../src/core/state';
import { toXY } from '../src/core/geo';
import { brgOf } from '../src/core/util';
import { SCEN, applyScenarioEnv, laneShip, newScenario } from '../src/sim/scenarios';
import { simStep } from '../src/sim/loop';
import { finish } from '../src/sim/assessment';
import { CHART, depthAt, fairwayAt, laneOf, loadChart, pointAt, polyLength, projOnPolyline, tideAt, TIDE_PERIOD, tssAt } from '../src/sim/chart';
import { tssReport } from '../src/sim/nav';
import { OUESSANT } from '../src/core/charts/ouessant';
import { LE_HAVRE } from '../src/core/charts/lehavre';

function start(key: string): void {
  S.scen = key; applyScenarioEnv(key); S.env.faults = 'off'; S.env.windKn = 0; S.env.curKn = 0; S.env.tide = null;
  newScenario(); S.started = true; S.paused = false;
}
const run = (min: number, each?: () => void) => { for (let i = 0; i < min * 240 && !S.over; i++) { simStep(); each?.(); } };
const xy = (la: number, lo: number) => toXY(la, lo);
const bowStern = () => [0.48, -0.48].map((k) => { const a = (S.own.hdg * Math.PI) / 180; return depthAt(S.own.x + Math.sin(a) * (k * S.own.L) / 1852, S.own.y + Math.cos(a) * (k * S.own.L) / 1852); });

describe('Le Havre : carte, chenal et bassins', () => {
  it('profondeurs : chenal et bassins dragués, terre de part et d’autre de la passe', () => {
    loadChart('lh');
    const p = (la: number, lo: number) => { const q = xy(la, lo); return depthAt(q.x, q.y); };
    expect(p(49.5086, -0.0277)).toBeGreaterThanOrEqual(17); // chenal, mi-parcours (entre LH 5/6 et LH 7/8)
    expect(p(49.4858, 0.0885)).toBeGreaterThanOrEqual(15); // passe entre les musoirs
    expect(p(49.4830, 0.1000)).toBeGreaterThanOrEqual(15); // avant-port
    expect(p(49.4585, 0.1400)).toBeGreaterThanOrEqual(17); // Port 2000 (darse)
    expect(p(49.4640, 0.1400)).toBeLessThan(0); // terminaux de Port 2000 : à terre (ancienne darse schématique)
    expect(p(49.4910, 0.1011)).toBeLessThan(0); // église Saint-Joseph : à terre
    const f = fairwayAt(xy(49.5086, -0.0277).x, xy(49.5086, -0.0277).y);
    expect(f?.id).toBe('LH');
  });
  it('données SHOM : bouées officielles, chenal entre les bouées latérales, fonds HOMONIM au large', () => {
    loadChart('lh');
    const m = (n: string) => CHART.marks.find((k) => k.name === n)!;
    expect(m('LH13').kind).toBe('lg');
    expect(m('LH14').kind).toBe('lr');
    expect(m('LH2000').kind).toBe('W');
    expect(m('LH3').light).toMatch(/^Q G/);
    expect(CHART.marks.filter((k) => k.name === 'LHA')).toHaveLength(1); // pas de doublon avec le feu NGA
    // le milieu de LH 13 / LH 14 est dans le chenal, chaque bouée en dehors
    const mid = { x: (m('LH13').x + m('LH14').x) / 2, y: (m('LH13').y + m('LH14').y) / 2 };
    expect(fairwayAt(mid.x, mid.y)?.id).toBe('LH');
    expect(fairwayAt(m('LH13').x, m('LH13').y)).toBeUndefined();
    // au large (hors chenal), fonds relevés et non plus le fond schématique de 22 m
    const q = xy(49.60, -0.10), d = depthAt(q.x, q.y);
    expect(d).toBeGreaterThan(15);
    expect(d).toBeLessThan(35);
    expect(Math.abs(d - 22)).toBeGreaterThan(0.5);
  });

  it('Litto3D : les bancs de l’estuaire découvrent (estran relevé au lidar, ramené au zéro hydrographique)', () => {
    loadChart('lh');
    // banc au sud du chenal de Rouen : 2,1 m dans HOMONIM, découvrant d'environ 2 m dans Litto3D 2016-2018
    const q = xy(49.4405, 0.1635), d = depthAt(q.x, q.y);
    expect(d).toBeLessThan(0);
    expect(d).toBeGreaterThan(-4);
  });
  it('épaves et obstructions SHOM : le fond est ramené au brassiage sur l’objet, pas à 0,1 NM', () => {
    loadChart('lh');
    expect(CHART.dangers.length).toBeGreaterThan(100);
    const d = CHART.dangers.find((z) => z.depth > 0 && depthAt(z.x + 0.1, z.y) > z.depth + 3)!;
    expect(depthAt(d.x, d.y)).toBeCloseTo(d.depth, 5);
    expect(depthAt(d.x + 0.1, d.y)).toBeGreaterThan(d.depth + 3);
  });
  it('courants de marée SHOM : variables dans le temps et le coefficient, appliqués aux navires', () => {
    loadChart('lh');
    const q = xy(49.4979, 0.0248); // chenal, entre LH 10 et LH 11
    const a = tideAt(q.x, q.y, 1, 95)!, b = tideAt(q.x, q.y, 4, 95)!, m = tideAt(q.x, q.y, 1, 45)!;
    expect(Math.hypot(a.x, a.y)).toBeGreaterThan(0.3);
    expect(Math.hypot(a.x, a.y)).toBeLessThan(5);
    expect(Math.abs(brgOf(a.x, a.y) - brgOf(b.x, b.y))).toBeGreaterThan(45); // le courant tourne avec la marée
    expect(Math.hypot(m.x, m.y)).toBeLessThan(Math.hypot(a.x, a.y)); // morte-eau plus faible que vive-eau
    expect(tideAt(q.x, q.y, 1 + TIDE_PERIOD, 95)!.x).toBeCloseTo(a.x, 6); // cycle de 12 h 25
    // exercice : le courant affiché est celui de l'atlas au porteur
    S.scen = 'lh_entree'; applyScenarioEnv('lh_entree'); S.env.faults = 'off';
    newScenario(); S.started = true; S.paused = false; S.targets = [];
    run(0.5);
    const c = tideAt(S.own.x, S.own.y, S.env.tide!.hour + S.t / 3600, S.env.tide!.coef)!;
    expect(S.env.curKn).toBeCloseTo(Math.hypot(c.x, c.y), 0);
  });
  it('ville : repères et quartiers générés sur la terre seulement', () => {
    loadChart('lh');
    expect(CHART.blocks.some((b) => b.name?.includes('Saint-Joseph') && b.h === 107)).toBe(true);
    const gen = CHART.blocks.filter((b) => !b.name);
    expect(gen.length).toBeGreaterThan(100);
    for (const b of gen) expect(depthAt(b.x, b.y)).toBeLessThan(0);
    expect(CHART.blocks.filter((b) => b.kind === 'crane').length).toBeGreaterThan(15);
  });
  it('exercices de port : départ dans l’eau, étrave et poupe à flot, navire allégé', () => {
    for (const k of Object.keys(SCEN).filter((key) => SCEN[key].chart === 'lh')) {
      start(k);
      expect(depthAt(S.own.x, S.own.y)).toBeGreaterThan(S.own.draft!);
      for (const d of bowStern()) expect(d).toBeGreaterThan(0);
      expect(S.own.draft).toBeLessThan(S.own.ship.d);
    }
  });
  it('entrée complète : en suivant les points tournants à petite allure, on atteint l’avant-port sans toucher', () => {
    start('lh_entree');
    S.targets = [];
    const wps = S.route!.wps;
    let i = 1;
    run(45, () => {
      const o = S.own, w = wps[Math.min(i, wps.length - 1)];
      if (Math.hypot(w.x - o.x, w.y - o.y) < 0.12 && i < wps.length - 1) i++;
      o.cmdHdg = brgOf(w.x - o.x, w.y - o.y);
      const end = wps[wps.length - 1], dEnd = Math.hypot(end.x - o.x, end.y - o.y);
      o.tele = dEnd < 0.15 ? 0 : dEnd < 0.6 ? 2 : dEnd < 2.5 ? 3 : 5; // erre cassée au point final : l'avant-port réel (limite terre-mer) est étroit pour un VLCC
    });
    expect(S.grounded).toBe(false);
    const e = wps[wps.length - 1];
    expect(Math.hypot(e.x - S.own.x, e.y - S.own.y)).toBeLessThan(0.4);
    finish();
    expect(JSON.stringify(S.tss) + S.report!.global.map((m) => m.join(' ')).join(' | ')).toMatch(/ok Chenal parcouru.*R9a/);
  });
  it('R9a : remonter le chenal sur la moitié bâbord est relevé au bilan', () => {
    start('lh_entree');
    S.targets = [];
    const l = laneOf('LHout')!; // axe décalé côté nord : bâbord pour un navire entrant
    const p = projOnPolyline(l.axis, S.own.x, S.own.y);
    void p;
    const a = l.axis[l.axis.length - 1], b = l.axis[0];
    Object.assign(S.own, { x: a.x + (b.x - a.x) * 0.05, y: a.y + (b.y - a.y) * 0.05 });
    const q = toXY(49.5233, -0.165);
    Object.assign(S.own, { x: q.x, y: q.y + 0.035 });
    // remonte l'axe de la voie sortante (moitié bâbord en entrant), en visant 0,6 NM devant
    run(8, () => { const p = projOnPolyline(l.axis, S.own.x, S.own.y), t = pointAt(l.axis, Math.max(0, p.s - 0.6)); S.own.cmdHdg = brgOf(t.x - S.own.x, t.y - S.own.y); });
    const r = tssReport();
    expect(r.m.some((m) => m[0] === 'warn' && m[1].includes('R9a'))).toBe(true);
  });
  it('trafic : un navire de la voie d’entrée s’arrête au bout de l’axe (rendu au port)', () => {
    start('lh_entree');
    S.targets = []; S.own.x += 30; // porteur hors jeu
    const l = laneOf('LHin')!, t = laneShip('LHin', polyLength(l.axis) - 1.5, 0, 10)!;
    run(40);
    expect(t.stw).toBeLessThan(0.5);
    expect(depthAt(t.x, t.y)).toBeGreaterThan(10);
    // rendu au port : amarré, il ne dérive plus au courant ni au vent
    expect(t.berthed).toBe(true);
    const x = t.x, y = t.y;
    run(20);
    expect(Math.hypot(t.x - x, t.y - y)).toBeLessThan(1e-9);
  });
});

describe('Ouessant : DST « Off Ushant » (SN/Circ.232)', () => {
  it('voies, zones de séparation et zone côtière aux bonnes positions', () => {
    loadChart('ush');
    const at = (la: number, lo: number) => { const q = xy(la, lo); return tssAt(q.x, q.y).kind; };
    expect(at(48.70, -5.62)).toBe('laneNE');
    expect(at(48.80, -5.82)).toBe('laneSW');
    expect(at(48.75, -5.72)).toBe('sep'); // zone de séparation intérieure
    expect(at(48.40, -5.05)).toBe('none'); // à terre ou près de l'île : hors DST
    expect(at(48.50, -5.15)).toBe('itz');
    const ne = laneOf('NE')!, sw = laneOf('SW')!;
    expect(Math.abs(projOnPolyline(ne.axis, ne.axis[0].x, ne.axis[0].y).brg - 28)).toBeLessThan(3);
    expect(Math.abs(projOnPolyline(sw.axis, sw.axis[2].x, sw.axis[2].y).brg - 208)).toBeLessThan(3);
  });
  it('phares sourcés et île à terre', () => {
    expect(OUESSANT.marks.find((m) => m.id === 'CREAC')?.light).toBe('Fl(2) 10s');
    for (const m of [...OUESSANT.marks, ...LE_HAVRE.marks]) expect(m.src.length).toBeGreaterThan(5);
    loadChart('ush');
    const q = xy(48.458, -5.09);
    expect(depthAt(q.x, q.y)).toBeLessThan(0);
  });
});
