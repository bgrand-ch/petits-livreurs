import type { MissionDef } from './Mission';

/**
 * The six missions, one per shop (GDD §7.3). Pure data: the road is generated while driving
 * (see `config/levels.ts` ROUTES and `game/route/RouteGenerator.ts`).
 * The vehicle carries the age: trains for the youngest child, trucks for the older one.
 */

/** Lines every truck mission shares. */
const TRUCK_LINES = { notNeeded: 'notInOrder', orderReady: 'allLoaded', letsGo: 'letsGo', deliverPrompt: 'deliverPrompt' } as const;
/** Lines every train mission shares. */
const TRAIN_LINES = { ...TRUCK_LINES, letsGo: 'letsGoTrain', anotherLap: 'anotherLap' } as const;

/** Mission 001 — "Les glaces de Monsieur Ours" (GDD §16). */
export const MISSION_001: MissionDef = {
  id: 'mission-001',
  shop: 'glacier',
  vehicle: 'truck',
  learningGoal: 'Recognise ice creams, count, match a sign picture with a shop.',
  levels: {
    1: { order: [{ productId: 'iceCream', quantity: 2 }], say: 'bearOrder1' },
    2: { order: [{ productId: 'iceCream', quantity: 2 }, { productId: 'popsicle', quantity: 1 }], say: 'bearOrder2' },
    3: { order: [{ productId: 'iceCream', quantity: 3 }, { productId: 'popsicle', quantity: 2 }], say: 'bearOrder3' },
  },
  shelf: ['cake', 'iceCream', 'popsicle', 'apple'],
  destinationSign: 'iceCream',
  lines: {
    ...TRUCK_LINES,
    navigation: { junctionPrompt: 'findIceCreamSign', detourReminder: 'smallDetour', rightWay: 'rightWay' },
    arriving: 'arrivingBear',
    thanks: 'bearThanks',
  },
};

/** Mission 002 — "Les pommes de Madame Girafe" (GDD §8.4): the train. */
export const MISSION_002: MissionDef = {
  id: 'mission-002',
  shop: 'market',
  vehicle: 'train',
  learningGoal: 'Recognise fruit, count, stop at the right station.',
  levels: {
    1: { order: [{ productId: 'apple', quantity: 2 }], say: 'giraffeOrder1' },
    2: { order: [{ productId: 'apple', quantity: 3 }], say: 'giraffeOrder2' },
    3: { order: [{ productId: 'apple', quantity: 2 }, { productId: 'strawberry', quantity: 3 }], say: 'giraffeOrder3' },
  },
  shelf: ['redFlower', 'apple', 'strawberry', 'iceCream'],
  destinationSign: 'apple',
  lines: {
    ...TRAIN_LINES,
    navigation: { junctionPrompt: 'findAppleSign', detourReminder: 'appleDetour', rightWay: 'rightWay' },
    arriving: 'arrivingGiraffe',
    thanks: 'giraffeThanks',
  },
};

/** Mission 003 — "Les donuts de Madame Lapine". */
export const MISSION_003: MissionDef = {
  id: 'mission-003',
  shop: 'confiserie',
  vehicle: 'truck',
  learningGoal: 'Recognise sweets, follow the same sign at every fork.',
  levels: {
    1: { order: [{ productId: 'donut', quantity: 2 }], say: 'rabbitOrder1' },
    2: { order: [{ productId: 'donut', quantity: 2 }, { productId: 'lollipop', quantity: 1 }], say: 'rabbitOrder2' },
    3: { order: [{ productId: 'donut', quantity: 3 }, { productId: 'lollipop', quantity: 2 }], say: 'rabbitOrder3' },
  },
  shelf: ['redFlower', 'donut', 'lollipop', 'taxi'],
  destinationSign: 'lollipop',
  lines: {
    ...TRUCK_LINES,
    navigation: { junctionPrompt: 'findLollipopSign', detourReminder: 'lollipopDetour', rightWay: 'rightWay' },
    arriving: 'arrivingRabbit',
    thanks: 'rabbitThanks',
  },
};

/** Mission 004 — "Les croissants de Monsieur Renard": the train. */
export const MISSION_004: MissionDef = {
  id: 'mission-004',
  shop: 'bakery',
  vehicle: 'train',
  learningGoal: 'Recognise bread and pastries, count, stop at the right station.',
  levels: {
    1: { order: [{ productId: 'croissant', quantity: 2 }], say: 'foxOrder1' },
    2: { order: [{ productId: 'croissant', quantity: 2 }, { productId: 'bread', quantity: 1 }], say: 'foxOrder2' },
    3: { order: [{ productId: 'croissant', quantity: 3 }, { productId: 'bread', quantity: 2 }], say: 'foxOrder3' },
  },
  shelf: ['apple', 'croissant', 'bread', 'lollipop'],
  destinationSign: 'cake',
  lines: {
    ...TRAIN_LINES,
    navigation: { junctionPrompt: 'findCakeSign', detourReminder: 'cakeDetour', rightWay: 'rightWay' },
    arriving: 'arrivingFox',
    thanks: 'foxThanks',
  },
};

/** Mission 005 — "Les fleurs de Madame Abeille". */
export const MISSION_005: MissionDef = {
  id: 'mission-005',
  shop: 'florist',
  vehicle: 'truck',
  learningGoal: 'Recognise flowers and their colours, choose the right road.',
  levels: {
    1: { order: [{ productId: 'redFlower', quantity: 1 }], say: 'beeOrder1' },
    2: { order: [{ productId: 'redFlower', quantity: 2 }, { productId: 'yellowFlower', quantity: 1 }], say: 'beeOrder2' },
    3: { order: [{ productId: 'yellowFlower', quantity: 3 }, { productId: 'purpleFlower', quantity: 2 }], say: 'beeOrder3' },
  },
  shelf: ['carrot', 'redFlower', 'yellowFlower', 'purpleFlower'],
  destinationSign: 'redFlower',
  lines: {
    ...TRUCK_LINES,
    navigation: { junctionPrompt: 'findFlowerSign', detourReminder: 'flowerDetour', rightWay: 'rightWay' },
    arriving: 'arrivingBee',
    thanks: 'beeThanks',
  },
};

/** Mission 006 — "Les jouets de Monsieur Panda". */
export const MISSION_006: MissionDef = {
  id: 'mission-006',
  shop: 'toyShop',
  vehicle: 'truck',
  learningGoal: 'Recognise toy vehicles, follow the same sign at every fork.',
  levels: {
    1: { order: [{ productId: 'taxi', quantity: 2 }], say: 'pandaOrder1' },
    2: { order: [{ productId: 'fireTruck', quantity: 1 }, { productId: 'taxi', quantity: 2 }], say: 'pandaOrder2' },
    3: { order: [{ productId: 'tractor', quantity: 2 }, { productId: 'taxi', quantity: 3 }], say: 'pandaOrder3' },
  },
  shelf: ['taxi', 'fireTruck', 'tractor', 'policeCar'],
  destinationSign: 'fireTruck',
  lines: {
    ...TRUCK_LINES,
    navigation: { junctionPrompt: 'findFireTruckSign', detourReminder: 'fireTruckDetour', rightWay: 'rightWay' },
    arriving: 'arrivingPanda',
    thanks: 'pandaThanks',
  },
};

/** Order on the menu. A mission's reward colour follows this order: append, never reorder. */
export const MISSIONS: readonly MissionDef[] = [MISSION_001, MISSION_002, MISSION_003, MISSION_004, MISSION_005, MISSION_006];
