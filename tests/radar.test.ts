import { describe, expect, it } from 'vitest';
import { S } from '../src/core/state';
import { adiff, brgOf, n360 } from '../src/core/util';
import { applyScenarioEnv, newScenario } from '../src/sim/scenarios';
import { DT, simStep } from '../src/sim/loop';
import { SWP, gainThreshold, rainLevel, tuneFactor, tuneOptimum } from '../src/sim/radar';

function start(key: string): void {
  S.scen = key; applyScenarioEnv(key); S.env.faults = 'off'; S.env.rain = false;
  newScenario(); S.started = true; S.paused = false;
}

describe('balayage continu', () => {
  it("chaque écho est daté du passage du faisceau sur son relèvement, à l'intérieur du pas", () => {
    start('dense');
    let n = 0;
    for (let k = 0; k < 120; k++) {
      const a0 = S.sweep, before = new Map(S.targets.map((t) => [t.id, t.echo]));
      simStep();
      for (const t of S.targets) {
        if (!t.echo || t.echo === before.get(t.id)) continue; // pas repeint pendant ce pas
        const e = t.echo, rot = ((((e.b - a0) % 360) + 360) % 360) / 360 * SWP;
        expect(e.t).toBeGreaterThan(S.t - DT - 1e-9);
        expect(e.t).toBeLessThanOrEqual(S.t + 1e-9);
        expect(e.t).toBeCloseTo(S.t - DT + rot, 6);
        expect(Math.abs(brgOf(e.x - S.own.x, e.y - S.own.y) - e.b) % 360).toBeLessThan(1);
        expect(before.get(t.id) ?? null).toBe(t.echoPrev ?? null); // l'écho précédent reste disponible pour l'affichage
        n++;
      }
    }
    expect(n).toBeGreaterThan(20);
  });
  it("l'affichage en retard d'un pas trouve toujours l'écho de côte du tour précédent", () => {
    start('pdc_cross');
    for (let k = 0; k < 20; k++) simStep();
    let ahead = 0, ok = 0;
    for (let k = 0; k < 40; k++) {
      simStep();
      const co = S.coast!;
      for (const f of [0, 0.1, 0.2]) {
        const tv = S.t - DT + f;
        for (let i = 0; i < co.t.length; i++) {
          if (co.r0[i] > 25 || co.t[i] <= tv) continue; // repeint avant tv, ou trop loin
          ahead++;
          const ag = tv - co.tp[i];
          if (ag >= 0 && ag <= SWP * 1.05) ok++;
        }
      }
    }
    expect(ahead).toBeGreaterThan(50);
    expect(ok / ahead).toBeGreaterThan(0.9);
  });
  it('le clutter du tour précédent est conservé un tour, pas davantage', () => {
    start('a_voilier');
    for (let k = 0; k < 60; k++) simStep();
    expect(S.clutter.length).toBeGreaterThan(0);
    for (const p of S.clutter) expect(S.t - p.t).toBeLessThanOrEqual(SWP + DT + 1e-9);
  });
});

describe('vecteurs du porteur', () => {
  it('le vecteur surface comprend la dérive due au vent ; le vecteur fond y ajoute le courant', async () => {
    const { ownWater } = await import('../src/sim/physics');
    start('r14');
    S.targets = [];
    Object.assign(S.env, { windFrom: n360(S.own.hdg + 90), windKn: 35, curKn: 1.5, curSet: n360(S.own.hdg + 90) });
    for (let k = 0; k < 4 * 600; k++) simStep(); // 10 min, régime établi
    const w = ownWater(), ctw = brgOf(w.x, w.y), cog = brgOf(S.own.vx, S.own.vy);
    // vent de tribord : dérive sur bâbord (route surface à gauche du cap) ; courant portant à tribord : route fond à droite
    expect(adiff(ctw, S.own.hdg)).toBeLessThan(-0.2);
    expect(adiff(cog, ctw)).toBeGreaterThan(2);
  });
});

describe('accord (TUNE) et anti-clutter pluie automatiques', () => {
  it("en automatique, l'accord suit l'optimum ; un désaccord manuel relève le seuil de détection", () => {
    start('dense');
    const R = S.radar, thr0 = gainThreshold();
    R.tuneAuto = true;
    expect(tuneFactor()).toBe(1);
    R.tuneAuto = false; R.tune = Math.round(tuneOptimum());
    expect(tuneFactor()).toBeGreaterThan(0.99);
    R.tune = Math.round(tuneOptimum()) + 30;
    expect(tuneFactor()).toBeLessThan(0.5);
    expect(gainThreshold()).toBeGreaterThan(thr0 * 2);
    R.tuneAuto = true;
  });
  it("le FTC automatique s'engage dans les grains et reste à zéro sans pluie ; le manuel reprend la réglette", () => {
    start('dense');
    const R = S.radar;
    R.rainAuto = true;
    S.env.rain = false; expect(rainLevel()).toBe(0);
    S.env.rain = true; expect(rainLevel()).toBeGreaterThan(0.3);
    R.rainAuto = false; R.rain = 20; expect(rainLevel()).toBeCloseTo(0.2);
    R.rainAuto = true; S.env.rain = false;
  });
});
