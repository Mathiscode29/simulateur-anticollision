# Journal des versions

Convention : chaque mise à jour publiée augmente la version d'un dixième (V1.0, V1.1 … V1.9, V2.0 …). La version
affichée dans l'en-tête vient de `src/core/version.ts`.

La **version initiale** (état du 23 novembre 2026, avant les mises à jour V1.x) est sauvegardée :
- dans la branche `version-initiale` de ce dépôt ;
- dans un dépôt de sauvegarde séparé, `simulateur-anticollision-version-initiale`.

## V4.4 — 15 décembre 2026
Suite de la V4.1 à la demande de Mathis : les ports restants, avec la même méthode (données ouvertes).
- **Le Havre** : trait de côte entier repris de la « Limite terre-mer » du SHOM (Licence Ouverte 2.0) au lieu des polygones OSM à 100 m : digues, avant-port, bassin Théophile-Ducrocq, bassins et Antifer à leur vrai tracé. Le pilote automatique de l'essai d'entrée au port casse l'erre au dernier point, l'avant-port réel étant plus étroit pour un VLCC.
- **Détroit du Pas-de-Calais** : bâti réel de Boulogne-sur-Mer et Dunkerque (BD TOPO, ≈ 1 300 et 2 800 volumes ou îlots), de Folkestone et Ramsgate (OSM, hauteurs estimées) ; grues et ≈ 500 réservoirs des dépôts de Dunkerque ; trait de côte fin (jetées, digues, bassins) autour de Douvres, Folkestone, Ramsgate, Boulogne, Dunkerque, et limite terre-mer du SHOM à Calais.
- **Détroit de Gibraltar** : bâti et ouvrages d'OSM à Gibraltar, Algésiras (182 grues et portiques, 315 réservoirs), Tanger-Med (51 grues), Ceuta et Tarifa ; jetées, darses et terre-pleins au trait de côte fin d'OSM (le trait à 100 m ne montrait aucun port).
- **Ouessant et Le Conquet** : bâti BD TOPO (Lampaul, Le Conquet), trait de côte fin d'OSM avec roches et cales autour des deux ports.
- **Vue extérieure** : terre-pleins portuaires (`flats`) à la hauteur des quais, le relief schématique de la carte de Gibraltar (60 à 160 m) perchant sinon les terminaux d'Algésiras et de Tanger-Med sur une falaise. Mesures (Chrome sans GPU, 1 600 × 900) : 2 à 5 ms par image devant ces ports, ≈ 7 ms devant Algésiras et dans l'avant-port du Havre.
- **Chaîne de données** : zones `bou`, `dun`, `fol`, `ram`, `gbz`, `alg`, `tng`, `ceu`, `tar`, `oue`, `cqt` dans l'Action « Données des cartes » ; trait de côte et jetées OSM pour toutes les zones ; `scripts/cartes/terre_ports.py` (nouveau) ; test de point dans un polygone accéléré par boîte englobante (trait de côte d'Ouessant à ≈ 13 500 sommets).
- Hauteurs OSM absentes à l'étranger : estimées selon le type de bâtiment et signalées `approx`.

## V4.3 — 14 décembre 2026
Troisième série de retouches de la vue Passerelle demandées par Mathis.
- **Vue dégagée** : plus de montants de sabords ni de bande noire sous la barre du haut.
- **Répétiteurs en haut**, toujours affichés (plus de touche I ni de réglage « Instruments ») sur une plaque brossée travaillée (pré-rendue une fois) : cap gyro et vitesse (loch et GNSS) en afficheurs rouges à segments avec bande de cap défilante ; angle de barre et ROT sur échelles rétroéclairées lisibles, barre ordonnée en repère ; vent en bleu, silhouette du navire et rose simplifiée (N, NE, E…), vrai ou relatif d'un clic. Gyro classique, sondeur et machine retirés de ce bandeau.
- **Pupitre** : fond sur toute la largeur, bord supérieur légèrement bombé ; alarmes à gauche, barre au centre, machine à droite ; bannière Menu / Instruments retirée (regard au clavier Q / D / Z / X / B, à la souris et à la molette ; le Menu reste accessible par Journal).
- **Écrans du pupitre** : un clic agrandit l'écran radar ou ECDIS ×3 sur place (nouveau clic ou Échap pour le réduire) ; les vues complètes ne s'ouvrent que par la barre du haut. Radar sans couronne des relèvements, ECDIS sans cartouches ni touche AUTO (seul l'avertissement de carte schématique reste).
- **Sondeur** à droite de l'ECDIS : échogramme des fonds sous la quille sur 15 min (résolution OMI MSC.74(69), annexe 4), échelle automatique 20 / 50 / 100 / 200 m, tendance « fond qui monte » en m/min, réglage d'un clic de l'alarme SHALLOW (sous quille, la seule alarme de profondeur exigée par la norme) et de la SAFETY depth de l'ECDIS. Historique du sondeur porté de 10 à 15 min.
- **Jumelles** : image aussi claire partout (l'éclaircissement quand le curseur passait dans l'axe venait d'un état de dessin hérité d'une image à l'autre) ; plus de relèvement au curseur, fine ligne de visée jaune ; le relèvement jaune reste au-dessus des oculaires, sans fond.

## V4.2 — 14 décembre 2026
Retouches de la vue jumelles demandées par Mathis.
- **Pupitre masqué aux jumelles** : écrans, barre, transmetteur et volets s'effacent ; une touche « Quitter les jumelles » (ou B, ou la molette) ramène la vue normale.
- **Cartouche gris d'informations supprimé** (regard, météo, hauteur d'œil, signal entendu) ; les signaux sonores entendus restent consignés au Journal.
- **Couronne des relèvements plus fine** : graduée au dixième de degré, demi-degrés et degrés marqués, chaque degré coté ; le relèvement de l'axe se lit au dixième en jaune sous la flèche blanche ; au curseur, son relèvement au dixième.

## V4.1 — 14 décembre 2026
Demande de Mathis : représenter fidèlement les ports et leurs infrastructures, en commençant par Le Havre, Calais et Douvres (méthode de Southampton : bâtiments, grues, quais et terminaux tirés des données ouvertes).
- **Bâti réel** à la place des quartiers schématiques :
  - Le Havre et Calais : BD TOPO de l'IGN (Licence Ouverte 2.0). Bâtiments hauts (≥ 18 m) et grandes emprises (hangars, entrepôts, terminaux) en volumes à leur emprise, orientation et hauteur réelles ; le reste du bâti regroupé en îlots de 80 m (surface bâtie, hauteur moyenne et orientation réelles). ≈ 3 950 volumes au Havre, ≈ 1 550 à Calais ;
  - Douvres (carte du Pas-de-Calais) : bâtiments d'OpenStreetMap, hauteurs estimées selon le type (OSM ne les donne presque jamais au Royaume-Uni), donjon du château ; le bâti de Calais apparaît aussi sur la carte du détroit.
  - Amers décrits à la main conservés là où la BD TOPO sous-estime les tours (Saint-Joseph, hôtel de ville, Porte Océane).
- **Port 2000** : la darse était placée ≈ 400 m trop au nord. Darse, quai du Havre et digue François-le-Chevalier relevés sur la limite terre-mer IGN / SHOM ; portiques à conteneurs alignés sur le vrai quai (leurs positions exactes ne sont pas publiées : espacement régulier, signalé comme approché) ; axe d'accès et départ de l'exercice « Appareillage de Port 2000 » recalés.
- **Calais** : passerelles des postes ferries 5 à 11 et tours d'embarquement des piétons aux positions OpenStreetMap ; réservoirs, silos et grues du port.
- **Le Havre** : réservoirs du dépôt pétrolier et de la zone industrielle, tours et cheminées aux positions OSM (à la place des réservoirs schématiques).
- **Douvres** : Admiralty Pier, digue sud, Eastern Arm et jetées des Eastern Docks ajoutés au trait de côte de la carte du détroit (visibles au radar et dans la vue extérieure) ; relief revu (colline du château, Western Heights, vallée de la Dour où se trouve la ville).
- Chaîne de données : étape « ouvrages » de la GitHub Action « Données des cartes » (grues, réservoirs, gares maritimes, terre-pleins OSM ; zone `dov` pour Douvres), compilateurs `scripts/cartes/compiler-bati.ts` (BD TOPO) et `compiler-ouvrages.ts` (OSM).
- Vue extérieure : le bâti lointain est regroupé par teinte et tracé en une fois (de même les fenêtres éclairées la nuit). Mesure (Chrome sans GPU, 1 600 × 900) : ≈ 6 ms par image au Havre de jour comme de nuit (≈ 5 ms en V4.0 avec les quartiers schématiques), ≈ 3 ms à Calais et Douvres.
- Tests : `tests/ports-reels.test.ts` (bâti, portiques sur le quai, darse de Port 2000, postes ferries de Calais, jetées de Douvres).

## V4.0 — 14 décembre 2026
Tâche confiée par Mathis : plus de détails dans la vue extérieure (navires, mer, ciel, côtes et villes) en gardant le style léger et simple, accent sur nos propres navires, et travail de la météo (vagues, brume, grains), avec à terme des navires pris dans un gros grain détectables seulement en bande S.
- **Pont de nos navires refait** (nouveau module `owndeck.ts`) :
  - pétrolier VLCC : coque à avant plein et tonture, gaillard d'avant avec pavois, guindeaux, chaînes et mât avant (feu de tête de mât visible la nuit), passavants verts, rambardes, faisceau de tuyautages de cargaison sur supports, collecteur de gaz inerte, ligne incendie, passerelle de pont (catwalk) avec garde-corps, manifold avec bacs d'égouttures et vannes, grues à flexibles (flèches au repos), trous d'homme, soupapes P/V, canons à mousse, treuils d'amarrage, grues de vivres et mât de dégazage ;
  - porte-conteneurs : piles par baie et par rangée, couleurs variées, joints d'étages et portes, passerelle de saisissage, brise-lames, gaillard et mât avant ;
  - ferry : plage avant à haut pavois blanc, guindeaux, treuils, bittes, mât d'étrave ; passerelle replacée à 0,22 L sur l'avant du milieu pour voir l'étrave ;
  - caboteur : hiloires et panneaux de cale à nervures, pavois plein, gaillard, mât ;
  - embruns sur l'étrave par gros temps ; horizon un peu plus haut dans la vue pour mieux voir le pont.
- **Autres navires** : couleur de pont distincte de la coque, embarcations de sauvetage orange, bande de cheminée, catwalk et grues à flexibles des pétroliers, flèches des grues de vraquiers.
- **Mer et ciel** : houle (longues crêtes qui avancent à la célérité des vagues), soleil bas et lune avec chemin de reflets qui scintille, ciel couvert et nuages gris quand il y a des grains.
- **Côtes et villes** : bosquets et maisons (murs clairs, toits, fenêtres) sur les côtes basses proches ; immeubles avec bandeaux de fenêtres par étage et toits de couleurs variées.
- **Grains** : intensité de chaque grain (averse à gros grain). Vue extérieure : base de cumulonimbus et rideau de pluie jusqu'à la mer ; sous un grain, voile gris et pluie qui ruisselle sur les vitres ; ce qui est dans un grain ou derrière est voilé selon la pluie traversée (les feux percent un peu mieux). Radar : atténuation et écho de pluie selon la bande et l'intensité ; en bande X, un navire au cœur d'un gros grain est noyé dans l'écho de pluie, même avec l'anti-clutter pluie ; en bande S, il reste détecté.
- **Nouvel exercice** (niveau 3) : « Navire caché dans un gros grain » ; l'exercice « Grains et bande X » mêle désormais averses et gros grain.
- **Brume** : nappes plus denses au ras de l'eau qui dérivent avec le vent.
- Tests : trois tests de plus (`radar.test.ts`) sur le gros grain en bandes X et S et l'atténuation.
- Performance (Chrome sans GPU, 1 600 × 900) : ≈ 2 ms par image au large (≈ 1 ms en V3.9), ≈ 6 ms au Havre (≈ 5 ms).

## V3.9 — 14 décembre 2026
Refonte demandée par Mathis : les vues Visuel et Passerelle fusionnent en une seule vue **Passerelle**.
- **Vue extérieure en pleine largeur**, sans le panneau de droite (il s'ouvre en volet par Menu ou Journal).
- **Instruments en haut** (gyro, barre, ROT, loch / GNSS, machine, vent apparent, sondeur) en bandeau compact sous le haut des vitres, à la place de la couronne des relèvements ; touche I ou Instruments pour les masquer.
- **Couronne des relèvements aux jumelles seulement** (B ou molette).
- **Pupitre en bas**, en légère perspective : écran radar et écran ECDIS inclinés vers le chef de quart (un clic ouvre la vue Radar ou ECDIS complète), barre (mode AUTO / MANU, cap ordonné, axiomètre) et transmetteur d'ordres à manette, alarme à acquitter. Un clic sur la barre ouvre le volet de barre (pilote automatique ou barre manuelle, variations de cap, barre maximale, propulseur d'étrave) ; un clic sur le transmetteur ouvre ses crans.
- **Barre supérieure** : Radar, ECDIS, Passerelle, Journal (le journal remplace l'ancien bouton Visuel), Débrief. La disposition « Radar + ECDIS côte à côte » est retirée.
- Performance : vue Passerelle ≈ 1,7 à 2 ms de script par image (1 600 × 900), au niveau de l'ancienne vue Visuel et en dessous de l'ancienne vue Passerelle (≈ 2,3 ms).

## V3.8 — 14 décembre 2026
- **Barre supérieure en mode Nuit** : le noir de la console radar ne s'applique plus qu'en vue Radar, à la demande de Mathis ; dans les autres vues (ECDIS, Visuel, Passerelle, Débrief), la barre reprend son gris anthracite d'origine.

## V3.7 — 14 décembre 2026
Retouches demandées par Mathis après la V3.6.
- **Barre supérieure en mode Nuit** : fond du même noir que la console radar ; le reste de la barre est inchangé.
- **Bandeau ECDIS** : petit en-tête retiré (ECDIS, exercice, chrono). Nouveaux pictogrammes : compas à pointes sèches (Tools), route à deux tronçons et trois WP (Route), horizon avec un navire qui sombre (Safety).
- **Carte ECDIS épurée** : le cartouche « North up · true motion… » quitte la carte pour le sous-menu Tools › Avancées (orientation, mouvement, carte, teintes, contours, anti-grounding, prédicteur, zone) ; le sondeur passe dans l'onglet Safety du bandeau ; en bas à gauche ne reste que l'avertissement en rouge, l'attribution des sources étant en bas du bandeau.
- **Lecture du curseur** sur le fond gris du bandeau au lieu du fond noir.
- Vues Passerelle : inchangées.

## V3.6 — 14 décembre 2026
Bandeau ECDIS restylé, à la demande de Mathis : le style console radar de la V3.2 ne convenait pas, il voulait un bandeau « beaucoup plus moderne, comme les ECDIS actuels », proche de l'ancien panneau mais dédié à l'ECDIS.
- Couleurs de la palette Jour / Nuit (comme l'ancien panneau), plus de vert phosphore ni de pupitre noir en vue ECDIS.
- Données de navigation en tuiles (HDG, COG, SOG, STW, fonds, UKC, ROT, XTE), position et prochain point tournant sur toute la largeur.
- Alarme en bande pleine largeur, colorée selon la catégorie ; portée en commande − / valeur / + et bouton « Suit le navire / Recentrer ».
- Onglets à pictogramme Tools / Safety / Route / Chart ; boutons groupés en contrôles segmentés ; contours, profondeur de sécurité et limite UKC en − / valeur / +.
- Touches Menu, Barre, Journal, Radar, Visuel, Exercice sur une ligne en bas du bandeau. Fonctions inchangées.

## V3.5 — 14 décembre 2026
- **Console radar identique de jour et de nuit**, à la demande de Mathis : en mode Nuit, le pupitre et ses inscriptions reprennent exactement le noir et le vert phosphore du mode Jour (colonnes de commandes, graduation compas, cadre du scope). Le fond du scope garde sa couleur propre à chaque palette ; en vue Radar, la différence entre Jour et Nuit tient désormais surtout à la barre supérieure.

## V3.4 — 14 décembre 2026
- **Mode Nuit aussi lumineux que le Jour**, à la demande de Mathis, en gardant ses teintes : chaque couleur de l'ancien mode nuit est éclaircie sans changer de teinte (rapport des composantes conservé, jusqu'à ×2), et les fonds passent du noir à un gris anthracite. Interface, barre supérieure, console et scope radar, ECDIS, débrief.

## V3.3 — 14 décembre 2026
Deux palettes au lieu de trois, à la demande de Mathis.
- **Nouveau mode Nuit** : il garde les couleurs et teintes de l'ancien mode nuit (fonds sombres, inscriptions grises, échos ambre, vert de console), avec une luminosité relevée entre celle du crépuscule et celle du jour, dans toute l'interface : panneaux, barre supérieure, console et scope radar, ECDIS et son bandeau, débrief. Les atténuations propres à l'ancien mode nuit (répétiteurs de barre, transmetteur, console de manœuvre, balisage de l'ECDIS) sont retirées.
- **Plus de mode Crépuscule** : le bouton de palette alterne entre Jour (inchangé) et Nuit, qui devient la palette par défaut.

## V3.2 — 14 décembre 2026
Ergonomie de l'ECDIS, demandée par Mathis : en vue ECDIS, le panneau général (données, alertes, onglets) laisse la place à un bandeau dédié.
- **Bandeau ECDIS** à droite de la carte, dans le style de la console radar (pupitre noir, cadres et textes vert phosphore, tableaux fermés) : cap, route fond, vitesses fond et surface, ROT, fonds et UKC, position, prochain point tournant et XTE ; alerte la plus importante (clic pour acquitter) ; portée + / − et recentrage sur le navire.
- **Rubriques ouvertes d'un clic** : TOOLS (prédicteur, outil du clic Info / EBL-VRM / Route, effacement EBL / VRM, objet sélectionné), SAFETY PARAM (deux ou quatre teintes, contours peu profond / de sécurité / profond, profondeur de sécurité et limite UKC réglables par − / +, secteur anti-échouement, calcul depuis le tirant d'eau, sondes / secteur / sondeur), ROUTE (nouvelle route, retrait d'un point, vérification, couloir XTE), CHART (couches).
- La carte n'affiche plus les cartouches repris par le bandeau ; avertissement « carte schématique » et lecture du curseur conservés. Touche MENU : tous les réglages ECDIS (saisie au clavier) en volet ; BARRE, JOURNAL, RADAR, VISUEL, EXERCICE comme sur la console radar.
- Inchangé dans les vues Passerelle et sur petit écran.

## V3.1 — 14 décembre 2026
Retouches demandées par Mathis après la V3.0.
- **Barre supérieure moins lumineuse** de jour (gris clair au lieu du blanc) ; bouton de palette (Jour / Crépuscule / Nuit), plein écran, réglages et aide affichés en pleine couleur, le bouton de palette encadré pour être repéré.
- **VRM** : les touches − et + sont deux demi-cases de la case, séparées par un trait, comme le reste du tableau EBL / VRM.
- **Tableau des cibles** : colonnes dans l'ordre ID, CPA, TCPA, vitesse (SOG / STW), relèvement, distance.

## V3.0 — 14 décembre 2026
Retouches de la console radar et nouvelle barre supérieure, demandées par Mathis.
- **Cartouches en tableau fermé** : cap / vitesse (RM, HDG, STW / SOG, N UP, LOG), vecteurs / sillages / limites CPA-TCPA et EBL / VRM ne sont plus des petites touches encadrées dans un cadre : les cases partagent leurs traits avec le cadre, qui va d'un bord à l'autre.
- **RANGE** : le trait entre « RANGE » et l'échelle est retiré.
- **Réglages vidéo** : le hachuré jaune des fonctions en AUTO est retiré ; la touche AUTO allumée et la réglette atténuée suffisent.
- **Tableau des cibles** : relèvement (BRG), distance (RNG), vitesse (SOG ou STW selon la stabilisation du porteur), CPA et TCPA ; tri par CPA, TCPA ou numéro d'acquisition en cliquant sur l'en-tête de colonne (titre TARGET (CPA / TCPA / ID)). Les cibles qui s'éloignent passent en fin de liste dans le tri par TCPA.
- **Barre supérieure** : bandeau sobre de site institutionnel (blanc de jour, noir au crépuscule et la nuit), navigation en texte sans cadres, élément actif en aplat plein contrasté, plus de témoin bleu sous les touches (ni dans la barre, ni ailleurs dans l'interface).
- **Plus de doré** dans toute l'interface : le bouton « Lancer l'exercice », le liseré des fenêtres, l'onglet actif, les repères des réglages et le cartouche de la vue extérieure passent en teinte neutre contrastée.

## V2.9 — 14 décembre 2026
Console radar au style des consoles de passerelle, accord et anti-clutter automatiques, balayage allégé.
- **Style de console radar** (vue Radar sur ordinateur, demande de Mathis d'après une console de référence) : pupitre noir, inscriptions et cadres vert phosphore à angles droits, libellés en capitales, cartouche RANGE à touches + / − intégrées, tableau TARGET (CPA) centré. Le **fond du scope garde la palette** jour / crépuscule / nuit. Le vert de la console baisse avec la palette nuit.
- **Graduation compas extérieure** : traits tous les degrés (marqués tous les 5° et 10°) et chiffres tous les 10°, en vert, à l'extérieur du scope.
- **TUNE (accord du récepteur), AUTO / MAN**, en bas à gauche : l'optimum d'accord dérive lentement (échauffement du magnétron, ±12 sur 30 min) ; en automatique, le radar le suit ; en manuel, un désaccord relève le seuil de détection et affaiblit tous les échos (côte, bouées, cibles, clutter).
- **Anti-clutter pluie (RAIN) AUTO / MAN**, à côté de l'anti-clutter mer (SEA) AUTO / MAN : en automatique, le FTC s'engage quand il y a des grains. Faire glisser une réglette passe la fonction en manuel à partir de la valeur en cours ; en automatique, le libellé est hachuré et la réglette montre la valeur choisie par le radar. Mêmes réglages dans l'onglet Radar.
- **Balayage allégé** : la traînée lumineuse en éventail (« faisceau de phare ») est supprimée ; il ne reste qu'un trait fin et discret, comme sur un radar réel, la rémanence étant portée par les échos.

## V2.8 — 14 décembre 2026
Trois nouveaux navires porteurs, chacun avec sa manœuvrabilité, et une manœuvre d'essai qui tient compte du temps de réponse du navire.
- **Choix du navire à chaque exercice** (fenêtre Exercices, rubrique Navire) : pétrolier VLCC 320 m (KVLCC2, modèle MMG), **ferry roulier 180 m** type Piana / Salamanca (deux hélices à pas variable, deux propulseurs d'étrave, 22 kn), **porte-conteneurs 400 m de 24 000 EVP** type CMA CGM Notre Dame (moteur lent à hélice à pas fixe, 21 kn) et **caboteur 90 m** (hélice à pas variable, 12 kn). Le navire s'applique au lancement de l'exercice.
- **Modèle de Nomoto** (`src/sim/nomoto.ts`) pour ces trois navires : lacet de Nomoto avec terme non linéaire de Norrbin, effet de la barre selon la vitesse de l'eau sur le safran (souffle de l'hélice navire stoppé), avance avec perte de vitesse en giration et poussée au point fixe, dérive autour du point pivot, vent et propulseur d'étrave. Paramètres **estimés** (aucun essai publié de ces navires), calés sur les ordres de grandeur des fiches pilotes : diamètre tactique ≈ 2,6 L pour le ferry, 2,9 L pour le caboteur, 3,5 L pour le porte-conteneurs ; arrêt d'urgence ≈ 4 L en 2 min pour le ferry, ≈ 10 L en 12 min pour le porte-conteneurs. Les trois navires passent les critères OMI MSC.137(76) (`docs/manoeuvrabilite.md`).
- **Machine selon le navire** : hélice à pas variable (passage en arrière sans attente), moteur lent à pas fixe (25 s d'attente au renversement pour le porte-conteneurs), vitesse de l'appareil à gouverner propre à chaque navire.
- **Manœuvre d'essai avec délai de réponse** : le CPA / TCPA d'essai n'est plus calculé comme si le navire prenait instantanément le cap et la vitesse d'essai. La trajectoire du porteur est simulée avec son modèle : ordres en cours jusqu'à la fin du décompte, puis giration au pilote automatique et variation de vitesse. Le vecteur d'essai du porteur devient la trajectoire courbe prévue, et l'onglet Radar affiche le temps de réponse du navire. Avec le porte-conteneurs, une manœuvre « sur le papier » suffisante peut se révéler trop juste.
- **Vue passerelle adaptée au navire** : hauteur de l'œil (55 m sur le porte-conteneurs, 28 m sur le ferry, 14 m sur le caboteur), position de la passerelle (sur l'avant pour le ferry et le porte-conteneurs), pont vu de la passerelle (pontée de conteneurs, plage avant du ferry, panneaux de cale du caboteur), roulis et tangage plus marqués sur un petit navire.
- **Navires simulés** : ferries (150 à 215 m), porte-conteneurs jusqu'à 400 m et caboteurs parmi les cibles, avec une dynamique propre (un ferry vire et casse son erre vite, un porte-conteneurs géant lentement), en plus des pêcheurs et des voiliers.

## V2.7 — 14 décembre 2026
Module ECDIS : paramètres de sécurité, quatre teintes, anti-échouement et sondeur.
- **Panneau « Paramètres de sécurité »** dans l'onglet ECDIS : teintes des fonds (2 ou 4), contours peu profond, de sécurité et profond, profondeur de sécurité, limite UKC du sondeur, anticipation et ouverture du secteur anti-échouement. Le contour de sécurité retenu est un contour de la carte (2, 5, 10, 15, 20, 30, 50, 100, 200 m) : une valeur intermédiaire donne le contour immédiatement plus profond, comme sur un ECDIS (MSC.232(82)). Bouton « Calcul depuis le tirant d'eau » : profondeur de sécurité = tirant d'eau + squat estimé + limite UKC.
- **Quatre teintes** (inspirées de S-52) : très petits fonds, petits fonds, fonds moyens, grands fonds, séparés par les contours peu profond / de sécurité / profond ; mode deux teintes de part et d'autre du contour de sécurité.
- **Sondes** sur la carte à 3 NM et moins, en noir sous la profondeur de sécurité, en gris au-delà (même règle pour le brassiage des épaves).
- **Anti-échouement** : secteur de veille tracé devant le navire sur la route fond (longueur = anticipation, ouverture réglable), qui passe en rouge et marque le premier point sous le contour de sécurité ; l'alarme dit s'il s'agit du contour, de fonds inférieurs au tirant d'eau ou de la terre, et dans combien de temps.
- **Sondeur UKC** : cartouche en bas de l'ECDIS (hauteur d'eau sous quille sur 10 min, squat estimé, limite UKC), alerte sous la limite et alarme sous la moitié ; l'UKC affiché par le panneau de navigation et la console de la vue visuelle déduit le squat. Squat estimé par la formule de Barrass (Cb·V²/100, doublé en chenal) : valeur d'entraînement, sans marée ; l'échouement reste jugé sur le tirant d'eau statique.

## V2.6 — 14 décembre 2026
Southampton sur données ouvertes, du Nab Tower au quai des transbordeurs.
- **Nouvelle carte « Southampton et le Solent »** : fonds du MNT EMODnet (CC-BY 4.0, LAT), 337 épaves et obstructions du UK Hydrographic Office (Open Government Licence), trait de côte OSM avec le Test, l'Itchen et les bassins des docks, 397 marques et feux d'OpenSeaMap (route du Nab, cardinales de la Bramble, feu flottant de Calshot Spit, paires latérales de Southampton Water), 2 003 bâtiments OSM (tour Spinnaker, raffinerie de Fawley, grues).
- **Chenal R9 de ≈ 15 NM** recalé sur les paires de bouées, avec le virage d'environ 130° autour de West Bramble et le virage de Calshot, entretenu à 12,6 m (ABP).
- **Exercices de niveau 9** : « Arrivée à Southampton jusqu'au quai des transbordeurs » (≈ 28 NM depuis le Nab Tower par la route en eau profonde et Spithead, navire allégé à 10 m, arrêt devant le poste Red Funnel de Town Quay) et « Virage de la Bramble et Calshot, de nuit ».
- **Trafic minuté** : un navire peut attendre à quai et appareiller au bon moment pour croiser le porteur à un endroit précis du chenal (`laneMeetAt`, `fromTo`, champ `departAt`).
- **Chaîne de données** : l'Action « Données des cartes » connaît la zone `sot` (sources britanniques dans `scripts/cartes/sources-uk.sh`, marques au large par Overpass) ; `scripts/cartes/compiler-uk.ts` en tire `southampton-fonds.ts` et `southampton-osm.ts`.

## V2.5 — 13 décembre 2026
Calais sur données réelles du SHOM (Licence Ouverte 2.0), même procédé qu'au Havre.
- **Nouvelle carte « Calais et ses abords »** : trait de côte de la « Limite terre-mer » du SHOM, qui comprend la digue des Ridens et le bassin Calais Port 2015 ; fonds HOMONIM ; 18 bouées officielles (CA 1 … CA 6, Calais Approche, Ridens, DKA, DW…) ; feux de port, feux directionnels, balises B 1 à B 6 et cardinale P10 du SHOM ; 123 épaves et obstructions.
- **Bassins à leur cote d'exploitation** (Port Boulogne Calais, 2025) : bassin Calais Port 2015 à 10 m, postes ferries 10 à 12 à 11 m, avant-port à 9 m (le MNT HOMONIM est antérieur au creusement du bassin).
- **Exercice « Entrée à Calais Port 2015, postes ferries »** (niveau 8) : chenal d'accès ouest par les bouées CA, axe du feu directionnel des Ridens, balises B 1 à B 6, arrêt devant les postes 10 à 12 ; ferry sortant, ferry entrant, pêcheur. Contour de sécurité de l'ECDIS à 10 m pour un navire allégé à moins de 10 m.
- **Chaîne de données** : l'Action « Données des cartes » connaît la zone `cal`, récupère aussi bassins, quais et limite terre-mer de l'IGN, et tourne dans une file par zone ; `scripts/cartes/trait_de_cote.py` génère le trait de côte d'une zone.

## V2.4 — 13 décembre 2026
Le Havre sur données réelles du SHOM (Licence Ouverte 2.0).
- **Fonds réels** : la bathymétrie schématique est remplacée par le MNT HOMONIM du SHOM (maille ≈ 111 m, zéro hydrographique) partout où il est renseigné ; le modèle schématique ne sert plus qu'à combler les bassins et le pied de la côte. Le banc schématique de l'estuaire disparaît au profit des vrais fonds.
- **Estran au lidar** : sur la côte et dans l'estuaire, les fonds viennent du Litto3D 2016-2018 (MNT 5 m du SHOM et de l'IGN, ramené au zéro hydrographique) ; les bancs de la Seine découvrent à basse mer comme sur la carte, et les petits fonds que HOMONIM laissait vides sont renseignés. Les sondes du levé SHOM S200705600 complètent la grille.
- **Balisage officiel** : 122 bouées du SHOM (latérales LH 3 … LH 25, cardinales dont LH 2000, eaux saines, spéciales) à leur position, avec leur feu (rythme, couleur, période, portée). Les bouées latérales placées au jugé sont retirées.
- **Chenal recalé** : l'axe du chenal d'accès passe par les milieux des paires de bouées LH 3/4 … LH 13/14 ; l'accès à Port 2000 laisse LH 2000 à l'est et suit LH 17 … LH 20. Points tournants des trois exercices du Havre mis à jour.
- **Épaves et obstructions** du SHOM (176 objets de brassiage connu) : le fond est ramené au brassiage à moins de 55 m de l'objet (échouement, alarme de profondeur) ; symbole sur l'ECDIS jusqu'à l'échelle 6 NM, brassiage affiché à 3 NM et moins, en rouge sous le contour de sécurité.
- **Courants de marée** de l'atlas SHOM n° 561 (Le Havre) : courant variable dans l'espace et le temps pour le porteur et les cibles, selon l'heure par rapport à la BM du Havre et le coefficient fixés par l'exercice (entrée : BM + 1 h, coef. 70 ; appareillage de nuit : BM + 4 h, coef. 95 ; Port 2000 : BM − 1 h, coef. 45). Le courant affiché est celui au porteur.
- **Chaîne de données** : la GitHub Action « Données des cartes » télécharge et découpe les données ouvertes (SHOM, IGN, OpenStreetMap) dans la branche `donnees/lh` ; `scripts/cartes/compiler.ts` en tire `src/core/charts/lehavre-shom.ts`.

## V2.3 — 13 décembre 2026
Nouvelle identité graphique : une interface de pupitre de passerelle plutôt qu'un site web générique, sans perte de fluidité.
- **Pupitre graphite** : fonds neutres (plus de bleu néon), couleur réservée à ce qui a un sens (touche allumée, alerte, bâbord / tribord), **laiton** pour la marque et l'action principale (« Lancer l'exercice »). Palettes jour, crépuscule et nuit reprises dans le même esprit.
- **Touches rétroéclairées** : une touche active s'éclaire et montre un témoin sous la touche, comme sur une console ; coins presque droits, groupes de touches accolés (accélération du temps, vues, commandes de la vue visuelle).
- **Polices embarquées** : Barlow Semi Condensed pour les libellés (style signalétique industrielle, plus compact) et IBM Plex Mono pour les valeurs, sur l'interface comme sur le radar, l'ECDIS, la vue extérieure et les cadrans. Fichiers dans le site (licence SIL OFL 1.1) : aucun appel réseau, rendu identique sur tous les ordinateurs.
- **Pictogrammes dessinés** à la place des émojis (lecture, pause, plein écran, réglages, aide, son coupé, fermer) et **marque** du simulateur (écran radar stylisé) dans l'en-tête.
- Titres de rubrique, onglets, alertes (liseré de couleur selon la gravité), fenêtre Exercices, volet Réglages et cartouches de la vue visuelle harmonisés.
- **Vue extérieure** : ciel et mer en dégradés continus avec voile d'horizon (à la place des bandes en paliers), nuages aplatis pré-rendus une fois (plus de nuages « dessin animé »), pont, grues et cartouche d'information aux teintes désaturées. Temps de rendu mesuré inchangé (≈ 2,8 ms par image sur l'exercice du Havre, avant comme après).

## V2.2 — 9 décembre 2026
Console radar retouchée d'après les retours de Mathis.
- **CENTRE** : un seul bouton en bas à droite du scope. Un clic passe en **MAX VIEW** (navire sur l'arrière, vue maximale sur l'avant), un second revient au centre. **Clic droit sur le scope** : le navire vient à l'endroit du clic (OFF CENTRE), en mouvement relatif comme en mouvement vrai.
- **EBL** : EBL 1 / 2 l'allume au cap ; un clic sur le trait fait apparaître une boule au bout, qu'on saisit et qu'on fait tourner à la souris ou au pavé tactile (relèvement au dixième affiché à côté).
- **VRM** : VRM 1 / 2 l'allume ; le rayon se règle uniquement avec − et +, par 0,1 NM.
- **RM(R)** : le bouton de mouvement passe de RM(T) (sillages vrais) à RM(R) (sillages relatifs), puis TM ; TRAILS affiche ou masque les sillages.
- Fenêtre WIND AND DEPTH supprimée : la place va à la liste des cibles (TARGET (CPA)).

## V2.1 — 9 décembre 2026
- Bouton **⛶ plein écran** dans l'en-tête (ou F11 dans le navigateur).
- Console radar resserrée sur les écrans peu hauts (portable, zoom Windows à 125 %) : toutes les touches du bas restent visibles ; EBL et VRM sur deux lignes.
- Trafic : la garde de profondeur vaut aussi pendant une manœuvre de dernière minute (un navire de la voie SW pouvait finir sur le Varne en évitant un autre navire).
- Tests reproductibles : tirage aléatoire à graine fixe (`tests/setup.ts`, variable `SEED` pour en essayer d'autres), plus d'échec aléatoire au déploiement.

## V2.0 — 9 décembre 2026
Console radar sur le modèle des consoles de passerelle utilisées en cours.
- **Vue Radar en console** (ordinateur) : le scope au centre, les commandes autour, plus de panneau à droite. À gauche : RANGE + / −, RINGS, TX X / S, décentrage (CENTRED / OFF CENTRE), PAST POSN, AIS, HL (ligne de foi masquée tant qu'on appuie), GAIN, RAIN, SEA AUTO / MAN. À droite : RM(T) / TM, N UP / C UP / H UP, HDG, COG, SOG (ou STW selon la stabilisation), VECTORS, TRAILS, limites CPA / TCPA, EBL 1-2 et VRM 1-2 avec leurs valeurs, bandeau d'alerte (un clic acquitte), TARGET (CPA) trié par CPA croissant, WIND AND DEPTH (vent relatif, fonds, barre, machine), bouton CENTRE au bord du scope.
- **Touches du bas** : AZ, PI, TOOLS, ARPA et TRIAL gardent leur rôle radar ; les touches sans objet ici renvoient aux autres outils : BARRE, ECDIS, VISUEL, PASSERELLE, EXERCICE, JOURNAL, RÉGLAGES. BARRE, TOOLS, ARPA, TRIAL et JOURNAL ouvrent l'ancien panneau en volet par-dessus la console (✕ ou Échap pour le refermer).
- Couleurs du radar inchangées (palettes jour, crépuscule, nuit). Les inscriptions sur le scope restent affichées dans les vues Passerelle et Radar + ECDIS, et sur petit écran.

## V1.9 — 24 novembre 2026
Ergonomie, manœuvre depuis la vue visuelle et prédicteur ECDIS.
- **Moins de boutons à l'écran** : le panneau de droite passe de six onglets à quatre (Conduite, Radar avec la liste des cibles, ECDIS, Journal). Les réglages qu'on fixe une fois (présentation radar, limites CPA / TCPA, zone d'acquisition, contour de sécurité, couches ECDIS, palette, son) sont dans un volet **⚙ Réglages** qui laisse l'écran visible.
- **Inscriptions du scope cliquables**, comme sur les consoles réelles : un clic sur NORTH UP, RM, VECT VRAIS, 6 min, STAB, SILLAGES, CPA, TCPA, AIS, BANDE ou MER passe à l'option suivante.
- **Fenêtre Exercices** à l'ouverture : les sept niveaux en cartes, description, environnement en « Options avancées », exercice en cours et bouton « Terminer et évaluer ». Le **Bilan** s'ouvre de lui-même à la fin ; le bouton de vue Débrief n'apparaît qu'à ce moment, avec un onglet de commandes dédié.
- En-tête allégé : palette en un seul bouton (jour, crépuscule, nuit), « Radar + ECDIS » regroupé avec « Passerelle » (second clic pour changer de disposition), aide clavier sur la touche **?**, Échap pour fermer.
- **Manœuvre depuis la vue visuelle** : barre manuelle, transmetteur d'ordres et propulseur d'étrave dans une console superposée à la vue (repliable, bouton « Commandes »). Flèches ← → : barre ±5° en barre manuelle (cap ordonné en pilote auto) ; W / C : propulseur d'étrave.
- **Propulseur d'étrave** du porteur, simplifié : poussée transversale à l'avant, montée en 8 s, efficacité qui chute avec la vitesse (≈ 50 % à 2 kn, ≈ 20 % à 4 kn). Puissance du KVLCC2 estimée (2 000 kW) : le navire de référence n'en a pas.
- **Prédicteur ECDIS** (30 s à 6 min, 2 min par défaut) : trajectoire que suivrait le navire si l'on ne touchait plus aux commandes, calculée avec le même modèle que la simulation (barre ou pilote, machine, propulseur, vent et courant), silhouettes à l'échelle et cap / vitesse prévus en bout de prédiction.
- Trafic : garde de profondeur des autres navires (ils ne s'engagent plus sur un banc en suivant leur voie ou en manœuvrant pour éviter) ; au Havre, la voie d'entrée se resserre sur l'axe avant la passe, les navires entrants battent en arrière s'ils arrivent trop vite et restent amarrés une fois rendus (ils ne dérivent plus à terre). Ces cas rendaient aussi certains tests aléatoirement en échec.
- **ECDIS incrusté** dans la vue visuelle, centré sur le navire, avec zoom automatique selon la vitesse (0,25 NM sous 2,5 kn, 0,5 NM sous 5 kn…) ; un clic change l'échelle. Nouvelles échelles de port 0,25 et 0,5 NM ; navires AIS dessinés à l'échelle quand ils sont assez grands.

## V1.8 — 24 novembre 2026
Deux nouvelles zones : Le Havre (port) et Ouessant.
- **Le Havre** : chenal d'accès depuis la bouée LHA jusqu'aux musoirs des digues Nord et Sud, avant-port, bassin Théophile-Ducrocq, accès et bassin de Port 2000 (4,2 km de quai), Antifer au nord. Feux de la NGA (Pub. 114), cap de la Hève, alignement du quai d'escale, bouées latérales schématiques du chenal, zone d'attente indicative.
- Ville en blocs pour la vue extérieure : église Saint-Joseph (107 m, éclairée la nuit), hôtel de ville, Porte Océane, sémaphore, centre reconstruit, Sainte-Adresse, zone portuaire et réservoirs, portiques à conteneurs de Port 2000, pont de Normandie ; falaises de la Hève et d'Antifer, côte de Grâce. Fenêtres éclairées et feux d'obstacle la nuit.
- Manœuvres de port : départ stoppé à quai, tirant d'eau d'exercice (navire allégé à 13,5 ou 14,5 m, le modèle de manœuvrabilité restant celui du KVLCC2 en charge), grille de profondeur fine (≈ 75 m), profondeur exacte jusqu'au quai dans les bassins, heurt détecté à l'étrave et à la poupe, échelle radar 1,5 NM et contour de sécurité de 15 m au départ.
- Règle 9 : suivi du côté tribord dans le chenal (alerte et bilan) ; trafic de chenal entrant (qui s'arrête au port) et sortant.
- Trois exercices au Havre : entrée par le chenal, appareillage de l'avant-port de nuit, appareillage de Port 2000.
- **Ouessant** : DST « Off Ushant » d'après l'OMI (SN/Circ.232 : voies montante et descendante avec coude, zones de séparation, zone de navigation côtière), phares de Créac'h, du Stiff, de la Jument, de Nividic, de Men-Korn, de Kéréon, du Four, de Trézien, de Kermorvan, de Saint-Mathieu et des Pierres Noires (NGA Pub. 113). Trois exercices : remontée dans la voie montante, descente de nuit, rejoindre la voie montante par brume.
- ECDIS : chenaux (limites et axe), zones bâties, bouées latérales ; contour de sécurité de 15 m ajouté. Relief côtier de la vue extérieure : le relief en retrait est voilé selon sa propre distance.

## V1.7 — 23 novembre 2026
- Vue extérieure : montants des vitres de la passerelle 1,5 fois plus espacés (tous les 36° au lieu de 24°).
- Fenêtres des châteaux des autres navires : retour à l'espacement d'origine (2,8 m), la V1.6 ayant mal interprété la demande.

## V1.6 — 23 novembre 2026
- Vue extérieure : rangées de fenêtres des châteaux 1,5 fois plus espacées (un niveau tous les 4,2 m au lieu de 2,8 m).

## V1.5 — 23 novembre 2026
Correction de la vue extérieure, défilement fluide, ports et feux.
- Correction : la texture de la mer dérivait à la vitesse de phase des vagues (≈ 10 m/s) dans le lit du vent, ce qui donnait l'impression que le navire avançait en travers de son vecteur radar. Elle suit désormais l'eau (courant et légère dérive due au vent).
- Défilement fluide : la vue extérieure interpole positions et caps entre deux pas de simulation (0,25 s) et tourne à pleine cadence, avec repli à 30 images/s seulement si l'ordinateur peine.
- Ports et feux : feux de port des musoirs de Dover, Boulogne, Calais, Gravelines, Dunkerque, Tarifa, Algeciras, Gibraltar, Ceuta et Tanger ; phares de Dungeness, Folkestone, Dover, Cap d'Alprech, Cap Gris-Nez, Calais, Dunkerque, Punta Cires, Malabata et Cap Spartel ; Tarifa précisé (Fl(3) WR 10s). Positions et caractères d'après les livres des feux de la NGA (Pub. 113 et 114, domaine public).
- Vue extérieure : tourelles rouges ou vertes sur les musoirs de jour, éclairage des quais la nuit, reflets des feux de port ; rythmes des feux complétés (Q, VQ, Fl(2+1), Oc(2), F).
- ECDIS : feux de port (virgule rouge, verte ou magenta selon la couleur du feu), nom affiché à partir de l'échelle 3 NM. Radar : écho des musoirs.

## V1.4 — 23 novembre 2026
Navires au mouillage et signaux sonores.
- Navires au mouillage (R30) : immobiles, évités au vent (au courant par vent faible), deux feux blancs tous horizons (l'avant plus haut), ponts éclairés à partir de 100 m, boule noire de jour, statut AIS « au mouillage » (message toutes les 3 min). Le navire qui fait route les évite, porteur comme trafic (R2, R8) ; bilan : marge de passage, passage sur l'avant d'un navire au mouillage signalé.
- Nouvel exercice « Navires au mouillage, de nuit » (niveau 2) ; navires au mouillage dans le Mouillage Alpha (COLREG.2/Circ.66) et à l'entrée de la baie d'Algeciras (positions indicatives).
- Signaux sonores (R32 à R35, annexe III), audibles : sifflet selon la longueur du navire, cloche et gong au mouillage, volume selon la distance et portée d'audibilité, son spatialisé selon le relèvement. Signaux de brume des autres navires (R35), signaux de manœuvre des navires qui évitent (R34a), cinq brefs d'un privilégié qui doute de vos intentions (R34d).
- Onglet Barre : sifflet du porteur (1, 2, 3 ou 5 brefs, 1 ou 2 prolongés), signal de brume automatique, sons entendus oui / non ; dernier signal entendu affiché dans la vue extérieure, et noté au journal.
- Bilan : R35 (signal de brume absent en visibilité réduite), R34a (signal de manœuvre donné, absent ou contraire au sens de l'abattée).

## V1.3 — 23 novembre 2026
Pont du VLCC détaillé, nuages arrondis, rendu 3D retiré.
- Pont du pétrolier porteur : collecteurs de cargaison, passerelle de pont sur supports, manifold (traverses et colonnes montantes), grues de manutention des flexibles, panneaux de citerne, soupapes P/V, mât de dégazage, guindeaux ; l'épaisseur des tubes suit la perspective.
- Nuages en cumulus arrondis (bulles sur une base plate, ombre sous la base).
- Rendu 3D WebGL supprimé, ainsi que la bibliothèque three.js : le simulateur n'a plus aucune dépendance d'exécution.

## V1.2 — 23 novembre 2026
Vue extérieure en 2D « en blocs » par défaut, pour la fluidité.
- Retour au rendu 2D en perspective comme rendu par défaut : le rendu WebGL de la V1.1 était trop lourd sur les ordinateurs courants.
- Silhouettes en blocs par famille de navire, ombrées selon le soleil : porte-conteneurs (piles de conteneurs de couleurs), pétrolier (tuyautage, manifold), méthanier (sphères en gradins), vraquier (panneaux de cale, grues), roulier, transbordeur (ponts étagés), cargo et caboteur, chalutier (portique), câblier (portique arrière), voilier ; château avec passerelle, ailerons, fenêtres (éclairées la nuit) et cheminée.
- Niveau de détail selon la taille à l'écran : blocs détaillés au-delà de 45 pixels, silhouette simple en deçà.
- Ciel et mer en aplats par paliers, nuages en pavés qui dérivent avec le vent, relief côtier en gradins de 15 m avec herbe et grève, sillage en bande d'écume.
- Allègement : vagues regroupées en quelques remplissages, vue extérieure limitée à 30 images par seconde, résolution plafonnée à un pixel par point.
- Le rendu 3D reste disponible en essai (bouton « 3D », exige une bonne carte graphique) ; three.js n'est téléchargé qu'à ce moment-là (application principale ≈ 200 Ko au lieu de ≈ 790 Ko).

## V1.1 — 23 novembre 2026
Vue extérieure en 3D (WebGL, three.js).
- Mer : vagues de Gerstner selon la force de Beaufort, vaguelettes, reflets du ciel (Fresnel), reflet du soleil, moutons.
- Ciel jour / nuit / brume, étoiles ; brouillard exponentiel selon la visibilité ; rotondité de la Terre avec réfraction.
- Relief côtier tiré du trait de côte et du relief de la carte (Rocher de Gibraltar, Djebel Moussa, falaises de Douvres), lumières de côte la nuit ; les feux et navires sont masqués par la terre.
- Silhouettes par type de navire : porte-conteneurs, pétrolier, vraquier, cargo, roulier, méthanier, ferry, chalutier, voilier, câblier ; fenêtres éclairées la nuit, vague d'étrave et sillage.
- Feux de navigation selon les secteurs de l'annexe I, reflets sur l'eau ; bouées, bateaux-feux et phares en 3D.
- Pont du VLCC vu de la passerelle, roulis et tangage.
- Bouton « 3D » pour revenir au rendu 2D allégé sur un ordinateur modeste (choix mémorisé).

## V1.0 — 23 novembre 2026
Point de départ, identique à la version initiale.
- Navire porteur VLCC KVLCC2 (modèle MMG), radar / ARPA, ECDIS, AIS, trafic IA selon le RIPAM, avaries.
- Zones : large, Pas-de-Calais, détroit de Gibraltar ; 25 exercices sur cinq niveaux.
- Vue extérieure et disposition passerelle ; répétiteurs barre et ROT, transmetteur d'ordres −10…+10.
- Bilan règle par règle et débrief rejoué.
