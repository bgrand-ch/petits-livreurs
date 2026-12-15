# Les Petits Livreurs

Un jeu de livraison en 3D, doux et éducatif, pour les enfants de 3 à 6 ans. On le joue à la manette, sans savoir lire et sans connexion.
La vision complète est dans [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md). L'état d'avancement est dans [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).

## Prérequis

- Node.js 22.12 ou plus récent (24 LTS recommandé)
- Un navigateur avec WebGL 2 : Chromium ou Chrome récent
- Une manette compatible avec la Gamepad API (Xbox, PlayStation, 8BitDo…)

## Installation et lancement

```bash
npm install
npm run dev
```

Ouvrir ensuite <http://localhost:5173>. Appuyer sur un bouton de la manette pour la réveiller.

## Commandes

| Manette | Action |
|---|---|
| Stick gauche ou croix | diriger, choisir un produit ou une route |
| A | valider, charger, accélérer, livrer |
| B | freiner, revenir |
| X | klaxon |
| Start | pause et reprise |

Le clavier sert de secours pour le développement : flèches, Espace, Maj, H et Échap.

## Tests

```bash
npm run typecheck   # TypeScript
npm test            # tests unitaires (dont 200 parties simulées de 20 minutes)
npx playwright install chromium   # une seule fois
npm run e2e         # parcours complet avec une manette simulée ; captures dans tests/e2e/__screenshots__/
```

Sous Windows, lancer les commandes depuis `C:\…` avec un C majuscule (limite connue de Vitest).

## Sur Raspberry Pi 4 / 5 (sans connexion)

1. Une fois, sur une machine connectée : `npm install`, puis `npm run build`. Copier le dossier du projet sur le Pi.
2. Sur le Pi : `npm run preview -- --port 4173`.
3. Lancer Chromium en mode kiosque :

   ```bash
   chromium-browser --kiosk --autoplay-policy=no-user-gesture-required http://localhost:4173/?quality=low
   ```

   `--autoplay-policy` est nécessaire, car un appui sur la manette ne compte pas comme un geste utilisateur pour le son et le plein écran.
4. Essayer `?quality=standard`. Si l'image reste fluide, garder ce réglage.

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

Les phrases sont écrites dans `src/game/dialogue/lines.ts`. Une voix de synthèse française les lit. Des enregistrements pourront la remplacer à la toute fin du projet (optionnel) : voir [assets/audio/voices/README.md](assets/audio/voices/README.md).

## Modèles, icônes et sons

Les modèles 3D, les boutons de manette et les sons d'interface viennent des packs libres de Kenney (CC0) : voir [assets/models/CREDITS.md](assets/models/CREDITS.md). Les icônes des marchandises, personnages, commerces et véhicules sont rendues depuis les modèles :

```bash
npm run icons      # régénère assets/icons/**/*.png (après un changement dans src/config/icons.ts)
```
