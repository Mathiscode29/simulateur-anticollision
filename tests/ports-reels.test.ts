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

/** V4.4 : ports restants (Boulogne, Dunkerque, Folkestone, Ramsgate, Gibraltar, Algésiras, Tanger-Med, Ceuta, Tarifa, Ouessant, Le Conquet). */
describe('Ports restants d’après les données ouvertes', () => {
  const cranesNear = (la: number, lo: number, r: number) => near(la, lo, r).filter((b) => b.kind === 'crane');
  it('Le Havre : trait de côte entier repris de la limite terre-mer du SHOM (avant-port, bassins)', () => {
    loadChart('lh');
    const avp = at(49.4830, 0.1000), digue = at(49.4870, 0.0905);
    expect(onLand(avp.x, avp.y)).toBe(false); // plan d’eau de l’avant-port
    expect(onLand(digue.x, digue.y)).toBe(false); // passe entre les digues
    for (const b of CHART.blocks.filter((k) => !k.name)) expect(onLand(b.x, b.y)).toBe(true);
  });
  it('Détroit du Pas-de-Calais : Boulogne, Dunkerque, Folkestone et Ramsgate bâtis', () => {
    loadChart('pdc');
    expect(near(50.725, 1.600, 0.6).length).toBeGreaterThan(100); // Boulogne
    expect(near(51.035, 2.370, 1.0).length).toBeGreaterThan(100); // Dunkerque
    expect(near(51.080, 1.180, 0.6).length).toBeGreaterThan(30); // Folkestone
    expect(near(51.335, 1.415, 0.6).length).toBeGreaterThan(30); // Ramsgate
    expect(CHART.blocks.filter((b) => b.kind === 'tank').length).toBeGreaterThan(300); // dépôts pétroliers de Dunkerque
    for (const b of CHART.blocks.filter((k) => !k.name)) expect(onLand(b.x, b.y)).toBe(true);
  });
  it('Détroit de Gibraltar : grues d’Algésiras et de Tanger-Med, ville et port de Gibraltar', () => {
    loadChart('gib');
    expect(cranesNear(36.125, -5.435, 2).length).toBeGreaterThan(50); // Algésiras (Isla Verde, Juan Carlos I)
    expect(cranesNear(35.885, -5.505, 2.5).length).toBeGreaterThan(20); // Tanger-Med
    const ville = at(36.140, -5.352), port = at(36.142, -5.360);
    expect(onLand(ville.x, ville.y)).toBe(true);
    expect(onLand(port.x, port.y)).toBe(false); // plan d’eau du port de Gibraltar
    expect(near(36.140, -5.352, 0.5).length).toBeGreaterThan(100);
    expect(near(35.890, -5.315, 0.5).length).toBeGreaterThan(50); // Ceuta
    for (const b of CHART.blocks.filter((k) => !k.name)) expect(onLand(b.x, b.y)).toBe(true);
  });
  it('Ouessant et Le Conquet : bourgs bâtis, baie de Lampaul en eau', () => {
    loadChart('ush');
    const baie = at(48.448, -5.100), ile = at(48.460, -5.090);
    expect(onLand(baie.x, baie.y)).toBe(false);
    expect(onLand(ile.x, ile.y)).toBe(true);
    expect(near(48.460, -5.090, 0.5).length).toBeGreaterThan(20); // Lampaul
    expect(near(48.360, -4.770, 0.5).length).toBeGreaterThan(50); // Le Conquet
  });
});
