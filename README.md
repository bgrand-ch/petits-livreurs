# Petits Livreurs

Un jeu de livraison en 3D, doux et éducatif, pour les enfants de 3 à 6 ans. On le joue à la manette ou au clavier, sans savoir lire et sans connexion.
La vision complète est dans [docs/GAME_DESIGN_DOCUMENT.md](docs/GAME_DESIGN_DOCUMENT.md). L'architecture est dans [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md). L'état d'avancement est dans [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md).

## Prérequis

- Node.js 22.12 ou plus récent (24 LTS recommandé)
- Un navigateur récent avec WebGL 2 : Chrome, Edge ou Firefox
- Facultatif : une manette compatible avec la Gamepad API (Xbox, PlayStation, Nintendo, 8BitDo…)

## Installation et lancement

```bash
npm install
npm run dev
```

Ouvrir ensuite <http://localhost:5173>. Avec une manette, appuyer sur un bouton pour la réveiller.

## Commandes

| Manette | Action |
|---|---|
| Stick gauche ou croix | diriger, accélérer (haut), freiner (bas), choisir |
| A | valider, charger, klaxonner, livrer |
| B | revenir |
| Y | crédits (accueil), musique (pause) |
| Start | pause et reprise |

Le clavier permet aussi de tout faire : flèches (conduire, choisir), Espace (A), Retour arrière (B), C (crédits, musique) et P (pause). Les touches affichées s'adaptent à l'appareil utilisé : manette Xbox, PlayStation, Nintendo ou clavier.

## Tests

```bash
npm run typecheck   # TypeScript
npm test            # tests unitaires (dont plus de 1 400 parties simulées, toujours terminées)
npx playwright install chromium   # une seule fois
npm run e2e         # parcours complet avec une manette simulée ; captures dans tests/e2e/__screenshots__/
```

Sous Windows, lancer les commandes depuis `C:\…` avec un C majuscule (limite connue de Vitest).

## Jouer en plein écran, sans connexion

Le jeu vise un ordinateur standard.

1. Une fois, avec une connexion : `npm install`, puis `npm run build`.
2. Ensuite, hors ligne : `npm run preview -- --port 4173`.
3. Ouvrir le jeu en mode kiosque, par exemple avec Chrome ou Edge :

   ```bash
   chrome --kiosk --autoplay-policy=no-user-gesture-required http://localhost:4173/
   ```

   `--autoplay-policy` est nécessaire, car un appui sur la manette ne compte pas comme un geste utilisateur pour le son et le plein écran.
4. Si l'image n'est pas fluide, ajouter `?quality=low` à l'adresse.

## Mise en ligne

Chaque mise à jour de `main` construit le jeu et le publie sur GitHub Pages ([deploy.yml](.github/workflows/deploy.yml)). L'action ne lance aucun test : les lancer avant, sur son ordinateur. Elle peut aussi être relancée à la main depuis l'onglet **Actions**.

Une seule fois, dans le dépôt GitHub : **Settings → Pages → Source : GitHub Actions**.

## Mise à jour des dépendances

Chaque mois :

```bash
npm outdated
npm audit
npm update
npm run typecheck && npm test && npm run e2e
```

Ne garder que des versions maintenues. Vérifier les notes de version de Three.js : aucune API dépréciée n'est tolérée.

## Voix

Les phrases sont écrites dans `src/game/dialogue/lines.ts`. La synthèse vocale du navigateur les lit, avec la voix française la plus naturelle de l'ordinateur. Il n'y a aucun fichier de voix. Sous Windows, **Edge** propose souvent les voix les plus naturelles, avec une connexion Internet ; hors ligne, le jeu prend une voix installée.

## Modèles, icônes et sons

Les modèles 3D, les boutons de manette et les sons d'interface viennent des packs libres de Kenney (CC0) : voir [docs/CREDITS.md](docs/CREDITS.md). Les icônes des marchandises, personnages, commerces et véhicules sont rendues depuis les modèles :

```bash
npm run icons      # régénère assets/icons/**/*.png (après un changement dans src/config/icons.ts)
```

Les bruits (animaux, klaxon, eau…) sont fabriqués par le jeu, sans fichier. Pour les écouter un par un : `npm run dev`, puis <http://localhost:5173/tools/sounds.html>.

## Licence

**Petits Livreurs est gratuit, pour les enfants, et le reste.** Le code et les contenus propres au projet sont sous licence [PolyForm Noncommercial 1.0.0](LICENSE.md) :

- **Permis** : jouer, copier, partager et modifier, sans but commercial (familles, écoles, associations…), en joignant la licence et sa ligne `Required Notice`.
- **Interdit** : toute utilisation commerciale, du jeu entier ou d'une partie.

Ce résumé n'a pas de valeur juridique : seul [LICENSE.md](LICENSE.md) fait foi. Les ressources de tiers (Kenney, three.js) gardent leur propre licence : voir [docs/CREDITS.md](docs/CREDITS.md).
