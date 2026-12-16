import { expect, test, type Page } from '@playwright/test';
import { hold, installVirtualGamepad, PAD, press, shot, snapshot, waitForState, watchConsole } from './support';

test.beforeEach(async ({ page }) => {
  // A first launch: no journal saved, so the training is the only card.
  await installVirtualGamepad(page);
});

/** Waits until the training asks for `action` (each step passes by itself in the end: never stuck). */
async function waitForAction(page: Page, action: string, timeout = 60_000): Promise<void> {
  await page.waitForFunction((a) => window.__PETITS_LIVREURS__.trainingAction === a && window.__PETITS_LIVREURS__.trainingPhase === 'step', action, { timeout });
}

/** Holds a button until the training leaves `action` (its "bravo"), then lets go. */
async function holdThrough(page: Page, button: number, action: string): Promise<void> {
  await hold(page, button, true);
  await page.waitForFunction((a) => window.__PETITS_LIVREURS__.trainingAction !== a || window.__PETITS_LIVREURS__.trainingPhase !== 'step', action, { timeout: 60_000 });
  await hold(page, button, false);
}

test('first launch: only the training, played step by step with the gamepad, then the missions open', async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto('/?speed=3');
  await waitForState(page, 'MISSION_MAP');

  // Only one thing to do on the very first launch: the training card, no dots, no journal.
  const map = page.locator('.screen.mission-map');
  await expect(map.getByTestId('training-card')).toHaveCount(1);
  await expect(map.getByTestId('mission-card')).toHaveCount(0);
  await expect(map.locator('.carousel-dots .dot')).toHaveCount(0);
  expect((await snapshot(page)).trained).toBe(false);
  await page.waitForTimeout(800);
  await shot(page, '30-training-card');
  // B does not open the journal yet.
  await press(page, PAD.B);
  expect((await snapshot(page)).state).toBe('MISSION_MAP');

  // The training sets off at once with the train.
  await press(page, PAD.A);
  await waitForAction(page, 'accelerate');
  expect((await snapshot(page)).vehicle).toBe('train');
  await expect(page.getByTestId('training-prompt')).toHaveAttribute('data-action', 'accelerate');
  await page.waitForTimeout(600);
  await shot(page, '31-training-accelerate');
  await holdThrough(page, PAD.UP, 'accelerate');

  await waitForAction(page, 'slowDown');
  await holdThrough(page, PAD.DOWN, 'slowDown');

  await waitForAction(page, 'horn');
  await hold(page, PAD.UP, true); // keep rolling while honking
  for (let i = 0; i < 10 && (await snapshot(page)).trainingAction === 'horn' && (await snapshot(page)).trainingPhase === 'step'; i++) await press(page, PAD.A);

  // Second part: the van, on the same kind of road.
  await waitForAction(page, 'steer');
  expect((await snapshot(page)).vehicle).toBe('truck');
  await page.waitForTimeout(600);
  await shot(page, '32-training-van');
  await holdThrough(page, PAD.LEFT, 'steer');

  // The fork: the child picks a road (← here); the training waits, and would pick one in the end.
  await waitForAction(page, 'fork');
  await waitForState(page, 'ROUTE_DECISION', 90_000);
  await page.waitForTimeout(400);
  await shot(page, '33-training-fork');
  for (let i = 0; i < 10 && (await snapshot(page)).chosenBranch === null; i++) await press(page, PAD.LEFT);

  // The parcel on the road: driving straight on picks it up, or the step passes by itself.
  await waitForAction(page, 'pickUp', 90_000);
  await page.waitForFunction(() => window.__PETITS_LIVREURS__.trainingAction !== 'pickUp', null, { timeout: 90_000 });
  await hold(page, PAD.UP, false);

  // "You are ready!": the star card of a mission's end, then B (the house) goes back to the village.
  await expect(page.getByTestId('training-complete')).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => document.querySelector('[data-testid="training-complete"]')?.parentElement?.querySelector('.choices') !== null, null, { timeout: 10_000 });
  await shot(page, '34a-training-complete');
  await press(page, PAD.B);
  // The missions are open, the training stays replayable.
  await waitForState(page, 'MISSION_MAP', 60_000);
  const after = await snapshot(page);
  expect(after.trained).toBe(true);
  expect(after.trainingStep).toBeNull();
  await expect(map.getByTestId('mission-card')).toHaveCount(1);
  await expect(map.locator('.carousel-dots .dot')).toHaveCount(9);
  await page.waitForTimeout(800);
  await shot(page, '34-training-done-map');

  // It is saved: after a reload the missions are still open.
  await page.reload();
  await waitForState(page, 'MISSION_MAP');
  expect((await snapshot(page)).trained).toBe(true);
  await expect(map.getByTestId('mission-card')).toHaveCount(1);
  expect(problems).toEqual([]);
});
