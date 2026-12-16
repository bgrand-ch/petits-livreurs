# CLAUDE.md — Petits Livreurs

Instructions permanentes pour Claude Code. **La référence est [docs/GAME_DESIGN_DOCUMENT.md](docs/GAME_DESIGN_DOCUMENT.md)** : ce fichier ne le répète pas, il fixe la manière de travailler.

## Avant toute modification

1. Relire les sections concernées du GDD, puis [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) et [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md).
2. Avancer par étapes courtes et vérifiables (GDD §1.3).
3. Mettre à jour les documents touchés. **Toute la documentation vit dans `docs/`, en Markdown, avec des schémas Mermaid quand ils aident** ; seuls `README.md`, `LICENSE.md` et `CLAUDE.md` restent à la racine. Toute ressource ou dépendance ajoutée est créditée dans `docs/CREDITS.md`. Aucun document ne doit en contredire un autre (GDD §30).

## Ordre de priorité (GDD §1.2)

1. Confort et sécurité émotionnelle de l'enfant.
2. Simplicité de compréhension.
3. Fluidité et stabilité.
4. Facilité de maintenance.
5. Richesse graphique.

## Les 20 règles absolues (GDD §27)

Elles priment sur tout. Rappel court :

- Jamais de punition, de game over, de chronomètre ou de pression temporelle.
- Une mission peut toujours être terminée. Rien d'indispensable ne se perd. La camionnette n'est jamais détruite ni bloquée, et elle ne recule jamais.
- Le décor reste calme ; les grandes animations de fond sont rares et lentes (micro-animations continues autorisées, voir le GDD §5.3 et §5.8) ; la caméra est stable.
- La manette suffit, le clavier aussi ; tout se comprend sans savoir lire ; tout marche hors ligne et sans musique.
- Les dialogues ne bloquent jamais ; les récompenses ne créent pas d'addiction.
- La stabilité sur un ordinateur standard et la simplicité priment sur le spectaculaire.

**Test cognitif (GDD §5.7)** : avant d'ajouter un élément visuel, se demander s'il aide l'enfant à comprendre, à agir ou à apprécier l'univers sans le distraire. Si la réponse est non, on ne l'ajoute pas.

Les seuils chiffrés sont au §31 du GDD : icônes ≥ 10 vh, fondus ≥ 400 ms, pulsations ≥ 2 s, ≥ 3 s entre deux phrases (sauf les étiquettes de menu, déclenchées par l’enfant), caméra ≤ 45°/s.

## Travailler avec l'utilisateur

- **Changer une apparence : montrer d'abord.** Présenter plusieurs propositions en images, rendues avec le vrai moteur et la caméra du jeu dans une copie hors du projet, puis attendre le choix avant d'implémenter.
- **Une question ou une remarque n'est pas une demande de modification.** Expliquer, proposer, puis attendre l'accord. Une fois le périmètre validé, tout réaliser sans s'arrêter entre les étapes.
- **Tests e2e : toujours demander avant de les lancer**, et seulement à la fin d'une grande tâche. En cours de route : typecheck et tests unitaires.
- **Commit et push : uniquement sur demande.**
- L'utilisateur essaie lui-même chaque étape ; les enfants ne jouent qu'à la version finale. Ne pas proposer de les observer sur une version en cours.
- Dire clairement ce qui a été vu dans le jeu et ce qui ne l'a pas été.

## Choix de conception à respecter

Les détails sont dans le GDD et dans l'architecture (« Système de design de l'interface »).

- **Peu de touches** : les flèches conduisent, A agit (valider, klaxonner, livrer), B revient. Ne pas ajouter de bouton. Les touches montrées et dites suivent l'appareil utilisé.
- **En relief = j'appuie ; plat et sombre = ce qui va se passer.** Textes et images d'action en couleur encre (`uiInk`), espacements `--space-*` uniquement.
- **Répéter un motif est éducatif** : l'enfant apprend en retrouvant la même touche, la même image, le même geste ou la même phrase d'un écran à l'autre. Réutiliser un motif existant plutôt que d'en inventer un, et ne jamais retirer une répétition au nom de la simplicité sans demander. Exemples : le A sur la carte choisie et dans la pastille « A ▶ » ; l'animal et son autocollant gagné en fin de mission.
- **Rien ne traverse la route en hauteur**, sauf le tunnel, assez haut : la caméra entrerait dedans et cacherait le véhicule. Poutres et auvents longent la route.
- **Peu de décorations** : un objet qui n'aide pas à comprendre est en trop.
- **Une seule animation par appui** dans les menus : seule la case qui vient d'être choisie bouge.
- **Assez lent pour un enfant** : il doit pouvoir suivre des yeux ce qui bouge. Toute action a son bruitage et, si utile, une petite phrase.
- **Les packs d'abord** : adapter personnages, produits et décor aux packs Kenney plutôt que de modéliser à la main.
- **L'âge se règle par le véhicule** : le train pour les plus petits, la camionnette pour les 5-6 ans ; les niveaux ajoutent de la complexité.
- **Un jeu de livraison éducatif, simple** : pas de production ni de simulation de ferme.
- **Voix du navigateur uniquement**, aucun fichier de voix. Cible : un ordinateur standard.

## Langue (obligatoire)

- **Code, identifiants, commentaires, messages de commit et noms de tests : en anglais.** Branches et commits suivent [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) : voir le skill [git-commit](.claude/skills/git-commit/SKILL.md).
- **Texte affiché et voix : en français.** Les phrases vivent dans `src/game/dialogue/lines.ts` et les textes d'interface dans `src/ui/screens.ts`.
- Les documents du projet (`*.md`) sont en français.
- En français, le véhicule est **la camionnette**, jamais « le camion » (l'identifiant `truck` reste dans le code).

## Principes de code (obligatoires)

| Principe | Règle concrète | Exemple du projet |
|---|---|---|
| **KISS** | La solution la plus simple qui marche. Pas d'ECS, de framework ni de moteur physique. | Conduite = spline + décalage latéral borné (`AssistedSteering.ts`). |
| **YAGNI** | Un module naît dans la phase qui en a besoin, jamais « au cas où ». | Pas d'`EventBus` ni de `SceneManager` : rien n'en a besoin. |
| **DRY** | Une seule source par réglage, par icône et par texte. | Les constantes sont dans `src/config/`. Les icônes de `src/art/icons.ts` servent à l'interface et aux panneaux 3D. |
| **SoC** | La logique ne connaît pas le rendu ; le rendu lit l'état sans le modifier. | `src/game/` n'importe ni `three` ni le DOM. |
| **SOLID** | Petites interfaces et dépendances injectées dans le point d'assemblage. | `InputSource`, `PathSampler` et `VoicePlayer` sont assemblés dans `App.ts` ; les tests utilisent des doublures. |

## Règles d'architecture

- Seul `src/rendering/` importe `three`.
- Seul `src/ui/` manipule le DOM des écrans.
- `src/game/`, `src/input/` et `src/config/` ne dépendent ni de `three` ni du DOM. `tests/unit/architecture.test.ts` vérifie les imports de `src/game/`, `src/input/` et `src/rendering/` ; pour `src/config/` et l'usage direct du DOM, relire soi-même.
- **Aucune valeur magique hors de `src/config/`** (GDD §26). Couleurs : `palette.ts`.
- Une mission est une **donnée** (`src/game/mission/missions.ts`), sans code propre à un commerce.
- Tout ce qui crée une ressource (géométrie, texture, écouteur, timer) a sa méthode `dispose()`.

## Dépendances

- Uniquement des bibliothèques et APIs **récentes et maintenues** : dernière version stable, release de moins de 6 mois, vérifiée avec `npm view <pkg>` avant installation.
- Ajouter une dépendance exige une justification. Aujourd'hui : `three`, et en développement `vite`, `typescript`, `vitest`, `@playwright/test` et les types `@types/three` et `@types/node`.
- Aucune API dépréciée. Exemple : `PCFSoftShadowMap` est déprécié depuis three r186, on utilise `PCFShadowMap`. Les tests e2e échouent sur tout avertissement « deprecat ».
- **Poids** : choisir le format le plus léger qui garde la qualité utile et ne copier que les ressources utilisées. Le jeu doit rester petit.
- Aucun CDN, aucune police externe : le jeu doit fonctionner hors ligne.

## Commandes

```bash
npm run dev        # serveur de développement (http://localhost:5173)
npm run typecheck  # TypeScript strict
npm test           # tests unitaires Vitest (dont le fuzz « mission toujours terminable »)
npm run e2e        # Playwright (Chromium, manette simulée, captures dans tests/e2e/__screenshots__)
npm run build      # typecheck puis build de production dans dist/
npm run icons      # régénère les icônes PNG depuis les modèles (après un changement dans src/config/icons.ts)
```

> **Windows :** lancer Vitest depuis un chemin qui commence par `C:\` en majuscule. Avec `c:\`, Vitest plante avec « Cannot read properties of undefined (reading 'config') ».

Paramètres de développement : `?speed=3` accélère le temps (dev seulement), `?quality=low|standard|high`, et `window.__PETITS_LIVREURS__` donne un instantané de l'état (dev seulement).

## Définition de « terminé » (GDD §28)

Une fonctionnalité est terminée quand toutes ces conditions sont remplies :

- elle fonctionne réellement dans le jeu et a été testée (unitaire et, si elle est visible, e2e avec relecture des captures) ;
- elle ne bloque rien et respecte les règles ;
- elle se joue à la manette et au clavier, avec les touches de l'appareil utilisé à l'écran ;
- elle ne surcharge pas l'écran et ne crée aucune régression ;
- la documentation est à jour.

Compiler ne suffit pas.
