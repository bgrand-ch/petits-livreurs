import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../../src/config/driving';
import { GAMEPLAY } from '../../src/config/gameplay';
import { LEVEL_IDS, LEVELS, type LevelId } from '../../src/config/levels';
import { SHOP_IDS, SHOPS } from '../../src/game/catalog/catalog';
import { LINES, MAX_COUNTED } from '../../src/game/dialogue/lines';
import { GameState } from '../../src/game/GameState';
import { MissionRunner, type MissionEvent } from '../../src/game/mission/MissionRunner';
import type { MissionDef } from '../../src/game/mission/Mission';
import { MISSION_001, MISSION_002, MISSIONS } from '../../src/game/mission/missions';
import { NEUTRAL_FRAME, type InputFrame } from '../../src/input/InputActions';
import { STEP, frame, seededRandom } from './helpers';

function setup(mission: MissionDef = MISSION_001, level: LevelId = 1) {
  const state = new GameState();
  state.go('MISSION_MAP');
  state.go('LEVEL_SELECT');
  const events: MissionEvent[] = [];
  const runner = new MissionRunner(mission, level, state, (e) => events.push(e));
  return { state, runner, events };
}

/** Runs until `done` or the time budget is spent; returns the elapsed simulated seconds. */
function runUntil(runner: MissionRunner, input: (t: number) => InputFrame, done: () => boolean, budget = 300): number {
  let t = 0;
  while (!done() && t < budget) {
    runner.update(STEP, input(t));
    t += STEP;
  }
  return t;
}

/** Loads the order of the chosen level (skipping products not asked for) and sets off. */
function loadAndGo(runner: MissionRunner, state: GameState): void {
  runUntil(
    runner,
    (t) => {
      if (Math.round(t / STEP) % 2 === 1) return NEUTRAL_FRAME;
      if (state.current !== 'LOADING') return frame({ pressed: ['a'] });
      const product = runner.mission.shelf[runner.loadingCursor];
      const missing = product !== undefined && runner.levelOrder.order.some((line) => line.productId === product && runner.inventory.loadedCount(product) < line.quantity);
      return frame({ pressed: [product === undefined || missing ? 'a' : 'right'] });
    },
    () => state.current === 'DRIVING',
  );
}

/** Drives on, holding A; at every fork takes the right branch, or a wrong one while `wrong()` says so. */
function driveTo(runner: MissionRunner, state: GameState, until: () => boolean, wrong: () => boolean = () => false, budget = 300): number {
  return runUntil(
    runner,
    (t) => {
      if (state.current === 'ROUTE_DECISION' && runner.chosenBranch === null && Math.round(t / STEP) % 2 === 0) {
        const right = runner.correctSide!;
        const side = wrong() ? (right === 'left' ? 'right' : 'left') : right;
        return frame({ pressed: [side === 'middle' ? 'up' : side], held: ['a'] });
      }
      return state.current === 'ARRIVAL' || state.current === 'DELIVERY' ? NEUTRAL_FRAME : frame({ held: ['a'] });
    },
    until,
    budget,
  );
}

describe.each(MISSIONS.map((m) => [m.id, m] as const))('mission data %s', (_, mission) => {
  it('has navigation lines that name its own sign', () => {
    const { junctionPrompt, detourReminder } = mission.lines.navigation;
    expect(LINES[junctionPrompt]).toBeTruthy();
    expect(LINES[detourReminder]).toBeTruthy();
  });

  it('has an extra-lap voice line when (and only when) it is a train', () => {
    expect(mission.lines.anotherLap !== undefined).toBe(mission.vehicle === 'train');
  });

  it.each(LEVEL_IDS)('has a level %i order that fits the level and the shelf', (level) => {
    const { order } = mission.levels[level];
    const total = order.reduce((n, line) => n + line.quantity, 0);
    const bounds = LEVELS[level];
    expect(total).toBeGreaterThanOrEqual(bounds.orderSize.min);
    expect(total).toBeLessThanOrEqual(Math.min(bounds.orderSize.max, MAX_COUNTED));
    expect(order.length).toBeLessThanOrEqual(bounds.maxKinds);
    for (const line of order) expect(mission.shelf).toContain(line.productId);
  });

  it('looks for its own shop picture on the signs (appendix A1)', () => {
    expect(mission.destinationSign).toBe(SHOPS[mission.shop].symbol);
  });
});

describe('catalogue', () => {
  it('gives every shop its own picture and its own letter', () => {
    expect(new Set(SHOP_IDS.map((id) => SHOPS[id].symbol)).size).toBe(SHOP_IDS.length);
    expect(new Set(SHOP_IDS.map((id) => SHOPS[id].letter)).size).toBe(SHOP_IDS.length);
  });

  it('has one mission per shop', () => {
    expect(new Set(MISSIONS.map((m) => m.shop))).toEqual(new Set(SHOP_IDS));
  });
});

describe('MissionRunner — levels', () => {
  it('asks for the order of the chosen level', () => {
    const { runner, events } = setup(MISSION_001, 3);
    runner.begin();
    expect(runner.inventory.totalRequired).toBe(5);
    expect(events).toContainEqual({ type: 'say', line: 'bearOrder3' });
  });

  it('shows the help from the start at level 1, after a quiet while at level 2', () => {
    const easy = setup(MISSION_001, 1);
    easy.runner.begin();
    expect(easy.runner.idleHint).toBe(true);
    expect(easy.runner.signHint).toBe(true);
    const medium = setup(MISSION_001, 2);
    medium.runner.begin();
    expect(medium.runner.idleHint).toBe(false);
  });

  it('makes a friendly animal wave when honking nearby (appendix A4)', () => {
    const { state, runner } = setup(MISSION_001, 1);
    runner.begin();
    const play = (t: number): InputFrame =>
      state.current === 'LOADING' && runner.loadingCursor === 0 ? frame({ pressed: ['right'] }) : Math.round(t / STEP) % 2 === 0 ? frame({ pressed: ['a'] }) : NEUTRAL_FRAME;
    runUntil(runner, play, () => state.current === 'DRIVING');
    // Honk all along the road: friendly animals stand by it now and then, and wave one at a time.
    let waved = 0;
    let t = 0;
    while (state.current !== 'DELIVERY' && t < 300) {
      if (state.current === 'ROUTE_DECISION' && runner.chosenBranch === null) runner.update(STEP, frame({ pressed: [runner.correctSide === 'right' ? 'right' : 'left'] }));
      else runner.update(STEP, Math.round(t / STEP) % 60 === 0 ? frame({ pressed: ['x'], held: ['a'] }) : frame({ held: ['a'] }));
      waved = Math.max(waved, runner.wavingAnimals.length);
      t += STEP;
    }
    expect(waved).toBe(1);
  });
});

describe('MissionRunner — Mission 001 walkthrough', () => {
  it('plays the whole mission with a wrong product and a wrong turn, without any failure', () => {
    const { state, runner, events } = setup();
    runner.begin();
    expect(state.current).toBe('ORDER_PRESENTATION');

    runner.update(STEP, frame({ pressed: ['a'] }));
    expect(state.current).toBe('LOADING');

    // Wrong product first: it goes gently back, nothing is lost.
    expect(MISSION_001.shelf[0]).toBe('cake');
    runner.update(STEP, frame({ pressed: ['a'] }));
    expect(runner.lastLoad?.result).toBe('notNeeded');
    expect(runner.inventory.totalLoaded).toBe(0);

    // Move to the ice creams and load two.
    runner.update(STEP, frame({ pressed: ['right'] }));
    runner.update(STEP, frame({ pressed: ['a'] }));
    runner.update(STEP, NEUTRAL_FRAME);
    runner.update(STEP, frame({ pressed: ['a'] }));
    expect(runner.inventory.isOrderComplete()).toBe(true);
    // Fully loaded: a short celebration, then the truck leaves on its own (no button to press).
    expect(runner.departing).toBe(true);
    expect(state.current).toBe('LOADING');
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'DRIVING', GAMEPLAY.departDelay + 0.5);
    expect(state.current).toBe('DRIVING');
    expect(runner.departing).toBe(false);

    // Drive to the fork without touching anything: the truck stops and waits.
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'ROUTE_DECISION');
    runUntil(runner, () => NEUTRAL_FRAME, () => false, 30);
    expect(state.current).toBe('ROUTE_DECISION');
    expect(runner.drive.speed).toBe(0);
    expect(runner.idleHint).toBe(true);
    expect(runner.branchCount).toBe(2);
    expect(events).toContainEqual({ type: 'say', line: 'findIceCreamSign' });

    // Wrong way: a short detour leads to a new fork with the same sign.
    const fork = runner.segmentId;
    const right = runner.correctSide!;
    runner.update(STEP, frame({ pressed: [right === 'left' ? 'right' : 'left'] }));
    runUntil(runner, () => NEUTRAL_FRAME, () => runner.segmentId !== fork);
    expect(runner.detourCount).toBe(1);
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'ROUTE_DECISION');
    expect(runner.segmentId).not.toBe(fork); // A new fork, not the same one seen again.
    expect(runner.network.has(fork)).toBe(false); // The old one is gone: no visible loop.
    expect(events).toContainEqual({ type: 'say', line: 'smallDetour' });

    // Right way.
    driveTo(runner, state, () => state.current === 'ARRIVAL');
    expect(events).toContainEqual({ type: 'say', line: 'rightWay' });
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'DELIVERY');

    // Deliver: items come out one by one, with counting.
    runner.update(STEP, frame({ pressed: ['a'] }));
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'MISSION_COMPLETE');
    expect(events).toContainEqual({ type: 'say', line: 'count1', priority: true });
    expect(events).toContainEqual({ type: 'say', line: 'count2', priority: true });
    expect(events).toContainEqual({ type: 'missionComplete', missionId: 'mission-001', delivered: ['iceCream', 'iceCream'] });

    // Choices appear after the short celebration; B goes back to the map.
    runner.update(STEP, frame({ pressed: ['b'] }));
    expect(state.current).toBe('MISSION_COMPLETE');
    runUntil(runner, () => NEUTRAL_FRAME, () => runner.choicesVisible);
    runner.update(STEP, frame({ pressed: ['b'] }));
    expect(state.current).toBe('MISSION_MAP');
  });

  it('replays the mission on a new road from the completion screen', () => {
    const { state, runner } = setup();
    runner.begin();
    const firstRoad = runner.network.segment(runner.segmentId).points;
    loadAndGo(runner, state);
    driveTo(runner, state, () => state.current === 'DELIVERY');
    runner.update(STEP, frame({ pressed: ['a'] }));
    runUntil(runner, () => NEUTRAL_FRAME, () => runner.choicesVisible);
    runner.update(STEP, frame({ pressed: ['a'] }));
    expect(state.current).toBe('ORDER_PRESENTATION');
    expect(runner.inventory.totalLoaded).toBe(0);
    expect(runner.network.segment(runner.segmentId).points).not.toEqual(firstRoad);
  });
});

describe('MissionRunner — fork comfort', () => {
  /** Loads the order and drives to the first fork, where the vehicle waits. */
  function atFork(mission: MissionDef = MISSION_001, level: LevelId = 1) {
    const ctx = setup(mission, level);
    const { state, runner } = ctx;
    runner.begin();
    loadAndGo(runner, state);
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'ROUTE_DECISION' && runner.drive.speed === 0);
    return ctx;
  }

  it('lets the child change their mind until the truck reaches the fork', () => {
    const { runner } = atFork();
    const fork = runner.segmentId;
    const right = runner.correctSide!;
    const wrong = right === 'left' ? 'right' : 'left';
    runner.update(STEP, frame({ pressed: [wrong] }));
    expect(runner.chosenBranch).toBe(wrong);
    runUntil(runner, () => NEUTRAL_FRAME, () => false, 1);
    expect(runner.segmentId).toBe(fork);
    runner.update(STEP, frame({ pressed: [right === 'middle' ? 'up' : right] }));
    expect(runner.chosenBranch).toBe(right);
    runUntil(runner, () => NEUTRAL_FRAME, () => runner.segmentId !== fork);
    expect(runner.detourCount).toBe(0);
  });

  it('offers three roads at level 3; up takes the one straight ahead', () => {
    const { runner } = atFork(MISSION_001, 3);
    expect(runner.branchCount).toBe(3);
    runner.update(STEP, frame({ pressed: ['up'] }));
    expect(runner.chosenBranch).toBe('middle');
  });

  it('ignores up at a fork with only two roads', () => {
    const { runner } = atFork(MISSION_001, 1);
    runner.update(STEP, frame({ pressed: ['up'] }));
    expect(runner.chosenBranch).toBeNull();
  });

  it('brings a wrong turn back to a choice faster than the whole trip to the shop', () => {
    const wrongTrip = atFork();
    const wrong = wrongTrip.runner.correctSide === 'left' ? 'right' : 'left';
    wrongTrip.runner.update(STEP, frame({ pressed: [wrong] }));
    const fork = wrongTrip.runner.segmentId;
    runUntil(wrongTrip.runner, () => NEUTRAL_FRAME, () => wrongTrip.runner.segmentId !== fork);
    const backToChoice = runUntil(wrongTrip.runner, () => NEUTRAL_FRAME, () => wrongTrip.state.current === 'ROUTE_DECISION');

    const fresh = setup();
    fresh.runner.begin();
    loadAndGo(fresh.runner, fresh.state);
    const wholeTrip = runUntil(fresh.runner, () => NEUTRAL_FRAME, () => fresh.state.current === 'ROUTE_DECISION');
    expect(backToChoice).toBeLessThan(wholeTrip);
  });
});

describe('MissionRunner — Mission 002 (train)', () => {
  /** Loads the three apples (level 2) and leaves the station. */
  function departed() {
    const ctx = setup(MISSION_002, 2);
    const { state, runner } = ctx;
    runner.begin();
    loadAndGo(runner, state);
    expect(runner.inventory.totalLoaded).toBe(3);
    return ctx;
  }

  it('stops by itself at the station when the child does nothing', () => {
    const { state, runner, events } = departed();
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'DELIVERY');
    expect(state.current).toBe('DELIVERY');
    expect(runner.stationPasses).toBe(0);
    expect(events).toContainEqual({ type: 'say', line: 'arrivingGiraffe' });
  });

  it('passes the station once when A is held, then always stops: never a failure (GDD §8.4)', () => {
    const { state, runner, events } = departed();
    const holdA = (): InputFrame => frame({ held: ['a'] });
    runUntil(runner, holdA, () => runner.stationPasses === 1);
    expect(events).toContainEqual({ type: 'say', line: 'anotherLap' });

    // Still holding A: the second time, the assisted stop takes over.
    runUntil(runner, holdA, () => state.current === 'DELIVERY');
    expect(state.current).toBe('DELIVERY');
    expect(runner.stationPasses).toBe(GAMEPLAY.maxStationPasses);

    runner.update(STEP, frame({ pressed: ['a'] }));
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'MISSION_COMPLETE');
    for (const line of ['count1', 'count2', 'count3'] as const) expect(events).toContainEqual({ type: 'say', line, priority: true });
    expect(events).toContainEqual({ type: 'missionComplete', missionId: 'mission-002', delivered: ['apple', 'apple', 'apple'] });
  });

  it('stays exactly on its rails, even with the stick held, and whistles on X', () => {
    const { state, runner, events } = departed();
    runner.update(STEP, frame({ pressed: ['x'] }));
    expect(events).toContainEqual({ type: 'effect', effect: 'whistle' });
    runUntil(
      runner,
      (t) => frame({ held: ['a'], steer: Math.sin(t) > 0 ? 1 : -1 }),
      () => {
        expect(Math.abs(runner.drive.lateral)).toBe(0);
        return state.current === 'DELIVERY';
      },
    );
  });

  it('has no fork for the youngest (levels 1 and 2), one gentle fork at level 3', () => {
    for (const level of [1, 2, 3] as const) {
      const { state, runner } = setup(MISSION_002, level);
      runner.begin();
      loadAndGo(runner, state);
      let forks = 0;
      driveTo(runner, state, () => {
        if (state.current === 'ROUTE_DECISION' && runner.chosenBranch === null) forks = Math.max(forks, 1);
        return state.current === 'DELIVERY';
      });
      expect(forks, `level ${level}`).toBe(level === 3 ? 1 : 0);
    }
  });
});

const FUZZ_CASES = MISSIONS.flatMap((m) => LEVEL_IDS.map((level) => [m.id, level, m] as const));

describe.each(FUZZ_CASES)('MissionRunner — %s level %i always completable (fuzz)', (_, level, mission) => {
  it('completes under 40 random input sequences, with driving guarantees at every step', () => {
    const limits = VEHICLES[mission.vehicle];
    for (let seed = 1; seed <= 40; seed++) {
      const random = seededRandom(seed * 7 + level);
      const { state, runner } = setup(mission, level);
      runner.begin();
      let completed = false;
      let held: InputFrame = NEUTRAL_FRAME;

      for (let t = 0; t < 20 * 60 && !completed; t += STEP) {
        if (state.current === 'MISSION_MAP') {
          state.go('LEVEL_SELECT'); // The child picks the mission again.
          runner.begin();
        }
        if (random() < 0.08) {
          const buttons = (['a', 'b', 'x', 'y', 'up', 'down', 'left', 'right'] as const).filter(() => random() < 0.25);
          held = frame({ pressed: [...buttons], steer: random() < 0.5 ? random() * 2 - 1 : 0 });
        } else {
          held = { ...held, pressed: NEUTRAL_FRAME.pressed };
        }
        runner.update(STEP, held);

        const d = runner.drive;
        const safe = Math.abs(d.lateral) <= Math.max(limits.maxLateral, limits.vergeLateral) && d.speed >= 0 && d.speed <= limits.maxSpeed;
        if (!safe) expect.fail(`seed ${seed}: unsafe driving state ${JSON.stringify(d)}`);
        if (state.current === 'MISSION_COMPLETE') completed = true;
      }
      expect(completed, `seed ${seed}`).toBe(true);
    }
  }, 120_000);
});
