import { expect, type Page } from '@playwright/test';

/** Standard-mapping button indexes (GDD §9.3). */
export const PAD = { A: 0, B: 1, Y: 3, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

export interface Snapshot {
  state: string;
  playState: string;
  missionId: string;
  vehicle: string;
  level: number;
  selectedMission: number;
  selectedLevel: number;
  /** Levels open on the level screen (the ladder, GDD §3). */
  levelOptions: number[];
  knownLetters: string[];
  /** Tour of two clients (level 6): the clients in trip order, the one driven to, how many served. */
  tour: boolean;
  stops: string[];
  stopIndex: number | null;
  servedCount: number;
  /** The landmark show in progress (level crossing, car wash). */
  show: { kind: 'crossing' | 'wash'; time: number } | null;
  orderByStop: Array<Array<{ productId: string; quantity: number }>>;
  colour: number;
  roofSticker: string | null;
  garageTab: 'colour' | 'mascot' | 'friends' | 'letters';
  unlockedColours: number[];
  deliveredInJournal: Record<string, number>;
  wavingAnimals: string[];
  correctSide: 'left' | 'middle' | 'right' | null;
  branchCount: number;
  stationPasses: number;
  starsByMission: Record<string, number>;
  segmentId: string;
  drive: { s: number; lateral: number; speed: number; distance: number };
  loaded: number;
  delivered: number;
  loadingCursor: number;
  /** This play's drawn order and shelf (randomness in the goods). */
  order: Array<{ productId: string; quantity: number }>;
  shelf: string[];
  lastLoad: string | null;
  chosenBranch: string | null;
  detours: number;
  choicesVisible: boolean;
  stars: number;
  gamepads: number;
  /** What the keys on screen belong to (the device used last). */
  device: 'xbox' | 'playstation' | 'nintendo' | 'keyboard';
  maxLateral: number;
  vergeLateral: number;
  roadHalfWidth: number;
  /** The training was done once: the missions are open. */
  trained: boolean;
  trainingStep: number | null;
  trainingAction: string | null;
  trainingPhase: string | null;
}

declare global {
  interface Window {
    __PETITS_LIVREURS__: Snapshot;
    __testPad: { set(index: number, down: boolean): void; plug(connected: boolean): void };
  }
}

/** Replaces the Gamepad API with one controllable virtual gamepad (before the game starts). */
export async function installVirtualGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = {
      id: 'Virtual test gamepad',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons,
      vibrationActuator: null,
    };
    window.__testPad = {
      set(index: number, down: boolean) {
        buttons[index] = { pressed: down, touched: down, value: down ? 1 : 0 };
      },
      plug(connected: boolean) {
        pad.connected = connected;
      },
    };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad.connected ? pad : null] });
  });
}

/**
 * Starts from a journal whose training is done, so the carousel shows the missions. Only when no
 * journal is saved yet: a reload keeps what the test itself saved.
 */
export async function startTrained(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const key = 'petits-livreurs.journal';
    if (localStorage.getItem(key) === null) {
      localStorage.setItem(key, JSON.stringify({ version: 2, stars: {}, delivered: {}, colour: 0, level: 1, roofSticker: null, trained: true }));
    }
  });
}

/**
 * Opens the level ladder up to `upTo` for the van, as if the child had won each level before it
 * twice. Only on a journal without wins yet: the test's own wins are kept on reload.
 */
export async function openLevelsUpTo(page: Page, upTo: number): Promise<void> {
  await page.addInitScript((last) => {
    const key = 'petits-livreurs.journal';
    const journal = JSON.parse(localStorage.getItem(key) ?? '{}');
    if (journal.wins !== undefined) return;
    const wins: Record<string, number> = {};
    for (let level = 3; level < last; level++) wins[`truck:${level}`] = 2;
    localStorage.setItem(key, JSON.stringify({ ...journal, wins }));
  }, upTo);
}

/** On the village map, moves the carousel right until it shows this mission (trains come first, one in two). */
export async function selectMission(page: Page, missionId: string): Promise<void> {
  const card = page.locator('.screen.mission-map').getByTestId('mission-card');
  for (let guard = 0; guard < 9; guard++) {
    if ((await card.getAttribute('data-mission')) === missionId) return;
    const { selectedMission } = await snapshot(page);
    await pressUntil(page, PAD.RIGHT, (n) => window.__PETITS_LIVREURS__.selectedMission === n, selectedMission + 1);
  }
  throw new Error(`Mission ${missionId} never shown`);
}

/** On the level screen, moves the selection to `level` with ← →. */
export async function selectLevel(page: Page, level: number): Promise<void> {
  for (let guard = 0; guard < 8; guard++) {
    const { selectedLevel } = await snapshot(page);
    if (selectedLevel === level) return;
    const step = selectedLevel < level ? 1 : -1;
    await pressUntil(page, step > 0 ? PAD.RIGHT : PAD.LEFT, (n) => window.__PETITS_LIVREURS__.selectedLevel === n, selectedLevel + step);
  }
  throw new Error(`Level ${level} never selected`);
}

export const snapshot = (page: Page): Promise<Snapshot> => page.evaluate(() => window.__PETITS_LIVREURS__);

export async function hold(page: Page, button: number, down: boolean): Promise<void> {
  await page.evaluate(([b, d]) => window.__testPad.set(b, d), [button, down] as const);
}

/** Presses and releases a gamepad button, leaving time for a few frames in between. */
export async function press(page: Page, button: number): Promise<void> {
  await hold(page, button, true);
  await page.waitForTimeout(150);
  await hold(page, button, false);
  await page.waitForTimeout(150);
}

/**
 * Presses a button until the game shows it was taken into account. Tests run on a slow software
 * renderer where one frame can outlast a short press; real hardware polls far more often.
 */
export async function pressUntil<T = number>(page: Page, button: number, done: (arg: T) => boolean, arg?: T): Promise<void> {
  // Generous: the first frames of a new scene compile shaders and can last a second or more.
  for (let attempt = 0; attempt < 10; attempt++) {
    await press(page, button);
    if (await page.evaluate(done as (value: unknown) => boolean, arg as unknown)) return;
  }
  throw new Error(`Button ${button} was never taken into account`);
}

export async function waitForState(page: Page, state: string, timeout = 60_000): Promise<void> {
  await page.waitForFunction((s) => window.__PETITS_LIVREURS__?.state === s, state, { timeout });
}

/** Collects console errors and deprecation warnings: both must stay empty. */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (message.type() === 'error' || /deprecat/i.test(text)) problems.push(`${message.type()}: ${text}`);
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
}

/** The vehicle stays on the road or its verge (truck only), and never reverses. */
export async function expectOnRoad(page: Page): Promise<void> {
  const s = await snapshot(page);
  expect(Math.abs(s.drive.lateral)).toBeLessThanOrEqual(Math.max(s.maxLateral, s.vergeLateral) + 1e-6);
  expect(s.maxLateral).toBeLessThan(s.roadHalfWidth);
  expect(s.drive.speed).toBeGreaterThanOrEqual(0);
}

export async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `tests/e2e/__screenshots__/${name}.png` });
}

/** Gamepad button that chooses a fork side: ← left, ↑ straight on, → right. */
const SIDE_BUTTONS = { left: PAD.LEFT, middle: PAD.UP, right: PAD.RIGHT } as const;

/**
 * Waits for the next fork and takes the road with the destination sign, or a wrong one.
 * The road is generated while driving, so the test asks the game which side is right.
 */
export async function chooseAtFork(page: Page, which: 'right' | 'wrong'): Promise<void> {
  await waitForState(page, 'ROUTE_DECISION', 90_000);
  const { correctSide } = await snapshot(page);
  if (!correctSide) throw new Error('No fork ahead');
  const side = which === 'right' ? correctSide : correctSide === 'left' ? 'right' : 'left';
  await pressUntil(page, SIDE_BUTTONS[side], (wanted) => window.__PETITS_LIVREURS__.chosenBranch === wanted, side);
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.playState !== 'ROUTE_DECISION', null, { timeout: 60_000 });
}

/** Honks every few frames until a friendly animal waves, or gives up quietly. */
export async function honkUntilAnimalWaves(page: Page, attempts = 40): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    await press(page, PAD.A);
    if ((await snapshot(page)).wavingAnimals.length > 0) return true;
  }
  return false;
}

/** Total number of items in this play's drawn order. */
export const orderTotal = (s: Snapshot): number => s.order.reduce((n, line) => n + line.quantity, 0);

/** Moves the loading cursor to `index` with ← →, like a child. */
export async function moveCursor(page: Page, index: number): Promise<void> {
  for (let guard = 0; guard < 12; guard++) {
    const { loadingCursor } = await snapshot(page);
    if (loadingCursor === index) return;
    const button = loadingCursor < index ? PAD.RIGHT : PAD.LEFT;
    const next = loadingCursor + (loadingCursor < index ? 1 : -1);
    await pressUntil(page, button, (n) => window.__PETITS_LIVREURS__.loadingCursor === n, next);
  }
  throw new Error(`Cursor never reached ${index}`);
}

/** Presses A on a product the order does not ask for: it goes gently back. */
export async function loadWrongProduct(page: Page): Promise<void> {
  const s = await snapshot(page);
  await moveCursor(page, s.shelf.findIndex((id) => !s.order.some((line) => line.productId === id)));
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.lastLoad === 'notNeeded');
}

/** Loads this play's drawn order item by item (the order changes each play). */
export async function loadOrder(page: Page): Promise<void> {
  const s = await snapshot(page);
  let loaded = s.loaded;
  for (const line of s.order) {
    await moveCursor(page, s.shelf.indexOf(line.productId));
    for (let i = 0; i < line.quantity; i++) {
      loaded += 1;
      await pressUntil(page, PAD.A, (n) => window.__PETITS_LIVREURS__.loaded >= n, loaded);
    }
  }
}
