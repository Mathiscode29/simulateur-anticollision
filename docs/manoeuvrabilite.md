# Rapport de manœuvrabilité (simulation)

Manœuvres normalisées simulées en eau profonde, sans vent ni courant, à la vitesse de service, comparées aux critères de la résolution OMI MSC.137(76). Fichier généré par `npm run manoeuvrabilite`.

## Pétrolier VLCC 320 m (KVLCC2) (`vlcc`)

Source : MMG standard method, Yasukawa & Yoshimura (2015), coefficients KVLCC2. L = 320 m, vitesse de service 15.5 kn, L/V = 40,1 s, régime allure mer 106,7 tr/min.

| Manœuvre | Résultat | Critère OMI | |
|---|---|---|---|
| Giration 35° Td — avance | 2,76 L | ≤ 4,5 L | ✅ |
| Giration 35° Td — diamètre tactique | 2,79 L | ≤ 5 L | ✅ |
| Giration 35° Bd — avance / diamètre tactique | 2,77 L / 2,78 L | idem | ✅ |
| Giration 35° — transfert à 90° | 1,17 L | — | |
| Giration 35° — diamètre en giration établie | 2,07 L | — | |
| Giration 35° — perte de vitesse | 67 % | — | |
| Abattée initiale (10° de barre, 10° de cap) | 1,57 L | ≤ 2,5 L | ✅ |
| Zigzag 10°/10° — 1er dépassement | 4,2° | ≤ 20,0° | ✅ |
| Zigzag 10°/10° — 2e dépassement | 10,2° | ≤ 40,0° | ✅ |
| Zigzag 20°/20° — 1er dépassement | 9,3° | ≤ 25° | ✅ |
| Arrêt d'urgence (allure mer → AR toute) | 12,1 L en 21 min | ≤ 15 L (20 L admis) | ✅ |
| Pilote auto, changement de cap 30° — dépassement | 0,8° | — | |

## Ferry roulier 180 m (type Piana / Salamanca) (`ferry`)

Source : modèle de Nomoto, valeurs d'entraînement estimées (dimensions et puissance du Piana). L = 180 m, vitesse de service 22 kn, L/V = 15,9 s, modèle de Nomoto (valeurs estimées).

| Manœuvre | Résultat | Critère OMI | |
|---|---|---|---|
| Giration 35° Td — avance | 2,22 L | ≤ 4,5 L | ✅ |
| Giration 35° Td — diamètre tactique | 2,58 L | ≤ 5 L | ✅ |
| Giration 35° Bd — avance / diamètre tactique | 2,22 L / 2,58 L | idem | ✅ |
| Giration 35° — transfert à 90° | 1,09 L | — | |
| Giration 35° — diamètre en giration établie | 2,55 L | — | |
| Giration 35° — perte de vitesse | 40 % | — | |
| Abattée initiale (10° de barre, 10° de cap) | 1,31 L | ≤ 2,5 L | ✅ |
| Zigzag 10°/10° — 1er dépassement | 6,7° | ≤ 13,0° | ✅ |
| Zigzag 10°/10° — 2e dépassement | 9,8° | ≤ 29,4° | ✅ |
| Zigzag 20°/20° — 1er dépassement | 16,5° | ≤ 25° | ✅ |
| Arrêt d'urgence (allure mer → AR toute) | 4,1 L en 2 min | ≤ 15 L (20 L admis) | ✅ |
| Pilote auto, changement de cap 30° — dépassement | -0,0° | — | |

## Porte-conteneurs 400 m, 24 000 EVP (type CMA CGM Notre Dame) (`pc`)

Source : modèle de Nomoto, valeurs d'entraînement estimées (dimensions publiées du CMA CGM Notre Dame). L = 400 m, vitesse de service 21 kn, L/V = 37,0 s, modèle de Nomoto (valeurs estimées).

| Manœuvre | Résultat | Critère OMI | |
|---|---|---|---|
| Giration 35° Td — avance | 2,99 L | ≤ 4,5 L | ✅ |
| Giration 35° Td — diamètre tactique | 3,49 L | ≤ 5 L | ✅ |
| Giration 35° Bd — avance / diamètre tactique | 2,99 L / 3,49 L | idem | ✅ |
| Giration 35° — transfert à 90° | 1,58 L | — | |
| Giration 35° — diamètre en giration établie | 3,30 L | — | |
| Giration 35° — perte de vitesse | 39 % | — | |
| Abattée initiale (10° de barre, 10° de cap) | 1,90 L | ≤ 2,5 L | ✅ |
| Zigzag 10°/10° — 1er dépassement | 6,0° | ≤ 20,0° | ✅ |
| Zigzag 10°/10° — 2e dépassement | 9,5° | ≤ 40,0° | ✅ |
| Zigzag 20°/20° — 1er dépassement | 13,7° | ≤ 25° | ✅ |
| Arrêt d'urgence (allure mer → AR toute) | 10,3 L en 12 min | ≤ 15 L (20 L admis) | ✅ |
| Pilote auto, changement de cap 30° — dépassement | 0,2° | — | |

## Caboteur 90 m (3 500 tpl) (`coaster`)

Source : modèle de Nomoto, valeurs d'entraînement estimées (caboteur générique). L = 90 m, vitesse de service 12 kn, L/V = 14,6 s, modèle de Nomoto (valeurs estimées).

| Manœuvre | Résultat | Critère OMI | |
|---|---|---|---|
| Giration 35° Td — avance | 2,44 L | ≤ 4,5 L | ✅ |
| Giration 35° Td — diamètre tactique | 2,94 L | ≤ 5 L | ✅ |
| Giration 35° Bd — avance / diamètre tactique | 2,44 L / 2,94 L | idem | ✅ |
| Giration 35° — transfert à 90° | 1,26 L | — | |
| Giration 35° — diamètre en giration établie | 2,89 L | — | |
| Giration 35° — perte de vitesse | 43 % | — | |
| Abattée initiale (10° de barre, 10° de cap) | 1,40 L | ≤ 2,5 L | ✅ |
| Zigzag 10°/10° — 1er dépassement | 7,1° | ≤ 12,3° | ✅ |
| Zigzag 10°/10° — 2e dépassement | 9,7° | ≤ 28,4° | ✅ |
| Zigzag 20°/20° — 1er dépassement | 17,5° | ≤ 25° | ✅ |
| Arrêt d'urgence (allure mer → AR toute) | 5,2 L en 2 min | ≤ 15 L (20 L admis) | ✅ |
| Pilote auto, changement de cap 30° — dépassement | -0,0° | — | |

## Limites connues

- Les dérivées de carène proviennent d'essais captifs sur maquette (KVLCC2 L7) : la méthode MMG standard « capture grossièrement » le comportement à pleine échelle (Yasukawa & Yoshimura, 2015). La comparaison détaillée avec les essais libres publiés (SIMMAN) reste à faire.
- Surface de safran et fardage estimés (voir `src/core/ships/`).
- Marche arrière, efforts de vent et faibles vitesses : approximations hors méthode standard (voir `src/sim/mmg.ts`).
- Eau profonde uniquement (pas d'effet de petits fonds pour l'instant).
- Ferry, porte-conteneurs 400 m et caboteur : modèle de Nomoto à paramètres **estimés** (valeurs d'entraînement calées sur des ordres de grandeur de fiches pilotes de navires comparables, pas sur des essais des navires réels) ; voir `src/sim/nomoto.ts` et `src/core/ships/`.
