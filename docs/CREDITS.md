# Crédits

Tout ce qui a été utilisé dans le projet, avec sa licence. Le jeu affiche une version courte de cette page : accueil, « Crédits » en bas à gauche (bouton Y).

**À chaque ressource ou dépendance ajoutée** : compléter cette page et, si la licence demande une mention, la constante `CREDITS` de `src/ui/screens.ts`.

## Distribué avec le jeu

| Ressource | Auteur | Licence | Ce que la licence demande |
|---|---|---|---|
| Modèles 3D, icônes, sons d'interface | [Kenney](https://www.kenney.nl) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Rien ; crédité par gratitude |
| Moteur 3D [three.js](https://threejs.org) | three.js authors, © 2010-2026 | MIT | Joindre l'avis de copyright et le texte de la licence : `assets/licenses/three.txt` |

Le reste (code, textes, effets sonores et musique synthétisés, quelques pictogrammes) est propre au projet : Benjamin Grand, licence [PolyForm Noncommercial 1.0.0](../LICENSE.md), utilisation commerciale interdite. Aucune police ni aucune voix n'est embarquée : le jeu utilise celles du système et du navigateur.

## Outils de développement (non distribués)

| Outil | Licence |
|---|---|
| Vite, Vitest, types `@types/three` et `@types/node` | MIT |
| TypeScript, Playwright | Apache 2.0 |

## Modèles 3D

Tous les modèles de `assets/models/` viennent de **Kenney** (www.kenney.nl), sous licence **CC0 1.0** (domaine public). Chaque sous-dossier contient le `License.txt` d'origine du pack.

| Dossier | Pack |
|---|---|
| `pets/` | Cube Pets 2.0 |
| `food/` | Food Kit 2.0 |
| `car/` | Car Kit 3.1 |
| `train/` | Train Kit 1.1 (avec Guus Vermeulen et Tony Schaer) |
| `nature/` | Nature Kit 2.1 |
| `suburban/` | City Kit Suburban 2.0 |
| `commercial/` | City Kit Commercial 2.1 |
| `shop/` | Mini Shop 2.1 |
| `roads/` | Road Block Kit 2.0 |
| `forest/` | Mini Forest 1.0 |
| `platformer/` | Platformer Kit 4.1 |
| `hexagon/` | Hexagon Kit 2.0 (petit moulin à vent) |
| `fantasy/` | Fantasy Town Kit 2.0 (étals, charrette, lanterne, fontaine, arbres) |
| `watercraft/` | Watercraft Kit 2.1 (petite barque) |
| `holiday/` | Holiday Kit 2.0 (ambiance d'hiver : sapins enneigés, bonhommes de neige, cadeaux, banc) |
| `toycar/` | Toy Car Kit 1.2 (petites voitures jouets) |
| `survival/` | Survival Kit 2.0 (arbres d'automne, seau, caisse, poteau indicateur) |
| `cityroads/` | City Kit Roads 2.2 (cône de chantier : image de l'entraînement) |

On ne copie que les modèles utilisés par le jeu. La liste de référence est dans `src/config/models.ts`.

Merci Kenney !

## Autres ressources Kenney (CC0)

| Dossier | Pack |
|---|---|
| `assets/icons/keys/`, `assets/icons/input/` | Input Prompts 1.5A (boutons Xbox, PlayStation et Nintendo, touches du clavier, manettes ; redessinées en relief à partir des formes du pack, barre d'espace élargie et sans mot anglais) |
| `assets/audio/ui/`, `assets/icons/ui/` | UI Pack 2.0 (sons et étoile) |
| `assets/icons/actions/` | Game Icons (pictogrammes : lecture, maison, rejouer, musique, pause, flèches), reteintés dans la couleur du jeu |

Les autres icônes de `assets/icons/` sont rendues depuis ces modèles par `npm run icons`.
