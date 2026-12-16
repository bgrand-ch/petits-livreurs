import { describe, expect, it } from 'vitest';
import { GAMEPLAY } from '../../src/config/gameplay';
import { TrainingRunner, type TrainingEvent, type TrainingObservation } from '../../src/game/training/TrainingRunner';
import { TRAINING_STEPS } from '../../src/game/training/training';
import { NEUTRAL_FRAME, type InputFrame } from '../../src/input/InputActions';
import { STEP, frame } from './helpers';

const config = GAMEPLAY.training;
/** On the road, a fork close ahead (the fork step can start at once). */
const road: TrainingObservation = { deciding: false, forks: 0, catches: 0, forkAhead: 10, parcelAhead: 10, animalAhead: 8, animalInReach: true };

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
      return { input: frame({ held: ['up'] }), seen: road };
    case 'slowDown':
      return { input: frame({ held: ['down'] }), seen: road };
    case 'horn':
      return { input: frame({ pressed: ['a'] }), seen: road };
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
    expect(run(training, 0.5, frame({ held: ['up'] }))).toEqual([]);
    const bravo = run(training, config.holdToPass, frame({ held: ['up'] }));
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
      } else if (training.phase === 'done') {
        // The star card waits for the child: nothing happens until its button shows and A is pressed.
        events.push(...run(training, config.finish + 5));
        expect(training.phase).toBe('done');
        expect(training.choicesVisible).toBe(true);
        events.push(...training.update(STEP, frame({ pressed: ['a'] }), road));
      } else {
        events.push(...run(training, config.between + 0.1));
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

  it('keeps the tick of a success until the fork is near, then shows the fork step', () => {
    const steps = TRAINING_STEPS.filter((step) => step.action === 'steer' || step.action === 'fork');
    const training = new TrainingRunner(config, steps);
    training.start();
    const far = { ...road, forkAhead: config.goalApproach + 30 };
    run(training, Math.max(config.holdToPass, config.steerToPass) + 0.1, frame({ steer: 1 }), far);
    expect(training.phase).toBe('bravo');
    run(training, config.between + 2, NEUTRAL_FRAME, far);
    expect(training.phase).toBe('bravo'); // the fork is still far: the tick stays
    run(training, 0.2, NEUTRAL_FRAME, { ...road, forkAhead: config.goalApproach - 1 });
    expect(training.step?.action).toBe('fork');
  });

  it('never waits for ever: with no fork in sight, the fork step comes after a while', () => {
    const steps = TRAINING_STEPS.filter((step) => step.action === 'steer' || step.action === 'fork');
    const training = new TrainingRunner(config, steps);
    training.start();
    const none = { ...road, forkAhead: null };
    run(training, Math.max(config.holdToPass, config.steerToPass) + 0.1, frame({ steer: 1 }), none);
    run(training, config.longestBravo + 0.5, NEUTRAL_FRAME, none);
    expect(training.step?.action).toBe('fork');
  });

  it('puts the parcel on the road during the tick, and asks for it once it is near (one rule for the training)', () => {
    const steps = TRAINING_STEPS.filter((step) => step.action === 'fork' || step.action === 'pickUp');
    const training = new TrainingRunner(config, steps);
    training.start();
    const far = { ...road, parcelAhead: config.goalApproach + 10 };
    run(training, 0.1, NEUTRAL_FRAME, far);
    const events = run(training, 0.2, NEUTRAL_FRAME, { ...far, forks: 1 });
    expect(training.phase).toBe('bravo');
    expect(events).toContainEqual({ type: 'placeParcel' });
    run(training, config.between + 2, NEUTRAL_FRAME, { ...far, forks: 1 });
    expect(training.phase).toBe('bravo'); // the parcel is still far: the tick stays
    const later = run(training, 0.2, NEUTRAL_FRAME, { ...road, forks: 1, parcelAhead: config.goalApproach - 1 });
    expect(training.step?.action).toBe('pickUp');
    expect(later).not.toContainEqual({ type: 'placeParcel' }); // put on the road once only
  });

  it('asks for the horn once an animal is near, and counts it when the animal can hop', () => {
    const steps = TRAINING_STEPS.filter((step) => step.action === 'slowDown' || step.action === 'horn');
    const training = new TrainingRunner(config, steps);
    training.start();
    const far = { ...road, animalAhead: config.goalApproach + 20, animalInReach: false };
    run(training, config.holdToPass + 0.1, frame({ held: ['down'] }), far);
    run(training, config.between + 2, NEUTRAL_FRAME, far);
    expect(training.phase).toBe('bravo'); // no animal near yet: the tick stays
    const coming = { ...road, animalAhead: config.goalApproach - 5, animalInReach: false };
    run(training, 0.2, NEUTRAL_FRAME, coming);
    expect(training.step?.action).toBe('horn');
    run(training, STEP, frame({ pressed: ['a'] }), coming);
    expect(training.phase).toBe('step'); // too far to hop: honk again a little later
    run(training, STEP, frame({ pressed: ['a'] }), { ...road, animalAhead: 6, animalInReach: true });
    expect(training.phase).toBe('bravo');
  });
});
