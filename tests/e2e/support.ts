import { expect, type Page } from '@playwright/test';

/** Standard-mapping button indexes (GDD §9.3). */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

export interface Snapshot {
  state: string;
  playState: string;
  missionId: string;
  vehicle: string;
  level: number;
  selectedMission: number;
  selectedLevel: number;
  colour: number;
  roofSticker: string | null;
  garageRow: 'sticker' | 'colour';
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
  lastLoad: string | null;
  chosenBranch: string | null;
  detours: number;
  choicesVisible: boolean;
  stars: number;
  gamepads: number;
  maxLateral: number;
  vergeLateral: number;
  roadHalfWidth: number;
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
  for (let attempt = 0; attempt < 5; attempt++) {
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
    await press(page, PAD.X);
    if ((await snapshot(page)).wavingAnimals.length > 0) return true;
  }
  return false;
}
