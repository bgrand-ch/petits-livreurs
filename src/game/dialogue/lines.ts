import { PRODUCTS, SHOPS, type ShopId } from '../catalog/catalog';
import type { OrderLine } from '../inventory/Inventory';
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

  // Shows on the road: every action is heard and explained (user request)
  crossingWait: 'Un petit train passe. On l’attend !',
  washHello: 'Hop, au lavage ! Voilà la mousse.',
  washClean: 'Tout propre ! Ça brille !',
  newFriend: 'Un nouvel ami dans ton album !',

  // Training (user request: "Entraînement"): one button at a time, the train first, then the van
  trainingWelcome: 'On s’entraîne ! D’abord avec le train.',
  trainingAccelerate: 'Appuie sur A pour aller plus vite !',
  trainingSlowDown: 'Appuie sur B pour ralentir.',
  trainingHorn: 'Appuie sur X pour dire bonjour !',
  trainingVan: 'Maintenant, on prend la camionnette !',
  trainingSteer: 'Pousse à gauche ou à droite pour tourner.',
  trainingFork: 'Choisis un chemin avec les flèches.',
  trainingPickUp: 'Un colis sur la route ! Roule dessus pour le ramasser.',
  trainingGood: 'Bravo !',
  trainingDone: 'Bravo, tu es prêt pour les livraisons !',

  // Mission 001 — Monsieur Lion, le glacier
  lionHello: 'Bonjour petit livreur !',
  findIceCreamSign: 'Où est le glacier ? Cherche le panneau avec la glace.',
  smallDetour: 'On fait un petit tour. Cherche encore le panneau avec la glace !',
  arrivingLion: 'Nous arrivons chez Monsieur Lion !',
  lionThanks: 'Merci beaucoup pour la livraison !',

  // Mission 002 — Madame Girafe, le marché (train)
  giraffeHello: 'Bonjour petit livreur !',
  findAppleSign: 'Où est le marché ? Cherche le panneau avec la pomme.',
  appleDetour: 'On fait un petit tour. Cherche encore le panneau avec la pomme !',
  arrivingGiraffe: 'Nous arrivons à la gare de Madame Girafe !',
  giraffeThanks: 'Merci beaucoup pour les fruits !',

  // Mission 003 — Madame Lapine, la confiserie
  rabbitHello: 'Coucou petit livreur !',
  findLollipopSign: 'Où est la confiserie ? Cherche le panneau avec la sucette.',
  lollipopDetour: 'On fait un petit tour. Cherche encore le panneau avec la sucette !',
  arrivingRabbit: 'Nous arrivons chez Madame Lapine !',
  rabbitThanks: 'Merci beaucoup ! Quelle bonne livraison !',

  // Mission 004 — Monsieur Renard, la boulangerie (train)
  foxHello: 'Bonjour petit livreur !',
  findCroissantSign: 'Où est la boulangerie ? Cherche le panneau avec le croissant.',
  croissantDetour: 'On fait un petit tour. Cherche encore le panneau avec le croissant !',
  arrivingFox: 'Nous arrivons à la gare de Monsieur Renard !',
  foxThanks: 'Merci beaucoup ! Ça sent bon le pain chaud !',

  // Mission 005 — Madame Abeille, le fleuriste (the flower colours are the lesson)
  beeHello: 'Bzz, bonjour petit livreur !',
  findFlowerSign: 'Où est le fleuriste ? Cherche le panneau avec la fleur.',
  flowerDetour: 'On fait un petit tour. Cherche encore le panneau avec la fleur !',
  arrivingBee: 'Nous arrivons chez Madame Abeille !',
  beeThanks: 'Merci beaucoup ! Comme c’est joli !',

  // Mission 006 — Monsieur Panda, le magasin de jouets (small toy vehicles)
  pandaHello: 'Bonjour petit livreur !',
  findTractorSign: 'Où est le magasin de jouets ? Cherche le panneau avec le tracteur.',
  tractorDetour: 'On fait un petit tour. Cherche encore le panneau avec le tracteur !',
  arrivingPanda: 'Nous arrivons chez Monsieur Panda !',
  pandaThanks: 'Merci beaucoup ! On va bien jouer !',

  // Mission 007 — Monsieur Singe, le marchand de fruits (train)
  monkeyHello: 'Bonjour petit livreur !',
  findBananaSign: 'Où est le marchand de fruits ? Cherche le panneau avec la banane.',
  bananaDetour: 'On fait un petit tour. Cherche encore le panneau avec la banane !',
  arrivingMonkey: 'Nous arrivons à la gare de Monsieur Singe !',
  monkeyThanks: 'Merci beaucoup ! Miam, des fruits !',

  // Mission 008 — Madame Chenille, le marchand de légumes (train)
  caterpillarHello: 'Bonjour petit livreur !',
  findCornSign: 'Où est le marchand de légumes ? Cherche le panneau avec le maïs.',
  cornDetour: 'On fait un petit tour. Cherche encore le panneau avec le maïs !',
  arrivingCaterpillar: 'Nous arrivons à la gare de Madame Chenille !',
  caterpillarThanks: 'Merci beaucoup ! Miam, des légumes !',

  // Letters (level 5): the letter, then its sound in the word on the sign (GDD §3.4)
  letterG: 'Cherche la lettre G. G, comme glace !',
  letterP: 'Cherche la lettre P. P, comme pomme !',
  letterS: 'Cherche la lettre S. S, comme sucette !',
  letterC: 'Cherche la lettre C. C, comme croissant !',
  letterF: 'Cherche la lettre F. F, comme fleur !',
  letterT: 'Cherche la lettre T. T, comme tracteur !',
  letterB: 'Cherche la lettre B. B, comme banane !',
  letterM: 'Cherche la lettre M. M, comme maïs !',

  // The intruder says where it belongs (sorting by shop, GDD §12.2)
  forLion: 'Ça, c’est pour Monsieur Lion, au glacier !',
  forGiraffe: 'Ça, c’est pour Madame Girafe, au marché !',
  forRabbit: 'Ça, c’est pour Madame Lapine, à la confiserie !',
  forFox: 'Ça, c’est pour Monsieur Renard, à la boulangerie !',
  forBee: 'Ça, c’est pour Madame Abeille, chez le fleuriste !',
  forPanda: 'Ça, c’est pour Monsieur Panda, au magasin de jouets !',
  forMonkey: 'Ça, c’est pour Monsieur Singe, chez le marchand de fruits !',
  forCaterpillar: 'Ça, c’est pour Madame Chenille, chez le marchand de légumes !',

  // The tour (level 6): two clients, the child chooses who comes first
  tourHello: 'Aujourd’hui, tu as deux livraisons !',
  tourChoose: 'Qui veux-tu livrer en premier ? Choisis un chemin.',
  tourNext: 'Et maintenant, la deuxième livraison !',
} as const;

export type LineId = keyof typeof LINES;

const COUNT_LINES: readonly LineId[] = ['count1', 'count2', 'count3', 'count4', 'count5'];

/** Largest order a mission may ask for: the voice counts every delivered item. */
export const MAX_COUNTED = COUNT_LINES.length;

/** Quantities said in an order ("deux glaces"), up to the largest order. */
const QUANTITY_WORDS = ['', 'un', 'deux', 'trois', 'quatre', 'cinq'] as const;

/**
 * The order sentence after the keeper's greeting (orders are drawn at random each play, so the
 * sentence is put together): "Il me faut deux glaces et un bâtonnet glacé, s’il te plaît."
 */
export function orderSentence(order: readonly OrderLine[]): string {
  return `Il me faut ${goodsList(order)}, s’il te plaît.`;
}

/** "deux glaces et un bâtonnet glacé". */
function goodsList(order: readonly OrderLine[]): string {
  const parts = order.map(({ productId, quantity }) => {
    const product = PRODUCTS[productId];
    return quantity === 1 ? product.one : `${QUANTITY_WORDS[quantity] ?? quantity} ${product.many}`;
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} et ${parts.at(-1)}` : (parts[0] ?? '');
}

/**
 * A tour's order (level 6), after "deux livraisons": each client and its goods, so the child hears
 * which goods go where ("Pour le glacier, deux glaces. Pour la confiserie, un donut.").
 */
export function tourSentence(stops: readonly { readonly shop: ShopId; readonly order: readonly OrderLine[] }[]): string {
  return stops.map(({ shop, order }) => `Pour ${SHOPS[shop].name.charAt(0).toLowerCase()}${SHOPS[shop].name.slice(1)}, ${goodsList(order)}.`).join(' ');
}

/** Counting line for 1..5, or null beyond (embodied counting, appendix A3). */
export const countLine = (n: number): LineId | null => COUNT_LINES[n - 1] ?? null;
