import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../../src/config/driving';
import { AUDIO } from '../../src/config/audio';
import { GAMEPLAY } from '../../src/config/gameplay';
import { LEVELS, SHELF, VEHICLE_LEVELS, type LevelId } from '../../src/config/levels';
import { SHOP_IDS, SHOPS } from '../../src/game/catalog/catalog';
import { LINES, MAX_COUNTED, orderSentence } from '../../src/game/dialogue/lines';
import { GameState } from '../../src/game/GameState';
import { MissionRunner, type MissionEvent } from '../../src/game/mission/MissionRunner';
import type { MissionDef } from '../../src/game/mission/Mission';
import { MISSION_001, MISSION_002, MISSION_003, MISSION_004, MISSIONS, TRAINING_MISSIONS, missionSelling, tourPartner } from '../../src/game/mission/missions';
import { NEUTRAL_FRAME, type InputFrame } from '../../src/input/InputActions';
import { STEP, frame, seededRandom } from './helpers';
import { drawOrder } from '../../src/game/mission/orders';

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

/** Moves the loading cursor to `index`, one press at a time. */
function moveCursor(runner: MissionRunner, index: number): void {
  while (runner.loadingCursor !== index) {
    runner.update(STEP, frame({ pressed: [runner.loadingCursor < index ? 'right' : 'left'] }));
    runner.update(STEP, NEUTRAL_FRAME);
  }
}

/** Loads the order of the chosen level (skipping products not asked for) and sets off. */
function loadAndGo(runner: MissionRunner, state: GameState): void {
  runUntil(
    runner,
    (t) => {
      if (Math.round(t / STEP) % 2 === 1) return NEUTRAL_FRAME;
      if (state.current !== 'LOADING') return frame({ pressed: ['a'] });
      const product = runner.levelOrder.shelf[runner.loadingCursor];
      const missing = product !== undefined && runner.levelOrder.order.some((line) => line.productId === product && runner.inventory.loadedCount(product) < line.quantity);
      return frame({ pressed: [product === undefined || missing ? 'a' : 'right'] });
    },
    () => state.current === 'DRIVING',
  );
}

/** Drives on, holding ↑; at every fork takes the right branch, or a wrong one while `wrong()` says so. */
function driveTo(runner: MissionRunner, state: GameState, until: () => boolean, wrong: () => boolean = () => false, budget = 300): number {
  return runUntil(
    runner,
    (t) => {
      if (state.current === 'ROUTE_DECISION' && runner.chosenBranch === null && Math.round(t / STEP) % 2 === 0) {
        const right = runner.correctSide!;
        const side = wrong() ? (right === 'left' ? 'right' : 'left') : right;
        return frame({ pressed: [side === 'middle' ? 'up' : side], held: ['up'] });
      }
      return state.current === 'ARRIVAL' || state.current === 'DELIVERY' ? NEUTRAL_FRAME : frame({ held: ['up'] });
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

  it.each(VEHICLE_LEVELS[mission.vehicle])('draws level %i orders that fit the level, from its goods, with a shelf to choose from', (level) => {
    const bounds = LEVELS[level];
    for (let seed = 1; seed <= 40; seed++) {
      const { order, shelf } = drawOrder([mission.goods], bounds, seededRandom(seed));
      const total = order.reduce((n, line) => n + line.quantity, 0);
      expect(total).toBeGreaterThanOrEqual(bounds.orderSize.min);
      expect(total).toBeLessThanOrEqual(Math.min(bounds.orderSize.max, MAX_COUNTED));
      expect(order.length).toBeGreaterThanOrEqual(Math.min(bounds.kinds.min, mission.goods.length));
      expect(order.length).toBeLessThanOrEqual(bounds.kinds.max);
      for (const line of order) {
        expect(mission.goods).toContain(line.productId);
        expect(shelf).toContain(line.productId);
        // Never too many identical goods (user feedback).
        expect(line.quantity).toBeLessThanOrEqual(bounds.maxSame);
      }
      // A full shelf of different products, with at least one not in the order (gentle "not this one").
      expect(new Set(shelf).size).toBe(SHELF.size);
      expect(shelf.some((id) => !order.some((line) => line.productId === id))).toBe(true);
    }
  });

  it('looks for a sign picture that is one of its own goods', () => {
    expect(mission.goods).toContain(mission.destinationSign);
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

  it('says the drawn order in good French, with articles and plurals', () => {
    expect(orderSentence([{ productId: 'iceCream', quantity: 2 }, { productId: 'popsicle', quantity: 1 }])).toBe('Il me faut deux glaces et un bâtonnet glacé, s’il te plaît.');
    expect(orderSentence([{ productId: 'redFlower', quantity: 1 }])).toBe('Il me faut une fleur rouge, s’il te plaît.');
    expect(orderSentence([{ productId: 'cake', quantity: 3 }, { productId: 'bread', quantity: 2 }])).toBe('Il me faut trois gâteaux et deux pains, s’il te plaît.');
  });
});

describe('drawn orders (randomness in the goods)', () => {
  it('brings other goods on a replay when the shop has enough of them', () => {
    let fresher = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const previous = drawOrder([MISSION_004.goods], LEVELS[2], seededRandom(seed)).order.map((line) => line.productId);
      const next = drawOrder([MISSION_004.goods], LEVELS[2], seededRandom(seed + 1000), previous).order.map((line) => line.productId);
      // Six goods, two per order: the next order can always be made of goods not just ordered.
      if (next.every((id) => !previous.includes(id))) fresher++;
    }
    expect(fresher).toBe(40);
  });

  it('gives the same order for the same play, and other orders on replays', () => {
    const first = (): string => JSON.stringify(new MissionRunner(MISSION_002, 3, new GameState(), () => {}).levelOrder);
    expect(first()).toBe(first());
    const { state, runner } = setup(MISSION_002, 3);
    const orders = new Set<string>();
    for (let play = 0; play < 12; play++) {
      runner.begin();
      orders.add(JSON.stringify(runner.levelOrder));
      state.go('MISSION_MAP');
      state.go('LEVEL_SELECT');
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('announces the order with the keeper hello and the drawn goods', () => {
    const { runner, events } = setup();
    runner.begin();
    const said = events.find((event) => event.type === 'sayText');
    expect(said && 'text' in said ? said.text : '').toBe(`${LINES.lionHello} ${orderSentence(runner.levelOrder.order)}`);
  });
});

describe('MissionRunner — levels', () => {
  it('asks for the order of the chosen level', () => {
    const { runner, events } = setup(MISSION_001, 4);
    runner.begin();
    expect(runner.inventory.totalRequired).toBeGreaterThanOrEqual(LEVELS[4].orderSize.min);
    expect(runner.inventory.totalRequired).toBeLessThanOrEqual(LEVELS[4].orderSize.max);
    expect(runner.levelOrder.order).toHaveLength(2);
    expect(events.some((event) => event.type === 'sayText')).toBe(true);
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

  it('puts no road animal in the album without a honk: passing by is not enough', () => {
    const { state, runner, events } = setup(MISSION_001, 1);
    runner.begin();
    loadAndGo(runner, state);
    driveTo(runner, state, () => state.current === 'DELIVERY');
    const met = events.flatMap((e) => (e.type === 'friendMet' ? [e.friend] : []));
    expect(met).toEqual([]);
  });

  it('makes a friendly animal wave when honking nearby, and puts it in the album (appendix A4)', () => {
    const { state, runner, events } = setup(MISSION_001, 1);
    // Honk all along the road: friendly animals stand by it now and then, and wave one at a time.
    // Roads are random: replay until one stands by the road.
    let waved = 0;
    for (let play = 0; play < 8 && waved === 0; play++) {
      runner.begin();
      loadAndGo(runner, state);
      let t = 0;
      while (state.current !== 'DELIVERY' && t < 300) {
        if (state.current === 'ROUTE_DECISION' && runner.chosenBranch === null) runner.update(STEP, frame({ pressed: [runner.correctSide === 'right' ? 'right' : 'left'] }));
        else runner.update(STEP, Math.round(t / STEP) % 60 === 0 ? frame({ pressed: ['a'], held: ['up'] }) : frame({ held: ['up'] }));
        waved = Math.max(waved, runner.wavingAnimals.length);
        t += STEP;
      }
      // Deliver and go back to the map for another road.
      runner.update(STEP, frame({ pressed: ['a'] }));
      runUntil(runner, () => NEUTRAL_FRAME, () => runner.choicesVisible);
      runner.update(STEP, frame({ pressed: ['b'] }));
      state.go('LEVEL_SELECT');
    }
    expect(waved).toBe(1);
    expect(events.some((e) => e.type === 'friendMet' && e.friend !== 'lion')).toBe(true);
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
    const { order, shelf } = runner.levelOrder;
    const wanted = (id: string): boolean => order.some((line) => line.productId === id);
    moveCursor(runner, shelf.findIndex((id) => !wanted(id)));
    runner.update(STEP, frame({ pressed: ['a'] }));
    expect(runner.lastLoad?.result).toBe('notNeeded');
    expect(runner.inventory.totalLoaded).toBe(0);

    // Then load what is asked for, item by item.
    for (const line of order) {
      moveCursor(runner, shelf.indexOf(line.productId));
      for (let i = 0; i < line.quantity; i++) {
        runner.update(STEP, frame({ pressed: ['a'] }));
        runner.update(STEP, NEUTRAL_FRAME);
      }
    }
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
    const delivered = order.flatMap((line) => Array.from({ length: line.quantity }, () => line.productId));
    delivered.forEach((_, i) => expect(events).toContainEqual({ type: 'say', line: `count${i + 1}`, priority: true }));
    expect(events).toContainEqual({ type: 'missionComplete', missionId: 'mission-001', delivered });

    // Monsieur Lion joins the album of friends.
    expect(events).toContainEqual({ type: 'friendMet', friend: 'lion' });

    // The lion first enjoys the ice cream: no star card yet, so the scene stays visible.
    expect(runner.starVisible).toBe(false);
    const starAfter = runUntil(runner, () => NEUTRAL_FRAME, () => runner.starVisible);
    expect(starAfter).toBeGreaterThanOrEqual(GAMEPLAY.keeperJoy - STEP);
    expect(events).toContainEqual({ type: 'effect', effect: 'star' });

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

  it('offers three roads from level 4; up takes the one straight ahead', () => {
    const { runner } = atFork(MISSION_001, 4);
    expect(runner.branchCount).toBe(3);
    runner.update(STEP, frame({ pressed: ['up'] }));
    expect(runner.chosenBranch).toBe('middle');
  });

  it('drives with the arrows only: A honks and B does nothing on the road', () => {
    const speedAfter = (button: 'a' | 'b' | 'up' | 'down'): number => {
      const { runner } = atFork(MISSION_001, 1);
      runner.update(STEP, frame({ pressed: [runner.correctSide === 'right' ? 'right' : 'left'] }));
      const before = runner.drive.chosenSpeed;
      for (let i = 0; i < 20; i++) runner.update(STEP, frame({ held: [button] }));
      return runner.drive.chosenSpeed - before;
    };
    expect(speedAfter('up')).toBeGreaterThan(0); // also at a fork, once the road is chosen
    expect(speedAfter('down')).toBeLessThan(0);
    expect(speedAfter('a')).toBeCloseTo(speedAfter('b'));
    const { runner } = atFork(MISSION_001, 1);
    const before = runner.honkCount; // the departure toot
    runner.update(STEP, frame({ pressed: ['a'] }));
    expect(runner.honkCount).toBe(before + 1);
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

describe('MissionRunner — sorting and letters (GDD §12)', () => {
  it('says where another shop\'s product belongs, and a plain "not this one" for the own shop\'s extra goods', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { state, runner, events } = setup(MISSION_001, 2);
      runner.begin();
      runner.update(STEP, frame({ pressed: ['a'] }));
      expect(state.current).toBe('LOADING');
      const { order, shelf } = runner.levelOrder;
      const index = shelf.findIndex((id) => !order.some((line) => line.productId === id) && !MISSION_001.goods.includes(id));
      if (index < 0) continue;
      moveCursor(runner, index);
      runner.update(STEP, frame({ pressed: ['a'] }));
      const seller = missionSelling(shelf[index]!)!;
      expect(events).toContainEqual({ type: 'say', line: seller.lines.belongsHere });
      return;
    }
    expect.fail('no intruder on any shelf');
  });

  it('every product has one shop selling it, with its own "this is for…" line', () => {
    for (const mission of MISSIONS) {
      for (const productId of mission.goods) expect(missionSelling(productId)?.id).toBe(mission.id);
      expect(LINES[mission.lines.belongsHere]).toBeTruthy();
      expect(LINES[mission.lines.navigation.letterPrompt]).toContain(SHOPS[mission.shop].letter);
    }
  });

  /** The fork line heard at the first fork of Mission 001, at a level, with or without the letter known. */
  function forkLine(level: LevelId, knowsLetter: boolean): string | undefined {
    const state = new GameState();
    state.go('MISSION_MAP');
    state.go('LEVEL_SELECT');
    const events: MissionEvent[] = [];
    const runner = new MissionRunner(MISSION_001, level, state, (e) => events.push(e), undefined, undefined, { knowsLetter: () => knowsLetter });
    runner.begin();
    loadAndGo(runner, state);
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'ROUTE_DECISION');
    const navigation = MISSION_001.lines.navigation;
    const said = events.filter((e) => e.type === 'say').map((e) => ('line' in e ? e.line : ''));
    return said.find((line) => line === navigation.letterPrompt || line === navigation.junctionPrompt);
  }

  it('names the letter at a fork only at a letter level, and only once the letter is known', () => {
    expect(forkLine(5, true)).toBe('letterG');
    expect(forkLine(5, false)).toBe('findIceCreamSign');
    expect(forkLine(4, true)).toBe('findIceCreamSign');
  });
});

describe('MissionRunner — tour of two clients (level 6)', () => {
  it('pairs every van mission with another van shop, both ways', () => {
    for (const mission of MISSIONS.filter((m) => m.vehicle === 'truck')) {
      const partner = tourPartner(mission);
      expect(partner, mission.id).not.toBeNull();
      expect(partner!.vehicle).toBe('truck');
      expect(tourPartner(partner!)?.id).toBe(mission.id);
    }
  });

  it('loads both orders, lets the child choose who comes first, delivers there, then drives on to the other', () => {
    const { state, runner, events } = setup(MISSION_001, 6);
    runner.begin();
    expect(runner.isTour).toBe(true);
    expect(runner.stops.map((m) => m.id)).toEqual(['mission-001', MISSION_003.id]);
    expect(runner.levelOrder.stops).toHaveLength(2);
    expect(runner.stopIndex).toBeNull();
    loadAndGo(runner, state);
    expect(runner.inventory.totalLoaded).toBe(runner.inventory.totalRequired);

    // The choice: two roads, one to each shop, both good.
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'ROUTE_DECISION');
    expect(events).toContainEqual({ type: 'say', line: 'tourChoose' });
    runner.update(STEP, frame({ pressed: ['right'] }));
    runUntil(runner, () => NEUTRAL_FRAME, () => runner.stopIndex !== null);
    expect(runner.detourCount).toBe(0);
    const first = runner.stopIndex!;

    // First client: only their part comes out, then the van drives on.
    driveTo(runner, state, () => state.current === 'DELIVERY');
    expect(runner.stopIndex).toBe(first);
    runner.update(STEP, frame({ pressed: ['a'] }));
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current !== 'DELIVERY');
    expect(state.current).toBe('DRIVING');
    expect(runner.servedCount).toBe(1);
    const firstPart = runner.levelOrder.stops[first]!.reduce((n, line) => n + line.quantity, 0);
    expect(runner.inventory.totalLoaded).toBe(runner.inventory.totalRequired - firstPart);
    expect(events).toContainEqual({ type: 'say', line: 'tourNext' });
    expect(events).toContainEqual({ type: 'friendMet', friend: SHOPS[runner.stops[first]!.shop].keeper });

    // Second client, then the end of the trip.
    expect(runner.stopIndex).toBe(1 - first);
    driveTo(runner, state, () => state.current === 'DELIVERY');
    runner.update(STEP, frame({ pressed: ['a'] }));
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'MISSION_COMPLETE');
    expect(runner.servedCount).toBe(2);
    const delivered = events.find((e) => e.type === 'missionComplete');
    expect(delivered && 'delivered' in delivered ? delivered.delivered.length : 0).toBe(runner.inventory.totalRequired);
  });

  it('is a plain trip when the mission has no partner', () => {
    const state = new GameState();
    const runner = new MissionRunner(MISSION_001, 6, state, () => {}, undefined, undefined, { partner: null });
    expect(runner.isTour).toBe(false);
  });
});

describe('MissionRunner — level crossing', () => {
  it('holds the truck before the rails while the train passes, then lets it go on', () => {
    let shows = 0;
    for (const mission of MISSIONS.filter((m) => m.vehicle === 'truck')) {
      for (const level of VEHICLE_LEVELS.truck) {
        const { state, runner } = setup(mission, level);
        runner.begin();
        loadAndGo(runner, state);
        let held: { segmentId: string; from: number } | null = null;
        driveTo(runner, state, () => {
          const show = runner.crossing;
          if (show && show.time > GAMEPLAY.crossing.barriersDown && show.time < GAMEPLAY.crossing.release && runner.segmentId === show.segmentId) {
            // During the show the truck never goes past its stop before the rails.
            expect(runner.drive.s).toBeLessThanOrEqual(show.from - GAMEPLAY.crossing.stopBefore + 0.05);
            if (!held) shows++;
            held = show;
          }
          return state.current === 'DELIVERY' || state.current === 'MISSION_COMPLETE';
        });
        // The mission still ends: the crossing never blocks the road (GDD §27).
        expect(['DELIVERY', 'MISSION_COMPLETE', 'ARRIVAL']).toContain(state.current);
      }
    }
    expect(shows, 'some play meets a level crossing').toBeGreaterThan(0);
  });

  it('shows a slow train that whistles, and lifts the barriers only once it has left the road', () => {
    const c = GAMEPLAY.crossing;
    const speed = (2 * c.trainRun) / (c.trainTo - c.trainFrom);
    expect(speed).toBeLessThanOrEqual(6);
    const at = (time: number): number => -c.trainRun + speed * (time - c.trainFrom);
    const trainTail = 4.5; // behind the locomotive's centre, wagon included (m)
    expect(at(c.barriersLift) - trainTail).toBeGreaterThan(VEHICLES.truck.roadWidth / 2);
    const whistles = c.cues.filter((cue) => cue.effect === 'whistle');
    expect(whistles.length).toBeGreaterThan(0);
    for (const cue of whistles) expect(at(cue.at), 'whistles before the road').toBeLessThan(0);
  });
});

describe('MissionRunner — car wash show', () => {
  it('stops the van in the middle of the wash, plays every step with a sound and two sentences, then goes on', () => {
    let shows = 0;
    for (const mission of MISSIONS.filter((m) => m.vehicle === 'truck')) {
      for (const level of [1, 2, 3] as const) {
        const { state, runner, events } = setup(mission, level);
        runner.begin();
        loadAndGo(runner, state);
        let seen: { segmentId: string; from: number } | null = null;
        driveTo(runner, state, () => {
          const show = runner.show;
          if (show?.kind === 'wash' && show.time > 2 && runner.segmentId === show.segmentId) {
            const wash = runner.network.segment(show.segmentId).landmarks!.find((l) => l.from === show.from)!;
            // Held in the middle of the wash while the show plays (never past it).
            expect(runner.drive.s).toBeLessThanOrEqual((wash.from + wash.to) / 2 + 0.05);
            if (!seen) shows++;
            seen = show;
          }
          return state.current === 'DELIVERY' || state.current === 'MISSION_COMPLETE';
        });
        if (seen) {
          for (const effect of ['foam', 'scrub', 'rinse', 'sparkle'] as const) expect(events).toContainEqual({ type: 'effect', effect });
          expect(events).toContainEqual({ type: 'say', line: 'washHello' });
          expect(events).toContainEqual({ type: 'say', line: 'washClean' });
        }
        expect(['DELIVERY', 'MISSION_COMPLETE', 'ARRIVAL']).toContain(state.current);
      }
    }
    expect(shows, 'some play meets a car wash').toBeGreaterThan(0);
  });

  it('keeps its sentences at least the calm gap apart (§31), within the show', () => {
    for (const show of [GAMEPLAY.wash, GAMEPLAY.crossing]) {
      const times = show.cues.filter((cue) => cue.line).map((cue) => cue.at);
      times.slice(1).forEach((at, i) => expect(at - times[i]!).toBeGreaterThanOrEqual(AUDIO.minGapBetweenLines + 2));
      for (const cue of show.cues) expect(cue.at).toBeLessThan(show.duration);
    }
  });
});

describe('MissionRunner — Mission 002 (train)', () => {
  /** Loads this play's order (level 2: three items in this first play) and leaves the station. */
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

  it('passes the station once when ↑ is held, then always stops: never a failure (GDD §8.4)', () => {
    const { state, runner, events } = departed();
    const holdUp = (): InputFrame => frame({ held: ['up'] });
    runUntil(runner, holdUp, () => runner.stationPasses === 1);
    expect(events).toContainEqual({ type: 'say', line: 'anotherLap' });

    // Still holding ↑: the second time, the assisted stop takes over.
    runUntil(runner, holdUp, () => state.current === 'DELIVERY');
    expect(state.current).toBe('DELIVERY');
    expect(runner.stationPasses).toBe(GAMEPLAY.maxStationPasses);

    runner.update(STEP, frame({ pressed: ['a'] }));
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'MISSION_COMPLETE');
    const delivered = runner.levelOrder.order.flatMap((line) => Array.from({ length: line.quantity }, () => line.productId));
    delivered.forEach((_, i) => expect(events).toContainEqual({ type: 'say', line: `count${i + 1}`, priority: true }));
    expect(events).toContainEqual({ type: 'missionComplete', missionId: 'mission-002', delivered });
  });

  it('stays exactly on its rails, even with the stick held, and whistles on A', () => {
    const { state, runner, events } = departed();
    runner.update(STEP, frame({ pressed: ['a'] }));
    expect(events).toContainEqual({ type: 'honk' });
    runUntil(
      runner,
      (t) => frame({ held: ['up'], steer: Math.sin(t) > 0 ? 1 : -1 }),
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

const FUZZ_CASES = MISSIONS.flatMap((m) => VEHICLE_LEVELS[m.vehicle].map((level) => [m.id, level, m] as const));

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
          const buttons = (['a', 'b', 'y', 'up', 'down', 'left', 'right'] as const).filter(() => random() < 0.25);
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

describe('training drive (free, endless road)', () => {
  it('sets off at once, never ends, asks nothing at forks, and the pause leads back home', () => {
    const state = new GameState();
    state.go('MISSION_MAP');
    const events: MissionEvent[] = [];
    const runner = new MissionRunner(TRAINING_MISSIONS.truck, 1, state, (e) => events.push(e));
    runner.beginFree();
    expect(state.current).toBe('DRIVING');
    let forks = 0;
    let t = 0;
    while (forks < 3 && t < 400) {
      if (state.current === 'ROUTE_DECISION' && runner.chosenBranch === null) {
        forks += 1;
        runner.update(STEP, frame({ pressed: [forks % 2 ? 'left' : 'right'] }));
      } else runner.update(STEP, frame({ held: ['up'] }));
      expect(['DRIVING', 'ROUTE_DECISION']).toContain(state.current);
      t += STEP;
    }
    expect(forks).toBe(3);
    expect(runner.forkCount).toBeGreaterThanOrEqual(2); // the last fork is still ahead when the loop stops
    expect(runner.detourCount).toBe(0);
    expect(events.some((event) => event.type === 'say')).toBe(false);
    state.pause();
    state.quitToMap();
    expect(state.current).toBe('MISSION_MAP');
  });
});

describe('training helpers on the drive', () => {
  it('puts a parcel ahead that is picked up by driving over it, and takes a road at a fork', () => {
    const state = new GameState();
    state.go('MISSION_MAP');
    const runner = new MissionRunner(TRAINING_MISSIONS.truck, 1, state, () => {});
    runner.beginFree();
    runner.placeParcel('iceCream');
    runUntil(runner, () => NEUTRAL_FRAME, () => runner.fallenItems.length > 0, 5);
    const parcel = runner.fallenItems[0]!;
    // Drive straight over it (steering towards its side of the road).
    runUntil(
      runner,
      () => frame({ steer: Math.sign(parcel.lateral - runner.drive.lateral) * (Math.abs(parcel.lateral - runner.drive.lateral) > 0.2 ? 1 : 0) }),
      () => runner.catchCount > 0 || runner.drive.s > parcel.s + 1,
      30,
    );
    expect(runner.catchCount).toBe(1);
    // At the next fork, nobody chooses: the training takes a road.
    runUntil(runner, () => NEUTRAL_FRAME, () => state.current === 'ROUTE_DECISION', 120);
    runner.chooseAnyRoad();
    runUntil(runner, () => NEUTRAL_FRAME, () => runner.forkCount > 0, 60);
    expect(runner.forkCount).toBe(1);
  });
});

describe('village behind the menu', () => {
  it('is never under the snow, while missions keep their winter', () => {
    let winters = 0;
    for (const mission of MISSIONS) {
      for (const level of VEHICLE_LEVELS[mission.vehicle]) {
        const { state, runner } = setup(mission, level);
        if (runner.route.currentAmbiance === 'winter') winters += 1;
        runner.showVillage();
        expect(runner.route.currentAmbiance, `${mission.id} level ${level}`).not.toBe('winter');
        // The mission still starts normally from there.
        runner.begin();
        expect(state.current).toBe('ORDER_PRESENTATION');
        expect(runner.network.has(runner.segmentId)).toBe(true);
      }
    }
    expect(winters).toBeGreaterThan(0);
  });
});
