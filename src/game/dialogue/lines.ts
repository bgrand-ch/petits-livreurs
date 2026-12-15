/**
 * Voice lines (player-facing, French). Short, calm and positive (GDD §10.3, §12.4, §14.3).
 * The id is also the recorded file name: assets/audio/voices/<id>.mp3
 */
export const LINES = {
  // Shared by every mission
  notInOrder: 'Oh, ce n’est pas dans la commande. Regarde bien les images !',
  allLoaded: 'Bravo, tout est chargé !',
  letsGo: 'En route !',
  letsGoTrain: 'Tchou tchou ! En route !',
  rightWay: 'Bravo, tu as trouvé le bon chemin !',
  deliverPrompt: 'Appuie sur A pour livrer la commande.',
  anotherLap: 'On refait un petit tour !',
  cargoFell: 'Oups, quelque chose est tombé ! Passe dessus pour le ramasser.',
  cargoCaught: 'Bravo, tu l’as rattrapé !',
  count1: 'Un !',
  count2: 'Deux !',
  count3: 'Trois !',
  count4: 'Quatre !',
  count5: 'Cinq !',

  // Mission 001 — Monsieur Ours, le glacier
  bearOrder1: 'Bonjour petit livreur ! Il me faut deux glaces, s’il te plaît.',
  bearOrder2: 'Bonjour petit livreur ! Il me faut deux glaces et un bâtonnet glacé, s’il te plaît.',
  bearOrder3: 'Bonjour petit livreur ! Il me faut trois glaces et deux bâtonnets glacés, s’il te plaît.',
  findIceCreamSign: 'Où est le glacier ? Cherche le panneau avec la glace.',
  smallDetour: 'On fait un petit tour. Cherche encore le panneau avec la glace !',
  arrivingBear: 'Nous arrivons chez Monsieur Ours !',
  bearThanks: 'Merci beaucoup pour la livraison !',

  // Mission 002 — Madame Girafe, le marché (train)
  giraffeOrder1: 'Bonjour petit livreur ! Il me faut deux pommes, s’il te plaît.',
  giraffeOrder2: 'Bonjour petit livreur ! Il me faut trois pommes, s’il te plaît.',
  giraffeOrder3: 'Bonjour petit livreur ! Il me faut deux pommes et trois fraises, s’il te plaît.',
  findAppleSign: 'Où est le marché ? Cherche le panneau avec la pomme.',
  appleDetour: 'On fait un petit tour. Cherche encore le panneau avec la pomme !',
  arrivingGiraffe: 'Nous arrivons à la gare de Madame Girafe !',
  giraffeThanks: 'Merci beaucoup pour les fruits !',

  // Mission 003 — Madame Lapine, la confiserie
  rabbitOrder1: 'Coucou petit livreur ! Il me faut deux donuts, s’il te plaît.',
  rabbitOrder2: 'Coucou petit livreur ! Il me faut deux donuts et une sucette, s’il te plaît.',
  rabbitOrder3: 'Coucou petit livreur ! Il me faut trois donuts et deux sucettes, s’il te plaît.',
  findLollipopSign: 'Où est la confiserie ? Cherche le panneau avec la sucette.',
  lollipopDetour: 'On fait un petit tour. Cherche encore le panneau avec la sucette !',
  arrivingRabbit: 'Nous arrivons chez Madame Lapine !',
  rabbitThanks: 'Merci beaucoup ! Quelle bonne livraison !',

  // Mission 004 — Monsieur Renard, la boulangerie (train)
  foxOrder1: 'Bonjour petit livreur ! Il me faut deux croissants, s’il te plaît.',
  foxOrder2: 'Bonjour petit livreur ! Il me faut deux croissants et un pain, s’il te plaît.',
  foxOrder3: 'Bonjour petit livreur ! Il me faut trois croissants et deux pains, s’il te plaît.',
  findCakeSign: 'Où est la boulangerie ? Cherche le panneau avec le gâteau.',
  cakeDetour: 'On fait un petit tour. Cherche encore le panneau avec le gâteau !',
  arrivingFox: 'Nous arrivons à la gare de Monsieur Renard !',
  foxThanks: 'Merci beaucoup ! Ça sent bon le pain chaud !',

  // Mission 005 — Madame Abeille, le fleuriste (the flower colours are the lesson)
  beeOrder1: 'Bzz, bonjour petit livreur ! Il me faut une fleur rouge, s’il te plaît.',
  beeOrder2: 'Bzz, bonjour petit livreur ! Il me faut deux fleurs rouges et une fleur jaune, s’il te plaît.',
  beeOrder3: 'Bzz, bonjour petit livreur ! Il me faut trois fleurs jaunes et deux fleurs violettes, s’il te plaît.',
  findFlowerSign: 'Où est le fleuriste ? Cherche le panneau avec la fleur.',
  flowerDetour: 'On fait un petit tour. Cherche encore le panneau avec la fleur !',
  arrivingBee: 'Nous arrivons chez Madame Abeille !',
  beeThanks: 'Merci beaucoup ! Comme c’est joli !',

  // Mission 006 — Monsieur Panda, le magasin de jouets (small toy vehicles)
  pandaOrder1: 'Bonjour petit livreur ! Il me faut deux petits taxis, s’il te plaît.',
  pandaOrder2: 'Bonjour petit livreur ! Il me faut un camion de pompiers et deux petits taxis, s’il te plaît.',
  pandaOrder3: 'Bonjour petit livreur ! Il me faut deux tracteurs et trois petits taxis, s’il te plaît.',
  findFireTruckSign: 'Où est le magasin de jouets ? Cherche le panneau avec le camion de pompiers.',
  fireTruckDetour: 'On fait un petit tour. Cherche encore le panneau avec le camion de pompiers !',
  arrivingPanda: 'Nous arrivons chez Monsieur Panda !',
  pandaThanks: 'Merci beaucoup ! On va bien jouer !',
} as const;

export type LineId = keyof typeof LINES;

const COUNT_LINES: readonly LineId[] = ['count1', 'count2', 'count3', 'count4', 'count5'];

/** Largest order a mission may ask for: the voice counts every delivered item. */
export const MAX_COUNTED = COUNT_LINES.length;

/** Counting line for 1..5, or null beyond (embodied counting, appendix A3). */
export const countLine = (n: number): LineId | null => COUNT_LINES[n - 1] ?? null;
