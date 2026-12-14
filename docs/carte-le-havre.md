# Carte du Havre — sources et limites

> Carte d'entraînement **non destinée à la navigation**. Fonds (HOMONIM, lidar Litto3D, sondes), bouées, épaves et courants viennent des données ouvertes du SHOM (V2.4) ; la géométrie des bassins et la ville restent simplifiées.

## Sources

| Donnée | Source | Fichier |
|---|---|---|
| Fonds | © SHOM, MNT bathymétrique de façade Atlantique (projet HOMONIM), maille 0,001° (≈ 111 m), profondeurs au zéro hydrographique ; Licence Ouverte 2.0 | `src/core/charts/lehavre-shom.ts` (généré) |
| Estran et petits fonds | © SHOM / IGN, Litto3D Normandie 2016-2018 (MNT 5 m, altitudes IGN69, 31 dalles de 5 km), moyenné par maille de 0,001° et ramené au zéro hydrographique (ZH = IGN69 − 4,38 m au Havre) ; Licence Ouverte 2.0 | idem (via `scripts/cartes/fusion_fonds.py`) |
| Sondes | © SHOM, levé S200705600 (196 sondes dans l'emprise, plus faible sonde de la maille) ; Licence Ouverte 2.0 | idem |
| Bouées (latérales, cardinales, eaux saines, spéciales) et leurs feux | © SHOM, base « Balisage maritime » (classes S-57 BOYLAT, BOYCAR, BOYSAW, BOYSPP, LIGHTS), juin 2026 ; Licence Ouverte 2.0 | idem |
| Épaves et obstructions (brassiage connu) | © SHOM, « Épaves et obstructions répertoriées par le Shom » ; CC-BY-SA | `src/core/charts/lehavre-epaves.ts` (généré, reste sous CC-BY-SA) |
| Courants de marée | © SHOM, atlas de courants de marée 2D n° 561 (Le Havre, maille 250 m réduite à 500 m, pas horaire de BM − 6 h à BM + 6 h, coefficients 45 et 95) ; Licence Ouverte 2.0 | `lehavre-shom.ts` (via `scripts/cartes/courants.py`) |
| Trait de côte | © contributeurs OpenStreetMap, ODbL 1.0 : polygones terrestres « land-polygons-split » d'OpenStreetMap, tuiles PMTiles du dépôt Yucareux/Tellus-Land-Polygons (zoom 10, ≈ 100 m), vectorisés puis simplifiés | `src/core/charts/lehavre-land.ts` (reste sous ODbL) |
| Avant-port et bassin Théophile-Ducrocq | **Retracés schématiquement** sur le trait de côte, calés sur les positions des feux de la NGA | idem |
| Darse de Port 2000, quai du Havre, digue François-le-Chevalier (V4.1) | IGN / SHOM, « Limite terre-mer » (Licence Ouverte 2.0) ; face extérieure de la digue : trait de côte OSM | idem |
| Bâti (V4.1) | IGN, BD TOPO® (emprise, hauteur, nature des bâtiments), Licence Ouverte 2.0 ; bâtiments ≥ 18 m et emprises ≥ 2 500 m² en volumes individuels, reste en îlots de 80 m | `lehavre-bati.ts` (généré par `scripts/cartes/compiler-bati.ts`) |
| Ouvrages (V4.1) : réservoirs, tours, cheminées, grues | © contributeurs OpenStreetMap, ODbL 1.0 (étape « ouvrages » de l'Action) | `lehavre-ouvrages.ts` (généré par `scripts/cartes/compiler-ouvrages.ts`) |
| Portiques de Port 2000 | Alignés sur le quai du Havre (limite terre-mer) ; **positions approchées** (espacement ≈ 115 m, non publiées en données ouvertes) | `lehavre.ts` |
| Feux : bouée LHA, digues Nord et Sud, môles du bassin Théophile-Ducrocq, alignement du quai d'escale, cap de la Hève, Antifer | NGA List of Lights, Pub. 114 (2016), domaine public | `src/core/charts/lehavre.ts` |
| Repères de la ville | Église Saint-Joseph : 107 m, 49°29'27,5"N 0°06'04"E (Wikipedia, Structurae) ; hôtel de ville ≈ 72 m, Porte Océane 47,5 m, sémaphore 53 m (pss-archi, positions approchées) ; pont de Normandie : pylônes de 214,77 m, travée de 856 m (Structurae) | idem |

## Ce qui est modélisé

- Chenal d'accès : axe LHA → milieux des paires de bouées LH 3/4, 5/6, 7/8, 10/11, 13/14 → musoirs (largeur 0,16 NM, profondeur draguée **schématique** de 17,5 m) ; accès à Port 2000 par LH 17 … LH 20, LH 2000 laissée à l'est ; bassins dragués à 14–17,5 m (valeurs schématiques, sans marée).
- Grille de profondeur au pas de 0,04 NM, tirée de la grille fusionnée HOMONIM + Litto3D + sondes là où elle est renseignée. Litto3D remplace HOMONIM dans 9 781 mailles (côte de la Hève à Antifer, bancs et estran de l'estuaire de la Seine), dont 3 077 que HOMONIM laissait vides. Contrôle du décalage IGN69 → zéro hydrographique : sur 983 mailles en mer couvertes par les deux sources, Litto3D ramené au ZH et HOMONIM diffèrent de + 0,08 m en médiane; interpolation bilinéaire sur les mailles en eau ; ailleurs (bassins, pied de côte) modèle schématique. Dans les bassins et les chenaux, la profondeur draguée est imposée jusqu'au quai.
- Profondeurs au zéro hydrographique, sans marée : l'eau réellement disponible est donc sous-estimée, ce qui va dans le sens de la sécurité.
- Heurt : l'étrave ou la poupe qui touche un quai, une digue ou la berge termine l'exercice (en plus de l'échouement au centre du navire).
- Règle 9 : temps passé sur la moitié bâbord du chenal, alerte et bilan.
- Trafic : voies de chenal entrante (le navire réduit puis s'arrête au port) et sortante ; navires au mouillage dans une zone d'attente **indicative**.
- Vue extérieure : quartiers générés en blocs (hauteurs tirées dans une plage par quartier), repères ponctuels, portiques, réservoirs, pont de Normandie.

## Limites connues

- Le porteur reste le VLCC KVLCC2 : un tirant d'eau d'exercice réduit (navire allégé) est imposé par chaque exercice, mais le modèle de manœuvrabilité est celui du navire en charge. Le porte-conteneurs et le transbordeur des pilot cards de l'ENSM conviendront mieux à ce port.
- La géométrie de l'avant-port et du bassin Théophile-Ducrocq reste approchée (Port 2000 est relevé depuis la V4.1) : à reprendre de la même façon sur la limite terre-mer IGN / SHOM (`limite-terre-mer-1__…ligne.geojson` de la branche `donnees/lh`).
- Bâti : la hauteur BD TOPO sous-estime les tours (hôtel de ville 42 m au lieu de 72 m, Porte Océane 22 m au lieu de 47,5 m) ; les amers décrits à la main sont donc conservés. Les îlots de 80 m donnent la densité et le gabarit, pas chaque maison. Antifer n'a pas d'ouvrage particulier (pas de terminal dans les données OSM téléchargées).
- Portiques de Port 2000 : nombre et positions approchés, à recaler sur une source publique (HAROPA, photos aériennes) si elle existe.
- Courants de marée : chaque exercice du Havre fixe l'heure par rapport à la BM du Havre et le coefficient ; le courant varie avec la position et le temps (cycle de 12 h 25), interpolé entre les coefficients 45 et 95. Hors de l'atlas (à l'ouest de 0°03'W, au nord de 49°32'N), on garde la maille du bord jusqu'à 0,12° puis le courant uniforme de l'exercice. La hauteur d'eau, elle, ne varie pas.
- Pas de remorqueurs, pas de pilote.
- Maille de 111 m : le lidar Litto3D (5 m) est moyenné par maille, les petits fonds près des digues et le profil exact du chenal dragué restent lissés. Le Litto3D date de 2016-2018 : les bancs mobiles de l'estuaire ont pu bouger depuis.
- Sondes des levés : seul le levé S200705600 est exploitable dans l'emprise ; les fichiers des levés S202303100, S200506800 et S202400900 ne contiennent aucune sonde dans la zone (coordonnées à vérifier). Prochaines sources prévues : courants de l'atlas baie de Seine, bâtiments IGN BD TOPO.
- Balises fixes (BCNLAT, BCNSPP…), bouées de danger isolé et feux de port non repris du SHOM pour l'instant ; les grands feux restent ceux de la NGA.

## Régénérer les données

1. GitHub Action « Données des cartes » (lancement manuel, zone `lh`) : téléchargement et découpe dans la branche `donnees/lh`.
2. `git fetch origin donnees/lh`, puis `python3 -I scripts/cartes/fusion_fonds.py <dossier lh/decoupe> 4.38` (fusion HOMONIM + Litto3D + sondes dans `fonds-zh.asc` ; il faut numpy et gdal-bin), puis `npx tsx scripts/cartes/compiler.ts lh <dossier lh/decoupe>` : réécrit `src/core/charts/lehavre-shom.ts`.
