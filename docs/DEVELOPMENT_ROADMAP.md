# Feuille de route — Petits Livreurs

Phases du GDD §25. Une case n'est cochée que si la définition de « terminé » (§28) est remplie.

**État au 16/12/2026 :** phases 0 à 7d terminées, phase 8 en cours. Le jeu compte **huit missions** (4 en train, 4 en camionnette), six niveaux, un entraînement et un carnet, jouables à la manette comme au clavier. Le porteur du projet teste chaque étape ; les enfants ne joueront qu'à la version finale de production.

Les phases terminées racontent ce qui a été fait **à ce moment-là** : certains choix ont été remplacés ensuite (Monsieur Ours est devenu Monsieur Lion, Madame Tortue Madame Girafe, le train n'a plus qu'un wagon, les trois niveaux sont devenus six). L'état actuel du jeu est décrit dans le [GDD](GAME_DESIGN_DOCUMENT.md).

## Phase 0 — Fondations ✅

- [x] Projet Vite et TypeScript strict, Three.js
- [x] Renderer WebGL 2 avec profils de qualité (`?quality=`)
- [x] Boucle à pas fixe
- [x] Écran d'erreur doux ; message si WebGL 2 est absent
- [x] Manettes : détection, branchement à chaud, fusion, zone morte
- [x] Clavier (de secours au départ, vrai moyen de jouer depuis la phase 8)

## Phase 1 — Monde miniature ✅

- [x] Terrain, route surélevée avec bordures, maisons-jouets, arbres instanciés
- [x] Lumière douce et fixe (A11), ombres selon la qualité
- [x] Caméra de suivi amortie, rotation plafonnée à 45°/s ; vue d'ensemble pour la carte

## Phase 2 — Camionnette et conduite ✅

- [x] Camionnette provisoire en primitives arrondies, roues animées
- [x] Avance lente par défaut, accélération (↑), freinage (↓), jamais de marche arrière
- [x] Direction assistée par 5 voies virtuelles : une pression change de voie, la camionnette y reste, sans rappel au centre (retour du test manette). Sortie de route impossible (vérifié par fuzz).
- [x] Arrêt assisté (bifurcation, arrivée)

## Phase 3 — Commandes et marchandises ✅

- [x] Catalogue (glace, gâteau, fleur, pomme), inventaire
- [x] Écran de commande (Monsieur Ours et deux glaces)
- [x] Écran de chargement : mauvais produit refusé en douceur, produit en trop refusé
- [x] Marchandise visible sur la camionnette (A2)

## Phase 4 — Navigation ✅

- [x] Réseau routier en données : bifurcation et boucle de récupération
- [x] Panneau à deux images, même symbole que la commande et l'enseigne (A1)
- [x] Arrêt et attente sans limite au choix ; cartes de direction à l'écran
- [x] Choix modifiable jusqu'à l'embranchement (retour du test manette)
- [x] Mauvaise route : boucle courte et un peu plus rapide (environ 19 s pour retrouver le choix). La bonne route est plus longue et sinueuse (environ 27 s) : on joue un peu avant d'arriver.
- [x] Aides progressives : flèche qui pulse après 8 s (A5), rappel vocal après un détour, panneau qui pulse après deux détours

## Phase 5 — Livraison ✅

- [x] Arrêt automatique devant le glacier ; Monsieur Ours regarde et salue
- [x] Déchargement un par un avec comptage vocal (A3)
- [x] Étoile dans le journal (`localStorage` versionné), écran de fin : A rejoue, B revient à la carte
- [x] Carte des missions avec les étoiles gagnées

## Phase 6 — Train ✅

- [x] Train-jouet (locomotive et 2 wagons ouverts, pommes visibles) ; rails avec ballast et traverses
- [x] Déplacement automatique sur les rails (même conduite assistée, profil `VEHICLES.train` : 1 voie de largeur nulle) ; ↑ accélère, ↓ freine, A siffle
- [x] Arrêt assisté en gare ; dépassement possible une seule fois (↑ tenu), suivi d'un petit tour, sans échec
- [x] **Mission 002 « Les pommes de Madame Tortue »** : 3 pommes, quai, Madame Tortue, livraison avec comptage jusqu'à 3
- [x] Carte du village : une carte par mission, sélection ← →
- [x] Wagons fluides (retour du test manette : ils étaient saccadés), avec un test de non-régression
- [x] Mouvement fluide dans les virages : rendu interpolé, courbes centripètes, virages et raccords vérifiés par des tests de données

## Phase 7 — Contenu et pédagogie ✅

- [x] Les six commerces (§7.3), leurs personnages et 21 marchandises (icônes et modèles 3D)
- [x] Six missions en données (deux trains, quatre camionnettes) ; depuis la phase 7b, le tracé est généré (voir ci-dessous)
- [x] Trois niveaux choisis à l'écran avant chaque mission (`config/levels.ts`) : aide dès le début (1), commande en chiffres et panneaux en lettres (3)
- [x] Carnet : stickers des personnages, marchandises livrées, couleurs du véhicule (récompenses décoratives, carnet v2 avec migration)
- [x] A4 Klaxon qui fait réagir les animaux (canard, chat, chien)
- [x] ~~A6 Profils animaux~~ : remplacé par le choix du niveau à l'écran (décision du 15/12/2026)

## Phase 7b — Monde « petite planète » ✅

Retour de test du 15/12/2026 : la carte et le monde montraient trop d'informations à la fois, et voir la boucle de retour après une erreur troublait l'enfant.

- [x] Monde rond dessiné courbé (`rendering/curvedWorld.ts`, `WORLD.curvature`) : l'horizon cache ce qui est loin, on ne voit jamais le bout
- [x] Route générée morceau par morceau pendant la conduite (`game/route/RouteGenerator.ts`) : quelques morceaux devant, rien derrière ; les morceaux montent doucement du sol et y redescendent
- [x] Une erreur mène à un court détour (avec un animal), puis à une **nouvelle** bifurcation avec le même panneau : aucune boucle visible ; après 3 erreurs de suite au même endroit, le détour mène plus loin (toujours terminable)
- [x] Recettes de parcours par véhicule et par niveau (`ROUTES` dans `config/levels.ts`) : le train, pour le plus petit, n'a pas de bifurcation aux niveaux 1 et 2 ; la camionnette, pour le plus grand, en a 1 à 2, avec **trois chemins** au niveau 3 (↑ = tout droit)
- [x] Chaque partie rejouée donne une nouvelle route (graine déterministe : mission, niveau, numéro de partie)
- [x] Panneau de bifurcation à 2 ou 3 tableaux au bord de la route, cartes de direction assorties à l'écran
- [x] Menu en carrousel : un seul personnage à la fois avec son commerce et son véhicule, ← → pour changer, le carnet en dernier, plus d'étoiles sur le menu
- [x] Carnet : un sticker gagné se colle sur le toit de la camionnette ou de la locomotive (↑ ↓ : rangée sticker ou couleur, ← → : choix)

## Phase 7c — Packs CC0, routes variées et vie du monde ✅

Demande du 15/12/2026 : « Packs CC0, applique tout », puis « packs first » (le jeu s'adapte aux packs, pas l'inverse).

- [x] Modèles 3D Kenney CC0 (`assets/models/`, liste dans `config/models.ts`, chargés une fois par `rendering/ModelLibrary.ts`) : camionnette, train, personnages, animaux, marchandises, arbres, décor, maisons, commerces
- [x] Personnages et marchandises adaptés aux packs : Monsieur Ours (ours polaire), Madame Girafe au marché, Madame Abeille fleuriste ; jouets = petits véhicules ; la fleuriste fait travailler les couleurs des fleurs
- [x] Icônes rendues depuis les modèles (`npm run icons`, captures PNG dans `assets/icons/`) ; boutons de manette du pack Input Prompts
- [x] Routes variées : goudron, terre, herbe ; ponts au-dessus d'un ruisseau, tunnels sous une colline
- [x] Bas-côté : la camionnette peut rouler à côté de la route, plus lentement, et y revient tout seul après 3 s
- [x] Trous, bosses et flaques (camionnette seulement) ; une marchandise peut tomber (bosse rapide ou bas-côté), elle reste sur la route et se ramasse en passant dessus ; si elle est manquée, la réserve couvre la livraison (toujours terminable)
- [x] Vie calme : animaux et personnages qui respirent, regardent le véhicule et bougent un peu, un seul à la fois
- [x] Ciel en dégradé avec nuages lents ; ronronnement du moteur, chants d'oiseaux rares, sons d'interface du UI Pack
- [x] Retours de test : un tunnel ne se place que sur une portion presque droite (sa colline ne ressort plus du sol dans les virages) ; le train n'a plus qu'un wagon, à plancher en bois, et la marchandise est posée sur le plancher
- [x] Menu : le carrousel ne montre que les missions ; A choisit la mission, B ouvre le carnet (stickers et couleurs) ; tous les boutons suivent le même modèle (voir l'architecture, « Système de design de l'interface »)
- [x] Interface pour un enfant de 6 ans : A (action) à gauche et B à droite, même taille ; lettre et image côte à côte ; manette / clavier en images ; icônes des packs (UI Pack, Input Prompts, modèles rendus) ; badge d'information distinct des boutons
- [x] Chargement : la marchandise vole jusqu'au véhicule, confettis, départ automatique
- [x] Départ : la caméra montre d'abord le véhicule en plongée sur le côté, puis glisse derrière lui ; petit coup de klaxon
- [x] Livraison : le personnage saute de joie quand tout est posé sur sa table (la scène manger, sentir ou jouer a été retirée après un test)
- [x] Surprises de la route : animal qui surgit d'un buisson, perroquet qui s'envole, poisson qui saute sous un pont
- [x] Bosses rigolotes : double rebond, écrasement et étirement, marchandise qui saute, « boing »
- [x] Aléatoire : commande et étagère tirées à chaque partie dans les limites du niveau, phrase construite ; ambiance été, printemps ou automne
- [x] Aucun élément du décor dans un autre, y compris entre morceaux de route ; trajectoire du perroquet dégagée (tests)
- [x] Ambiance d'été (champs, melons, tente, nénuphars) ; nuages visibles qui glissent ; mini-vagues sur l'eau
- [x] 12 marchandises de plus (Food Kit) ; maisons habitées (chemin, jardinières) ; commerces habillés ; barrières en planches sur les ponts
- [x] Le village qui s'embellit (une décoration par mission réussie) ; album des amis dans le garage
- [x] Voix des animaux au klaxon, ballon qui s'envole, canetons au pont ; gouttes dans les flaques ; station de lavage
- [x] Les bâtiments font face au joueur (moulin orienté par ses ailes)
- [x] ~~Mode promenade~~ remplacé par l'**entraînement** (train puis camionnette, un geste à la fois, seule carte au premier lancement, rejouable) ; pause avec retour à l'accueil (B) et musique (Y) ; plus rien sous la pause
- [x] Mascotte qui saute de joie à la livraison et sursaute sur les bosses ; petite musique optionnelle (coupée par défaut)
- [x] Tunnel sous une petite montagne rocheuse ; petites collines d'herbe ; canetons tournés vers la route ; village visible seulement autour du dépôt
- [x] Vitesse choisie (standard, plus vite, au pas), retour à la vitesse standard après 4 s ; caméra qui s'incline dans les virages
- [x] Packs Fantasy Town, Watercraft, Holiday, Toy Car, Survival : hiver, étals, fontaine du départ, barque, voitures jouets, décor ; audit des proportions
- [x] Routes goudronnées ou en terre seulement ; nuances de l'herbe et du ciel ; garage en trois onglets (couleur, mascotte, amis), choix du klaxon retiré
- [x] Passage à niveau : cloche, barrières, petit train qui traverse, la camionnette attend puis repart (camionnette seulement)
- [x] Ouvrages plus fréquents (station de lavage, pont, tunnel, passage à niveau) ; marchandise tombée qui réapparaît plus loin devant ; secousses dans l'herbe ; chemins non choisis gardés plus longtemps ; couches de la route plus espacées (aucun scintillement aux bifurcations)
- [x] Lisibilité des menus : touches en relief, cartes à regarder plates, véhicule dans sa carte au chargement ; décor équilibré gauche/droite ; horizon sans tache bleue
- [x] Micro-animations : arbres et plantes au vent, fumée des cheminées, ailes du moulin ; les animaux n'agitent plus les pattes et regardent lentement autour d'eux ; mascotte du sticker sur le toit
- [x] Plus d'assets : moulin (Hexagon), citrouilles, melons, tonneaux, haies, arbres Suburban ; panneaux en relief ; mare et bouts de route qui suivent la courbure ; wagon à plancher en bois sans bogie qui traverse

## Phase 7d — Pédagogie et tournée ✅

- [x] Échelle de six niveaux, une nouveauté par marche : aide visible, plus d'objets, points du dé, chiffres, lettres, tournée. Les niveaux 1 à 3 sont ouverts ; les suivants s'ouvrent après deux réussites. Le train s'arrête au niveau 3 (`config/levels.ts`, `progression/learning.ts`).
- [x] Lettres dans un ordre fixe (G, S, F, T, P, C, puis B et M avec les commerces ajoutés ensuite), dites avec leur mot (« G, comme glace ») : deux au départ, une de plus toutes les trois réussites, image qui rétrécit avec l'habitude. Onglet « mes lettres » dans le carnet.
- [x] Panneaux de la boulangerie (croissant) et du magasin de jouets (tracteur) alignés sur le mot de leur lettre.
- [x] Un objet d'un autre commerce dit où il va (« Ça, c'est pour Monsieur Lion, au glacier ! »).
- [x] Tournée de deux clients (camionnette, niveau 6) : une carte et une moitié de benne par client, l'enfant choisit qui livrer en premier, livraison partielle, puis route vers le second client.
- [x] Tests : fuzz de la tournée (générateur et runner), ouverture des niveaux, progression des lettres, carnet ; e2e niveau 5 (lettres et chiffres) et tournée (captures 35 à 41).
- [x] Rails du passage à niveau subdivisés : ils suivent la courbure et ne s'enfoncent plus dans le sol.
- [x] Sept missions (3 en train, 4 en camionnette), le carrousel alterne en commençant par le train ; nouveau marchand de fruits de Monsieur Singe (B comme banane), verger au village.
- [x] Lavage en vrai petit spectacle (mousse, brosses, rinçage, étincelles), sans toit qui cache la camionnette ; chaque action a son bruitage et sa petite phrase.
- [x] Passage à niveau : barrières qui se lèvent vraiment, voie de 45 m de chaque côté (couloir libre de décor), train plus calme.
- [x] Album : un animal n'y entre qu'une fois klaxonné (le petit défi) ; les commerçants n'y sont plus (onglet des mascottes).
- [x] Carte « Entraînement » : un cône de chantier en 3D au lieu de l'icône de manette.
- [x] Accessoires des commerces sur les côtés de la maison : plus rien ne s'enfonce dans le commerçant ou le quai.
- [x] Comptoir des commerces : une vraie table en bois du pack (banc d'étal) où se posent les marchandises livrées.
- [x] Huit missions (4 en train, 4 en camionnette), une sur deux exactement ; nouveau marchand de légumes de Madame Chenille (M comme maïs), potager au village.
- [x] Retours de test : la table de la gare n'est plus enfoncée dans le quai (boutique reculée selon sa vraie profondeur) ; brocoli retiré ; carnet en carrousels d'une rangée, album et lettres visibles une fois remplis ; brume plus proche pour que les reliefs lointains ne surgissent plus.
- [x] Wagon du train en petit wagon remorque : socle et plancher du pack gardés, ridelles en bois tout autour, montants abaissés en poteaux. Dépose chez le marchand animée : chaque marchandise arrive sur la table en petit arc depuis le véhicule (0,6 s).
- [x] Passage goudron ↔ terre en dégradé doux sur 6 m (bordures après le dégradé) ; ciel bleu joyeux et nuancé, jamais blanc (ne se confond plus avec la neige) ; case sélectionnée qui se lève en 400 ms dans tous les menus ; jeu renommé « Petits Livreurs », titre de page « Petits Livreurs - Jeu de 3 à 6 ans », favicon de la camionnette.
- [x] Tunnel : coque de la montagne et voûte dessinées dans le bon sens (le sommet était invisible de l'extérieur, les sapins semblaient le transpercer, le ciel se voyait au travers). Mascotte posée au milieu du vrai toit, mesuré sur le modèle (elle était trop en avant et flottait au-dessus du pare-brise). Montagne du tunnel dessinée sur ses deux faces (plus de filaments), sapins posés sur le rocher mesuré. Fin de l'entraînement avec la carte de fin des missions. Guidage audio des menus (étiquettes dites quand la sélection s'arrête). Commandes plus variées : au plus 2 objets identiques (3 aux niveaux des chiffres), autres produits en priorité quand on rejoue. Au carrefour de l'entraînement : deux mini panneaux (planchette sur son poteau, avec sa flèche ; plus de flèche du milieu), et règle générale de l'entraînement : la coche de réussite reste jusqu'à 25 m du prochain objectif (animal à klaxonner, carrefour, colis posé loin devant). Klaxon entendu par les animaux jusqu'à 14 m (au lieu de 10), en mission aussi ; ondes sonores qui partent du véhicule et klaxon à deux tons (enregistrement CC0 à fournir).
- [x] Vocabulaire d'animations commun (confettis, apparition, petit saut, vol, sélection) : chaque action se voit aussi sans le son. Cartes du carrefour de même largeur ; plus de cartes du carrefour sous la carte de fin de l'entraînement.

## Phase 8 — Audio, confort et optimisation ⏳

- [x] Voix du jeu : synthèse vocale du navigateur, sans fichier audio (GDD §14.2)
- [ ] Autres langues (idée) : textes à traduire, la voix suit la langue
- [x] Crédits pour les parents, affichés ou cachés depuis l'accueil (Y), et [CREDITS.md](CREDITS.md) complet
- [x] Clavier comme vrai moyen de jouer, au même titre que la manette ; touches affichées et nommées selon l'appareil utilisé (Xbox, PlayStation, Nintendo, clavier) ; manette débranchée signalée ; flèches ↑ ↓ des onglets du garage ; touche Pause à l'accueil
- [x] Commandes simplifiées : les flèches conduisent, A agit (valider, klaxonner, livrer), B revient ; X et Entrée retirés
- [x] Audit visuel : cartes de direction et de commande mieux espacées, garage opaque avec un grand véhicule, village toujours vert derrière le menu, bâtiments et tunnel aux couleurs douces
- [x] Passage à niveau : train deux fois plus lent, qui siffle deux fois ; la camionnette repart dès que la route est libre
- [x] Station de lavage reconnaissable : parois vitrées, auvents rayés le long de la route, brosses à poils, flacon de savon, poussin sur son éponge (animations inchangées)
- [x] Carnet plus calme : une seule animation par appui (la case choisie se lève), la sélection va jusqu'au bord de la rangée avant de la faire défiler
- [x] Album complet : le « ? » disparaît une fois les 12 animaux rencontrés (les commerçants, absents de l'album, étaient comptés par erreur)
- [ ] Essais avec de vraies manettes PlayStation et Nintendo
- [x] Petite musique optionnelle, coupée par défaut (Y dans la pause)
- [ ] A7 Coin parent caché (Start 3 s)
- [ ] A8 Rituel de fin douce (option)
- [ ] A10 Vibration légère (option)
- [ ] Détection automatique de la qualité ; mesures sur un ordinateur portable ordinaire
- [ ] Tests hors ligne prolongés
- [x] Mise en ligne automatique sur GitHub Pages à chaque mise à jour de `main` (à activer une fois dans les réglages du dépôt)
- [ ] Version finale de production : premiers essais par les enfants (§24.5)

## À discuter (retours du 15/12/2026)

- **Inclusion** : garder « Petits Livreurs » au masculin, mais veiller à la mixité filles et garçons dans les personnages, les joueurs et les couleurs, sans tout dupliquer.

Déjà réglés depuis : gare de départ du train, nuances de l'herbe et du ciel, collines et champs, menu pause (commerçant, commerce et commande rappelés, icône plus légère), repères du départ et de l'arrivée (bannières vertes et rouges, lanternes).

## Idées pour plus tard (décision du 15/12/2026)

- **Atelier à l'arrivée** : ranger l'étal par couleur ou par taille (tri, comparaison).
- **Petites histoires sur trois missions** : un besoin d'un personnage (par exemple un pont cassé : apporter des planches), entraide et conséquences visibles.
- **Jouer à deux** : le train du plus petit apporte la marchandise à la gare, la camionnette du plus grand la livre au magasin.
- **Refusé** : une chaîne « de la ferme au magasin » (récolte). Le jeu reste un simple jeu de livraison éducatif, pas un simulateur agricole.

## Améliorations connues (petites)

- Aux bifurcations, les extrémités des bordures laissent de petits raccords visibles.
- Le test e2e du clavier échoue parfois sur le rendu logiciel lent des tests.
- La courbure du monde (`WORLD.curvature`) et la place du panneau de bifurcation sont à confirmer à la manette.
- Seuil « panneau visible au moins 6 s avant le choix » (GDD §31) : aucun test ne le vérifie encore.
