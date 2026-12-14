import { describe, expect, it } from 'vitest';
import { S } from '../src/core/state';
import { toXY } from '../src/core/geo';
import { brgOf, vec } from '../src/core/util';
import { SCEN, applyScenarioEnv, laneShip, newScenario } from '../src/sim/scenarios';
import { simStep } from '../src/sim/loop';
import { finish } from '../src/sim/assessment';
import { CHART, depthAt, fairwayAt, laneOf, loadChart, pointAt, polyLength, projOnPolyline } from '../src/sim/chart';

function start(key: string): void {
  S.scen = key; applyScenarioEnv(key); S.env.faults = 'off'; S.env.windKn = 0; S.env.curKn = 0;
  newScenario(); S.started = true; S.paused = false;
}
const run = (min: number, each?: () => void) => { for (let i = 0; i < min * 240 && !S.over; i++) { simStep(); each?.(); } };
const xy = (la: number, lo: number) => toXY(la, lo);
const p = (la: number, lo: number) => { const q = xy(la, lo); return depthAt(q.x, q.y); };
const bowStern = () => [0.48, -0.48].map((k) => { const a = (S.own.hdg * Math.PI) / 180; return depthAt(S.own.x + Math.sin(a) * (k * S.own.L) / 1852, S.own.y + Math.cos(a) * (k * S.own.L) / 1852); });

describe('Calais : carte sur données SHOM', () => {
  it('trait de côte SHOM : digue des Ridens et jetées à terre, bassin et passes en eau', () => {
    loadChart('cal');
    expect(p(50.9820, 1.8600)).toBeLessThan(0); // digue des Ridens (partie nord)
    expect(p(50.9600, 1.8536)).toBeLessThan(0); // phare de Calais
    expect(p(50.97588, 1.84604)).toBeGreaterThanOrEqual(10); // entrée du bassin Calais Port 2015 (B1 / B2)
    expect(p(50.9790, 1.8611)).toBeGreaterThanOrEqual(10); // chenal intérieur (B5 / B6)
    expect(p(50.9785, 1.8665)).toBeGreaterThanOrEqual(11); // devant les postes ferries 10 à 12
    expect(p(50.9712, 1.8450)).toBeGreaterThanOrEqual(9); // avant-port
  });
  it('balisage officiel : bouées CA, balises B 1 à B 6, chenal entre les marques latérales', () => {
    loadChart('cal');
    const m = (n: string) => CHART.marks.find((k) => k.name === n)!;
    expect(m('CA1').kind).toBe('lg');
    expect(m('CA2').kind).toBe('lr');
    expect(m('CA6').light).toMatch(/^Fl\(3\) R/);
    expect(m('Calais Approche').kind).toBe('W');
    expect(CHART.marks.filter((k) => k.name === 'Calais')).toHaveLength(1);
    const mid = (a: string, b: string) => ({ x: (m(a).x + m(b).x) / 2, y: (m(a).y + m(b).y) / 2 });
    for (const [a, b] of [['CA1', 'CA2'], ['B1', 'B2']]) expect(fairwayAt(mid(a, b).x, mid(a, b).y)?.id).toBe('CAL');
    for (const n of ['CA4', 'CA6', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6']) expect(fairwayAt(m(n).x, m(n).y)).toBeUndefined();
    // au large, fonds HOMONIM (et non plus le fond schématique de 25 m)
    const d = p(51.0, 1.80);
    expect(d).toBeGreaterThan(12);
    expect(Math.abs(d - 25)).toBeGreaterThan(0.5);
  });
  it('épaves SHOM et ville sur la terre seulement', () => {
    loadChart('cal');
    expect(CHART.dangers.length).toBeGreaterThan(80);
    expect(CHART.blocks.some((b) => b.name?.includes('Beffroi') && b.h === 75)).toBe(true);
    const gen = CHART.blocks.filter((b) => !b.name);
    expect(gen.length).toBeGreaterThan(50);
    for (const b of gen) expect(depthAt(b.x, b.y)).toBeLessThan(0);
  });
  it('exercice : départ dans l’eau, étrave et poupe à flot, navire allégé', () => {
    for (const k of Object.keys(SCEN).filter((key) => SCEN[key].chart === 'cal')) {
      start(k);
      expect(depthAt(S.own.x, S.own.y)).toBeGreaterThan(S.own.draft!);
      for (const d of bowStern()) expect(d).toBeGreaterThan(S.own.draft!);
      expect(S.own.draft).toBeLessThan(S.own.ship.mmg.d);
    }
  });
  it('entrée complète : en suivant les points tournants, on s’arrête devant les postes ferries sans toucher', () => {
    start('cal_entree');
    S.targets = [];
    const wps = S.route!.wps, pl = wps.map((w) => ({ x: w.x, y: w.y }));
    let minUkc = 99;
    // pilote de test : poursuite d'un point 0,45 NM devant sur la route prévue, décalé de 0,025 NM sur tribord, erre réduite par paliers
    run(40, () => {
      const o = S.own, q = projOnPolyline(pl, o.x, o.y), t = pointAt(pl, Math.min(polyLength(pl), q.s + 0.45));
      const n = vec(t.brg + 90, 0.025); // un peu à droite de l'axe (R9a)
      o.cmdHdg = brgOf(t.x + n.x - o.x, t.y + n.y - o.y);
      const end = wps[wps.length - 1], dEnd = Math.hypot(end.x - o.x, end.y - o.y);
      o.tele = dEnd < 0.15 ? 0 : dEnd < 0.5 ? 2 : dEnd < 1.2 ? 3 : 4;
      minUkc = Math.min(minUkc, depthAt(o.x, o.y) - o.draft!);
    });
    expect(S.grounded).toBe(false);
    expect(minUkc).toBeGreaterThan(0.5);
    const e = wps[wps.length - 1];
    expect(Math.hypot(e.x - S.own.x, e.y - S.own.y)).toBeLessThan(0.4);
    finish();
    expect(JSON.stringify(S.tss) + S.report!.global.map((m) => m.join(' ')).join(' | ')).toMatch(/ok Chenal parcouru.*R9a/);
  });
  it('trafic : un ferry de la voie d’entrée s’arrête devant les postes (rendu au port)', () => {
    start('cal_entree');
    S.targets = []; S.own.x -= 30; // porteur hors jeu
    const l = laneOf('CALin')!, t = laneShip('CALin', polyLength(l.axis) - 1.2, 0, 10)!;
    run(30);
    expect(t.stw).toBeLessThan(0.5);
    expect(depthAt(t.x, t.y)).toBeGreaterThan(9);
    expect(t.berthed).toBe(true);
  });
});
