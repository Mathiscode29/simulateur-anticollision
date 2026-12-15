# Simulateur anticollision — instructions projet

Simulateur radar/ARPA et ECDIS web pour s'entraîner à l'anticollision (RIPAM / COLREG). Public : élèves officiers de l'ENSM, niveau visé chef de quart puis commandant. Porteur du projet : Mathis (élève officier, brevet de chef de quart). Feuille de route : `ROADMAP.md`.

## Commandes

- `npm run dev` : serveur de développement (Vite)
- `npm test` : tests (Vitest), à faire passer avant tout commit
- `npm run build` : vérification TypeScript + build dans `dist/`
- `npm run manoeuvrabilite` : régénère `docs/manoeuvrabilite.md` (manœuvres OMI simulées des navires MMG)
- Déploiement : automatique sur GitHub Pages à chaque push sur `main` (`.github/workflows/deploy.yml`)

## Architecture

```
src/core/   util.ts (maths, conventions), data.ts (navires, transmetteur, types de cibles), state.ts (types + état global S),
            geo.ts (WGS 84 ↔ plan local, format marin), ships/ (paramètres de manœuvre, un fichier par navire : kvlcc2.ts MMG sourcé ;
            ferry.ts, ulcs.ts, caboteur.ts Nomoto estimés),
            charts/ (données de carte sourcées : types.ts, pasdecalais.ts, gibraltar.ts, lehavre.ts, ouessant.ts ; fichiers *-land.ts sous ODbL ;
            lehavre-shom.ts généré : fonds HOMONIM et bouées du SHOM, Licence Ouverte ; lehavre-epaves.ts généré : épaves SHOM, CC-BY-SA ;
            calais.ts + calais-shom.ts / calais-land.ts (générés, Licence Ouverte) et calais-epaves.ts (CC-BY-SA) ;
            southampton.ts + southampton-fonds.ts (généré : EMODnet CC-BY 4.0, épaves UKHO OGL v3.0) / southampton-osm.ts (généré, ODbL) ;
            bâti et ouvrages réels (V4.1) : lehavre-bati.ts, calais-bati.ts (générés, BD TOPO IGN, Licence Ouverte), lehavre-ouvrages.ts,
            calais-ouvrages.ts (générés, ODbL), douvres-osm.ts (généré, ODbL : bâti et ouvrages de Douvres pour la carte du détroit) ;
            ports restants (V4.4) : boulogne-, dunkerque-, ouessant-, conquet-bati.ts (BD TOPO, Licence Ouverte) et -ouvrages.ts (ODbL) ;
            folkestone-, ramsgate-, gibraltar-, algesiras-, tangermed-, ceuta-, tarifa-osm.ts (générés, ODbL : bâti et ouvrages) ;
            lehavre-land.ts = limite terre-mer du SHOM (Licence Ouverte))
src/sim/    mmg.ts (modèle MMG 3 DDL, SI), nomoto.ts (modèle de Nomoto avec avance et embardée simplifiées, SI), manoeuvres.ts (giration, zigzag, arrêt, critères OMI MSC.137(76)),
            physics.ts (porteur MMG ou Nomoto via stepShip, machine à pas fixe ou variable, vent/courant, cinématique des cibles), radar.ts (balayage, gain/mer/pluie, bandes X/S,
            grains d'intensité k (atténuation et écho de pluie selon la bande : cible noyée en X, visible en S dans un gros grain), échos de côte et de bouées, masquage, poursuite TT, zone d'acquisition, trial), alerts.ts (alertes et acquittement, sans DOM),
            chart.ts (carte compilée en plan local, bathymétrie schématique, isobathes, zones du DST, suivi de voie, lancer de rayons,
            vérification de route, chenaux et bassins dragués, voies de chenal, blocs de ville), ais.ts (AIS classes A/B, cadences, association radar/AIS),
            nav.ts (alarmes ECDIS, échouement, heurt de quai par l'étrave ou la poupe, règle 9, règle 10),
            route.ts (route prévue, points tournants, écart latéral XTE),
            rules.ts (roleOf + IA des cibles : évitement du porteur et des autres cibles, R17a(ii), dernière minute, garde de profondeur,
            arrivée au port),
            faults.ts (avaries machine/barre, abordage entre cibles, réparation, messages VHF/AIS nominatifs), assessment.ts (suivi des situations, évaluation, rapport),
            scenarios.ts (37 exercices sur 9 niveaux, exercices de port, navires au mouillage, rencontres après point tournant, trafic des voies du DST), visual.ts (feux, marques,
            signaux de brume, feux et marques en 3D pour la vue extérieure), debrief.ts (enregistrement de l'exercice, analyse et moments clés
            du débrief), predict.ts (prédicteur : intégration du modèle du porteur avec les ordres en cours ; trajectoire de la manœuvre d'essai avec délai de réponse),
            securite.ts (paramètres de sécurité ECDIS : contours disponibles, quatre teintes, secteur anti-échouement, squat de Barrass, sondeur UKC), sound.ts (signaux sonores R34 / R35, annexe III : émission, portée d'audibilité, suivi R35), loop.ts (pas de simulation)
src/ui/     render.ts (scope PPI : modes RM/TM, décentrage, symboles SN.1/Circ.243, EBL/VRM/PI, curseur, côte, AIS, palettes),
            ecdis.ts (vue ECDIS : couches précalculées, DST, bouées, AIS/ARPA, route, EBL/VRM, HUD, prédicteur, échelles de port,
            écran ECDIS du pupitre de la vue Passerelle à zoom automatique),
            debrief.ts (rejeu : tracé vrai / relatif, graphe des distances, commentaire des moments clés),
            outside.ts (vue extérieure 2D par défaut : caméra, regard ± 90°, jumelles et couronne des relèvements, silhouettes en blocs par famille de navire,
            ciel / mer en dégradés, nuages pré-rendus, soleil / lune et reflets, houle, grains (rideaux de pluie, pluie sur les vitres), nappes de brume,
            relief en paliers avec arbres et maisons, immeubles à étages ; 30 i/s),
            repeaters.ts (répétiteurs du haut de la vue Passerelle : cap et vitesse à segments rouges, barre, ROT, vent vrai / relatif ; plaque pré-rendue),
            sounder.ts (écran sondeur du pupitre : échogramme 15 min, tendance du fond, seuils SHALLOW / SAFETY),
            owndeck.ts (pont du porteur vu de la passerelle selon `deck` : pétrolier, porte-conteneurs, ferry, caboteur ; embruns),
            audio.ts (Web Audio : bips d'alerte, sifflet, cloche et gong spatialisés),
            rudder.ts (répétiteurs de l'onglet Barre : angle de barre réel et ordonné, ROT), telegraph.ts (transmetteur d'ordres à échelle −10…+10, manette, réponse machine),
            controls.ts (DOM, vues Radar / ECDIS / Passerelle / Débrief, onglets Conduite / Radar / ECDIS / Journal,
            volet ⚙ Réglages, fenêtres Exercices / Bilan / Aide, inscriptions cliquables du scope, pupitre de la vue Passerelle,
            alertes, clavier/souris, son), style.css (palettes jour / nuit, identité graphique), theme.ts (polices et pictogrammes communs), fonts/ (polices embarquées, SIL OFL)
tests/      rules.test.ts (moteur de règles), simulation.test.ts (scénarios sans affichage, évaluation),
            manoeuvrabilite.test.ts (critères OMI sur chaque navire MMG), alertes.test.ts (cycle des alertes radar),
            route.test.ts (XTE, points tournants, rencontres après abattée), pasdecalais.test.ts (géoréférencement, carte, AIS, R10, ECDIS),
            gibraltar.test.ts (DST COLREG.2/Circ.66, zones de prudence, trafic des voies, exercices),
            trafic.test.ts (évitement entre cibles, avaries, changement de rôle), visuel.test.ts (feux 3D, marques de jour, familles de silhouettes),
            debrief.test.ts (enregistrement, interpolation, moments clés), mouillage-sons.test.ts (R30, R34, R35),
            havre-ouessant.test.ts (chenal, bassins, entrée au port, R9, ville ; DST d'Ouessant), calais.test.ts (carte SHOM, chenal, entrée aux postes ferries),
            southampton.test.ts (carte EMODnet / OSM, axe du chenal, appareillage minuté, arrivée complète au quai des transbordeurs),
            manoeuvre.test.ts (propulseur d'étrave, prédicteur), ports-reels.test.ts (bâti réel, Port 2000, postes ferries, jetées de Douvres), navires.test.ts (navires Nomoto : critères OMI, ordres de grandeur, trial avec délai de réponse, cibles), ecdis-securite.test.ts (contours, teintes, anti-échouement, sondeur), radar.test.ts (datation des échos, balayage continu, vecteurs surface et fond)
docs/       manoeuvrabilite.md (généré), conformite-radar.md (grille MSC.192(79) / SN.1/Circ.243 / repères ECDIS, à tenir à jour),
            carte-pas-de-calais.md, carte-gibraltar.md, carte-le-havre.md, carte-ouessant.md, carte-calais.md, carte-southampton.md (sources et limites des cartes)
scripts/    manoeuvrabilite.ts (rapport de manœuvrabilité), cartes/ (telecharger.sh : données ouvertes d'une zone, lancé par la GitHub Action ;
            fusion_fonds.py : fusion HOMONIM + Litto3D + sondes ; compiler.ts : module de fonds et de balisage réels ;
            trait_de_cote.py : trait de côte SHOM d'une zone ; compiler-bati.ts : bâti BD TOPO en volumes et îlots ;
            compiler-ouvrages.ts : grues, réservoirs, postes ferries OSM (et bâti des ports étrangers) ; bati-commun.ts ;
            terre_ports.py : remplace la terre d'une carte, dans l'emprise des ports, par le trait de côte fin OSM (ou un autre fichier de terre) ;
            sources-uk.sh et compiler-uk.ts : même chaîne pour les zones britanniques)
```

Règle d'architecture : **`src/core` et `src/sim` n'accèdent jamais au DOM**. Toute la simulation doit tourner en test sans navigateur. L'interface lit `S` et appelle les fonctions de `sim/`.

## Conventions

- Versions : V1.0 = point de départ ; chaque mise à jour publiée augmente la version d'un dixième (V1.1, V1.2 … V2.0). Mettre à jour `src/core/version.ts`, `package.json` et `CHANGELOG.md` dans le commit de la mise à jour. La version initiale est conservée dans la branche `version-initiale` (et un dépôt de sauvegarde séparé).

- Langue : interface, commentaires, messages de commit et docs en **français**, vocabulaire professionnel maritime (CPA/TCPA, relèvement, aspect, abattée, privilégié/non privilégié…).
- Unités : milles nautiques, nœuds, degrés, secondes. Repère local x = est, y = nord ; caps et relèvements de 0 à 360 dans le sens horaire depuis le nord.
- Pas de simulation fixe de 0,25 s (`DT`), indépendant de l'affichage et de l'accélération du temps. Le radar date chaque écho du passage du faisceau sur son relèvement ; l'écran radar est affiché avec un pas de retard (`tv = S.t − DT + fraction`) pour un balayage continu.
- L'évaluation du chef de quart (`assessment.ts`) utilise la vérité terrain ; chaque message de bilan cite la règle RIPAM concernée. Exception : la tenue de route (écart, reprise de la route) relève de la bonne pratique et du plan de traversée, sans pénalité sur la note.
- Un nouvel exercice = une entrée de `SCEN` avec niveau, description, environnement imposé éventuel et route ; le test générique de `simulation.test.ts` le couvre automatiquement. Exercice sur carte réelle : `chart: 'pdc'`, `'gib'`, `'lh'`, `'ush'`, `'cal'` ou `'sot'`, départ `start` et points tournants `wpts` en latitude / longitude WGS 84 ; trafic des voies avec `laneShip`, `laneMeet`, `laneMeetRoute` (au croisement de la route prévue), `laneAhead`, `laneAt`, `laneFill` (identifiants de voie : NE/SW au Pas-de-Calais et à Ouessant, W/E à Gibraltar ; voies de chenal `LHin`/`LHout`, `P2in`/`P2out` au Havre, `CALin`/`CALout` à Calais, `SOTin`/`SOTout` à Southampton ; `laneMeetAt` fait attendre à quai puis appareiller un navire pour croiser le porteur à un point donné, `fromTo` mène un navire d'un point à un autre pour couper la route au bon moment, via le champ `departAt` des cibles). Courant de marée (carte avec atlas, Le Havre) : `env.tide = { hour, coef }` (heure / BM du port de référence au départ, coefficient) ; `physics.currentAt(x, y)` remplace alors le courant uniforme. Exercice de port : `draft` (tirant d'eau d'exercice, navire allégé, le modèle MMG restant celui en charge), `startKn`, `tele`, `xte` ; un chenal (`fairways`, R9) est un axe orienté vers le port avec largeur et profondeur draguée, prolongé dans le port par `inner` pour le trafic. Nouvelle carte : un `ChartSource` dans `src/core/charts/` (types communs dans `types.ts`), enregistré dans `SOURCES` de `sim/chart.ts`.
- Positions : le moteur travaille en plan local (NM) ; toute donnée géographique est saisie en WGS 84 et convertie par `core/geo.ts`. Affichage au format marin (51°02,345'N 001°23,456'E).
- Console radar (V2.0) : en vue Radar sur ordinateur (≥ 1000 px), le scope est entouré de colonnes de commandes HTML (`#rcL`, `#rcR` dans `index.html`, `updConsole` dans `controls.ts`) sur le modèle des consoles de passerelle de l'ENSM ; le canvas n'y dessine plus ses cartouches (`radarConsole.on`). Les touches sans objet pour nous renvoient aux autres outils (BARRE, ECDIS, VISUEL, EXERCICE…) ; le panneau de droite s'ouvre alors en volet. Ergonomie inspirée, sans reprendre nom ni charte d'un constructeur. Style (V2.9, à la demande de Mathis) : pupitre noir, inscriptions et cadres vert phosphore à angles droits, identiques de jour et de nuit depuis la V3.5 (`--rcg` / `--rcb` dans `style.css`, `CONSOLE` dans `render.ts`), graduation compas extérieure ; le fond du scope garde la palette. Balayage = trait fin seul, sans traînée. Réglages vidéo GAIN, RAIN, SEA, TUNE (ces trois derniers AUTO / MAN) en bas à gauche. Cartouches à plusieurs cases en tableau fermé (V3.0) : fond du cadre = couleur du trait, cases opaques séparées par `gap`. Tableau des cibles (ordre voulu par Mathis) : ID, CPA, TCPA, SOG / STW, BRG, RNG ; tri par en-tête (CPA, TCPA, ID).
- Bandeau ECDIS (V3.2, demande de Mathis : « l'ancien bandeau est inutile et compliqué ») : en vue ECDIS sur ordinateur, `#panel` est masqué (volet via MENU / BARRE / JOURNAL) et remplacé par `#ecR` (`index.html`, `updEcConsole` dans `controls.ts`) ; style (V3.6, demande de Mathis) : moderne, aux couleurs de la palette comme l'ancien panneau, **pas** le style vert phosphore de la console radar : infos de navigation, alerte, portée, onglets Tools / Safety / Route / Chart ouverts d'un clic (une à la fois). `ecdisConsole.on` (`ecdis.ts`) retire de la carte les cartouches repris par le bandeau (V3.7 : sur la carte ne restent que l'avertissement rouge et la lecture du curseur aux couleurs du bandeau ; présentation dans Tools › Avancées, sondeur dans l'onglet Safety, attribution des sources en bas du bandeau).
- Vue Passerelle (V3.9, demande de Mathis : une seule vue au lieu de Visuel + Passerelle ; V4.3) : vue extérieure en pleine largeur, sans montants ; répétiteurs toujours affichés en haut (`repeaters.ts` : cap et vitesse en afficheurs rouges à segments, barre et ROT sur échelles rétroéclairées, vent bleu vrai / relatif d'un clic ; plaque pré-rendue une fois par taille et palette), la couronne des relèvements n'apparaissant qu'aux jumelles (graduée au dixième, relèvement de l'axe au dixième en jaune au-dessus des oculaires, ligne de visée jaune, pas de relèvement au curseur ; pupitre masqué via la classe `binoc-on`) ; pupitre HTML en bas (`#desk` dans `index.html`, `updDesk` dans `controls.ts`), fond sur toute la largeur au bord bombé : alarmes et écran radar à gauche (le `#radarWrap` est déplacé dans `#dkRadarSlot`, scope seul sans graduation via `radarConsole.mini`), barre au centre, transmetteur, écran ECDIS (`#miniEc`, zoom automatique, seul l'avertissement de carte schématique) et sondeur (`sounder.ts`, seuils SHALLOW = `ukcLim`, SAFETY = `safetyDepth`) à droite. Un clic sur l'écran radar ou ECDIS l'agrandit ×3 sur place (`scrBig`, classe `big`) ; les vues complètes ne s'ouvrent que par la barre du haut. Barre et transmetteur ouvrent chacun un volet (`.dkpop`, un seul à la fois). Relief par transformations CSS fixes, rien de recalculé à chaque image. `#panel` y devient un volet (Journal). Les canvas se dimensionnent sur `clientWidth` (taille de mise en page, insensible à la perspective). La vue extérieure remet à zéro l'état de dessin du canvas à chaque image (un état hérité éclaircissait l'image aux jumelles).
- Vue extérieure (V4.0, demande de Mathis : plus de détails « en gardant ce style graphique plutôt léger et simple », accent sur nos navires) : pont du porteur dans `owndeck.ts` (coordonnées navire, polygones et traits, rien de pré-rendu) ; météo dans `outside.ts` (`wx` : pluie au porteur et ciel couvert ; `veilAt` ajoute au voile de Koschmieder la pluie traversée, `rainPath` de `radar.ts`) ; tout ce qui est flou ou doux est pré-rendu une fois (sprites de nuages, de grains, de brume, motif de pluie). Mesure de référence (Chrome sans GPU, 1 600 × 900) : ≈ 2 ms par image au large, ≈ 6 ms au Havre.
- Ports (V4.1, demande de Mathis : ports et infrastructures fidèles) : bâti réel plutôt que quartiers `urban` schématiques. Zones françaises : BD TOPO (`npx tsx scripts/cartes/compiler-bati.ts <zone> <dossier>`), bâtiments hauts ou grands en volumes, le reste en îlots de 80 m ; ouvrages OSM (étape `ouvrages` de l'Action, `npx tsx scripts/cartes/compiler-ouvrages.ts <zone> <dossier>`). Le bâti sans nom tombé dans l'eau de la carte est écarté au chargement (`buildBlocks`). Une valeur approchée (portiques de Port 2000, hauteurs OSM estimées) est signalée `approx`. Douvres et Calais apparaissent aussi sur la carte `pdc`. V4.4 (ports restants) : Boulogne, Dunkerque, Folkestone, Ramsgate (`pdc`), Gibraltar, Algésiras, Tanger-Med, Ceuta, Tarifa (`gib`), Ouessant, Le Conquet (`ush`) ; trait de côte fin autour des ports par `python3 -I scripts/cartes/terre_ports.py` (à relancer depuis la version d'origine du fichier de terre) ; Le Havre entier sur la limite terre-mer du SHOM (`trait_de_cote.py lh`). Terre-pleins portuaires : `flats` du `ChartSource` (le relief schématique de la vue extérieure y retombe à la hauteur des quais). Vue extérieure : le bâti lointain est regroupé par teinte et tracé en un seul remplissage.
- Grains (V4.0) : `RainCell.k` = intensité (≈ 0,3 averse, ≥ 0,85 gros grain), `follow` = cible accompagnée (exercice « Navire caché dans un gros grain »). Écho de pluie ≈ 20 dB plus faible et atténuation négligeable en bande S ; en bande X, une cible au cœur d'un gros grain est noyée quel que soit le FTC (règle enseignée à l'ENSM, vérifiée par `tests/radar.test.ts`).
- Ergonomie (V1.9) : ce qui sert pendant le quart reste sous la main (onglets Conduite, Radar, ECDIS, Journal ; inscriptions du scope cliquables ; pupitre de la vue Passerelle) ; ce qu'on règle une fois va dans ⚙ Réglages ; le choix de l'exercice et le bilan sont des fenêtres. Un nouveau réglage : `data-seg` + entrée de `SEGS` dans `controls.ts`, placé selon cette règle.
- Barre supérieure (V3.0, demande de Mathis : « très pro, pas IA, comme les grands sites ») : bandeau gris clair (pas blanc pur, trop lumineux) de jour, de nuit fond du même noir que la console radar en vue Radar seulement (V3.8 ; gris anthracite dans les autres vues), navigation en texte, actif en aplat plein (`--hbg`, `--hon`… dans `style.css`), ni laiton ni témoin bleu.
- Identité graphique (V2.3) : deux palettes depuis la V3.3, Jour et Nuit (Nuit = teintes de l'ancien mode nuit, éclaircies jusqu'à la luminosité du jour en V3.4 (fonds anthracite, rapport des composantes conservé), choix de Mathis ; plus de crépuscule) ; pupitre graphite, couleur réservée au sens (état actif, alerte, bâbord / tribord), aplat neutre contrasté (`--br`, encre de jour, gris ardoise de nuit) pour l'action principale : plus aucun doré / laiton depuis la V3.0, à la demande de Mathis. Variables de palette en tête de `style.css` (jour / nuit). Polices embarquées dans `src/ui/fonts/` (SIL OFL 1.1) : libellés en Barlow Semi Condensed, valeurs en IBM Plex Mono ; dans les canvas, toujours `MONO` / `SANS` de `src/ui/theme.ts`. Pictogrammes en SVG au trait (`ICONS` / `setIcon` de `theme.ts`, ou en ligne dans `index.html`), jamais d'émoji. Touche active = classe `on` (fond éclairé, sans témoin coloré depuis la V3.0). Pas d'effets coûteux à chaque image (flou, `shadowBlur`, `backdrop-filter`) : ce qui est cher se pré-rend une fois (ex. sprites de nuages).
- Les vues (radar, ECDIS, vue extérieure) ne font que lire `S` : changer de vue n'interrompt jamais la simulation. La vue extérieure est rendue en canvas 2D (`outside.ts`) : volumes en blocs, lumière soignée (dégradés continus, voile d'horizon, nuages pré-rendus) ; priorité à la fluidité sur un ordinateur courant, sans viser le photoréalisme. Pas de bibliothèque 3D (le rendu WebGL essayé en V1.1 a été retiré en V1.3, trop lourd) ; aucune dépendance d'exécution.
- Toute modification de `rules.ts` ou `assessment.ts` s'accompagne d'un test dans `tests/`.
- Les jalons du débrief (TCPA 12 min, seuil tardif 5 min / 6 min en brume, R17a(ii) à TCPA 8 min, R17b) restent alignés sur les seuils de `assessment.ts` ; ils sont présentés comme des repères de bonne pratique, pas comme des valeurs du RIPAM.
- Tests reproductibles : `tests/setup.ts` remplace `Math.random` par un générateur à graine fixe avant chaque test ; `SEED=n npm test` pour vérifier d'autres tirages avant de conclure qu'un correctif tient.
- Les tests qui supposent un trafic sans incident forcent `S.env.faults = 'off'` (les avaries aléatoires sont « rares » par défaut).
- Chaque cible a un nom (`vname`), repris par l'AIS : tout message concernant une cible la désigne par son nom, sa piste radar et sa position relative (`callName`).

## Références métier

- RIPAM (règlement international pour prévenir les abordages en mer, COLREG 1972 amendé), règles 5 à 19, 30, 32 à 35, annexes I et III.
- Radar/ARPA : résolution OMI MSC.192(79) et symboles SN.1/Circ.243/Rev.2 (grille de suivi : `docs/conformite-radar.md`, à mettre à jour à chaque évolution du radar). Norme d'essai IEC 62388 non consultée (payante).
- Manœuvrabilité : méthode MMG standard (Yasukawa & Yoshimura, J. Mar. Sci. Technol. 20:37-52, 2015) pour le KVLCC2 ; modèle de Nomoto (Nomoto et al., 1957 ; Norrbin, 1963 ; Fossen, 2011) pour le ferry, le porte-conteneurs 400 m et le caboteur (V2.8, demande de Mathis). Navire choisi à chaque exercice (`S.shipKey`, rubrique Navire de la fenêtre Exercices).
- Prochain navire MMG : porte-conteneurs KCS (230 m). Bloquant : obtenir un jeu complet de coefficients MMG publiés (piste : Yasukawa et al., J. Mar. Sci. Technol. 28:98-116, 2023, DOI 10.1007/s00773-022-00908-3, accès payant). Cibles de validation en essais libres (moyenne multi-bassins, Fr 0,26, barre 35°) : avance ≈ 2,9 L ; diamètre tactique ≈ 2,9 L sur tribord et 2,6 L sur bâbord ; vitesse en giration ≈ 0,46 U.
- Critères OMI de manœuvrabilité : résolution MSC.137(76).
- DST du Pas-de-Calais : OMI COLREG.2/Circ.59, annexe 8 (positions WGS 84) ; MGN 364 Amendment 2 (navigation dans le détroit, bouées MPC et CS4).
- DST du détroit de Gibraltar : OMI COLREG.2/Circ.66, annexe 1 (positions WGS 84, en vigueur le 1er juin 2015).
- DST « Off Ushant » : OMI SN/Circ.232, annexe A (positions WGS 84, 1er mai 2003) ; arrêté Premar Atlantique 2003/11 ; COLREG.2/Circ.64 et 75 (route à double sens).
- Feux : NGA List of Lights Pub. 113 et 114 (domaine public).
- ECDIS : résolution MSC.232(82) (repères : contour de sécurité, alarmes, route) ; présentation inspirée de S-52 sans revendiquer la conformité.
- AIS : UIT-R M.1371 (cadences des messages de position), association radar / AIS selon MSC.192(79) 5.33.
- Grille de référence des simulateurs : DNV-ST-0033 (révision 2025).

## Règles pour les modèles de navire

- Navire porteur = une entrée de `SHIPS` (`core/data.ts`) avec `mmg` ou `nomoto`, dimensions, machine (`engine`), passerelle (`bridge`, hauteur d'œil) et type de pont (`deck`) pour la vue extérieure. Tout le code passe par `stepShip` (`sim/physics.ts`), jamais directement par un modèle.
- Navire Nomoto : paramètres **estimés**, signalés comme tels dans le fichier et dans l'interface (« valeurs d'entraînement estimées ») ; calage sur des ordres de grandeur de fiches pilotes, critères OMI vérifiés par `tests/navires.test.ts`. Une fiche pilote réelle (giration, arrêt) peut servir à recaler K', T', α' et la poussée en arrière d'un navire Nomoto.
- Un navire MMG = un fichier dans `src/core/ships/` avec la **source publiée** de chaque coefficient ; toute valeur estimée est signalée comme telle en commentaire.
- Tout nouveau navire MMG doit passer `tests/manoeuvrabilite.test.ts` (critères OMI) et figurer dans `docs/manoeuvrabilite.md` (relancer `npm run manoeuvrabilite`).
- Aucune valeur inventée présentée comme mesurée.
- Propulseur d'étrave (`ShipModel.thruster`) : modèle simplifié hors méthode MMG (effort transversal à l'avant, efficacité 1 / (1 + U²)) ; celui du KVLCC2 (2 000 kW, 240 kN) est une valeur d'entraînement estimée, signalée comme telle.
- Une fiche pilote (giration, arrêt, Williamson) donne des cibles de validation, pas des coefficients MMG : elle ne suffit pas à créer un navire MMG.

## Garde-fous

- Ne pas reproduire logos, noms de produits ni charte graphique de constructeurs (Wärtsilä, Furuno, JRC…). S'inspirer de l'ergonomie et suivre la norme IEC 62388.
- Données cartographiques uniquement libres (OpenStreetMap, coordonnées publiées des DST, données du SHOM et de l'IGN sous Licence Ouverte 2.0 ; au Royaume-Uni : EMODnet Bathymetry CC-BY 4.0, UKHO sous Open Government Licence v3.0). Les ENC et cartes raster du SHOM ne sont pas libres (licence 5 postes) : jamais dans le dépôt ni sur le site public. Données réelles d'une zone : GitHub Action « Données des cartes » (`scripts/cartes/telecharger.sh`, sortie dans la branche `donnees/<zone>`, jamais dans `main`), puis (courants) `python3 -I scripts/cartes/courants.py <atlas .nc> <dossier>/courants.json`, (fonds) `python3 -I scripts/cartes/fusion_fonds.py <dossier> <cote du ZH sous IGN69>` (HOMONIM + Litto3D + sondes → `fonds-zh.asc`) et `npx tsx scripts/cartes/compiler.ts <zone> <dossier>` qui écrit `src/core/charts/<zone>-shom.ts` (fichier généré, sous Licence Ouverte, signalé dans LICENSE). Zones britanniques : sources dans `scripts/cartes/sources-uk.sh`, compilation par `npx tsx scripts/cartes/compiler-uk.ts sot <dossier>`. Toute donnée dérivée d'OSM garde l'attribution « © contributeurs OpenStreetMap » et reste sous ODbL (fichier dédié, signalé dans LICENSE). Bathymétrie et bancs schématiques : toujours afficher « carte schématique, non destinée à la navigation ».
- L'outil est un complément d'entraînement, **pas un simulateur agréé STCW** : le rappeler dans l'interface et le README.
- Cible prioritaire : **ordinateur** (écran ≥ 1280 px, souris et clavier). Le téléphone reste un usage de dépannage, sans être optimisé. À terme, fonctionnement hors ligne (PWA).
- Projet **tous droits réservés** (voir LICENSE) : ne pas ajouter de licence libre ni copier de code sous licence incompatible.
