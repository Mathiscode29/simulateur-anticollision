import { afterEach, describe, expect, it } from 'vitest';
import { S, type Track } from '../src/core/state';
import { DEFAULT_SHIP, SHIPS, TARGET_L, targetDyn } from '../src/core/data';
import { IMO, autopilotChange, initialTurning, stopping, turningCircle, zigzag } from '../src/sim/manoeuvres';
import { applyScenarioEnv, mkT, newScenario } from '../src/sim/scenarios';
import { DT, simStep } from '../src/sim/loop';
import { initOwnDynamics } from '../src/sim/physics';
import { trialPath } from '../src/sim/predict';
import { trialCalc } from '../src/sim/radar';
import { K2N, cpaOf, vec } from '../src/core/util';

const NOMOTO = ['ferry', 'pc', 'coaster'] as const;

function start(ship: string, key = 'r15'): void {
  S.shipKey = ship; S.scen = key; applyScenarioEnv(key); S.env.faults = 'off';
  newScenario(); S.started = true; S.paused = false;
}
const run = (s: number) => { for (let i = 0; i < Math.round(s / DT) && !S.over; i++) simStep(); };
afterEach(() => { S.shipKey = DEFAULT_SHIP; });

describe('Navires à modèle de Nomoto — critères OMI MSC.137(76)', () => {
  for (const k of NOMOTO) {
    const s = SHIPS[k];
    describe(s.short, () => {
      const tc = turningCircle(s, 35);
      it('giration 35° : avance ≤ 4,5 L, diamètre tactique ≤ 5 L, symétrique', () => {
        expect(tc.advance).toBeLessThanOrEqual(IMO.advance);
        expect(tc.tactical).toBeLessThanOrEqual(IMO.tactical);
        expect(Math.abs(turningCircle(s, -35).tactical - tc.tactical)).toBeLessThan(0.05);
      });
      it('abattée initiale, zigzags 10°/10° et 20°/20° dans les limites', () => {
        expect(initialTurning(s)).toBeLessThanOrEqual(IMO.initial);
        const z10 = zigzag(s, 10), z20 = zigzag(s, 20);
        expect(z10.first).toBeGreaterThan(0);
        expect(z10.first).toBeLessThanOrEqual(IMO.zz10first(z10.LV));
        expect(z10.second).toBeLessThanOrEqual(IMO.zz10second(z10.LV));
        expect(z20.first).toBeLessThanOrEqual(IMO.zz20first);
      });
      it("arrêt d'urgence ≤ 15 L ; pilote automatique sans dépassement notable", () => {
        expect(stopping(s).track).toBeLessThanOrEqual(IMO.stop);
        expect(autopilotChange(s, 30)).toBeLessThan(3);
      });
    });
  }
});

describe('Manœuvrabilité propre à chaque navire (ordres de grandeur des fiches pilotes)', () => {
  const td = (k: string) => turningCircle(SHIPS[k], 35).tactical;
  const st = (k: string) => stopping(SHIPS[k]);
  it('diamètre tactique : ferry ≈ 2,5 L, caboteur ≈ 3 L, porte-conteneurs ≈ 3,5 L', () => {
    expect(td('ferry')).toBeGreaterThan(2.2); expect(td('ferry')).toBeLessThan(3);
    expect(td('coaster')).toBeGreaterThan(2.5); expect(td('coaster')).toBeLessThan(3.3);
    expect(td('pc')).toBeGreaterThan(3); expect(td('pc')).toBeLessThan(4);
  });
  it("arrêt d'urgence : ferry ≈ 4 L en ≈ 2 min, porte-conteneurs ≈ 10 L en plus de 8 min", () => {
    const f = st('ferry'), p = st('pc'), c = st('coaster');
    expect(f.track).toBeLessThan(5.5); expect(f.time).toBeLessThan(180);
    expect(c.track).toBeLessThan(6.5); expect(c.time).toBeLessThan(200);
    expect(p.track).toBeGreaterThan(8); expect(p.time).toBeGreaterThan(480);
  });
  it('le porte-conteneurs met bien plus de temps que le ferry à venir de 90°', () => {
    expect(turningCircle(SHIPS.pc, 35).timeTo90).toBeGreaterThan(2 * turningCircle(SHIPS.ferry, 35).timeTo90);
  });
});

describe('Navires porteurs en exercice', () => {
  for (const k of NOMOTO) {
    it(`${SHIPS[k].short} : exercice R15 stable à la vitesse de service, données du navire reprises`, () => {
      start(k);
      expect(S.own.ship).toBe(SHIPS[k]);
      expect(S.own.L).toBe(SHIPS[k].L);
      run(600);
      expect(Number.isFinite(S.own.x) && Number.isFinite(S.own.hdg)).toBe(true);
      expect(Math.abs(S.own.stw - SHIPS[k].max)).toBeLessThan(1);
    });
  }
  it("propulseur d'étrave et souffle sur le safran : le ferry abat franchement navire stoppé, le porte-conteneurs lentement", () => {
    const rotAfter = (k: string, set: () => void) => {
      start(k); S.targets = []; S.env.windKn = 0; S.env.curKn = 0;
      initOwnDynamics(S.own, 0); S.own.tele = 2; S.own.ap = false; S.own.manRud = 0;
      set(); run(60);
      return S.own.rot * 60;
    };
    const thrF = rotAfter('ferry', () => (S.own.thr = 1)), thrP = rotAfter('pc', () => (S.own.thr = 1));
    expect(thrF).toBeGreaterThan(15);
    expect(thrP).toBeGreaterThan(0);
    expect(thrP).toBeLessThan(thrF / 3);
    // ferry stoppé, machine en avant et barre à 35° : l'effet du souffle fait abattre avant que le navire ait de l'erre
    const kick = rotAfter('ferry', () => { S.own.tele = 5; S.own.manRud = 35; });
    expect(kick).toBeGreaterThan(20);
  });
  it('hélice à pas variable : le ferry passe en arrière sans attente de renversement', () => {
    start('ferry'); S.targets = [];
    S.own.tele = 0; // AR toute
    run(30);
    expect(S.own.n).toBeLessThan(0);
    expect(S.own.revUntil).toBe(0);
  });
});

describe("Manœuvre d'essai avec délai de réponse du navire", () => {
  /** Piste fictive : cible à `dist` NM au relèvement `brg`, route et vitesse données. */
  const track = (brg: number, dist: number, crs: number, spd: number): Track => {
    const o = S.own, p = vec(brg, dist), v = vec(crs, spd);
    return { est: { x: o.x + p.x, y: o.y + p.y, vx: v.x, vy: v.y, vok: true } } as Track;
  };
  const setup = (k: string) => {
    start(k); S.targets = []; S.env.windKn = 0; S.env.curKn = 0;
    S.own.hdg = S.own.cmdHdg = 0; initOwnDynamics(S.own, SHIPS[k].max);
    const w = vec(0, SHIPS[k].max); S.own.vx = w.x; S.own.vy = w.y;
  };

  it('cap et vitesse inchangés : CPA d\'essai = CPA actuel', () => {
    setup('ferry');
    const R = S.radar; R.trial = true; R.trialHdg = 0; R.trialSpd = SHIPS.ferry.max; R.trialDelay = 0; R.trialT0 = S.t;
    const tr = track(45, 6, 270, 12), t = trialCalc(tr)!;
    const c = cpaOf(tr.est!.x - S.own.x, tr.est!.y - S.own.y, (tr.est!.vx - S.own.vx) * K2N, (tr.est!.vy - S.own.vy) * K2N);
    expect(t.cpa).toBeCloseTo(c.cpa, 1);
    expect(t.resp).toBeLessThan(5);
  });
  it('venir de 60° sur tribord : temps de réponse plus long pour le porte-conteneurs que pour le ferry', () => {
    const resp = (k: string) => { setup(k); return trialPath(0, 60, SHIPS[k].max).resp; };
    const f = resp('ferry'), p = resp('pc');
    expect(f).toBeGreaterThan(20);
    expect(p).toBeGreaterThan(1.5 * f);
  });
  it('la trajectoire simulée garde les ordres pendant le décompte, puis prend le cap d\'essai', () => {
    setup('pc');
    const path = trialPath(120, 60, SHIPS.pc.max);
    const at = (t: number) => path.poses.find((p) => p.t >= t)!;
    expect(Math.abs(at(115).x - S.own.x)).toBeLessThan(0.01); // toujours au nord pendant le décompte
    expect(path.done).toBeGreaterThan(120);
    const v = Math.hypot(path.vx, path.vy), crs = (Math.atan2(path.vx, path.vy) * 180) / Math.PI;
    expect(Math.abs(crs - 60)).toBeLessThan(2);
    expect(v).toBeGreaterThan(SHIPS.pc.max * 0.6); // vitesse en reprise après la perte d'erre de la giration
  });
  it("l'inertie du porte-conteneurs réduit le CPA d'essai par rapport à une manœuvre instantanée", () => {
    setup('pc');
    const R = S.radar; R.trial = true; R.trialHdg = 60; R.trialSpd = SHIPS.pc.max; R.trialDelay = 0; R.trialT0 = S.t;
    // cible en route de collision, venant de tribord, à 4 NM
    const tr = track(45, 4, 270, 14.85);
    const t = trialCalc(tr)!;
    // ancien calcul : changement de cap et de vitesse instantané
    const tw = vec(60, SHIPS.pc.max), e = tr.est!;
    const inst = cpaOf(e.x - S.own.x, e.y - S.own.y, (e.vx - tw.x) * K2N, (e.vy - tw.y) * K2N);
    expect(t.cpa).toBeLessThan(inst.cpa - 0.1);
    expect(t.resp).toBeGreaterThan(60);
  });
});

describe('Navires simulés (cibles)', () => {
  it('ferries, porte-conteneurs géants et caboteurs parmi les cibles, avec leur dynamique propre', () => {
    start('vlcc');
    const names = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const t = mkT(i % 2 ? 'power' : 'small', 0, 12, 5, 5);
      names.add(t.name);
      const LR = TARGET_L[t.name];
      if (LR) { expect(t.L).toBeGreaterThanOrEqual(LR[0]); expect(t.L).toBeLessThanOrEqual(LR[1]); }
    }
    expect(names.has('Ferry')).toBe(true);
    expect(names.has('Porte-conteneurs')).toBe(true);
    expect(names.has('Caboteur')).toBe(true);
    expect(targetDyn('Ferry', 'power', 190).maxRot).toBeGreaterThan(3 * targetDyn('Porte-conteneurs', 'power', 380).maxRot);
    expect(targetDyn('Chalutier en pêche', 'fish', 25).maxRot).toBeGreaterThan(2);
  });
});
