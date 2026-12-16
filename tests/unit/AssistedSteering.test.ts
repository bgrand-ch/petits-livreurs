import { describe, expect, it } from 'vitest';
import { DRIVING } from '../../src/config/driving';
import { initialDrive, laneOffsets, stepDrive, type DriveCommand, type DriveState } from '../../src/game/driving/AssistedSteering';
import { STEP, seededRandom } from './helpers';

const LOOP = { length: 200, closed: true };
const idle: DriveCommand = { steer: 0, accelerate: false, brake: false };

function run(seconds: number, command: DriveCommand | ((t: number) => DriveCommand), start = initialDrive()): DriveState[] {
  const states: DriveState[] = [];
  let state = start;
  for (let t = 0; t < seconds; t += STEP) {
    state = stepDrive(state, typeof command === 'function' ? command(t) : command, LOOP, DRIVING, STEP);
    states.push(state);
  }
  return states;
}

describe('assisted driving', () => {
  it('always moves forward without any input (cruise speed)', () => {
    const states = run(10, idle);
    const last = states.at(-1)!;
    expect(last.speed).toBeCloseTo(DRIVING.cruiseSpeed, 5);
    expect(last.distance).toBeGreaterThan(15);
  });

  it('goes no further than the grass verge, even with steering held for a minute', () => {
    for (const steer of [-1, 1]) {
      for (const s of run(60, { steer, accelerate: true, brake: false })) {
        expect(Math.abs(s.lateral)).toBeLessThanOrEqual(DRIVING.vergeLateral);
      }
    }
    expect(DRIVING.maxLateral).toBeLessThan(DRIVING.roadWidth / 2);
  });

  it('is slower on the verge and glides back onto the road after a while (GDD §8.3)', () => {
    // A long press to the right reaches the verge, then the child lets go.
    const states = run(12, (t) => ({ steer: t < 2.5 ? 1 : 0, accelerate: true, brake: false }));
    const onVerge = states.filter((s) => s.offRoad > 0);
    expect(onVerge.length).toBeGreaterThan(0);
    // The grass slows the truck down softly, without a jolt.
    for (const s of onVerge.filter((v) => v.offRoad > 1.5)) expect(s.speed).toBeLessThanOrEqual(DRIVING.vergeMaxSpeed + 0.05);
    const last = states.at(-1)!;
    expect(last.offRoad).toBe(0);
    expect(Math.abs(last.lateral)).toBeLessThanOrEqual(DRIVING.maxLateral + 1e-6);
  });

  it('keeps to the road where the verge is closed (bridge, tunnel, fork, arrival)', () => {
    for (const s of run(10, { steer: 1, accelerate: true, brake: false, verge: false })) {
      expect(Math.abs(s.lateral)).toBeLessThanOrEqual(DRIVING.maxLateral);
    }
  });

  it('never reverses and never exceeds the speed limit', () => {
    const random = seededRandom(7);
    const states = run(120, () => ({
      steer: random() * 2 - 1,
      accelerate: random() > 0.5,
      brake: random() > 0.7,
    }));
    for (const s of states) {
      expect(s.speed).toBeGreaterThanOrEqual(0);
      expect(s.speed).toBeLessThanOrEqual(DRIVING.maxSpeed);
    }
  });

  it('slows gradually to a walking pace with B, never stops, keeps the speed a while, then returns to the standard one', () => {
    const cruising = run(5, idle).at(-1)!;
    expect(cruising.speed).toBeCloseTo(DRIVING.cruiseSpeed, 5);
    const halfway = run(0.5, { ...idle, brake: true }, cruising).at(-1)!;
    expect(halfway.speed).toBeLessThan(DRIVING.cruiseSpeed);
    expect(halfway.speed).toBeGreaterThan(DRIVING.minSpeed); // gradual, not all or nothing
    const slow = run(5, { ...idle, brake: true }, cruising).at(-1)!;
    expect(slow.speed).toBeCloseTo(DRIVING.minSpeed, 5);
    // Kept for a few seconds after the button is released…
    expect(run(DRIVING.speedReturnDelay - 0.5, idle, slow).at(-1)!.speed).toBeCloseTo(DRIVING.minSpeed, 5);
    // …then it glides back to the standard speed (an accidental press never frustrates).
    expect(run(DRIVING.speedReturnDelay + 8, idle, slow).at(-1)!.speed).toBeCloseTo(DRIVING.cruiseSpeed, 5);
    const faster = run(1, { ...idle, accelerate: true }, slow).at(-1)!;
    expect(faster.chosenSpeed).toBeGreaterThan(DRIVING.minSpeed);
    expect(faster.chosenSpeed).toBeLessThan(DRIVING.maxSpeed); // one second does not reach the top
  });

  it('ramps up to top speed in at least 1.5 s (GDD §31)', () => {
    const cruising = run(5, idle).at(-1)!;
    const states = run(5, { ...idle, accelerate: true }, cruising);
    const reached = states.findIndex((s) => s.speed >= DRIVING.maxSpeed - 1e-9);
    expect(reached * STEP).toBeGreaterThanOrEqual(1.5);
  });

  it('spreads the lanes evenly inside the comfort zone', () => {
    const lanes = laneOffsets(DRIVING);
    expect(lanes).toHaveLength(DRIVING.lanes);
    expect(lanes[0]).toBeCloseTo(-DRIVING.maxLateral, 9);
    expect(lanes.at(-1)).toBeCloseTo(DRIVING.maxLateral, 9);
    expect(lanes[(lanes.length - 1) / 2]).toBeCloseTo(0, 9);
    const spacing = lanes[1]! - lanes[0]!;
    for (let i = 1; i < lanes.length; i++) expect(lanes[i]! - lanes[i - 1]!).toBeCloseTo(spacing, 9);
  });

  it('changes one lane per short tap and then stays in that lane', () => {
    const lanes = laneOffsets(DRIVING);
    const centre = (lanes.length - 1) / 2;
    let state = run(3, idle).at(-1)!;
    // Tap right up to the right edge, one lane at a time.
    for (let lane = centre + 1; lane < lanes.length; lane++) {
      state = run(STEP, { ...idle, steer: 1 }, state).at(-1)!;
      const settled = run(10, idle, state);
      // Once there, the truck stays in its lane: no pull back to the centre.
      for (const s of settled.slice(-300)) expect(s.lateral).toBeCloseTo(lanes[lane]!, 3);
      state = settled.at(-1)!;
    }
    // A tap towards the edge it is already on changes nothing.
    state = run(STEP, { ...idle, steer: 1 }, state).at(-1)!;
    expect(run(10, idle, state).at(-1)!.lateral).toBeCloseTo(DRIVING.maxLateral, 3);
    // One tap back goes to the neighbouring lane only.
    state = run(STEP, { ...idle, steer: -1 }, state).at(-1)!;
    expect(run(10, idle, state).at(-1)!.lateral).toBeCloseTo(lanes.at(-2)!, 3);
  });

  it('releasing the stick never pulls the truck back where it came from', () => {
    const cruising = run(3, idle).at(-1)!;
    let state = cruising;
    for (const s of run(0.4, { ...idle, steer: -1 }, cruising)) state = s; // Released between two lanes.
    const lanes = laneOffsets(DRIVING);
    const nextLeft = lanes.findLast((lane) => lane < state.lateral)!;
    expect(state.lateral).toBeGreaterThan(nextLeft);
    const states = run(10, idle, state);
    for (let i = 1; i < states.length; i++) expect(states[i]!.lateral).toBeLessThanOrEqual(states[i - 1]!.lateral + 1e-9);
    expect(states.at(-1)!.lateral).toBeCloseTo(nextLeft, 3);
  });

  it('does not slide sideways while stopped', () => {
    const stopped = { ...initialDrive(), lane: DRIVING.maxLateral };
    // Held at an assisted stop (fork, arrival): no speed, so no sideways slide.
    expect(run(5, { ...idle, stopAt: 0 }, stopped).at(-1)!.lateral).toBe(0);
  });

  it('assisted stop halts exactly at the stop point and stays there', () => {
    const states = run(30, { ...idle, accelerate: true, stopAt: 40 });
    const last = states.at(-1)!;
    expect(last.s).toBeCloseTo(40, 6);
    expect(last.speed).toBe(0);
    for (const s of states) expect(s.s).toBeLessThanOrEqual(40);
  });

  it('ignores a stop point that is already behind (never moves backwards)', () => {
    const ahead = run(10, idle).at(-1)!;
    const next = stepDrive(ahead, { ...idle, stopAt: ahead.s - 5 }, LOOP, DRIVING, STEP);
    expect(next.s).toBeGreaterThan(ahead.s);
  });

  it('does not get stuck after ten idle minutes', () => {
    const last = run(600, idle).at(-1)!;
    expect(last.speed).toBeCloseTo(DRIVING.cruiseSpeed, 5);
  });
});
