import { expect, test } from '@playwright/test';
import { chooseAtFork, expectOnRoad, hold, honkUntilAnimalWaves, installVirtualGamepad, loadOrder, loadWrongProduct, openLevelsUpTo, orderTotal, PAD, press, pressUntil, selectLevel, selectMission, shot, snapshot, startTrained, waitForState, watchConsole } from './support';

test.beforeEach(async ({ page }) => {
  await installVirtualGamepad(page);
  // These tests play the missions: the training (its own spec) is already done.
  await startTrained(page);
});

test('boots on the mission map with a WebGL scene and a clean console', async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto('/');
  await waitForState(page, 'MISSION_MAP');
  await expect(page.locator('canvas.game-canvas')).toBeVisible();
  const map = page.locator('.screen.mission-map');
  await expect(map.getByTestId('mission-card')).toHaveCount(1);
  // One character at a time (carousel), a dot per mission plus the training; the journal opens with B.
  await expect(map.locator('.carousel-dots .dot')).toHaveCount(9);
  await page.waitForTimeout(1500);
  await shot(page, '01-mission-map');
  expect((await snapshot(page)).gamepads).toBe(1);
  expect(problems).toEqual([]);
});

test('the credits open and close from the map, and never trap the child', async ({ page }) => {
  await page.goto('/');
  await waitForState(page, 'MISSION_MAP');
  const credits = page.getByTestId('credits');
  await expect(credits).toHaveCount(0);
  await pressUntil(page, PAD.Y, () => document.querySelector('[data-testid="credits"]') !== null);
  await expect(credits).toContainText('three.js');
  await expect(credits.locator('.close-key')).toBeVisible();
  await page.waitForTimeout(600);
  await shot(page, '50-credits');
  await pressUntil(page, PAD.A, () => document.querySelector('[data-testid="credits"]') === null); // closes the credits, without starting the mission behind
  await expect(credits).toHaveCount(0);
  expect((await snapshot(page)).state).toBe('MISSION_MAP');
});

test('Mission 001 is fully playable with a gamepad, mistakes included', async ({ page }) => {
  test.setTimeout(240_000);
  const problems = watchConsole(page);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');

  // Map (the ice-cream van comes after the first train) → level choice (level 1 by default) → order.
  // (`pressUntil`: the test renderer is slow, see support.ts.)
  await selectMission(page, 'mission-001');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  await expect(page.getByTestId('level-card')).toHaveCount(3);
  await page.waitForTimeout(600);
  await shot(page, '17-level-choice');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  expect((await snapshot(page)).level).toBe(1);
  await page.waitForTimeout(600);
  await shot(page, '02-order');

  // Order → loading. First a product not in the order: it goes back, nothing is loaded.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  await loadWrongProduct(page);
  expect((await snapshot(page)).loaded).toBe(0);
  await page.waitForTimeout(300);
  await shot(page, '03-loading-wrong-product');

  // The order drawn for this play (it changes each play).
  await loadOrder(page);
  const loaded = await snapshot(page);
  expect(loaded.loaded).toBe(orderTotal(loaded));
  await page.waitForTimeout(600);
  await shot(page, '04-loading-complete');

  // Fully loaded: a few confetti, then the truck leaves on its own; the camera first shows it from its side.
  await waitForState(page, 'DRIVING', 30_000);
  await page.waitForTimeout(900);
  await shot(page, '05a-departure-view');
  await page.waitForTimeout(4500);
  await shot(page, '05-driving');
  await expectOnRoad(page);

  // Fork: the truck stops and waits without any time limit.
  await waitForState(page, 'ROUTE_DECISION');
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.drive.speed === 0, null, { timeout: 60_000 });
  expect((await snapshot(page)).branchCount).toBe(2);
  await shot(page, '06-junction');

  // Wrong way → a short detour with a friendly animal (honk!) → a new fork with the same sign.
  await chooseAtFork(page, 'wrong');
  expect((await snapshot(page)).detours).toBe(1);
  await page.waitForTimeout(1000);
  await shot(page, '07-detour');
  await expectOnRoad(page);
  expect(await honkUntilAnimalWaves(page)).toBe(true);
  await page.waitForTimeout(300);
  await shot(page, '23-animal-waves');

  // Right way, accelerating with ↑.
  await chooseAtFork(page, 'right');
  await hold(page, PAD.UP, true);
  await waitForState(page, 'ARRIVAL');
  await hold(page, PAD.UP, false);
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
  // The whole drawn order arrives (anything fallen off is covered by the reserve).
  expect(done.delivered).toBe(orderTotal(loaded));
  expect(done.stars).toBe(1);

  // Back to the map; the star survives a browser restart.
  await pressUntil(page, PAD.B, () => window.__PETITS_LIVREURS__.state === 'MISSION_MAP');
  await page.reload();
  await waitForState(page, 'MISSION_MAP');
  expect((await snapshot(page)).starsByMission['mission-001']).toBe(1);
  expect(problems).toEqual([]);
});

test('the keyboard plays a mission with its own keys shown, and pause freezes then restores the exact state', async ({ page }) => {
  // Human-like key taps: held for a few frames, with a gap before the next one.
  const tap = async (key: string): Promise<void> => {
    await page.keyboard.press(key, { delay: 80 });
    await page.waitForTimeout(120);
  };
  // Repeats a tap until the game shows it: on the slow test renderer a tap can fall between frames.
  const tapUntil = async (key: string, done: (arg: number) => boolean, arg = 0): Promise<void> => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await tap(key);
      if (await page.evaluate(done, arg)) return;
    }
    throw new Error(`Key ${key} was never taken into account`);
  };
  await page.goto('/');
  await waitForState(page, 'MISSION_MAP');
  await tapUntil('ArrowRight', () => window.__PETITS_LIVREURS__.selectedMission === 1);
  await page.waitForTimeout(600); // The carousel glides to the next card.
  await tapUntil('Space', () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  expect((await snapshot(page)).device).toBe('keyboard');
  await expect(page.locator('.screen.level .choice .icon.key').first()).toHaveAttribute('src', '/icons/keys/keyboard/a.svg');
  await tapUntil('Space', () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  await tapUntil('Space', () => window.__PETITS_LIVREURS__.state === 'LOADING');
  // Load this play's drawn order with the arrow keys and the space bar.
  const drawn = await snapshot(page);
  let total = 0;
  for (const line of drawn.order) {
    const index = drawn.shelf.indexOf(line.productId);
    while ((await snapshot(page)).loadingCursor !== index) {
      const cursor = (await snapshot(page)).loadingCursor;
      await tapUntil(cursor < index ? 'ArrowRight' : 'ArrowLeft', (from) => window.__PETITS_LIVREURS__.loadingCursor !== from, cursor);
    }
    for (let i = 0; i < line.quantity; i++) {
      total += 1;
      const want = total;
      await tapUntil('Space', (n) => window.__PETITS_LIVREURS__.loaded >= n || window.__PETITS_LIVREURS__.state === 'DRIVING', want);
    }
  }
  await waitForState(page, 'DRIVING');

  // Steering held hard to one side: the truck stays on the road or its verge.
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
  await expect(page.getByTestId('gamepad-hint')).toHaveAttribute('data-lost', 'true');

  await page.evaluate(() => window.__testPad.plug(true));
  await pressUntil(page, PAD.START, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
});

test('Mission 002: the train passes its station once, comes back, and delivers the apples', async ({ page }) => {
  test.setTimeout(240_000);
  const problems = watchConsole(page);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');

  // The train mission comes first on the village map.
  await selectMission(page, 'mission-002');
  await expect(page.locator('.screen.mission-map').getByTestId('mission-card')).toHaveAttribute('data-mission', 'mission-002');
  await page.waitForTimeout(600);
  await shot(page, '11-map-train-selected');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  // Level 2: a few more items to load.
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.selectedLevel === 2);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  const order = await snapshot(page);
  expect(order.missionId).toBe('mission-002');
  expect(order.vehicle).toBe('train');

  // Load this play's fruit into the wagon.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  await loadOrder(page);
  const trainOrder = await snapshot(page);
  expect(trainOrder.loaded).toBe(orderTotal(trainOrder));
  await page.waitForTimeout(600);
  await shot(page, '12-train-loading');

  // Tchou tchou! The train leaves on its own once loaded.
  await waitForState(page, 'DRIVING', 30_000);
  await press(page, PAD.A); // Whistle.
  await page.waitForTimeout(2500);
  await shot(page, '13-train-driving');
  await expectOnRoad(page);

  // Holding ↑ through the station: one extra lap, then the assisted stop.
  await hold(page, PAD.UP, true);
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.stationPasses === 1, null, { timeout: 90_000 });
  await hold(page, PAD.UP, false);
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

test('Mission 003 at level 5: letters, digits, two three-way forks, then a sticker and a new colour for the journal', async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchConsole(page);
  await openLevelsUpTo(page, 5);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');
  await page.waitForTimeout(1000);
  await shot(page, '16-map-carousel');

  // Sweet shop, level 5 (levels 4 and 5 opened by earlier wins). S is one of the first two letters.
  await selectMission(page, 'mission-003');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  expect((await snapshot(page)).levelOptions).toEqual([1, 2, 3, 4, 5]);
  await selectLevel(page, 5);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  const order = await snapshot(page);
  expect(order.missionId).toBe('mission-003');
  expect(order.level).toBe(5);
  expect(order.knownLetters).toContain('confiserie');
  await expect(page.getByTestId('order-digit')).toHaveCount(2);
  await page.waitForTimeout(600);
  await shot(page, '18-order-digits');

  // This play's sweets (two kinds at level 5); once all loaded, the truck leaves on its own.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  const sweets = await snapshot(page);
  await loadOrder(page);
  await waitForState(page, 'DRIVING', 30_000);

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
  await hold(page, PAD.UP, true);
  await waitForState(page, 'ARRIVAL', 90_000);
  await hold(page, PAD.UP, false);
  await waitForState(page, 'DELIVERY');

  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state !== 'DELIVERY' || window.__PETITS_LIVREURS__.delivered > 0);
  await waitForState(page, 'MISSION_COMPLETE');
  await expect(page.getByTestId('new-rewards')).toBeVisible();
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.choicesVisible, null, { timeout: 30_000 });
  await page.waitForTimeout(600);
  await shot(page, '20-complete-rewards');
  const done = await snapshot(page);
  expect(done.delivered).toBe(orderTotal(sweets));
  expect(done.unlockedColours).toEqual([0, 3]);
  expect(done.deliveredInJournal).toEqual(Object.fromEntries(sweets.order.map((line) => [line.productId, line.quantity])));

  // The journal: the rabbit sticker and the new colour to pick.
  await pressUntil(page, PAD.B, () => window.__PETITS_LIVREURS__.state === 'MISSION_MAP');
  // B on the menu opens the journal (the carousel only holds missions).
  await pressUntil(page, PAD.B, () => window.__PETITS_LIVREURS__.state === 'JOURNAL');
  // Hidden screens keep their last markup: look inside the journal only.
  const journal = page.locator('.screen.journal');
  // First tab: the colours earned (the starting one and the new one), then one "?".
  await expect(journal.getByTestId('colour')).toHaveCount(2);
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.colour === 3);
  // Next tab down: the mascot for the roof (none, or the rabbit just earned).
  await pressUntil(page, PAD.DOWN, () => window.__PETITS_LIVREURS__.garageTab === 'mascot');
  await expect(journal.getByTestId('sticker')).toHaveCount(1);
  await expect(journal.getByTestId('no-sticker')).toHaveCount(1);
  await pressUntil(page, PAD.RIGHT, () => window.__PETITS_LIVREURS__.roofSticker === 'keeper-mission-003');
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
  await selectMission(page, 'mission-003');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  await selectLevel(page, 1);
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  await loadOrder(page);
  await waitForState(page, 'DRIVING', 30_000);
  await page.waitForTimeout(1500);
  await shot(page, '24-roof-sticker');
  await page.waitForTimeout(1000);
  await shot(page, '22-recoloured-truck');
  expect(problems).toEqual([]);
});

test('Level 6: a tour of two clients, the child chooses who comes first, then drives on to the other', async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchConsole(page);
  await openLevelsUpTo(page, 6);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');

  // Ice-cream shop, level 6: Monsieur Lion and Madame Lapine both order.
  await selectMission(page, 'mission-001');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  await expect(page.getByTestId('level-card')).toHaveCount(6);
  await selectLevel(page, 6);
  await page.waitForTimeout(600);
  await shot(page, '35-level-ladder');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  const order = await snapshot(page);
  expect(order.tour).toBe(true);
  expect(order.stops).toEqual(['mission-001', 'mission-003']);
  await expect(page.locator('.screen.order').getByTestId('order-card')).toHaveCount(2);
  await page.waitForTimeout(600);
  await shot(page, '36-tour-order');

  // Both orders in the cargo bed, each in its own half.
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
  await loadOrder(page);
  await page.waitForTimeout(400);
  await shot(page, '37-tour-loading');
  await waitForState(page, 'DRIVING', 30_000);

  // The choice: one road to each shop, both good.
  await waitForState(page, 'ROUTE_DECISION', 90_000);
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.drive.speed === 0, null, { timeout: 60_000 });
  expect((await snapshot(page)).stopIndex).toBeNull();
  await page.waitForTimeout(600);
  await shot(page, '38-tour-choice');
  await chooseAtFork(page, 'right');
  const chosen = await snapshot(page);
  expect(chosen.stopIndex).not.toBeNull();
  expect(chosen.detours).toBe(0);

  // First client: only their part comes out, then the van drives on.
  await hold(page, PAD.UP, true);
  await waitForState(page, 'ARRIVAL', 90_000);
  await hold(page, PAD.UP, false);
  await waitForState(page, 'DELIVERY');
  await page.waitForTimeout(600);
  await shot(page, '39-tour-first-shop');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state !== 'DELIVERY' || window.__PETITS_LIVREURS__.delivered > 0);
  await waitForState(page, 'DRIVING', 60_000);
  const between = await snapshot(page);
  expect(between.servedCount).toBe(1);
  expect(between.stopIndex).toBe(1 - (chosen.stopIndex ?? 0));
  const firstPart = between.orderByStop[chosen.stopIndex ?? 0]!.reduce((n, line) => n + line.quantity, 0);
  expect(between.delivered).toBe(firstPart);
  await page.waitForTimeout(1500);
  await shot(page, '40-tour-on-to-second');

  // Second client, at the end of its own fork.
  await chooseAtFork(page, 'right');
  await hold(page, PAD.UP, true);
  await waitForState(page, 'ARRIVAL', 90_000);
  await hold(page, PAD.UP, false);
  await waitForState(page, 'DELIVERY');
  await pressUntil(page, PAD.A, (n) => window.__PETITS_LIVREURS__.state !== 'DELIVERY' || window.__PETITS_LIVREURS__.delivered > n, firstPart);
  await waitForState(page, 'MISSION_COMPLETE');
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.choicesVisible, null, { timeout: 30_000 });
  await page.waitForTimeout(600);
  await shot(page, '41-tour-complete');
  const done = await snapshot(page);
  expect(done.servedCount).toBe(2);
  expect(done.delivered).toBe(orderTotal(order));
  expect(problems).toEqual([]);
});

test('Car wash: the van stops inside, foam, brushes, rinse and sparkles, each with its sound and words', async ({ page }) => {
  test.setTimeout(420_000);
  const problems = watchConsole(page);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');
  await selectMission(page, 'mission-005');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LEVEL_SELECT');
  await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  // Roads are random: replay until a car wash comes (a few plays at most).
  let washed = false;
  for (let play = 0; play < 6 && !washed; play++) {
    await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'LOADING');
    await loadOrder(page);
    await waitForState(page, 'DRIVING', 30_000);
    await page.waitForFunction(
      () => {
        const s = window.__PETITS_LIVREURS__;
        if (s.state === 'ROUTE_DECISION' && s.chosenBranch === null && s.correctSide) window.__testPad.set({ left: 14, middle: 12, right: 15 }[s.correctSide], true);
        else for (const b of [12, 14, 15]) window.__testPad.set(b, false);
        return s.show?.kind === 'wash' || s.state === 'DELIVERY';
      },
      null,
      { timeout: 180_000, polling: 200 },
    );
    for (const b of [PAD.UP, PAD.LEFT, PAD.RIGHT]) await hold(page, b, false);
    washed = (await snapshot(page)).show?.kind === 'wash';
    if (washed) break;
    await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state !== 'DELIVERY' || window.__PETITS_LIVREURS__.delivered > 0);
    await waitForState(page, 'MISSION_COMPLETE');
    await page.waitForFunction(() => window.__PETITS_LIVREURS__.choicesVisible, null, { timeout: 30_000 });
    await pressUntil(page, PAD.A, () => window.__PETITS_LIVREURS__.state === 'ORDER_PRESENTATION');
  }
  expect(washed, 'a car wash on one of the roads').toBe(true);
  for (const [at, name] of [[2.4, '42-wash-foam'], [4.2, '43-wash-brushes'], [6.2, '44-wash-rinse'], [7.8, '45-wash-sparkles']] as const) {
    await page.waitForFunction((t) => (window.__PETITS_LIVREURS__.show?.time ?? 99) >= t, at, { timeout: 30_000 });
    await shot(page, name);
  }
  // The show ends by itself and the van goes on.
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.show === null && window.__PETITS_LIVREURS__.drive.speed > 0, null, { timeout: 30_000 });
  expect(problems).toEqual([]);
});
