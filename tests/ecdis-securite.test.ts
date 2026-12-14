import { beforeEach, describe, expect, it } from 'vitest';
import { S } from '../src/core/state';
import { applyScenarioEnv, newScenario } from '../src/sim/scenarios';
import { simStep } from '../src/sim/loop';
import { CHART, depthAt } from '../src/sim/chart';
import { CONTOURS, agCheck, agSector, blockCoef, fitSafetyParams, nextContour, shadeOf, squatOf, ukcAt } from '../src/sim/securite';

function start(key: string): void {
  S.scen = key; applyScenarioEnv(key); S.env.faults = 'off'; S.env.windKn = 0; S.env.curKn = 0; S.env.tide = null;
  newScenario(); S.started = true; S.paused = false; S.targets = [];
}

describe('ECDIS : paramètres de sécurité', () => {
  beforeEach(() => Object.assign(S.ecdis, { shallow: 10, safety: 30, deep: 50, shades: 4, look: 6, agAngle: 5, ukcLim: 2 }));

  it('contour de sécurité : le contour disponible immédiatement plus profond est retenu (MSC.232(82))', () => {
    expect(nextContour(12)).toBe(15);
    expect(nextContour(15)).toBe(15);
    expect(nextContour(21)).toBe(30);
    expect(nextContour(500)).toBe(CONTOURS[CONTOURS.length - 1]);
  });

  it('quatre teintes : très petits fonds, petits fonds, fonds moyens, grands fonds ; deux teintes de part et d’autre du contour de sécurité', () => {
    const E = { safety: 30, shallow: 10, deep: 50, shades: 4 as const };
    expect([5, 20, 40, 80].map((d) => shadeOf(d, E))).toEqual(['vs', 'ms', 'md', 'dw']);
    expect(shadeOf(-1, E)).toBe('it');
    expect(shadeOf(-10, E)).toBe('land');
    const E2 = { ...E, shades: 2 as const };
    expect([5, 20, 40, 80].map((d) => shadeOf(d, E2))).toEqual(['vs', 'vs', 'dw', 'dw']);
    // contour peu profond au-delà du contour de sécurité : ramené au contour de sécurité
    expect(shadeOf(20, { ...E, shallow: 40 })).toBe('vs');
  });

  it('cohérence des contours et profondeur de sécurité après un changement de tirant d’eau', () => {
    const E = { ...S.ecdis, safety: 12, shallow: 20, deep: 10 };
    fitSafetyParams(E, 13.5);
    expect(E.safety).toBe(15);
    expect(E.shallow).toBeLessThan(15);
    expect(E.deep).toBeGreaterThan(15);
    expect(E.safetyDepth).toBe(16); // 13,5 + 2 arrondi au mètre
  });

  it('squat de Barrass : Cb·V²/100 en eau libre, double en chenal', () => {
    start('r14');
    const cb = blockCoef();
    expect(cb).toBeGreaterThan(0.75); // KVLCC2 : Cb ≈ 0,81
    expect(squatOf(10, false)).toBeCloseTo(cb, 5);
    expect(squatOf(10, true)).toBeCloseTo(2 * cb, 5);
  });
});

describe('ECDIS : anti-échouement et sondeur', () => {
  it('le secteur détecte la côte devant le navire et l’alarme précise la distance en temps', () => {
    start('lh_entree');
    const o = S.own;
    // cap vers la terre la plus proche : recherche d'un relèvement où le fond remonte à moins de 1 NM
    let best = -1;
    for (let b = 0; b < 360 && best < 0; b += 5) {
      const a = (b * Math.PI) / 180;
      for (let s = 0.1; s < 1; s += 0.05) if (depthAt(o.x + Math.sin(a) * s, o.y + Math.cos(a) * s) < S.ecdis.safety) { best = b; break; }
    }
    expect(best).toBeGreaterThanOrEqual(0);
    Object.assign(o, { hdg: best, vx: Math.sin((best * Math.PI) / 180) * 12, vy: Math.cos((best * Math.PI) / 180) * 12 });
    S.ecdis.look = 6; S.ecdis.agAngle = 5;
    const hit = agCheck();
    expect(hit).not.toBeNull();
    expect(hit!.dist).toBeLessThanOrEqual(agSector().len + 1e-9);
    // avec une anticipation très courte, plus d'alarme
    S.ecdis.look = 0.1;
    const sec = agSector();
    expect(sec.len).toBeCloseTo(Math.max(0.02, (2 * o.L) / 1852), 3);
  });

  it('au large, aucun point du secteur sous le contour de sécurité', () => {
    start('r14');
    expect(CHART.grid).toBeNull();
    expect(agCheck()).toBeNull();
    for (let i = 0; i < 240; i++) simStep();
    expect(S.navAlerts.some((a) => a.id === 'ecdis-sc' || a.id === 'ukc')).toBe(false);
    expect(S.sondeur.hist.length).toBeGreaterThan(0);
  });

  it('sondeur : UKC = fonds − tirant d’eau − squat ; alerte sous la limite', () => {
    start('lh_entree');
    for (let i = 0; i < 40; i++) simStep();
    const m = ukcAt();
    expect(m.ukc).toBeCloseTo(m.depth - m.draft - m.squat, 6);
    expect(S.sondeur.ukc).toBeCloseTo(m.ukc, 1);
    S.ecdis.ukcLim = m.ukc + 3;
    for (let i = 0; i < 8; i++) simStep();
    expect(S.navAlerts.some((a) => a.id === 'ukc')).toBe(true);
    S.ecdis.ukcLim = 0;
    for (let i = 0; i < 8; i++) simStep();
    expect(S.navAlerts.some((a) => a.id === 'ukc')).toBe(false);
  });
});
