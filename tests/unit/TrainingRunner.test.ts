import { describe, expect, it } from 'vitest';
import { GAMEPLAY } from '../../src/config/gameplay';
import { TrainingRunner, type TrainingEvent, type TrainingObservation } from '../../src/game/training/TrainingRunner';
import { TRAINING_STEPS } from '../../src/game/training/training';
import { NEUTRAL_FRAME, type InputFrame } from '../../src/input/InputActions';
import { STEP, frame } from './helpers';

const config = GAMEPLAY.training;
const road: TrainingObservation = { deciding: false, forks: 0, catches: 0 };

/** Runs the training for `seconds` with the same input; returns every event. */
function run(training: TrainingRunner, seconds: number, input: InputFrame = NEUTRAL_FRAME, seen: TrainingObservation = road): TrainingEvent[] {
  const events: TrainingEvent[] = [];
  for (let t = 0; t < seconds; t += STEP) events.push(...training.update(STEP, input, seen));
  return events;
}

/** The gesture that passes each step at once. */
function gesture(training: TrainingRunner): { input: InputFrame; seen: TrainingObservation } {
  switch (training.step!.action) {
    case 'accelerate':
      return { input: frame({ held: ['a'] }), seen: road };
    case 'slowDown':
      return { input: frame({ held: ['b'] }), seen: road };
    case 'horn':
      return { input: frame({ pressed: ['x'] }), seen: road };
    case 'steer':
      return { input: frame({ steer: 1 }), seen: road };
    case 'fork':
      return { input: NEUTRAL_FRAME, seen: { ...road, forks: 1 } };
    case 'pickUp':
      return { input: NEUTRAL_FRAME, seen: { ...road, catches: 1 } };
  }
}

describe('TrainingRunner (one gesture at a time, never a failure)', () => {
  it('teaches the train first, then the van', () => {
    expect(TRAINING_STEPS[0]!.vehicle).toBe('train');
    expect(TRAINING_STEPS.at(-1)!.vehicle).toBe('truck');
    const vehicles = TRAINING_STEPS.map((step) => step.vehicle);
    expect(vehicles.indexOf('truck')).toBe(vehicles.lastIndexOf('train') + 1);
  });

  it('welcomes, asks, says bravo after the gesture, then asks the next one', () => {
    const training = new TrainingRunner(config);
    expect(training.start()).toEqual([
      { type: 'say', line: 'trainingWelcome' },
      { type: 'say', line: 'trainingAccelerate' },
    ]);
    expect(run(training, 0.5, frame({ held: ['a'] }))).toEqual([]);
    const bravo = run(training, config.holdToPass, frame({ held: ['a'] }));
    expect(bravo).toContainEqual({ type: 'say', line: 'trainingGood' });
    expect(training.phase).toBe('bravo');
    // At least 3 s before the next sentence (GDD §31).
    expect(config.between).toBeGreaterThanOrEqual(3);
    const next = run(training, config.between + STEP);
    expect(next).toEqual([{ type: 'say', line: 'trainingSlowDown' }]);
    expect(training.step!.action).toBe('slowDown');
  });

  it('pulses the button after a while and passes the step by itself: nothing ever blocks', () => {
    const training = new TrainingRunner(config);
    training.start();
    run(training, config.hintAfter + STEP);
    expect(training.hint).toBe(true);
    const events = run(training, config.autoPassAfter - config.hintAfter);
    expect(events.some((e) => e.type === 'say' && e.line === 'trainingGood')).toBe(false); // no bravo for nothing
    expect(training.phase).toBe('bravo');
  });

  it('switches to the van, puts the parcel on the road, and finishes with "you are ready"', () => {
    const training = new TrainingRunner(config);
    const events = [...training.start()];
    let guard = 0;
    while (training.phase !== 'over' && guard++ < 50) {
      if (training.phase === 'step') {
        const { input, seen } = gesture(training);
        events.push(...run(training, Math.max(config.holdToPass, config.steerToPass) + 0.1, input, seen));
      } else {
        events.push(...run(training, Math.max(config.between, config.finish) + 0.1));
      }
    }
    expect(training.phase).toBe('over');
    expect(events.filter((e) => e.type === 'switchVehicle')).toEqual([{ type: 'switchVehicle', vehicle: 'truck' }]);
    expect(events).toContainEqual({ type: 'placeParcel' });
    expect(events).toContainEqual({ type: 'say', line: 'trainingDone' });
    expect(events.at(-1)).toEqual({ type: 'finished' });
  });

  it('takes a road by itself when a fork waits too long', () => {
    const training = new TrainingRunner(config);
    training.start();
    // Learning to accelerate when a fork comes: the road is taken soon.
    const soon = run(training, config.hintAfter + STEP, NEUTRAL_FRAME, { ...road, deciding: true });
    expect(soon).toContainEqual({ type: 'chooseRoad' });
  });

  it('gives the fork step more time before choosing for the child', () => {
    const steps = [{ action: 'fork', vehicle: 'truck', line: 'trainingFork' }] as const;
    const training = new TrainingRunner(config, steps);
    training.start();
    expect(run(training, config.hintAfter + STEP, NEUTRAL_FRAME, { ...road, deciding: true })).toEqual([]);
    expect(training.hint).toBe(true);
    expect(run(training, config.autoPassAfter, NEUTRAL_FRAME, { ...road, deciding: true })).toContainEqual({ type: 'chooseRoad' });
  });
});
