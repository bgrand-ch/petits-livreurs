# Architecture technique — Les Petits Livreurs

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

```text
                 main.ts
                    │
              app/App.ts   ← point d'assemblage : crée et relie tout (injection)
   ┌────────┬───────┼─────────┬──────────┐
   ▼        ▼       ▼         ▼          ▼
 ui/   rendering/  audio/  input/    core/GameLoop
   │        │       │         │
   └───┬────┴───────┘         │
       ▼                      ▼
     game/  (logique pure)  config/
       │
       ▼
    config/        art/icons.ts (SVG partagés par ui/ et rendering/)
```

- **`game/`** : la logique pure, sans `three` ni DOM, testable en Node. Elle contient la machine à états, la conduite, le réseau routier, l'inventaire, la mission, le journal et les phrases.
- **`input/`** : manettes et clavier, ramenés à un `InputFrame` (`held`, `pressed`, `steer`).
- **`rendering/`** : le **seul** dossier qui importe `three`. Il lit un `WorldModel` et ne modifie jamais l'état du jeu.
- **`ui/`** : les écrans DOM. Ils sont rendus depuis un `UiContext` en lecture seule et redessinés seulement quand leur clé change.
- **`audio/`** : effets synthétisés et dialogue (une phrase à la fois).
- **`config/`** : **toutes** les constantes (palette, conduite, caméra, qualité, entrées, gameplay, audio).
- **`tests/unit/architecture.test.ts`** fait respecter ces frontières.

Écarts assumés par rapport à l'arborescence cible du GDD §17.4 :
- `GameState` vit dans `game/`, car c'est de la logique pure et testable.
- `art/` et `config/` sont des dossiers transverses.

## Arborescence actuelle

```text
src/
├── main.ts                  détection WebGL 2, préchargement des modèles, création de App
├── app/App.ts               assemblage, boucle, pause, erreurs, plein écran, instantané de debug
├── core/GameLoop.ts         pas fixe de 1/60 s, plafond de rattrapage, timeScale
├── config/                  palette, driving, camera, quality, input, gameplay, audio, levels, world, models, icons
├── art/icons.ts             icônes (PNG rendus depuis les modèles, flèches et pictogrammes SVG)
├── input/                   InputActions, GamepadManager, KeyboardSource, InputMapper
├── game/
│   ├── GameState.ts         machine à états avec table de transitions et pause
│   ├── driving/             vec2, RoadPath (Catmull-Rom par abscisse), AssistedSteering, pose
│   ├── navigation/          RoadNetwork (graphe vivant : morceaux ajoutés et retirés, bifurcations à 2-3 branches)
│   ├── route/               pieces (tracé exact droites + arcs), RouteGenerator (route générée pendant la conduite)
│   ├── util/random.ts       PRNG déterministe (mulberry32), hashString
│   ├── catalog/             symboles, produits, commerces
│   ├── inventory/           Inventory (chargement protégé, livraison garantie), FallingCargo (marchandise tombée, ramassage)
│   ├── mission/             Mission (types), missions (données), MissionRunner
│   ├── dialogue/lines.ts    phrases françaises
│   └── progression/         DeliveryJournal (localStorage v2, migration v1), MenuSelection, stickers, Garage (sticker de toit + couleur)
│   ├── scenery/             AnimalReactions (klaxon → salut d'un animal, A4)
├── rendering/               Renderer, Sky, WorldView, curvedWorld (monde rond), PieceView (un morceau de route ou de rails), roadMesh,
│                            landmarks (pont, tunnel, trous et bosses), ModelLibrary (modèles glTF des packs), vehicleParts,
│                            VehicleView, TruckView, TrainView, RoofMascot, SignView, signBoard, microLife, CreatureView (animaux et personnages),
│                            buildings, products, CameraController, materials, iconTexture
├── audio/                   AudioManager, DialogueManager, BrowserVoicePlayer
└── ui/                      Screen, screens, Ui, styles.css
tests/
├── unit/                    Vitest : logique, entrées, architecture, fuzz de mission
└── e2e/                     Playwright : manette virtuelle, parcours complet, captures
tools/, scripts/             outil de développement `npm run icons` (rend les icônes PNG depuis les modèles)
assets/                      publicDir de Vite : models/ (packs Kenney CC0), icons/, audio/ui/ (sons du UI Pack), audio/voices/ (à venir)
```

L'arborescence cible du GDD §17.4 est atteinte progressivement. Chaque module naît dans sa phase, jamais vide : `vehicles/train` en phase 6, `difficulty` en phase 7, `settings` en phase 8.

## Flux d'une image

1. `GameLoop` appelle `beginFrame()`. `App` lit les entrées et **conserve les appuis non consommés** (`keepPresses`) : un appui tombé sur une image sans pas de simulation n'est jamais perdu.
2. `update(dt)` est appelé 0 à N fois par image, à pas fixe. Selon l'état :
   - pause : Start ou A reprend ;
   - carte : A démarre la mission ;
   - sinon : `MissionRunner.update(dt, frame)`, qui émet des événements `say`, `effect` et `missionComplete`.
3. `render(frameDt)` : `WorldView.update` (dt nul en pause), puis l'interface, le dialogue et le rendu WebGL.

## Interfaces clés

| Interface | Où | Rôle |
|---|---|---|
| `InputSource` | `input/InputActions.ts` | `poll(): PadState`, implémentée par `GamepadManager` et `KeyboardSource` |
| `PathSampler` | `game/driving/RoadPath.ts` | `length`, `pointAt(s)`, `tangentAt(s)` |
| `stepDrive(state, command, path, config, dt)` | `game/driving/AssistedSteering.ts` | conduite pure, 5 voies virtuelles (`laneOffsets`, `DriveState.lane`), `lateral` borné à `maxLateral` < demi-largeur, vitesse ≥ 0, arrêt assisté `stopAt` |
| `MissionDef` | `game/mission/Mission.ts` | une mission décrite en données (commande par niveau, étagère, panneau, phrases) ; le tracé vient de `ROUTES` |
| `RouteGenerator` | `game/route/RouteGenerator.ts` | `reset(seed)`, `advance(segment, s)` : fait vivre le `RoadNetwork` autour du véhicule |
| `WorldModel` | `rendering/WorldView.ts` | ce que la 3D a le droit de lire |
| `UiContext` | `ui/Screen.ts` | ce que l'interface a le droit de lire |
| `VoicePlayer` | `audio/DialogueManager.ts` | lecture d'une phrase (mp3 enregistré ou voix de secours) |

## Mapping des commandes (`config/input.ts`)

| Action | Manette (standard) | Clavier (secours) |
|---|---|---|
| Valider, charger, accélérer, livrer | A (0) | Espace, Entrée |
| Freiner, retour | B (1) ou bas | Maj, Retour arrière |
| Klaxon | X (2) | H |
| Pause, reprise | Start (9) | Échap, P |
| Diriger, choisir | stick gauche ou croix | flèches |

Toutes les manettes branchées sont fusionnées et pilotent le même camion (annexe A9). Débrancher la dernière manette met le jeu en pause.

## Conventions

- Unités : mètres et secondes ; Y vers le haut ; le sol est le plan XZ ; un cap de 0 regarde vers +Z ; la droite d'un cap +Z est −X.
- Simulation à pas fixe de 1/60 s ; le rendu suit `requestAnimationFrame`.
- Toute ressource GPU ou tout écouteur est libéré par `dispose()`.
- Les tests unitaires portent le nom du module (`RoadPath.test.ts`) ; les tests e2e jouent comme un enfant, avec une manette virtuelle.

## Système de design de l'interface

Une seule grammaire visuelle pour tous les écrans (`src/ui/styles.css`, `src/ui/screens.ts`) :

- **Surfaces** : une carte (`.card`) est un fond crème (`--bg`), des coins arrondis (`--radius`) et une ombre douce (`--shadow`). La sélection est un **liseré bleu** (`--accent`) avec un léger soulèvement. L'aide est la **pulsation dorée** lente (`.pulse`, 2,4 s).
- **Informations** : un badge (`.info`) n'est jamais pressable. Il est translucide, sans ombre ni liseré, et relie ses images par la flèche pleine du pack, en petit. Les flèches pleines (Game Icons) marquent les directions à choisir.
- **Boutons** : une invite de bouton est toujours une **pastille** (`.choice`, créée par `button()`) : le bouton de la manette, sur un disque crème, puis l'image de ce qu'il fait. Une invite seule est une pastille ronde (`.choice.solo`).
- **Place des boutons** : A, l'action principale, à gauche ; B (retour, carnet, carte) à sa droite. Même taille et même opacité pour les deux ; seule l'action principale pulse doucement après quelques secondes d'inactivité (aide).
- **Chargement** : la commande est une colonne (6 marchandises au plus) ; la cargaison au-dessus du véhicule est une grille fixe de 3 par ligne sur 2 lignes. Aucune carte ne change de taille pendant le chargement.
- **Tailles** : uniquement les tailles d'icônes définies (`tiny` 5 vh, `small` 7 vh, normale 10 vh, `button` 11 vh, `big` 16 vh, `huge` 22 vh, `portrait` 26 vh).
- **Couleurs** : uniquement les variables CSS de `:root`, alignées sur `PALETTE`.
- **Icônes** : uniquement celles des packs.
  - Les **objets** sont en 3D, rendus par `npm run icons` : marchandises, personnages, commerces, véhicules.
  - Les **actions** des boutons sont des pictogrammes 2D plats d'un même style (Game Icons), teintés encre (`ink`) : lecture (A : on y va), village (maison), rejouer, garage (clé à molette), pause, manette, et les flèches de direction (carrousel, bifurcations, panneaux 3D).
  - Les **repères** viennent du UI Pack et d'Input Prompts : étoile, boutons A et B, touches.
  - Seuls les points de niveau, les pastilles de couleur, les lettres et les chiffres sont dessinés en code.

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 14.12.2026 | Conduite sur spline avec décalage latéral borné, sans physique | Sortir de la route est impossible par construction (GDD §8.2), et c'est simple et testable. |
| 14.12.2026 | `MeshLambertMaterial` partout | Rendu mat et doux (§4.4), et léger pour le Raspberry Pi. |
| 14.12.2026 | `PCFShadowMap` plutôt que `PCFSoftShadowMap` | Ce dernier est déprécié depuis three r186. |
| 14.12.2026 | `keepPresses` / `withoutPresses` dans `App` | Un appui court ne doit jamais être perdu entre deux pas de simulation. |
| 14.12.2026 | Voix enregistrées listées dans `AUDIO.recordedLines` | Aucune requête vers un fichier absent, donc aucune erreur 404. |
| 14.12.2026 | Voix `speechSynthesis` fr-FR | Elle suffit pendant tout le développement. Les enregistrements sont optionnels et viendront à la toute fin. |
| 14.12.2026 | Effets sonores synthétisés en Web Audio | Pas d'asset inventé ; sons doux et courts. |
| 14.12.2026 | Mauvaise bifurcation, puis boucle de récupération vers la bifurcation | Ni cul-de-sac ni marche arrière (§11.6). |
| 14.12.2026 | Livraison toujours complète, grâce à une réserve de stock | Aucune perte définitive (§10.5). |
| 14.12.2026 | Dépôt placé à côté du départ, pas derrière | Sinon la caméra de suivi se retrouve dans le bâtiment. |
| 14.12.2026 | Le camion de l'écran de chargement sert de bouton « en route » | Un seul élément à comprendre, et l'écran ne déborde pas. |
| 14.12.2026 | Choix de direction modifiable jusqu'à l'embranchement (`junctionStopMargin` = 4 m) | Retour du test manette : une erreur de bouton ne doit pas être définitive. |
| 14.12.2026 | `cruiseBoost` par segment, plus une boucle de récupération courte | Une erreur ramène vite au choix ; c'est la bonne route qui est la plus longue et la plus jouable. |
| 14.12.2026 | 5 voies virtuelles à la place du rappel au centre (`lanes`, `laneSettleRate`, `steerRate` 1,5 m/s) | Retour du test manette : on ne se sentait pas conduire. Une pression change d'une voie, et le camion y reste. |
| 14.12.2026 | Train = même `stepDrive`, profil `VEHICLES.train` (1 voie, `maxLateral` 0) | Aucun second moteur de déplacement (DRY) ; le déraillement est impossible par construction. |
| 14.12.2026 | Fin `destination` avec `passNext` ; un seul dépassement (`maxStationPasses`) | Dépasser la gare n'est jamais un échec (§8.4), et un enfant qui tient A ne tourne pas sans fin. |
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
