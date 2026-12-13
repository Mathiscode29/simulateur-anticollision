# Carte de Southampton — sources et limites

> Carte d'entraînement **non destinée à la navigation** (V2.6). Fonds, trait de côte, balisage, épaves et bâtiments viennent de données ouvertes britanniques et européennes compatibles avec une publication publique ; l'axe du chenal, sa largeur, le relief et les quartiers sans bâtiment OSM sont schématiques.

## Sources

| Donnée | Source | Fichier |
|---|---|---|
| Fonds | EMODnet Bathymetry Consortium, MNT EMODnet (service WCS, couverture « mean »), maille 1/16′ (≈ 116 m × 73 m), profondeurs rapportées au **LAT** (plus basse mer astronomique) ; licence **CC-BY 4.0** | `src/core/charts/southampton-fonds.ts` (généré) |
| Épaves et obstructions (337 objets de brassiage connu) | © Crown copyright, UK Hydrographic Office, ADMIRALTY Marine Data Portal, « Wrecks and Obstructions » ; **Open Government Licence v3.0** | idem |
| Trait de côte | © contributeurs OpenStreetMap (ODbL) : polygones terrestres d'osmdata.openstreetmap.de diminués des surfaces d'eau OSM (Test, Itchen, bassins des docks), simplifiés à ≈ 5 m | `src/core/charts/southampton-osm.ts` (généré, reste sous ODbL) |
| Balisage et feux (369 marques : latérales, cardinales, marques spéciales éclairées, feu flottant de Calshot Spit, phares) | © contributeurs OpenStreetMap / OpenSeaMap (étiquettes `seamark:*`), extraits Geofabrik Hampshire, île de Wight et West Sussex ; ODbL | idem |
| Chenaux balisés (Thorn Channel, Calshot Reach, Southampton Water…) | OpenSeaMap (`seamark:type=fairway`) ; ODbL | idem |
| Bâtiments (2 003 blocs : immeubles, tours, grues, réservoirs de Fawley) | OSM : emprise ramenée à un rectangle orienté, hauteur OSM ou étages × 3,2 m, sinon estimée selon l'usage | idem |
| Profondeur d'entretien du chenal | ABP Southampton : **12,6 m** minimum déclarés (Passage Planning Depths, avril 2026 : bords du chenal à 12,8–13 m) | `src/core/charts/southampton.ts` |

Les ENC et cartes ADMIRALTY ne sont pas libres et ne sont pas utilisées. La liste des feux de la NGA (Pub. 114, domaine public) devait compléter le balisage de la route de Spithead, mais son service ne répondait pas lors du téléchargement (erreurs 400 / 503).

## Ce qui est modélisé

- Chenal R9 « SOT » de Prince Consort au quai des transbordeurs de Town Quay (≈ 15 NM) : porte Prince Consort / South Bramble, arc tangent de rayon 0,35 NM autour de West Bramble (virage d'environ 130° sur tribord), Thorn Channel par les milieux des paires de bouées (Thorn Knoll / Bourne Gap), arc du virage de Calshot sur bâbord, Calshot Reach puis Southampton Water par les paires Reach / Black Jack, Cadland / Greenland, Lains Lake / Hound, Deans Elbow / NW Netley, Test / Weston Shelf, jusqu'au droit de Hythe et de Gymp. Largeur 0,12 NM ; profondeur imposée à 12,6 m dans l'axe et dans les chenaux balisés OpenSeaMap.
- Fin de l'axe sur l'Upper Swinging Ground, devant le poste des transbordeurs de Red Funnel (rampe du terminal 1 vers 50°53,76'N 001°24,37'W) : un KVLCC2 ne peut pas accoster une rampe de transbordeur, il s'arrête au large du poste.
- Trafic : voies de chenal `SOTin` (le navire s'arrête au bout de l'axe) et `SOTout`. Les navires qui doivent croiser le porteur à un endroit précis attendent à quai au départ de la voie et appareillent au bon moment (`laneMeetAt`, champ `departAt` des cibles) ; les voiliers vont d'un point à un autre en coupant le chenal (`fromTo`).
- Exercices (niveau 9) :
  - **« Arrivée à Southampton jusqu'au quai des transbordeurs »** : départ dans Spithead au nord de Ryde Middle, ≈ 20 NM, navire allégé à 10 m. Vraquier sortant en route opposée dans Spithead, voiliers dans Thorn Channel et à Calshot, puis transbordeur, navire à grande vitesse (32 nœuds) et porte-conteneurs de 366 m sortants à croiser dans Southampton Water.
  - **« Virage de la Bramble et Calshot, de nuit »** : courant de travers, porte-conteneurs entrant devant, pétrolier sortant dans Calshot Reach, voiliers.
- Mouillage indicatif de St Helens Road, deux navires au mouillage.
- Vue extérieure : bâtiments OSM (tour Spinnaker à 170 m, raffinerie de Fawley, grues des docks), relief schématique de l'île de Wight, de Portsdown Hill et de la New Forest.

## Limites connues

- **Pas de balisage de la route d'accès par le Nab** (NGA indisponible, OpenSeaMap incomplet au large) : l'exercice commence dans Spithead, à hauteur de la station de pilotage, au lieu de l'approche par l'est de l'île de Wight.
- Pas de marée : les fonds sont au LAT, ce qui sous-estime l'eau disponible ; or la marée (double pleine mer du Solent) est essentielle aux escales réelles des grands navires.
- La zone de précaution de Thorn Channel (« Moving Prohibited Zone » des grands navires) et les règles locales d'ABP ne sont pas modélisées ; pas de pilote, pas de remorqueurs.
- MNT EMODnet à maille ≈ 100 m : les bords du chenal et les talus sont lissés ; l'axe et la profondeur d'entretien sont imposés.
- Porteur KVLCC2 (320 m, diamètre de giration ≈ 2 L) : le virage de la Bramble est à la limite de ses possibilités ; à barre réglée à 35°, il passe à la vitesse de l'exercice.

## Régénérer les données

1. GitHub Action « Données des cartes » : lancement manuel avec la zone `sot`, ou push sur une branche `cartes/…southampton…` qui modifie `scripts/cartes/telecharger.sh` ou `scripts/cartes/sources-uk.sh` ; sortie dans la branche `donnees/sot` (EMODnet, extraits Geofabrik, polygones terrestres, UKHO).
2. `git fetch origin donnees/sot`, puis `npx tsx scripts/cartes/compiler-uk.ts sot <dossier sot/decoupe>` (écrit `southampton-fonds.ts` et `southampton-osm.ts` ; nécessite les fichiers produits par l'Action, dont la terre nette déjà calculée).
