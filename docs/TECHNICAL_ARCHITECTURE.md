# Architecture technique — Petits Livreurs

Ce document décrit la manière dont le jeu est construit. Le **quoi** et le **pourquoi** côté enfant sont dans [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md).

## Stack

| Élément | Version | Rôle |
|---|---|---|
| TypeScript | ^7.0 (strict, `noUncheckedIndexedAccess`) | langage |
| Three.js | ^0.187 (`WebGLRenderer`, WebGL 2) | rendu 3D |
| Vite | ^8.4 | serveur de développement et build |
| Vitest | ^5.1 | tests unitaires |
| Playwright | ^1.66 | tests de bout en bout (Chromium) |
| Node.js | ≥ 22.12 (24 LTS recommandé) | outillage |

APIs web utilisées : Gamepad API, Web Audio, `speechSynthesis` (voix française), Fullscreen, `requestAnimationFrame` et `localStorage`.

## Couches et sens des dépendances

```mermaid
flowchart TD
    main["main.ts"] --> app["app/App.ts<br/>point d'assemblage : crée et relie tout"]
    app --> ui["ui/"]
    app --> rendering["rendering/"]
    app --> audio["audio/"]
    app --> input["input/"]
    app --> loop["core/GameLoop"]
    ui --> game["game/<br/>logique pure"]
    rendering --> game
    audio --> game
    game --> config["config/<br/>réglages"]
    input --> config
    ui --> icons["art/icons.ts<br/>SVG partagés"]
    rendering --> icons
```

- **`game/`** : la logique pure, sans `three` ni DOM, testable en Node. Elle contient la machine à états, la conduite, le réseau routier, l'inventaire, la mission, le journal et les phrases.
- **`input/`** : manettes et clavier, ramenés à un `InputFrame` (`held`, `pressed`, `steer`).
- **`rendering/`** : le **seul** dossier qui importe `three`. Il lit un `WorldModel` et ne modifie jamais l'état du jeu.
- **`ui/`** : les écrans DOM. Ils sont rendus depuis un `UiContext` en lecture seule et redessinés seulement quand leur clé change.
- **`audio/`** : effets synthétisés et dialogue (une phrase à la fois).
- **`config/`** : **toutes** les constantes (palette, conduite, caméra, qualité, entrées, niveaux, monde, modèles, gameplay, audio). Elle n'importe de `game/` et d'`input/` que des **types**.
- **`tests/unit/architecture.test.ts`** vérifie les imports : `game/` et `input/` n'importent ni `three` ni les couches d'affichage, et `rendering/` n'importe ni `ui/`, ni `audio/`, ni `app/`. Le reste (`config/`, usage direct du DOM, `three` hors de `rendering/`) se contrôle à la relecture.

Écarts assumés par rapport à l'arborescence cible du GDD §17.4 :
- `GameState` vit dans `game/`, car c'est de la logique pure et testable.
- `art/` et `config/` sont des dossiers transverses.

## Arborescence actuelle

```text
src/
├── main.ts                  détection WebGL 2, préchargement des modèles, création de App
├── app/App.ts               assemblage, boucle, pause, erreurs, plein écran, instantané de debug
├── core/GameLoop.ts         pas fixe de 1/60 s, plafond de rattrapage, timeScale
├── config/                  palette, driving, camera, quality, input, gameplay, audio, levels, world, models, icons, assets (adresses des fichiers)
├── art/icons.ts             icônes (PNG des packs ou rendus depuis les modèles, touches SVG, quelques formes dessinées en code)
├── input/                   InputActions, GamepadManager, KeyboardSource, InputMapper, DeviceWatcher
├── game/
│   ├── GameState.ts         machine à états avec table de transitions et pause
│   ├── driving/             vec2, RoadPath (Catmull-Rom par abscisse), AssistedSteering, pose
│   ├── navigation/          RoadNetwork (graphe vivant : morceaux ajoutés et retirés, bifurcations à 2-3 branches)
│   ├── route/               pieces (tracé exact droites + arcs), RouteGenerator (route générée pendant la conduite)
│   ├── util/random.ts       PRNG déterministe (mulberry32), hashString
│   ├── catalog/             symboles, produits, commerces
│   ├── inventory/           Inventory (chargement protégé, livraison garantie), FallingCargo (marchandise tombée, ramassage)
│   ├── mission/             Mission (types), missions (données), orders (commande et étagère tirées au hasard), MissionRunner
│   ├── dialogue/lines.ts    phrases françaises
│   ├── training/            training (étapes en données), TrainingRunner (un geste à la fois, jamais bloquant)
│   ├── scenery/             AnimalReactions (klaxon → salut d'un animal, A4)
│   └── progression/         DeliveryJournal (localStorage v2, migration v1, `trained`, `wins`, `letters`), learning (échelle de niveaux, ordre des lettres),
│                            MenuSelection, stickers, friends (album), village (décorations gagnées), Garage (couleur, sticker de toit, amis, mes lettres)
├── rendering/               Renderer, Sky, WorldView, curvedWorld (monde rond), PieceView (un morceau de route ou de rails), roadMesh,
│                            landmarks (pont, tunnel, lavage, passage à niveau, trous et bosses), ModelLibrary (modèles glTF des packs), vehicleParts,
│                            VehicleView, TruckView, TrainView, RoofMascot, SignView, signBoard, microLife, SurpriseView, CreatureView (animaux et personnages),
│                            VillageView (décorations du village), patches (champs, fleurs, tente), ground, water, Splash, HonkWaves, ConfettiBurst,
│                            buildings, products, cargoLayout, CameraController, materials, iconTexture
├── audio/                   AudioManager, synth (fabrique les sons), DialogueManager, BrowserVoicePlayer, voiceChoice (voix française la plus naturelle, pure)
└── ui/                      Screen, screens, Ui, strip (défilement d'une rangée du carnet, pur), styles.css
tests/
├── unit/                    Vitest : logique, entrées, architecture, fuzz de mission
└── e2e/                     Playwright : manette virtuelle, parcours complet, captures
tools/, scripts/             outils de développement : `npm run icons` (icônes PNG depuis les modèles), `tools/sounds.html` (page d'écoute des sons)
docs/                        documentation en Markdown (GDD, architecture, feuille de route, crédits)
assets/                      publicDir de Vite : models/ (packs Kenney CC0), icons/, audio/ui/ (sons du UI Pack), licenses/ (licence de three.js)
```

L'arborescence du GDD §17.4 est indicative : un module naît quand une phase en a besoin, jamais vide. La difficulté vit dans `config/levels.ts`, et le train réutilise la conduite de la camionnette.

## Flux d'une image

1. `GameLoop` appelle `beginFrame()`. `App` lit les entrées et **conserve les appuis non consommés** (`keepPresses`) : un appui tombé sur une image sans pas de simulation n'est jamais perdu.
2. `update(dt)` est appelé 0 à N fois par image, à pas fixe. Selon l'état :
   - pause : Start ou A reprend, B revient au village, Y allume ou éteint la musique ;
   - carte : A ouvre le choix du niveau (ou lance l'entraînement), B ouvre le carnet, Y les crédits ;
   - choix du niveau, carnet : navigation dans le menu ;
   - sinon : `MissionRunner.update(dt, frame)`, qui émet des événements (`say`, `effect`, `honk`, `friendMet`, `missionComplete`…), et `TrainingRunner` pendant l'entraînement.
3. `render(frameDt)` : `WorldView.update` (dt nul en pause), puis l'interface, le dialogue et le rendu WebGL.

## Interfaces clés

| Interface | Où | Rôle |
|---|---|---|
| `InputSource` | `input/InputActions.ts` | `read(): PadState`, implémentée par `GamepadManager` et `KeyboardSource` |
| `PathSampler` | `game/driving/RoadPath.ts` | `length`, `pointAt(s)`, `tangentAt(s)` |
| `stepDrive(state, command, path, config, dt)` | `game/driving/AssistedSteering.ts` | conduite pure, 5 voies virtuelles (`laneOffsets`, `DriveState.lane`), `lateral` borné à `maxLateral` < demi-largeur, vitesse ≥ 0, arrêt assisté `stopAt` |
| `MissionDef` | `game/mission/Mission.ts` | une mission décrite en données (commerce, véhicule, marchandises, panneau, phrases, partenaire de tournée) ; la commande et l'étagère viennent de `drawOrder`, le tracé de `ROUTES` |
| `RouteGenerator` | `game/route/RouteGenerator.ts` | `reset(seed)`, `advance(segment, s)` : fait vivre le `RoadNetwork` autour du véhicule |
| `WorldModel` | `rendering/WorldView.ts` | ce que la 3D a le droit de lire |
| `UiContext` | `ui/Screen.ts` | ce que l'interface a le droit de lire |
| `VoicePlayer` | `audio/DialogueManager.ts` | lecture d'une phrase (synthèse vocale du navigateur) |

## Mapping des commandes (`config/input.ts`)

| Action | Manette (standard) | Clavier |
|---|---|---|
| Valider, charger, klaxonner, livrer | A (0) | Espace |
| Accélérer, freiner | stick gauche ou croix, haut et bas | ↑ ↓ |
| Retour | B (1) | Retour arrière |
| Crédits, musique | Y (3) | C |
| Pause, reprise | Start (9) | P, Échap |
| Diriger, choisir | stick gauche ou croix | flèches |

Toutes les manettes branchées sont fusionnées et pilotent la même camionnette (annexe A9). Débrancher la manette utilisée met le jeu en pause.

**Appareil utilisé** : `DeviceWatcher` suit le dernier appareil touché (`Device` : `xbox`, `playstation`, `nintendo` ou `keyboard`). L'interface (`keyIcon(device, button)`) et la voix (`lineText(line, device)`) montrent et nomment ses touches.

```mermaid
flowchart LR
  P[GamepadManager] --> W[DeviceWatcher]
  K[KeyboardSource] --> W
  W -->|device| U[keyIcon : touches à l'écran]
  W -->|device| V[lineText : phrases dites]
```

- La famille d'une manette vient de son `id` (numéro du fabricant, sinon nom) : `PAD_SIGNATURES`. Une manette inconnue est traitée comme une Xbox. Une PlayStation ou une Switch passée par un logiciel qui imite une Xbox (Steam Input, DS4Windows) est vue comme une Xbox : le navigateur ne peut pas faire la différence.
- Nintendo a son propre mapping (`GAMEPAD_MAPPINGS`) : A à droite, B en bas, comme imprimé.
- Le navigateur ne révèle une manette qu'après un premier appui : avant cela, l'écran montre les touches du clavier.

## Conventions

- Unités : mètres et secondes ; Y vers le haut ; le sol est le plan XZ ; un cap de 0 regarde vers +Z ; la droite d'un cap +Z est −X.
- Simulation à pas fixe de 1/60 s ; le rendu suit `requestAnimationFrame`.
- Toute ressource GPU ou tout écouteur est libéré par `dispose()`.
- Les tests unitaires portent le nom du module (`RoadPath.test.ts`) ; les tests e2e jouent comme un enfant, avec une manette virtuelle.

## Système de design de l'interface

Une seule grammaire visuelle pour tous les écrans (`src/ui/styles.css`, `src/ui/screens.ts`) :

- **Trois familles de surfaces, jamais mélangées** (retour de test du 15/12/2026 : un enfant doit voir ce qui se choisit) :
  - **touche** (`.tile`) = à choisir. Touche de jouet en relief : fond crème, tranche plus foncée dessous. La touche sélectionnée se soulève et prend le liseré bleu (« tu es ici », sans flèche en plus : retour utilisateur), avec un petit A dans le coin quand A la prend (`.press-a`). Exemples : carte de mission, niveaux, produits de l'étagère, chemins des bifurcations, onglets et choix du garage ;
  - **information** (`.info`) = à regarder. Translucide, plate, sans tranche ni ombre : elle n'a jamais l'air pressable. Exemples : rappel de mission, bulle de commande (avec une coche verte par objet chargé), rappel de destination, célébration, rappel de la pause ;
  - **panneau** (`.panel`) = le fond doux d'un menu entier, derrière ses touches (le garage). Opaque (`--panel`), un peu plus foncé que les touches : le décor ne se voit jamais au travers.
- **Deux couleurs, deux sens** (choix confirmé le 15/12/2026) :
  - **bleu** (`--accent`, liseré et léger soulèvement) = « tu es ici » : la sélection, qui suit ← → ;
  - **doré** (`.pulse`, halo qui respire lentement en 2,4 s) = « regarde, c'est ça qu'il faut faire » : l'aide, qui n'apparaît qu'après quelques secondes sans action (ou dès le début au niveau 1).

  Les panneaux 3D suivent la même règle : leur aide est le même doré (`signHintGlow`). Une même carte peut être à la fois bleue (sélectionnée) et dorée (aidée).
- **Informations** : un badge (`.info`) n'est jamais pressable. Il est translucide, sans ombre ni liseré, et relie ses images par la flèche pleine du pack, en petit. Les flèches pleines (Game Icons) marquent les directions à choisir.
- **Boutons** : une invite de bouton est toujours une **pastille** (`.choice`, créée par `button()`) : la touche de l'appareil utilisé, puis l'image de ce qu'il fait. Une invite seule est une pastille ronde (`.choice.solo`).
- **Touche dans le coin** (en bas à droite) : sur une carte sélectionnée, la touche qui valide (A) ; sur une fenêtre sans pastilles, comme les crédits, la touche qui ferme (B, `.close-key`). Elle dépasse toujours de 1 vh du bord visible. À l'accueil et au choix du niveau, A est montré deux fois exprès : en petit sur la carte choisie, en grand dans la pastille « A ▶ ». C'est un choix éducatif (16/12/2026) : l'enfant relie la touche à l'action principale.
- **Animal montré deux fois à la fin d'une mission**, exprès aussi (16/12/2026) : en grand, il félicite ; en petit dans un rond, c'est l'autocollant gagné. L'enfant relie l'animal à l'autocollant qu'il vient de débloquer.
- **Pastilles de coin** (`.corner-pill`) : crédits, pause et manette / clavier ont un seul style, petit, translucide et sans ombre. Les points du carrousel et de l'entraînement ont le même fond, pour rester lisibles sur tous les décors.
- **Place des boutons** : A, l'action principale, à gauche ; B (retour, carnet, carte) à sa droite. Même taille et même opacité pour les deux ; seule l'action principale pulse doucement après quelques secondes d'inactivité (aide).
- **Taille constante** : un menu ouvert garde la même largeur et la même hauteur quel que soit l'onglet ou le contenu (zones de choix de taille fixe, contenu centré).
- **Une chose à la fois** : un écran de choix montre une seule rangée de choix. Exemple : le garage a jusqu'à quatre onglets à gauche (↑ ↓ ; l'album et « mes lettres » n'apparaissent qu'une fois remplis) et une rangée à droite (← →). On n'y voit que ce qui est gagné, plus un « ? ». Tout tient en hauteur d'écran (`vh`), sans débordement.
- **Chargement** : la commande est une colonne de ronds (6 au plus). Une marchandise à charger reste en couleur, adoucie, dans un rond pointillé ; une fois chargée, elle s'affiche en plein dans un rond blanc. La cargaison au-dessus du véhicule est centrée, 3 par ligne sur 2 lignes au plus, dans un espace de taille fixe. Aucune carte ne change de taille pendant le chargement.
- **Espacements** : uniquement l'échelle `--space-1`, `2`, `3`, `4` et `6` (en `vh`). Une touche et une image d'action n'ont pas de marge vide dans leur fichier, sinon l'espace réel n'est plus celui du CSS. Pastille : 3 sur les côtés, 2 en haut, en bas et entre la touche et l'image ; 4 entre deux pastilles.
- **Tailles** : uniquement les tailles d'icônes définies (`tiny` 5 vh, `small` 7 vh, normale 10 vh, `big` 16 vh, `huge` 22 vh, `portrait` 26 vh).
- **Couleurs** : uniquement les variables CSS de `:root`, alignées sur `PALETTE`.
- **Icônes** : uniquement celles des packs.
  - Les **objets** sont en 3D, rendus par `npm run icons` : marchandises, personnages, commerces, véhicules.
  - Les **actions** des boutons **et les onglets** des menus sont des silhouettes 2D plates d'un même style (Game Icons, ou dessinées dans ce style quand le pack n'a pas l'image : palette de peintre, tête d'animal), dans la couleur encre (`uiInk`, celle des textes, directement dans les fichiers) : lecture (A : on y va), village (maison), rejouer, garage (palette de peintre), pause, et les flèches de direction des routes (bifurcations, panneaux 3D).
  - Les **repères** viennent du UI Pack et d'Input Prompts : étoile, manette, touches.
  - Les **touches** (`assets/icons/keys/<appareil>/`) ont les mêmes noms de fichiers pour chaque appareil. **En relief = j'appuie ; plat et sombre = ce qui va se passer.** Toutes les touches ont un bord plus foncé dessous et la même hauteur (la barre d'espace est plus large, pas plus petite). Xbox et PlayStation gardent leurs couleurs ; les autres sont claires. Une touche tenue s'enfonce à l'écran (classes `held-…` posées par `Ui.ts`). Les flèches à presser (carrousel, garage, entraînement) sont des touches, pas des pictogrammes.
  - Seuls les points de niveau, les pastilles de couleur, les lettres et les chiffres sont dessinés en code.

## Journal des décisions

Une décision plus récente remplace les précédentes sur le même sujet : les lignes anciennes restent pour l'historique.

| Date | Décision | Raison |
|---|---|---|
| 14.12.2026 | Conduite sur spline avec décalage latéral borné, sans physique | Sortir de la route est impossible par construction (GDD §8.2), et c'est simple et testable. |
| 14.12.2026 | `MeshLambertMaterial` partout | Rendu mat et doux (§4.4), et léger pour le Raspberry Pi. |
| 14.12.2026 | `PCFShadowMap` plutôt que `PCFSoftShadowMap` | Ce dernier est déprécié depuis three r186. |
| 14.12.2026 | `keepPresses` / `withoutPresses` dans `App` | Un appui court ne doit jamais être perdu entre deux pas de simulation. |
| 14.12.2026 | Effets sonores synthétisés en Web Audio | Pas d'asset inventé ; sons doux et courts. |
| 14.12.2026 | Mauvaise bifurcation, puis boucle de récupération vers la bifurcation | Ni cul-de-sac ni marche arrière (§11.6). |
| 14.12.2026 | Livraison toujours complète, grâce à une réserve de stock | Aucune perte définitive (§10.5). |
| 14.12.2026 | Dépôt placé à côté du départ, pas derrière | Sinon la caméra de suivi se retrouve dans le bâtiment. |
| 14.12.2026 | La camionnette de l'écran de chargement sert de bouton « en route » | Un seul élément à comprendre, et l'écran ne déborde pas. |
| 14.12.2026 | Choix de direction modifiable jusqu'à l'embranchement (`junctionStopMargin` = 4 m) | Retour du test manette : une erreur de bouton ne doit pas être définitive. |
| 14.12.2026 | `cruiseBoost` par segment, plus une boucle de récupération courte | Une erreur ramène vite au choix ; c'est la bonne route qui est la plus longue et la plus jouable. |
| 14.12.2026 | 5 voies virtuelles à la place du rappel au centre (`lanes`, `laneSettleRate`, `steerRate` 1,5 m/s) | Retour du test manette : on ne se sentait pas conduire. Une pression change d'une voie, et la camionnette y reste. |
| 14.12.2026 | Train = même `stepDrive`, profil `VEHICLES.train` (1 voie, `maxLateral` 0) | Aucun second moteur de déplacement (DRY) ; le déraillement est impossible par construction. |
| 14.12.2026 | Fin `destination` avec `passNext` ; un seul dépassement (`maxStationPasses`) | Dépasser la gare n'est jamais un échec (§8.4), et un enfant qui tient ↑ ne tourne pas sans fin. |
| 14.12.2026 | Wagons placés par la traînée des positions de la locomotive, orientés par leurs deux essieux | La logique ne connaît que la locomotive (SoC) ; c'est fluide d'un segment à l'autre. Mesure depuis la position réelle de la locomotive (bug de saccades corrigé). |
| 14.12.2026 | `WorldView` reconstruit quand la mission change ; `dispose()` libère toutes les géométries | Une scène par mission, sans fuite de mémoire GPU. |
| 14.12.2026 | Rendu interpolé entre les deux derniers pas de simulation (`alpha` de `GameLoop`) | Retour du test manette (petites saccades) : avec un pas fixe sans interpolation, une image reçoit parfois 0 pas et la suivante 2, ce qui se voit surtout dans les virages. |
| 14.12.2026 | `RoadPath` en Catmull-Rom **centripète**, échantillonné tous les 25 cm | La version uniforme crée des virages serrés locaux quand les points sont inégalement espacés. |
| 14.12.2026 | Tests de données : virages de rayon ≥ 5 m, raccords ≤ 10° | Une future mission ne peut pas réintroduire d'épingle ou de cassure. |
| 14.12.2026 | Tests e2e : `pressUntil` | Le rendu logiciel des tests tourne à ~10 i/s ; une image peut durer plus qu'un appui. Sur du vrai matériel, une image dure 16 à 33 ms. |
| 14.12.2026 | Vite lancé avec `--bypass-lock` pour Playwright | Les tests e2e tournent même si `npm run dev` est ouvert. |
| 15/12/2026 | `config/levels.ts` : trois niveaux choisis à l'écran ; une mission porte une commande par niveau (`levels`), le réseau ne change pas | Une seule preuve « toujours terminable » par mission ; DRY |
| 15/12/2026 | Carnet v2 : étoiles, livraisons, couleur, dernier niveau ; couleurs et stickers **déduits** des étoiles | Rien d'indispensable à sauvegarder en plus, rien ne peut se perdre |
| 15/12/2026 | `STICKERS` en données (image + condition) | Ajouter un sticker = une ligne de données |
| 15/12/2026 | Entraînement : `TRAINING_STEPS` (données) + `TrainingRunner` pur qui émet des événements (`say`, `switchVehicle`, `placeParcel`, `chooseRoad`, `finished`) joués par `App` ; deux missions libres `TRAINING_MISSIONS` (train, camionnette) ; `DRIVING`/`ROUTE_DECISION` → `MISSION_MAP` | SoC : la progression se teste sans rendu ; réutilise la conduite libre existante |
| 15/12/2026 | Couches de route espacées de `MARK_LIFT` = 1 cm (marquages au-dessus, bordures de terre et bouts arrondis dessous) | Précision du tampon de profondeur au loin : plus de scintillement aux bifurcations |
| 15/12/2026 | `MenuSelection` (grille bornée) remplace `MissionSelection` | Carte, niveaux et couleurs partagent la même logique testée |
| 15/12/2026 | `AnimalReactions` dans `game/`, `AnimalView` dans `rendering/` | SoC : la règle est testable sans rendu |
| 15/12/2026 | `signFace()` dans `art/icons.ts` : image, ou lettre + petite image | Une seule source pour panneaux, enseignes et interface (A1) |
| 15/12/2026 | Monde « petite planète » : `RouteGenerator` (pur, déterministe) construit la route 2 morceaux en avance et retire ce qui est derrière ; plus de réseau ni de décor dans `MissionDef` | Écran calme, pas de boucle visible ; la preuve « toujours terminable » porte sur le générateur (fuzz par véhicule et niveau) |
| 15/12/2026 | Courbure dans le vertex shader (`curvedWorld.ts`, `onBeforeCompile` sur `project_vertex`) ; logique, ombres et collisions restent à plat | Un seul uniform, coût nul sur Raspberry Pi, aucune géométrie sphérique à gérer |
| 15/12/2026 | Erreur à une bifurcation = détour vers une **nouvelle** bifurcation ; après `maxMissesPerFork` erreurs, le détour mène plus loin | Terminaison bornée, aucune boucle visible |
| 15/12/2026 | Le sol de branche de bifurcation est réservé dès la création de la bifurcation | Les arbres d'une branche ne tombent jamais sur sa voisine |
| 15/12/2026 | Carrousel (un personnage) à la place de la grille de missions | Retour de test : trop d'informations pour un enfant |
| 15/12/2026 | `Garage` (pur) : sticker de toit + couleur dans le carnet ; `roofSticker` optionnel dans le carnet v2 | Récompense décorative demandée ; un ancien carnet reste valide |
| 15/12/2026 | Packs Kenney CC0 en glTF ; le jeu s'adapte aux packs (personnages, marchandises, décor) | Créer des modèles coûte plus cher qu'adapter les données |
| 15/12/2026 | `ModelLibrary` : chargement unique, clones qui partagent géométries et matériaux, matériaux convertis en Lambert courbé, taille normalisée (`fit`) | Un seul shader de courbure, coût faible ; l'interface `ModelSource` permet des doublures dans les tests |
| 15/12/2026 | Couleur du véhicule : remplissage de la zone de l'atlas qui peint la carrosserie, ombrage conservé | Les récompenses de couleur restent possibles avec un modèle texturé |
| 15/12/2026 | Icônes PNG rendues depuis les modèles (`npm run icons`), commitées dans `assets/icons/` | Une seule source visuelle (le modèle) ; le jeu ne rend rien au démarrage |
| 15/12/2026 | Bas-côté = une voie de plus (`vergeLateral`), vitesse plafonnée, retour seul sur la route | Liberté sans blocage ni recul ; fermé près des bifurcations et de l'arrivée |
| 15/12/2026 | `FallingCargo` (pur) : une chute au plus toutes les 5 s, l'objet attend sur la route, la réserve couvre un objet manqué | Un peu de défi sans frustration ; « toujours terminable » est conservé |
| 15/12/2026 | Revêtement, ponts, tunnels et obstacles décidés par `RouteGenerator` (données de `SegmentDef`), dessinés par `PieceView`/`landmarks` | SoC ; la même graine redonne la même route |
| 15/12/2026 | Un seul animal à la fois bouge ou salue | Décor calme (GDD §5) |
| 15/12/2026 | Surprises de la route : données du générateur (`SceneryItem` « surprise »), jouées une fois par `SurpriseView` à l'approche du véhicule | Déterministes avec la graine, testées (une au plus par morceau, poisson seulement au pont) ; le rendu ne fait que les montrer |
| 15/12/2026 | Le rendu reçoit `playEffect` par injection (`App` → `WorldView` → `PieceView`) | Les surprises et la livraison ont un son sans que `rendering/` dépende de l'audio |
| 15/12/2026 | Caméra de départ : orbite placée exactement, sans amortissement, pendant `CAMERA.intro` | La vitesse de rotation est l'orbite lissée elle-même, donc contrôlée (≤ 45°/s) |
| 15/12/2026 | Commande et étagère tirées par `drawOrder` (pur, graine de la partie) depuis `MissionDef.goods` ; phrase construite par `orderSentence` (article et pluriel dans le catalogue) | Aléatoire demandé, tout reste testable et reproductible ; une mission reste une donnée |
| 15/12/2026 | Espacement du décor vérifié contre tout le décor déjà construit, pas seulement le morceau en cours | Plus rien ne se chevauche aux raccords et aux bifurcations |
| 15/12/2026 | Échelle de six niveaux (`LEVELS`, `VEHICLE_LEVELS`) ; niveaux ouverts **déduits** des réussites (`wins` du carnet, clé `véhicule:niveau`) par `openLevels` | Une nouveauté par marche ; rien à « débloquer » à la main, un carnet abîmé redémarre seulement l'échelle |
| 15/12/2026 | Lettres : `LETTER_ORDER` fixe, `letterProgress` pur déduit du nombre de lettres suivies (`letters` du carnet) ; `signFace(symbol, letters)` montre la lettre seulement si elle est connue | Jamais au hasard ; une seule source pour panneaux, enseignes et interface |
| 15/12/2026 | Tournée : `MissionDef.tourWith` ; `RouteGenerator` planifie routes, **choix**, routes, arrivée, puis bifurcations et arrivée ; la première arrivée porte `onward` (la route continue le long de la boutique) ; le runner garde `stops`, `stop` et `served` et livre seulement la part du client | Une mission reste une donnée ; le fuzz couvre la tournée de bout en bout |
| 15/12/2026 | `RunnerContext` (partenaire, `sellerOf`, `knowsLetter`) injecté dans `MissionRunner` | Le runner reste pur et testable avec des doublures |
| 15/12/2026 | `voiceChoice.ts` (pur) : note chaque voix (langue, naturelle, douce, locale, robotique) d'après `AUDIO.voiceChoice` ; repli sur les voix locales après un échec réseau | Voix plus naturelle pour l'enfant, sans dépendance ; testé sans navigateur |
| 15/12/2026 | Spectacles des ouvrages génériques : `LandmarkShow` (kind, temps) dans `MissionRunner`, réglés par `GAMEPLAY.wash` / `GAMEPLAY.crossing` (`anchor`, `approach`, `stopBefore`, `release` (la camionnette repart), `duration` (le spectacle finit), `cues` = son et phrase à un instant) ; le rendu lit le temps du spectacle | Une seule logique pour le lavage et le passage à niveau ; chaque action a son son et sa phrase, testés sans rendu |
| 15/12/2026 | Couloir de la voie ferrée : `railwayGround()` (pur) ; ses points s'ajoutent à `roadPoints()` du générateur, et un passage à niveau n'est posé que sur un terrain libre | Voie longue jusqu'à l'horizon sans rien dessus ; vérifié par un test |
| 15/12/2026 | Ordre du carrousel (`MISSIONS`) distinct de l'ordre des récompenses (`rewardOrder` : par identifiant) | Changer l'ordre du menu ne change jamais une couleur déjà gagnée |
| 15/12/2026 | Album : `friendMet` émis au klaxon seulement ; `Garage` filtre les commerçants | Le petit défi ; les commerçants ont l'onglet des mascottes |
| 16/12/2026 | Voix : `speechSynthesis` seule, plus aucun fichier de voix (`BrowserVoicePlayer`) | Suffisant pour les enfants, rien à télécharger ni à maintenir, et prêt pour d'autres langues |
| 16/12/2026 | Cible : navigateur récent sur un ordinateur standard ; le Raspberry Pi n'est plus visé | Les choix légers déjà faits restent bons |
| 16/12/2026 | `audio/synth.ts` joue les recettes d'`EFFECTS` : source (onde ou bruit) → bouche (`formants` mobiles) → filtre → enveloppe ; un effet peut avoir plusieurs couches. Volumes (`GAINS`) réglés en mesurant chaque son rendu hors ligne | Cris reconnaissables sans fichier ni licence ; une recette reste une donnée |
| 16/12/2026 | Le clavier est un vrai moyen de jouer ; `DeviceWatcher` choisit les touches montrées et dites | L'enfant voit toujours les touches qu'il a sous les doigts |
| 16/12/2026 | Les flèches conduisent, A agit, B revient ; bouton X et Entrée retirés de `BUTTONS` | Moins de touches, c'est plus simple ; une flèche se comprend sans lire |
| 16/12/2026 | Touches en relief, actions plates ; une touche tenue s'enfonce à l'écran | Distinguer « j'appuie » de « ce qui va se passer » |
| 16/12/2026 | Ardoise et anthracite des bâtiments repeints au chargement (`BUILDING_REPAINTS`), une texture partagée par pack | C'étaient les seules couleurs dures du monde ; les fichiers des packs restent intacts |
| 16/12/2026 | `MissionRunner.showVillage()` : jamais de neige derrière le menu du village ; les missions gardent l'hiver | La neige était trop pâle derrière les cartes |
| 16/12/2026 | Passage à niveau : `release` distinct de `duration` dans les spectacles | La camionnette repart dès que la voie est libre, pendant que le train, plus lent, s'éloigne |
| 16/12/2026 | Station de lavage : rien ne traverse la route, à aucune hauteur (`carWash.test.ts`) | La caméra de suivi ne doit jamais entrer dans un décor |
| 16/12/2026 | Carnet : `stripStart` (pur) fait défiler la rangée depuis ses bords ; une seule animation par appui (classe `settled`) | Retour de test : trop de mouvements à chaque appui |
| 16/12/2026 | Aucun réglage de volume dans le jeu ; l'équilibre voix, effets et musique est fixé dans `AUDIO.volumes` | Le parent règle le son sur l'ordinateur |
| 16/12/2026 | Déploiement sur GitHub Pages à chaque mise à jour de `main` (`.github/workflows/deploy.yml`), sans tests ; adresses relatives (`base: './'`, `assetUrl`) | Le site est servi dans un sous-dossier ; les tests se lancent sur l'ordinateur avant |
