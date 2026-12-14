# Feuille de route

Objectif : un simulateur d'anticollision de niveau chef de quart / commandant, sur ordinateur, partageable par une simple URL, suffisamment abouti pour être présenté à un armement. Positionnement : entraînement individuel « de poche » en complément des simulateurs certifiés (référence de qualité : DNV-ST-0033, classe D).

## Phase 0 — Mise en place
- [x] Dépôt GitHub
- [x] Code découpé en modules TypeScript (core / sim / ui), simulation testable sans navigateur
- [x] Tests du moteur de règles et des scénarios (Vitest)
- [x] CLAUDE.md et feuille de route
- [x] Déploiement GitHub Pages automatique
- [x] Licence : tous droits réservés
- [ ] Mode hors ligne (PWA : manifeste + service worker) pour l'utilisation à bord
- [x] Bandeau « outil d'entraînement, non agréé STCW » dans l'interface

## Phase 1 — Moteur (axe 1 : vrais modèles de navire)
- [x] Modèle MMG 3 DDL (méthode standard Yasukawa & Yoshimura 2015), intégration RK4
- [x] Premier navire validé : KVLCC2 (VLCC 320 m)
- [x] Tests automatiques des critères OMI MSC.137(76) + rapport `docs/manoeuvrabilite.md`
- [x] Machine : variation de régime limitée, attente au renversement, arrêt d'urgence
- [x] Vent appliqué en efforts (fardage) sur le modèle MMG
- [ ] Comparaison chiffrée avec les essais libres publiés (SIMMAN) et recalage
- [x] Un seul navire porteur MMG pour l'instant (KVLCC2) ; anciens modèles simplifiés retirés (navires Nomoto ajoutés en V2.8)
- [ ] Porte-conteneurs KCS (230 m) : en attente d'un jeu de coefficients MMG publié complet (voir CLAUDE.md), puis validation contre les giration en essais libres (avance ≈ 2,9 L, diamètre tactique ≈ 2,9 L Td / 2,6 L Bd)
- [x] V2.8 : trois navires porteurs à modèle de Nomoto (valeurs d'entraînement estimées) : ferry 180 m type Piana / Salamanca, porte-conteneurs 400 m type CMA CGM Notre Dame (fardage des piles de conteneurs), caboteur 90 m ; choix du navire à chaque exercice
- [x] V2.8 : manœuvre d'essai (trial) simulée avec le délai de réponse du navire
- [ ] Remplacer les modèles de Nomoto par des modèles MMG dès qu'un jeu de coefficients publié existe (ou caler K', T' sur les fiches pilotes fournies par l'ENSM)
- [ ] Secteur aveugle sur l'avant (SOLAS V/22) pour les porte-conteneurs
- [ ] Effet des petits fonds (squat, perte de manœuvrabilité)
- [ ] Courant de marée variable dans l'espace et le temps

## Phase 1 bis — Exercices et route
- [x] Route prévue en rouge sur le radar, couloir d'écart, points tournants, XTE / distance et relèvement du WP
- [x] Tenue de route dans le bilan (écart maximal, temps hors couloir, reprise de la route)
- [x] 25 exercices sur cinq niveaux (fondamentaux, situations combinées, avancé, Pas-de-Calais, Gibraltar), dont rencontres après point tournant et avarie en croisement
- [ ] Éditeur d'exercices et partage par lien (voir phase 4)

## Phase 2 — Zone réelle et DST
- [x] Zone du Pas-de-Calais à partir de données libres (trait de côte OpenStreetMap, DST d'après COLREG.2/Circ.59), géoréférencement WGS 84
- [x] Côte, échos de terre et de bouées, zones d'ombre radar (masquage derrière la terre)
- [x] Trafic IA qui suit les voies du DST, ferry traversier, navire à contresens ; évaluation de la règle 10
- [x] Trois exercices du Pas-de-Calais (traversée R10c, rattrapement en brume voie NE, navire à contresens voie SW)
- [x] Détroit de Gibraltar : trait de côte OpenStreetMap, DST d'après COLREG.2/Circ.66 (voies en deux tronçons, zones de prudence, ZNC, mouillage), phares, relief schématique, trois exercices (transit ouest, appareillage de Tanger-Med de nuit, arrivée à Algeciras en brume)
- [ ] Bathymétrie réelle libre (EMODnet) à la place du modèle schématique ; marée (hauteur et courants)
- [ ] Pêcheurs dans la zone de séparation, routes des ferries Douvres–Calais
- [x] V1.8 : Le Havre (chenal d'accès, avant-port, Port 2000, ville en blocs, pont de Normandie ; entrée et appareillages, règle 9, heurt de quai) et Ouessant (DST « Off Ushant » d'après SN/Circ.232, phares, trois exercices)
- [ ] Le Havre : géométrie exacte du port (bassins, quais) à partir de données libres détaillées ; remorqueurs ; Antifer
- [ ] Saint-Malo et ses abords à partir des données S-100 du SHOM en libre accès
- [x] Interaction entre cibles : elles s'évitent entre elles selon le RIPAM, mal en trafic imprévisible (quasi-abordages, abordages)
- [x] Avaries (machine, barre, abordage) et changements de statut annoncés par VHF / AIS, rôle du porteur réévalué (R18)

## Phase 3 — Interface professionnelle (priorité ordinateur)
- [x] Présentation radar selon MSC.192(79) / SN.1/Circ.243 : échelles, RM/TM, décentrage, 2 EBL/VRM, 4 PI, curseur, symboles, positions passées, données cible (grille : docs/conformite-radar.md)
- [x] Vidéo : gain, anti-clutter mer (auto/manuel) et pluie, bandes X/S, grains
- [x] Gestion des alertes (alarme / avertissement / attention, acquittement, son)
- [x] Mise en page poste fixe et raccourcis clavier ; palettes jour / crépuscule / nuit
- [x] AIS : classes A et B, cadences, cibles sans AIS, association radar/AIS, superposition au radar
- [ ] Erreurs AIS (cap ou vitesse faux, MMSI dupliqué, position décalée), filtrage des cibles AIS
- [ ] Confrontation à la norme d'essai IEC 62388
- [x] ECDIS simplifié : position en latitude / longitude, carte de la zone, isobathes et hauts-fonds, contour de sécurité et alarme, DST, AIS/ARPA, EBL/VRM, tracé et vérification de route ; vues Radar / ECDIS / côte à côte
- [x] ECDIS : paramètres de sécurité (quatre teintes, contours peu profond / de sécurité / profond, profondeur de sécurité, sondes), secteur anti-échouement, sondeur UKC avec squat estimé (Barrass)
- [ ] ECDIS : couloir de route par segment, alarmes d'arrivée au WP, suivi de route automatique (track control), superposition radar sur la carte
- [ ] Interface en anglais (langue de travail des équipages internationaux)
- [ ] Ordres à la barre à la voix en anglais SMCP (reconnaissance vocale du navigateur)

## Phase 4 — Pédagogie
- [x] Rejeu chronologique du débrief : mouvement vrai / relatif, moments clés commentés, graphe des distances et du CPA prévu, arrêt automatique
- [ ] Export du débrief (PDF) pour l'instructeur
- [ ] Éditeur de scénarios pour instructeur, partage par lien
- [ ] Progression de difficulté et banque de scénarios
- [ ] Validation des scénarios par un professeur d'exploitation de l'ENSM
- [ ] Bilan rattaché aux compétences STCW (tableau A-II/1)
- [ ] Zones sur les routes de l'armement (Pas-de-Calais et Gibraltar faits ; détroit de Singapour, Suez)

## Phase 5 — Vue passerelle
- [x] Vue extérieure liée à la simulation (canvas 2D en perspective, sans bibliothèque 3D) : regard sur 180°, jumelles 7×, horizon et rotondité, brume, nuit, côte, bouées
- [x] Feux de navigation selon les secteurs de l'annexe I et marques de jour, jour / nuit / brume
- [x] Disposition « Passerelle » : triangle du chef de quart (visuel en haut, radar en bas à gauche, ECDIS en bas à droite)
- [x] Mouvements de plate-forme (roulis, tangage) et état de la mer selon le vent (Beaufort, moutons)
- [x] Console d'instruments dans la vue extérieure, reflets des feux, éclairage de pont, bouées détaillées
- [x] V1.1 (V5a) : vue extérieure en WebGL (three.js) : mer à vagues de Gerstner, reflets et moutons, relief côtier, lumières de côte, silhouettes par type de navire, brouillard de Koschmieder, rotondité ; rendu 2D de secours
- [x] V1.2 : retour au rendu 2D par défaut (fluidité), silhouettes en blocs par famille de navire, ciel, mer et relief en paliers ; 3D en option chargée à la demande
- [x] V1.3 : pont du VLCC détaillé (tuyautage, manifold, grues), cumulus arrondis ; rendu 3D et three.js retirés
- [x] V1.4 : signaux sonores audibles (R34, R35, annexe III), sifflet du porteur et signal de brume automatique ; navires au mouillage (R30)
- [x] V1.5 : ports et feux de port (NGA Pub. 113 / 114), phares supplémentaires ; défilement fluide de la vue extérieure

## Garde-fous permanents
- Ergonomie inspirée des consoles du marché, sans logo ni charte de constructeur : la norme IEC suffit
- Outil complémentaire, non agréé STCW
- Moteur de règles testé avant chaque diffusion à la promo
