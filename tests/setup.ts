/**
 * Tirage pseudo-aléatoire reproductible pour les tests : le trafic, les comportements et la météo des exercices
 * reposent sur Math.random ; un générateur à graine fixe (mulberry32), réinitialisé avant chaque test, rend les
 * résultats identiques d'une exécution à l'autre (pas d'échec aléatoire en intégration continue).
 * Graine modifiable par la variable d'environnement SEED pour explorer d'autres tirages.
 */
import { beforeEach } from 'vitest';

function mulberry32(a: number): () => number {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env;
const SEED = Number(env?.SEED ?? 20261209);
beforeEach(() => { Math.random = mulberry32(SEED); });
