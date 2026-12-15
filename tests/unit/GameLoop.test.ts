import { describe, expect, it } from 'vitest';
import { GameLoop } from '../../src/core/GameLoop';

function manualLoop(timeScale = 1) {
  let pending: FrameRequestCallback | null = null;
  const log = { frames: 0, steps: 0, renders: 0 };
  const loop = new GameLoop(
    {
      beginFrame: () => log.frames++,
      update: () => log.steps++,
      render: () => log.renders++,
    },
    { timeScale, requestFrame: (cb) => ((pending = cb), 1), cancelFrame: () => (pending = null) },
  );
  const tick = (ms: number): void => pending?.(ms);
  return { loop, log, tick };
}

describe('GameLoop', () => {
  it('runs fixed 1/60 s steps and renders once per frame', () => {
    const { loop, log, tick } = manualLoop();
    loop.start();
    tick(0);
    tick(1000 / 30); // a 30 fps frame → two logic steps
    expect(log.renders).toBe(2);
    expect(log.steps).toBe(3);
  });

  it('tells the renderer how far it is between two simulation steps', () => {
    let pending: FrameRequestCallback | null = null;
    const alphas: number[] = [];
    const loop = new GameLoop(
      { beginFrame: () => {}, update: () => {}, render: (_, alpha) => alphas.push(alpha) },
      { requestFrame: (cb) => ((pending = cb), 1), cancelFrame: () => (pending = null) },
    );
    loop.start();
    pending!(0); // first frame: exactly one step, nothing left over
    pending!(1000 / 120); // half a step later
    expect(alphas[0]).toBeCloseTo(0, 6);
    expect(alphas[1]).toBeCloseTo(0.5, 6);
    for (const alpha of alphas) {
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThan(1);
    }
  });

  it('caps catch-up after a long stall', () => {
    const { loop, log, tick } = manualLoop();
    loop.start();
    tick(0);
    const before = log.steps;
    tick(10_000);
    expect(log.steps - before).toBeLessThanOrEqual(5);
  });

  it('stops cleanly', () => {
    const { loop, log, tick } = manualLoop();
    loop.start();
    tick(0);
    loop.stop();
    tick(16);
    expect(log.frames).toBe(1);
  });
});
