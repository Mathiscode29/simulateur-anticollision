import { describe, expect, it } from 'vitest';
import { S } from '../src/core/state';
import { toXY } from '../src/core/geo';
import { brgOf } from '../src/core/util';
import { SCEN, applyScenarioEnv, newScenario } from '../src/sim/scenarios';
import { simStep } from '../src/sim/loop';
import { finish } from '../src/sim/assessment';
import { CHART, depthAt, fairwayAt, laneOf, loadChart, polyLength } from '../src/sim/chart';
import { SOT_AXIS, SOT_DREDGED } from '../src/core/charts/southampton';

function start(key: string): void {
  S.scen = key; applyScenarioEnv(key); S.env.faults = 'off'; S.env.windKn = 0; S.env.curKn = 0;
  newScenario(); S.started = true; S.paused = false;
}
const run = (min: number, each?: () => void) => { for (let i = 0; i < min * 240 && !S.over; i++) { simStep(); each?.(); } };
const xy = (la: number, lo: number) => toXY(la, lo);
const dAt = (la: number, lo: number) => { const q = xy(la, lo); return depthAt(q.x, q.y); };
const bowStern = () => [0.48, -0.48].map((k) => { const a = (S.own.hdg * Math.PI) / 180; return depthAt(S.own.x + Math.sin(a) * (k * S.own.L) / 1852, S.own.y + Math.cos(a) * (k * S.own.L) / 1852); });

/**
 * Pilote de test : vise le point tournant suivant (changé à 0,22 NM), barre manuelle jusqu'à 35° comme un pilote dans les
 * virages de la Bramble et de Calshot (le pilote automatique, limité à 20° et très amorti à petite vitesse, ne suffit pas),
 * AV lente dans le chenal, AV très lente à moins de 2 NM de l'arrivée, puis arrière pour casser l'erre en gardant le cap
 * de la dernière branche.
 */
function pilot(): () => boolean {
  const wps = S.route!.wps, n = wps.length, last = brgOf(wps[n - 1].x - wps[n - 2].x, wps[n - 1].y - wps[n - 2].y);
  let i = 1;
  return () => {
    const o = S.own, w = wps[Math.min(i, n - 1)], end = wps[n - 1], dEnd = Math.hypot(end.x - o.x, end.y - o.y);
    if (Math.hypot(w.x - o.x, w.y - o.y) < 0.22 && i < n - 1) i++;
    o.cmdHdg = dEnd < 0.4 ? last : brgOf(w.x - o.x, w.y - o.y);
    const e = ((o.cmdHdg - o.hdg + 540) % 360) - 180;
    o.ap = false; o.manRud = Math.max(-35, Math.min(35, 1.5 * e - 50 * o.rot));
    o.tele = dEnd < 0.6 ? (o.stw > 0.4 ? 1 : 2) : dEnd < 2 ? 3 : 4;
    return dEnd < 0.6 && o.stw < 0.4; // rendu
  };
}
const runUntil = (min: number, step: () => boolean) => { for (let i = 0; i < min * 240 && !S.over; i++) { if (step()) return; simStep(); } };

describe('Southampton : carte, chenal et données ouvertes', () => {
  it('profondeurs : chenal entretenu à 12,6 m tout du long, Bramble Bank et terres hors chenal', () => {
    loadChart('sot');
    // chaque segment de l'axe, échantillonné tous les 0,05 NM
    const ax = SOT_AXIS.map(([la, lo]) => xy(la, lo));
    for (let k = 0; k < ax.length - 1; k++) {
      const a = ax[k], b = ax[k + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.05);
      for (let j = 0; j < n; j++) {
        const x = a.x + ((b.x - a.x) * j) / n, y = a.y + ((b.y - a.y) * j) / n;
        expect(depthAt(x, y), `segment ${k}, ${j}/${n}`).toBeGreaterThanOrEqual(SOT_DREDGED - 0.01);
        expect(fairwayAt(x, y)?.id).toBe('SOT');
      }
    }
    expect(dAt(50.7900, -1.2850)).toBeLessThan(8); // Bramble Bank
    expect(dAt(50.9050, -1.4000)).toBeLessThan(0); // centre de Southampton : à terre
    expect(dAt(50.7600, -1.3000)).toBeLessThan(0); // Cowes : à terre
    expect(dAt(50.9080, -1.3790)).toBeGreaterThan(-5); // l'Itchen n'est pas de la terre (rivière retranchée du trait de côte)
  });
  it('balisage OpenSeaMap : bouées du chenal, feux et cardinales ; épaves de l’UKHO', () => {
    loadChart('sot');
    const m = (n: string) => CHART.marks.find((k) => k.name === n)!;
    expect(m('West Bramble').kind).toBe('W');
    expect(m('Prince Consort').kind).toBe('N');
    expect(m('Thorn Knoll').kind).toBe('lg');
    expect(m('Bourne Gap').kind).toBe('lr');
    expect(m('Calshot Spit').kind).toBe('lv');
    expect(m('West Bramble').light).toMatch(/^VQ\(9\) W/);
    // route du Nab (marques au large, Overpass)
    expect(m('Nab Tower').kind).toBe('light');
    expect(m('Nab End').kind).toBe('lr');
    expect(m('New Grounds').kind).toBe('E');
    expect(m('Dean Elbow').kind).toBe('lg'); // catégorie OSM contraire à la couleur : la couleur l'emporte
    expect(m('Warner').light).toBe('Q R');
    // chaque bouée latérale d'une paire est hors du chenal, le milieu dedans
    for (const [g, r] of [['Thorn Knoll', 'Bourne Gap'], ['Greenland', 'Cadland'], ['NW Netley', 'Deans Elbow']]) {
      const a = m(g), b = m(r);
      expect(fairwayAt((a.x + b.x) / 2, (a.y + b.y) / 2)?.id).toBe('SOT');
      expect(depthAt(a.x, a.y)).toBeGreaterThan(0);
    }
    expect(CHART.dangers.length).toBeGreaterThan(200);
    expect(CHART.marks.length).toBeGreaterThan(250);
  });
  it('vue extérieure : bâtiments OSM (Spinnaker Tower 170 m), réservoirs de Fawley, quartiers générés sur la terre', () => {
    loadChart('sot');
    expect(CHART.blocks.some((b) => b.name === 'Spinnaker Tower' && b.h === 170)).toBe(true);
    expect(CHART.blocks.filter((b) => b.kind === 'tank').length).toBeGreaterThan(200);
    for (const b of CHART.blocks.filter((k) => !k.name)) if (b.kind === 'bld' && b.w < 300) expect(depthAt(b.x, b.y)).toBeLessThan(3);
  });
  it('exercices : départ dans l’eau, étrave et poupe à flot, navire allégé, trafic placé dans l’eau', () => {
    for (const k of Object.keys(SCEN).filter((key) => SCEN[key].chart === 'sot')) {
      start(k);
      expect(depthAt(S.own.x, S.own.y)).toBeGreaterThan(S.own.draft! + 1);
      for (const d of bowStern()) expect(d).toBeGreaterThan(S.own.draft!);
      for (const t of S.targets) expect(depthAt(t.x, t.y), `${k} : ${t.name}`).toBeGreaterThan(t.type === 'sail' ? 2 : 4);
      expect(S.targets.length, k).toBeGreaterThanOrEqual(4);
    }
  });
  it('appareillage différé : le porte-conteneurs attend amarré au terminal puis appareille', () => {
    start('sot_arrivee');
    const c = S.targets.find((t) => t.name === 'Porte-conteneurs')!;
    S.targets = [c]; S.own.x += 30; // porteur hors jeu
    expect(c.berthed).toBe(true);
    expect(c.departAt!).toBeGreaterThan(S.t + 600);
    const x = c.x;
    run(Math.ceil((c.departAt! - S.t) / 60) + 8);
    expect(c.berthed).toBeFalsy();
    expect(c.stw).toBeGreaterThan(3);
    expect(c.x).not.toBe(x);
  });
  it('arrivée complète : en suivant les points tournants, on gagne Town Quay sans toucher (virages de la Bramble et de Calshot)', () => {
    start('sot_arrivee');
    S.targets = [];
    runUntil(330, pilot());
    expect(S.grounded).toBe(false);
    expect(S.contact).toBeFalsy();
    const e = S.route!.wps[S.route!.wps.length - 1];
    expect(Math.hypot(e.x - S.own.x, e.y - S.own.y)).toBeLessThan(0.4);
    expect(S.own.stw).toBeLessThan(0.5);
    finish();
    // règle 9 suivie sur tout le chenal (le pilote de test vise l'axe : le bilan R9a peut relever la moitié bâbord)
    expect(S.tss.fw).toBeGreaterThan(60 * 60);
    expect(S.report!.global.map((m) => m.join(' ')).join(' | ')).toMatch(/R9a/);
  }, 180000);
  it('trafic : les voies du chenal vont de Spithead au Test', () => {
    loadChart('sot');
    const a = laneOf('SOTin')!, b = laneOf('SOTout')!;
    expect(polyLength(a.axis)).toBeGreaterThan(10);
    expect(polyLength(b.axis)).toBeCloseTo(polyLength(a.axis), 0);
  });
});
