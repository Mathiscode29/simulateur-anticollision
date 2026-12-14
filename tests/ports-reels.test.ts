import { describe, expect, it } from 'vitest';
import { CHART, depthAt, loadChart, onLand } from '../src/sim/chart';
import { toXY } from '../src/core/geo';

/** V4.1 : bâti réel (BD TOPO, OSM), darse de Port 2000 relevée, postes ferries de Calais, jetées de Douvres. */
const at = (la: number, lo: number) => toXY(la, lo);
const near = (la: number, lo: number, r: number) => { const p = at(la, lo); return CHART.blocks.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) < r); };

describe('Ports représentés d’après les données ouvertes', () => {
  it('Le Havre : bâti BD TOPO, portiques sur le quai du Havre, darse de Port 2000 à sa place', () => {
    loadChart('lh');
    expect(CHART.blocks.filter((b) => !b.name).length).toBeGreaterThan(3000);
    // portiques entre le quai (limite terre-mer) et 60 m en retrait, flèche vers la darse
    const cranes = CHART.blocks.filter((b) => b.name === 'Portique');
    expect(cranes.length).toBeGreaterThan(20);
    for (const c of cranes) expect(onLand(c.x, c.y)).toBe(true);
    const p = at(49.4585, 0.1400), q = at(49.4640, 0.1400);
    expect(depthAt(p.x, p.y)).toBeGreaterThanOrEqual(17); // darse
    expect(onLand(q.x, q.y)).toBe(true); // terminaux (ancienne darse schématique)
    // centre reconstruit : immeubles Perret d’au moins 18 m autour de l’hôtel de ville
    expect(near(49.4930, 0.1050, 0.25).filter((b) => b.h >= 18).length).toBeGreaterThan(20);
  });
  it('Calais : passerelles des postes ferries 10 et 11 et tours d’embarquement aux positions OSM', () => {
    loadChart('cal');
    expect(CHART.blocks.filter((b) => b.kind === 'deck' && /poste 1[01]$/.test(b.name ?? '')).length).toBe(2);
    expect(CHART.blocks.filter((b) => /Tour d'embarquement/.test(b.name ?? '')).length).toBeGreaterThanOrEqual(5);
    expect(CHART.blocks.filter((b) => !b.name).length).toBeGreaterThan(1000);
  });
  it('Douvres (carte du détroit) : ville, château et jetées du port', () => {
    loadChart('pdc');
    expect(near(51.125, 1.312, 0.6).length).toBeGreaterThan(100); // ville de Douvres
    expect(CHART.blocks.some((b) => b.name === 'Château de Douvres (donjon)')).toBe(true);
    const arm = at(51.1250, 1.3430), harbour = at(51.1200, 1.3300);
    expect(onLand(arm.x, arm.y)).toBe(true); // Eastern Arm
    expect(onLand(harbour.x, harbour.y)).toBe(false); // plan d’eau du port
    for (const b of CHART.blocks.filter((k) => !k.name)) expect(onLand(b.x, b.y)).toBe(true);
  });
});
