# Voix enregistrées (optionnel, fin du projet)

Chaque phrase de `src/game/dialogue/lines.ts` peut avoir son enregistrement : `assets/audio/voices/<id>.mp3`, où `<id>` est la clé de la phrase.

| Fichier | Phrase |
|---|---|
| `notInOrder.mp3` | Oh, ce n'est pas dans la commande. Regarde bien les images ! |
| `allLoaded.mp3` | Bravo, tout est chargé ! |
| `letsGo.mp3` | En route ! |
| `letsGoTrain.mp3` | Tchou tchou ! En route ! |
| `rightWay.mp3` | Bravo, tu as trouvé le bon chemin ! |
| `deliverPrompt.mp3` | Appuie sur A pour livrer la commande. |
| `anotherLap.mp3` | On refait un petit tour ! |
| `cargoFell.mp3` | Oups, quelque chose est tombé ! Passe dessus pour le ramasser. |
| `cargoCaught.mp3` | Bravo, tu l'as rattrapé ! |
| `count1.mp3` … `count5.mp3` | Un ! … Cinq ! |
| `bearOrder1.mp3` | Bonjour petit livreur ! Il me faut deux glaces, s'il te plaît. |
| `bearOrder2.mp3` | Bonjour petit livreur ! Il me faut deux glaces et un bâtonnet glacé, s'il te plaît. |
| `bearOrder3.mp3` | Bonjour petit livreur ! Il me faut trois glaces et deux bâtonnets glacés, s'il te plaît. |
| `findIceCreamSign.mp3` | Où est le glacier ? Cherche le panneau avec la glace. |
| `smallDetour.mp3` | On fait un petit tour. Cherche encore le panneau avec la glace ! |
| `arrivingBear.mp3` | Nous arrivons chez Monsieur Ours ! |
| `bearThanks.mp3` | Merci beaucoup pour la livraison ! |
| `giraffeOrder1.mp3` | Bonjour petit livreur ! Il me faut deux pommes, s'il te plaît. |
| `giraffeOrder2.mp3` | Bonjour petit livreur ! Il me faut trois pommes, s'il te plaît. |
| `giraffeOrder3.mp3` | Bonjour petit livreur ! Il me faut deux pommes et trois fraises, s'il te plaît. |
| `findAppleSign.mp3` | Où est le marché ? Cherche le panneau avec la pomme. |
| `appleDetour.mp3` | On fait un petit tour. Cherche encore le panneau avec la pomme ! |
| `arrivingGiraffe.mp3` | Nous arrivons à la gare de Madame Girafe ! |
| `giraffeThanks.mp3` | Merci beaucoup pour les fruits ! |
| `rabbitOrder1.mp3` | Coucou petit livreur ! Il me faut deux donuts, s'il te plaît. |
| `rabbitOrder2.mp3` | Coucou petit livreur ! Il me faut deux donuts et une sucette, s'il te plaît. |
| `rabbitOrder3.mp3` | Coucou petit livreur ! Il me faut trois donuts et deux sucettes, s'il te plaît. |
| `findLollipopSign.mp3` | Où est la confiserie ? Cherche le panneau avec la sucette. |
| `lollipopDetour.mp3` | On fait un petit tour. Cherche encore le panneau avec la sucette ! |
| `arrivingRabbit.mp3` | Nous arrivons chez Madame Lapine ! |
| `rabbitThanks.mp3` | Merci beaucoup ! Quelle bonne livraison ! |
| `foxOrder1.mp3` | Bonjour petit livreur ! Il me faut deux croissants, s'il te plaît. |
| `foxOrder2.mp3` | Bonjour petit livreur ! Il me faut deux croissants et un pain, s'il te plaît. |
| `foxOrder3.mp3` | Bonjour petit livreur ! Il me faut trois croissants et deux pains, s'il te plaît. |
| `findCakeSign.mp3` | Où est la boulangerie ? Cherche le panneau avec le gâteau. |
| `cakeDetour.mp3` | On fait un petit tour. Cherche encore le panneau avec le gâteau ! |
| `arrivingFox.mp3` | Nous arrivons à la gare de Monsieur Renard ! |
| `foxThanks.mp3` | Merci beaucoup ! Ça sent bon le pain chaud ! |
| `beeOrder1.mp3` | Bzz, bonjour petit livreur ! Il me faut une fleur rouge, s'il te plaît. |
| `beeOrder2.mp3` | Bzz, bonjour petit livreur ! Il me faut deux fleurs rouges et une fleur jaune, s'il te plaît. |
| `beeOrder3.mp3` | Bzz, bonjour petit livreur ! Il me faut trois fleurs jaunes et deux fleurs violettes, s'il te plaît. |
| `findFlowerSign.mp3` | Où est le fleuriste ? Cherche le panneau avec la fleur. |
| `flowerDetour.mp3` | On fait un petit tour. Cherche encore le panneau avec la fleur ! |
| `arrivingBee.mp3` | Nous arrivons chez Madame Abeille ! |
| `beeThanks.mp3` | Merci beaucoup ! Comme c'est joli ! |
| `pandaOrder1.mp3` | Bonjour petit livreur ! Il me faut deux petits taxis, s'il te plaît. |
| `pandaOrder2.mp3` | Bonjour petit livreur ! Il me faut un camion de pompiers et deux petits taxis, s'il te plaît. |
| `pandaOrder3.mp3` | Bonjour petit livreur ! Il me faut deux tracteurs et trois petits taxis, s'il te plaît. |
| `findFireTruckSign.mp3` | Où est le magasin de jouets ? Cherche le panneau avec le camion de pompiers. |
| `fireTruckDetour.mp3` | On fait un petit tour. Cherche encore le panneau avec le camion de pompiers ! |
| `arrivingPanda.mp3` | Nous arrivons chez Monsieur Panda ! |
| `pandaThanks.mp3` | Merci beaucoup ! On va bien jouer ! |

## Ajouter un enregistrement

1. Enregistrer une voix calme et chaleureuse, au débit lent, avec 0,2 s de silence au début et à la fin. Exporter en mp3 mono, 96 kb/s minimum.
2. Déposer le fichier ici, sous le nom exact de la phrase.
3. Ajouter l'id dans `AUDIO.recordedLines` (`src/config/audio.ts`).

Les phrases qui ne sont pas listées restent lues par la voix de synthèse. Le jeu ne demande jamais un fichier absent.
