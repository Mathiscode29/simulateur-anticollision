# Carte de Calais — sources et limites

> Carte d'entraînement **non destinée à la navigation** (V2.5). Trait de côte, fonds, balisage et feux viennent des données ouvertes du SHOM ; seuls les contours des zones draguées et la ville sont simplifiés.

## Sources

| Donnée | Source | Fichier |
|---|---|---|
| Trait de côte, jetées, digue des Ridens et bassin Calais Port 2015 | © SHOM, « Limite terre-mer » (polygones terrestres), Licence Ouverte 2.0 ; découpe sur l'emprise et simplification ≈ 7 m ; bassins fermés par des écluses (bassin Carnot, bassin Ouest…) comblés | `src/core/charts/calais-land.ts` (généré par `scripts/cartes/trait_de_cote.py`) |
| Fonds | © SHOM, MNT bathymétrique de façade Atlantique (projet HOMONIM), maille 0,001° (≈ 111 m), zéro hydrographique ; Licence Ouverte 2.0 | `src/core/charts/calais-shom.ts` (généré) |
| Bouées (CA 1, CA 2, CA 4, CA 6, Calais Approche, Les Quénocs, Ridens, RCE, Dyck, DKA, DW 5 … DW 8, CPOD…) et leurs feux | © SHOM, base « Balisage maritime » (BOYLAT, BOYCAR, BOYSAW, BOYSPP, LIGHTS), juin 2026 ; Licence Ouverte 2.0 | idem |
| Épaves et obstructions (123 objets de brassiage connu) | © SHOM, « Épaves et obstructions répertoriées par le Shom » ; CC-BY-SA | `src/core/charts/calais-epaves.ts` (généré, reste sous CC-BY-SA) |
| Feux de port (jetées Ouest et Est, digue des Ridens, feux directionnels 071° et 094°, Sangatte, phare de Calais), balises B 1 à B 6, cardinale P10 | © SHOM, base « Balisage maritime » (LIGHTS, BCNLAT, BCNCAR) ; Licence Ouverte 2.0 | `src/core/charts/calais.ts` |
| Cotes d'exploitation | Port Boulogne Calais, demande d'autorisation environnementale de dragage (2025), résumé non technique, tableau 1 : chenal et bassin Calais Port 2015 **10 m**, postes 10 à 12 **11 m**, avant-port **9 m** (cote marine) | idem |
| Bâti (V4.1) | IGN, BD TOPO® (Licence Ouverte 2.0), comme au Havre | `calais-bati.ts` (généré par `scripts/cartes/compiler-bati.ts`) |
| Postes ferries, tours d'embarquement, ouvrages (V4.1) | © contributeurs OpenStreetMap, ODbL 1.0 : postes 5 à 11 (seamark:type=berth), tours d'embarquement des piétons, réservoirs, silos, grues ; orientation des passerelles selon le quai, hauteurs estimées | `calais-ouvrages.ts` (généré par `scripts/cartes/compiler-ouvrages.ts`) |
| Amers | Positions : SHOM (LNDMRK, SILTNK) ; hauteurs : pss-archi (beffroi 75 m, Saint-Pierre 65 m, Notre-Dame ≈ 58 m, phare 55 m, Sacré-Cœur ≈ 44 m, tour du Guet 39 m) | idem |

## Ce qui est modélisé

- Chenal d'accès ouest (R9) : milieu de la porte CA 1 / CA 2 → au sud de CA 4 et de CA 6 (≈ 079°) → entrée du bassin Calais Port 2015 entre le musoir de la jetée Est et l'extrémité ouest de la digue des Ridens, sur l'axe du feu directionnel des Ridens (071°) → milieux de B 1 / B 2 et de B 3 / B 4 → devant les postes ferries 10 à 12. Largeur 0,12 NM (la porte B 1 / B 2 fait ≈ 0,13 NM).
- Grille de profondeur au pas de 0,04 NM tirée du MNT HOMONIM ; le MNT est antérieur au creusement du bassin Calais Port 2015 (mis en service en 2021), qui y apparaît presque découvrant : le bassin, les postes 10 à 12 et l'avant-port sont imposés à leur cote d'exploitation.
- Épaves et obstructions : fond ramené au brassiage à moins de 55 m de l'objet ; symbole sur l'ECDIS.
- Trafic : voies de chenal `CALin` (le ferry s'arrête devant les postes) et `CALout`.
- Exercice **« Entrée à Calais Port 2015, postes ferries »** (niveau 8) : navire allégé à 8 m, contour de sécurité de l'ECDIS à 10 m, un ferry sortant à croiser, un ferry entrant qui rattrape, un pêcheur.
- Vue extérieure : vieille ville, Calais-Sud, Blériot-Plage et zone portuaire en blocs ; beffroi, églises, phare, silos et châteaux d'eau à leur position SHOM ; falaises du cap Blanc-Nez.

## Limites connues

- Porteur KVLCC2 (320 m) dans un port de ferries (≤ 240 m) : exercice d'entraînement à la conduite dans un chenal étroit, pas une reproduction des escales réelles.
- Contours des zones draguées approchés ; pas de marée (zéro hydrographique : l'eau disponible est sous-estimée), pas de remorqueurs, pas de pilote.
- Le chenal de l'avant-port (axe 094°, postes 5 à 9) n'a pas encore d'exercice ; l'accès par l'est (bouées DW, DKA) est cartographié sans chenal R9.
- Atlas de courants SHOM « Calais » (TELEMAC, 250 m) téléchargé mais pas encore exploité : courant uniforme imposé par l'exercice.

## Régénérer les données

1. GitHub Action « Données des cartes » : lancement manuel avec la zone `cal`, ou push sur une branche `cartes/…calais…` qui modifie `scripts/cartes/telecharger.sh` ; sortie dans la branche `donnees/cal`.
2. `git fetch origin donnees/cal`, puis :
   - `npx tsx scripts/cartes/compiler.ts cal <dossier cal/decoupe>` (fonds, bouées, épaves) ;
   - `python3 scripts/cartes/trait_de_cote.py cal <dossier cal/decoupe>` (trait de côte, nécessite shapely).
