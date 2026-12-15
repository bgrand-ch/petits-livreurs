import { expect, test } from '@playwright/test';
import { chooseAtFork, expectOnRoad, hold, honkUntilAnimalWaves, installVirtualGamepad, PAD, press, pressUntil, shot, snapshot, waitForState, watchConsole } from './support';

test.beforeEach(async ({ page }) => {
  await installVirtualGamepad(page);
});

test('boots on the mission map with a WebGL scene and a clean console', async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto('/');
  await waitForState(page, 'MISSION_MAP');
  await expect(page.locator('canvas.game-canvas')).toBeVisible();
  // One character at a time (carousel), and a dot per mission plus the journal.
  const map = page.locator('.screen.mission-map');
  await expect(map.getByTestId('mission-card')).toHaveCount(1);
  // One character at a time (carousel), and a dot per mission: the journal opens with B.
  await expect(map.locator('.carousel-dots .dot')).toHaveCount(6);
  await page.waitForTimeout(1500);
  await shot(page, '01-mission-map');
  expect((await snapshot(page)).gamepads).toBe(1);
  expect(problems).toEqual([]);
});

test('Mission 001 is fully playable with a gamepad, mistakes included', async ({ page }) => {
  test.setTimeout(240_000);
  const problems = watchConsole(page);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');

  // Map â†’ level choice (level 1 by default) â†’ order. (`pressUntil`: the test renderer is slow, see support.ts.)
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  await expect(page.getByTestId('level-card')).toHaveCount(3);
  await page.waitForTimeout(600);
  await shot(page, '17-level-choice');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  expect((await snapshot(page)).level).toBe(1);
  await page.waitForTimeout(600);
  await shot(page, '02-order');

  // Order â†’ loading. First a wrong product (cake): it goes back, nothing is loaded.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.lastLoad === 'notNeeded');
  expect((await snapshot(page)).loaded).toBe(0);
  await page.waitForTimeout(300);
  await shot(page, '03-loading-wrong-product');

  // Two ice creams.
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.loadingCursor === 1);
  for (let i = 1; i <= 2; i++) await pressUntil(page, PAD.A, (n) => window.__PETITS_LIVREURS__.loaded === n, i);
  const loaded = await snapshot(page);
  expect(loaded.loaded).toBe(2);
  await page.waitForTimeout(600);
  await shot(page, '04-loading-complete');

  // Let's go.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'DRIVING');
  await page.waitForTimeout(1500);
  await shot(page, '05-driving');
  await expectOnRoad(page);

  // Fork: the truck stops and waits without any time limit.
  await waitForState(page, 'ROUTE_DECISION');
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.drive.speed === 0, null, { timeout: 60_000 });
  expect((await snapshot(page)).branchCount).toBe(2);
  await shot(page, '06-junction');

  // Wrong way â†’ a short detour with a friendly animal (honk!) â†’ a new fork with the same sign.
  await chooseAtFork(page, 'wrong');
  expect((await snapshot(page)).detours).toBe(1);
  await page.waitForTimeout(1000);
  await shot(page, '07-detour');
  await expectOnRoad(page);
  expect(await honkUntilAnimalWaves(page)).toBe(true);
  await page.waitForTimeout(300);
  await shot(page, '23-animal-waves');

  // Right way, accelerating with A.
  await chooseAtFork(page, 'right');
  await hold(page, PAD.A, true);
  await waitForState(page, 'ARRIVAL');
  await hold(page, PAD.A, false);
  await waitForState(page, 'DELIVERY');
  await page.waitForTimeout(800);
  await shot(page, '08-arrival');

  // Deliver.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.delivered > 0);
  await waitForState(page, 'MISSION_COMPLETE');
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.choicesVisible, null, { timeout: 30_000 });
  await page.waitForTimeout(600);
  await shot(page, '09-complete');
  const done = await snapshot(page);
  expect(done.delivered).toBe(2);
  expect(done.stars).toBe(1);

  // Back to the map; the star survives a browser restart.
  await pressUntil(page, PAD.B, () => window.__PETITS_LIVREURS__.state === 'MISSION_MAP');
  await page.reload();
  await waitForState(page, 'MISSION_MAP');
  expect((await snapshot(page)).stars).toBe(1);
  expect(problems).toEqual([]);
});

test('keyboard fallback drives safely, and pause freezes then restores the exact state', async ({ page }) => {
  // Human-like key taps: held for a few frames, with a gap before the next one.
  const tap = async (key: string): Promise<void> => {
    await page.keyboard.press(key, { delay: 80 });
    await page.waitForTimeout(120);
  };
  // Repeats a tap until the game shows it: on the slow test renderer a tap can fall between frames.
  const tapUntil = async (key: string, done: () => boolean): Promise<void> => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await tap(key);
      if (await page.evaluate(done)) return;
    }
    throw new Error(`Key ${key} was never taken into account`);
  };
  await page.goto('/');
  await waitForState(page, 'MISSION_MAP');
  await tapUntil('Enter', () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  await tapUntil('Enter', () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  await tapUntil('Enter', () => window.__PETITS_LIVREURS__.state === 'LOADING');
  await tapUntil('ArrowRight', () => window.__PETITS_LIVREURS__.loadingCursor === 1);
  await tapUntil('Enter', () => window.__PETITS_LIVREURS__.loaded === 1);
  await tapUntil('Enter', () => window.__PETITS_LIVREURS__.loaded === 2);
  await tapUntil('Enter', () => window.__PETITS_LIVREURS__.state === 'DRIVING');
  await waitForState(page, 'DRIVING');

  // Steering held hard to one side: the truck never leaves the road.
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(2500);
  await expectOnRoad(page);
  await page.keyboard.up('ArrowLeft');

  await tap('Escape');
  await waitForState(page, 'PAUSED');
  const frozen = await snapshot(page);
  await page.waitForTimeout(1000);
  const later = await snapshot(page);
  expect(later.drive.s).toBe(frozen.drive.s);
  await shot(page, '10-pause');

  await tap('Escape');
  await waitForState(page, frozen.playState);
});

test('unplugging the gamepad pauses the game, plugging it back lets the child resume', async ({ page }) => {
  await page.goto('/');
  await waitForState(page, 'MISSION_MAP');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');

  await page.evaluate(() => window.__testPad.plug(false));
  await waitForState(page, 'PAUSED');
  expect((await snapshot(page)).gamepads).toBe(0);
  await expect(page.getByTestId('gamepad-hint')).toBeVisible();

  await page.evaluate(() => window.__testPad.plug(true));
  await pressUntil(page, PAD.START, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
});

test('Mission 002: the train passes its station once, comes back, and delivers the apples', async ({ page }) => {
  test.setTimeout(240_000);
  const problems = watchConsole(page);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');

  // Choose the train mission on the village map.
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.selectedMission === 1);
  await expect(page.locator('.screen.mission-map').getByTestId('mission-card')).toHaveAttribute('data-mission', 'mission-002');
  await page.waitForTimeout(600);
  await shot(page, '11-map-train-selected');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  // Level 2: three apples.
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.selectedLevel === 2);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  const order = await snapshot(page);
  expect(order.missionId).toBe('mission-002');
  expect(order.vehicle).toBe('train');

  // Load three apples into the wagons.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  // The software renderer used in tests runs at ~10 fps: wait until each press is seen.
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.loadingCursor === 1);
  for (let i = 1; i <= 3; i++) await pressUntil(page, PAD.A, (n) => window.__PETITS_LIVREURS__.loaded === n, i);
  expect((await snapshot(page)).loaded).toBe(3);
  await page.waitForTimeout(600);
  await shot(page, '12-train-loading');

  // Tchou tchou!
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'DRIVING');
  await press(page, PAD.X); // Whistle.
  await page.waitForTimeout(2500);
  await shot(page, '13-train-driving');
  await expectOnRoad(page);

  // Holding A through the station: one extra lap, then the assisted stop.
  await hold(page, PAD.A, true);
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.stationPasses === 1, null, { timeout: 90_000 });
  await hold(page, PAD.A, false);
  await waitForState(page, 'DELIVERY', 90_000);
  await page.waitForTimeout(800);
  await shot(page, '14-station');

  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state !== 'DELIVERY' || window.__PETITS_LIVREURS__.delivered > 0);
  await waitForState(page, 'MISSION_COMPLETE');
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.choicesVisible, null, { timeout: 30_000 });
  await page.waitForTimeout(600);
  await shot(page, '15-train-complete');
  const done = await snapshot(page);
  expect(done.delivered).toBe(3);
  expect(done.starsByMission['mission-001']).toBe(0);
  expect(done.starsByMission['mission-002']).toBe(1);

  // The star is kept after a browser restart.
  await pressUntil(page, PAD.B, () => window.__PETITS_LIVREURS__.state === 'MISSION_MAP');
  await page.reload();
  await waitForState(page, 'MISSION_MAP');
  expect((await snapshot(page)).starsByMission['mission-002']).toBe(1);
  expect(problems).toEqual([]);
});

test('Mission 003 at level 3: letters, digits, two three-way forks, then a sticker and a new colour for the journal', async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchConsole(page);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');
  await page.waitForTimeout(1000);
  await shot(page, '16-map-carousel');

  // Sweet shop, level 3.
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.selectedMission === 1);
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.selectedMission === 2);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.selectedLevel === 2);
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.selectedLevel === 3);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  const order = await snapshot(page);
  expect(order.missionId).toBe('mission-003');
  expect(order.level).toBe(3);
  await expect(page.getByTestId('order-digit')).toHaveCount(2);
  await page.waitForTimeout(600);
  await shot(page, '18-order-digits');

  // Three sweets, then two lollipops (the cursor jumps to "go" once the order is complete).
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.loadingCursor === 1);
  for (let i = 1; i <= 3; i++) await pressUntil(page, PAD.A, (n) => window.__PETITS_LIVREURS__.loaded === n, i);
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.loadingCursor === 2);
  for (let i = 4; i <= 5; i++) await pressUntil(page, PAD.A, (n) => window.__PETITS_LIVREURS__.loaded === n, i);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'DRIVING');

  // First fork, three roads with letter signs: a wrong turn, a short detour, then the right way.
  await waitForState(page, 'ROUTE_DECISION');
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.drive.speed === 0, null, { timeout: 60_000 });
  expect((await snapshot(page)).branchCount).toBe(3);
  await shot(page, '19-letter-signs');
  await chooseAtFork(page, 'wrong');
  expect((await snapshot(page)).detours).toBe(1);
  await chooseAtFork(page, 'right');

  // Second fork: the same sign again.
  await chooseAtFork(page, 'right');
  await hold(page, PAD.A, true);
  await waitForState(page, 'ARRIVAL', 90_000);
  await hold(page, PAD.A, false);
  await waitForState(page, 'DELIVERY');

  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state !== 'DELIVERY' || window.__PETITS_LIVREURS__.delivered > 0);
  await waitForState(page, 'MISSION_COMPLETE');
  await expect(page.getByTestId('new-rewards')).toBeVisible();
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.choicesVisible, null, { timeout: 30_000 });
  await page.waitForTimeout(600);
  await shot(page, '20-complete-rewards');
  const done = await snapshot(page);
  expect(done.delivered).toBe(5);
  expect(done.unlockedColours).toEqual([0, 3]);
  expect(done.deliveredInJournal).toEqual({ donut: 3, lollipop: 2 });

  // The journal: the rabbit sticker and the new colour to pick.
  await pressUntil(page, PAD.B, () => window.__PETITS_LIVREURS__.state === 'MISSION_MAP');
  // B on the menu opens the journal (the carousel only holds missions).
  await pressUntil(page, PAD.B, () => window.__PETITS_LIVREURS__.state === 'JOURNAL');
  // Hidden screens keep their last markup: look inside the journal only.
  const journal = page.locator('.screen.journal');
  await expect(journal.getByTestId('sticker')).toHaveCount(1);
  await expect(journal.getByTestId('sticker-slot')).toHaveCount(5);
  // Top row: the rabbit sticker goes on the truck roof. Next row down: the new colour.
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.roofSticker === 'keeper-mission-003');
  await pressUntil(page, PAD.DOWN, () => window.__PETITS_LIVREURS__.garageRow === 'colour');
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.colour === 3);
  await page.waitForTimeout(600);
  await shot(page, '21-journal');

  // Back on the map, the truck wears its new colour and its sticker, even after a browser restart.
  await pressUntil(page, PAD.B, () => window.__PETITS_LIVREURS__.state === 'MISSION_MAP');
  await page.reload();
  await waitForState(page, 'MISSION_MAP');
  const decorated = await snapshot(page);
  expect(decorated.colour).toBe(3);
  expect(decorated.roofSticker).toBe('keeper-mission-003');
  // Close up behind the truck at the depot: the sticker on the cab roof.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  await pressUntil(page, PAD.LEFT, () => window.__PETITS_LIVREURS__.selectedLevel === 2);
  await pressUntil(page, PAD.LEFT, () => window.__PETITS_LIVREURS__.selectedLevel === 1);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.loadingCursor === 1);
  for (let i = 1; i <= 2; i++) await pressUntil(page, PAD.A, (n) => window.__PETITS_LIVREURS__.loaded === n, i);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'DRIVING');
  await page.waitForTimeout(1500);
  await shot(page, '24-roof-sticker');
  await page.waitForTimeout(1000);
  await shot(page, '22-recoloured-truck');
  expect(problems).toEqual([]);
});
