# CLAUDE.md — Les Petits Livreurs

Instructions permanentes pour Claude Code. **La référence est [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md)** : ce fichier ne le répète pas, il fixe la manière de travailler.

## Avant toute modification

1. Relire les sections concernées du GDD, puis [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md) et [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).
2. Avancer par étapes courtes et vérifiables (GDD §1.3).
3. Mettre à jour les documents touchés. Aucun document ne doit en contredire un autre (GDD §30).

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
- La manette suffit ; tout se comprend sans savoir lire ; tout marche hors ligne et sans musique.
- Les dialogues ne bloquent jamais ; les récompenses ne créent pas d'addiction.
- La stabilité sur Raspberry Pi et la simplicité priment sur le spectaculaire.

**Test cognitif (GDD §5.7)** : avant d'ajouter un élément visuel, se demander s'il aide l'enfant à comprendre, à agir ou à apprécier l'univers sans le distraire. Si la réponse est non, on ne l'ajoute pas.

Les seuils chiffrés sont au §31 du GDD : icônes ≥ 10 vh, fondus ≥ 400 ms, pulsations ≥ 2 s, ≥ 3 s entre deux phrases, caméra ≤ 45°/s.

## Langue (obligatoire)

- **Code, identifiants, commentaires, messages de commit et noms de tests : en anglais.** Branches et commits suivent [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) : voir le skill [git-commit](.claude/skills/git-commit/SKILL.md).
- **Texte affiché et voix : en français.** Les phrases vivent dans `src/game/dialogue/lines.ts` et les textes d'interface dans `src/ui/screens.ts`.
- Les documents du projet (`*.md`) sont en français.

## Principes de code (obligatoires)

| Principe | Règle concrète | Exemple du projet |
|---|---|---|
| **KISS** | La solution la plus simple qui marche. Pas d'ECS, de framework ni de moteur physique. | Conduite = spline + décalage latéral borné (`AssistedSteering.ts`). |
| **YAGNI** | Un module naît dans la phase qui en a besoin, jamais « au cas où ». | Pas de train, d'`EventBus` ni de `SceneManager` avant la phase 6. |
| **DRY** | Une seule source par réglage, par icône et par texte. | Les constantes sont dans `src/config/`. Les icônes de `src/art/icons.ts` servent à l'interface et aux panneaux 3D. |
| **SoC** | La logique ne connaît pas le rendu ; le rendu lit l'état sans le modifier. | `src/game/` n'importe ni `three` ni le DOM. |
| **SOLID** | Petites interfaces et dépendances injectées dans le point d'assemblage. | `InputSource`, `PathSampler` et `VoicePlayer` sont assemblés dans `App.ts` ; les tests utilisent des doublures. |

## Règles d'architecture

- Seul `src/rendering/` importe `three`.
- Seul `src/ui/` manipule le DOM des écrans.
- `src/game/`, `src/input/` et `src/config/` ne dépendent ni de `three` ni du DOM. `tests/unit/architecture.test.ts` le vérifie.
- **Aucune valeur magique hors de `src/config/`** (GDD §26). Couleurs : `palette.ts`.
- Une mission est une **donnée** (`src/game/mission/missions.ts`), sans code propre à un commerce.
- Tout ce qui crée une ressource (géométrie, texture, écouteur, timer) a sa méthode `dispose()`.

## Dépendances

- Uniquement des bibliothèques et APIs **récentes et maintenues** : dernière version stable, release de moins de 6 mois, vérifiée avec `npm view <pkg>` avant installation.
- Ajouter une dépendance exige une justification. Aujourd'hui : `three`, et en développement `vite`, `typescript`, `vitest` et `@playwright/test`.
- Aucune API dépréciée. Exemple : `PCFSoftShadowMap` est déprécié depuis three r186, on utilise `PCFShadowMap`. Les tests e2e échouent sur tout avertissement « deprecat ».
- Aucun CDN, aucune police externe : le jeu doit fonctionner hors ligne.

## Commandes

```bash
npm run dev        # serveur de développement (http://localhost:5173)
npm run typecheck  # TypeScript strict
npm test           # tests unitaires Vitest (dont le fuzz « mission toujours terminable »)
npm run e2e        # Playwright (Chromium, manette simulée, captures dans tests/e2e/__screenshots__)
npm run build      # typecheck puis build de production dans dist/
```

> **Windows :** lancer Vitest depuis un chemin qui commence par `C:\` en majuscule. Avec `c:\`, Vitest plante avec « Cannot read properties of undefined (reading 'config') ».

Paramètres de développement : `?speed=3` accélère le temps (dev seulement), `?quality=low|standard|high`, et `window.__PETITS_LIVREURS__` donne un instantané de l'état (dev seulement).

## Définition de « terminé » (GDD §28)

Une fonctionnalité est terminée quand toutes ces conditions sont remplies :

- elle fonctionne réellement dans le jeu et a été testée (unitaire et, si elle est visible, e2e avec relecture des captures) ;
- elle ne bloque rien et respecte les règles ;
- elle se joue à la manette ;
- elle ne surcharge pas l'écran et ne crée aucune régression ;
- la documentation est à jour.

Compiler ne suffit pas.
