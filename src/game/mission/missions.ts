import type { VehicleId } from '../../config/driving';
import type { ProductId } from '../catalog/catalog';
import type { MissionDef } from './Mission';

/**
 * The eight missions, one per shop (GDD §7.3): four by train, four by van. Pure data: the road is generated while driving
 * (see `config/levels.ts` ROUTES and `game/route/RouteGenerator.ts`).
 * The vehicle carries the age: trains for the youngest child, trucks for the older one.
 */

/** Lines every truck mission shares. */
const TRUCK_LINES = { notNeeded: 'notInOrder', orderReady: 'allLoaded', letsGo: 'letsGo', deliverPrompt: 'deliverPrompt' } as const;
/** Lines every train mission shares. */
const TRAIN_LINES = { ...TRUCK_LINES, letsGo: 'letsGoTrain', anotherLap: 'anotherLap' } as const;

/** Mission 001 — "Les glaces de Monsieur Lion" (GDD §16). */
export const MISSION_001: MissionDef = {
  id: 'mission-001',
  shop: 'glacier',
  vehicle: 'truck',
  learningGoal: 'Recognise ice creams, count, match a sign picture with a shop.',
  /** The shop's goods: each play draws its order from them (user request: randomness). */
  goods: ['iceCream', 'popsicle', 'chocolatePopsicle'],
  destinationSign: 'iceCream',
  lines: {
    greeting: 'lionHello',
    ...TRUCK_LINES,
    navigation: { junctionPrompt: 'findIceCreamSign', detourReminder: 'smallDetour', rightWay: 'rightWay', letterPrompt: 'letterG' },
    arriving: 'arrivingLion',
    thanks: 'lionThanks',
    belongsHere: 'forLion',
  },
  tourWith: 'mission-003',
};

/** Mission 002 — "Les pommes de Madame Girafe" (GDD §8.4): the train. */
export const MISSION_002: MissionDef = {
  id: 'mission-002',
  shop: 'market',
  vehicle: 'train',
  learningGoal: 'Recognise fruit and vegetables, count, stop at the right station.',
  /** The shop's goods: each play draws its order from them (user request: randomness). */
  goods: ['apple', 'pear', 'carrot', 'strawberry'],
  destinationSign: 'apple',
  lines: {
    greeting: 'giraffeHello',
    ...TRAIN_LINES,
    navigation: { junctionPrompt: 'findAppleSign', detourReminder: 'appleDetour', rightWay: 'rightWay', letterPrompt: 'letterP' },
    arriving: 'arrivingGiraffe',
    thanks: 'giraffeThanks',
    belongsHere: 'forGiraffe',
  },
};

/** Mission 003 — "Les donuts de Madame Lapine". */
export const MISSION_003: MissionDef = {
  id: 'mission-003',
  shop: 'confiserie',
  vehicle: 'truck',
  learningGoal: 'Recognise sweets, follow the same sign at every fork.',
  /** The shop's goods: each play draws its order from them (user request: randomness). */
  goods: ['donut', 'lollipop', 'chocolate', 'cupcake', 'cookie', 'candyBar'],
  destinationSign: 'lollipop',
  lines: {
    greeting: 'rabbitHello',
    ...TRUCK_LINES,
    navigation: { junctionPrompt: 'findLollipopSign', detourReminder: 'lollipopDetour', rightWay: 'rightWay', letterPrompt: 'letterS' },
    arriving: 'arrivingRabbit',
    thanks: 'rabbitThanks',
    belongsHere: 'forRabbit',
  },
  tourWith: 'mission-001',
};

/** Mission 004 — "Les croissants de Monsieur Renard": the train. */
export const MISSION_004: MissionDef = {
  id: 'mission-004',
  shop: 'bakery',
  vehicle: 'train',
  learningGoal: 'Recognise bread and pastries, count, stop at the right station.',
  /** The shop's goods: each play draws its order from them (user request: randomness). */
  goods: ['croissant', 'bread', 'brioche', 'cake', 'muffin', 'pie'],
  destinationSign: 'croissant',
  lines: {
    greeting: 'foxHello',
    ...TRAIN_LINES,
    navigation: { junctionPrompt: 'findCroissantSign', detourReminder: 'croissantDetour', rightWay: 'rightWay', letterPrompt: 'letterC' },
    arriving: 'arrivingFox',
    thanks: 'foxThanks',
    belongsHere: 'forFox',
  },
};

/** Mission 005 — "Les fleurs de Madame Abeille". */
export const MISSION_005: MissionDef = {
  id: 'mission-005',
  shop: 'florist',
  vehicle: 'truck',
  learningGoal: 'Recognise flowers and their colours, choose the right road.',
  /** The shop's goods: each play draws its order from them (user request: randomness). */
  goods: ['redFlower', 'yellowFlower', 'purpleFlower'],
  destinationSign: 'redFlower',
  lines: {
    greeting: 'beeHello',
    ...TRUCK_LINES,
    navigation: { junctionPrompt: 'findFlowerSign', detourReminder: 'flowerDetour', rightWay: 'rightWay', letterPrompt: 'letterF' },
    arriving: 'arrivingBee',
    thanks: 'beeThanks',
    belongsHere: 'forBee',
  },
  tourWith: 'mission-006',
};

/** Mission 006 — "Les jouets de Monsieur Panda". */
export const MISSION_006: MissionDef = {
  id: 'mission-006',
  shop: 'toyShop',
  vehicle: 'truck',
  learningGoal: 'Recognise toy vehicles, follow the same sign at every fork.',
  /** The shop's goods: each play draws its order from them (user request: randomness). */
  goods: ['taxi', 'fireTruck', 'tractor', 'policeCar', 'racer', 'monsterTruck', 'vintageRacer'],
  destinationSign: 'tractor',
  lines: {
    greeting: 'pandaHello',
    ...TRUCK_LINES,
    navigation: { junctionPrompt: 'findTractorSign', detourReminder: 'tractorDetour', rightWay: 'rightWay', letterPrompt: 'letterT' },
    arriving: 'arrivingPanda',
    thanks: 'pandaThanks',
    belongsHere: 'forPanda',
  },
  tourWith: 'mission-005',
};

/** Mission 007 — "Les bananes de Monsieur Singe": the train. */
export const MISSION_007: MissionDef = {
  id: 'mission-007',
  shop: 'fruitStand',
  vehicle: 'train',
  learningGoal: 'Recognise fruit, count, stop at the right station.',
  /** The shop's goods: each play draws its order from them (user request: randomness). */
  goods: ['banana', 'orange', 'pineapple', 'grapes', 'cherries'],
  destinationSign: 'banana',
  lines: {
    greeting: 'monkeyHello',
    ...TRAIN_LINES,
    navigation: { junctionPrompt: 'findBananaSign', detourReminder: 'bananaDetour', rightWay: 'rightWay', letterPrompt: 'letterB' },
    arriving: 'arrivingMonkey',
    thanks: 'monkeyThanks',
    belongsHere: 'forMonkey',
  },
};

/** Mission 008 — "Les légumes de Madame Chenille": the train. */
export const MISSION_008: MissionDef = {
  id: 'mission-008',
  shop: 'greengrocer',
  vehicle: 'train',
  learningGoal: 'Recognise vegetables, count, stop at the right station.',
  /** The shop's goods: each play draws its order from them (user request: randomness). */
  goods: ['corn', 'tomato', 'broccoli', 'pumpkin', 'mushroom'],
  destinationSign: 'corn',
  lines: {
    greeting: 'caterpillarHello',
    ...TRAIN_LINES,
    navigation: { junctionPrompt: 'findCornSign', detourReminder: 'cornDetour', rightWay: 'rightWay', letterPrompt: 'letterM' },
    arriving: 'arrivingCaterpillar',
    thanks: 'caterpillarThanks',
    belongsHere: 'forCaterpillar',
  },
};

/**
 * Order on the menu (user request): one in two by train, starting with the train, for the
 * youngest first. Reward colours follow the mission ids (`rewardOrder`), never this order.
 */
export const MISSIONS: readonly MissionDef[] = [MISSION_002, MISSION_001, MISSION_004, MISSION_003, MISSION_007, MISSION_005, MISSION_008, MISSION_006];

/** Mission ids in reward order (by id: a new mission is appended, earlier colours never move). */
export const rewardOrder = (missions: readonly MissionDef[]): string[] => missions.map((mission) => mission.id).sort();

/** The mission whose shop sells `productId`, if any (the intruder says where it belongs). */
export function missionSelling(productId: ProductId, missions: readonly MissionDef[] = MISSIONS): MissionDef | null {
  return missions.find((mission) => mission.goods.includes(productId)) ?? null;
}

/** The second client of a tour (level 6), if the mission has one. */
export function tourPartner(mission: MissionDef, missions: readonly MissionDef[] = MISSIONS): MissionDef | null {
  return missions.find((candidate) => candidate.id === mission.tourWith) ?? null;
}

/**
 * The training (user request: "Entraînement", it replaces the free ride): an endless road with
 * no order and no destination, first with the train, then with the van. The steps are in
 * `training/training.ts`; the shop data is never shown.
 */
const TRAINING_BASE = {
  learningGoal: 'Discover the buttons one at a time: speed, slow down, horn, steer, forks, picking up.',
  goods: ['iceCream'],
  destinationSign: 'iceCream',
  free: true,
} as const;

export const TRAINING_MISSIONS: Readonly<Record<VehicleId, MissionDef>> = {
  train: {
    ...TRAINING_BASE,
    id: 'training-train',
    shop: 'glacier',
    vehicle: 'train',
    lines: {
      greeting: 'lionHello',
      ...TRAIN_LINES,
      navigation: { junctionPrompt: 'findIceCreamSign', detourReminder: 'smallDetour', rightWay: 'rightWay', letterPrompt: 'letterG' },
      arriving: 'arrivingLion',
      thanks: 'lionThanks',
      belongsHere: 'forLion',
    },
  },
  truck: {
    ...TRAINING_BASE,
    id: 'training-van',
    shop: 'glacier',
    vehicle: 'truck',
    lines: {
      greeting: 'lionHello',
      ...TRUCK_LINES,
      navigation: { junctionPrompt: 'findIceCreamSign', detourReminder: 'smallDetour', rightWay: 'rightWay', letterPrompt: 'letterG' },
      arriving: 'arrivingLion',
      thanks: 'lionThanks',
      belongsHere: 'forLion',
    },
  },
};
