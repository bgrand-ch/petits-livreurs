import type { EffectId } from '../../config/audio';
import type { VehicleId } from '../../config/driving';
import type { GAMEPLAY } from '../../config/gameplay';
import type { InputFrame } from '../../input/InputActions';
import type { LineId } from '../dialogue/lines';
import { TRAINING_STEPS, type TrainingStep } from './training';

export type TrainingConfig = (typeof GAMEPLAY)['training'];

/** What the training asks of the rest of the game (the app plays it, the runner drives). */
export type TrainingEvent =
  | { readonly type: 'say'; readonly line: LineId }
  | { readonly type: 'effect'; readonly effect: EffectId }
  /** Next part: the same road, now with this vehicle. */
  | { readonly type: 'switchVehicle'; readonly vehicle: VehicleId }
  /** Put the parcel on the road ahead, for the pick-up step. */
  | { readonly type: 'placeParcel' }
  /** A fork waited too long: take a road, nothing ever blocks. */
  | { readonly type: 'chooseRoad' }
  /** "You are ready!" is over: back to the menu, the missions are open. */
  | { readonly type: 'finished' };

/** What the training watches in the drive (read from the mission runner each step). */
export interface TrainingObservation {
  /** The vehicle waits at a fork for a choice. */
  readonly deciding: boolean;
  /** Forks passed so far, and fallen items picked up so far. */
  readonly forks: number;
  readonly catches: number;
  /** Metres to the next fork when one is on the road ahead, else null. */
  readonly forkAhead: number | null;
  /** Metres to the parcel lying on the road ahead, else null. */
  readonly parcelAhead: number | null;
  /** Metres to the nearest friendly animal ahead, else null; and whether one is close enough to hear the horn. */
  readonly animalAhead: number | null;
  readonly animalInReach: boolean;
}

export type TrainingPhase = 'step' | 'bravo' | 'done' | 'over';

/**
 * The training's step by step (user request): it asks for one gesture at a time, says "bravo",
 * then asks for the next one. Never a failure, never a wait: the button pulses after a while,
 * and the step passes by itself if nothing happens. Pure logic: the app plays its events.
 */
export class TrainingRunner {
  private index = 0;
  private phaseNow: TrainingPhase = 'step';
  private time = 0;
  private progress = 0;
  private timer = 0;
  private decidingTime = 0;
  /** The parcel of the next step is already on the road (put there during the tick). */
  private parcelPlaced = false;
  private baseline: { forks: number; catches: number } | null = null;

  constructor(
    private readonly config: TrainingConfig,
    private readonly steps: readonly TrainingStep[] = TRAINING_STEPS,
  ) {
    if (steps.length === 0) throw new Error('The training needs at least one step');
  }

  /** The step being asked, or null once every step is done. */
  get step(): TrainingStep | null {
    return this.phaseNow === 'done' || this.phaseNow === 'over' ? null : (this.steps[this.index] ?? null);
  }
  get stepIndex(): number {
    return this.index;
  }
  get stepCount(): number {
    return this.steps.length;
  }
  get phase(): TrainingPhase {
    return this.phaseNow;
  }
  /** The vehicle of the current part. */
  get vehicle(): VehicleId {
    return this.steps[Math.min(this.index, this.steps.length - 1)]!.vehicle;
  }
  /** The star card's button shows (after the same short celebration as a mission's). */
  get choicesVisible(): boolean {
    return this.phaseNow === 'done' && this.timer <= 0;
  }
  /** The asked button pulses gently (help) when nothing happens for a while (GDD §3.5). */
  get hint(): boolean {
    if (this.phaseNow !== 'step') return false;
    return this.step?.action === 'fork' ? this.decidingTime >= this.config.hintAfter : this.time >= this.config.hintAfter;
  }

  /** Starts from the first step: the welcome, then the first gesture. */
  start(): TrainingEvent[] {
    this.index = 0;
    this.enterStep();
    return [{ type: 'say', line: 'trainingWelcome' }, ...this.stepEvents()];
  }

  update(dt: number, frame: InputFrame, seen: TrainingObservation): TrainingEvent[] {
    const events: TrainingEvent[] = [];
    if (this.phaseNow === 'over') return events;

    // A fork never waits for long: during the fork step the child has time to choose; at any
    // other moment (a fork met while learning something else) the road is taken a little sooner.
    if (seen.deciding) {
      this.decidingTime += dt;
      const limit = this.step?.action === 'fork' ? this.config.autoPassAfter : this.config.hintAfter;
      if (this.decidingTime >= limit) {
        this.decidingTime = 0;
        events.push({ type: 'chooseRoad' });
      }
    } else {
      this.decidingTime = 0;
    }

    switch (this.phaseNow) {
      case 'step':
        this.updateStep(dt, frame, seen, events);
        break;
      case 'bravo': {
        // The tick stays until the next goal on the road is near (user request, the whole training),
        // or after a while anyway: nothing ever blocks.
        this.timer -= dt;
        this.time += dt;
        const goal = goalAhead(this.steps[this.index + 1], seen);
        const ready = goal === undefined || (goal !== null && goal <= this.config.goalApproach) || this.time >= this.config.longestBravo;
        if (this.timer <= 0 && ready) this.next(events);
        break;
      }
      case 'done':
        // The star card stays, like at the end of a mission; once its button shows, A (or B) goes on.
        this.timer = Math.max(0, this.timer - dt);
        if (this.timer <= 0 && (frame.pressed.a || frame.pressed.b)) {
          this.phaseNow = 'over';
          events.push({ type: 'finished' });
        }
        break;
    }
    return events;
  }

  private updateStep(dt: number, frame: InputFrame, seen: TrainingObservation, events: TrainingEvent[]): void {
    const step = this.steps[this.index]!;
    this.baseline ??= { forks: seen.forks, catches: seen.catches };
    this.time += dt;
    if (this.passed(step, dt, frame, seen)) {
      // A parcel picked up already has its own "bravo" (the cargo line): no second one.
      if (step.action !== 'pickUp') events.push({ type: 'say', line: 'trainingGood' });
      events.push({ type: 'effect', effect: 'validate' });
      this.enterBravo(this.config.between, events);
    } else if (step.action !== 'fork' && this.time >= this.config.autoPassAfter) {
      // Nothing happened: the step passes quietly (no "bravo" for what was not done).
      this.enterBravo(this.config.between / 2, events);
    }
  }

  private passed(step: TrainingStep, dt: number, frame: InputFrame, seen: TrainingObservation): boolean {
    const baseline = this.baseline!;
    switch (step.action) {
      case 'accelerate':
        if (frame.held.up) this.progress += dt;
        return this.progress >= this.config.holdToPass;
      case 'slowDown':
        if (frame.held.down) this.progress += dt;
        return this.progress >= this.config.holdToPass;
      case 'horn':
        // The horn counts when an animal is close enough to hop (or when none is in sight: never blocks).
        return frame.pressed.a && (seen.animalInReach || seen.animalAhead === null);
      case 'steer':
        if (frame.steer !== 0) this.progress += dt;
        return this.progress >= this.config.steerToPass;
      case 'fork':
        return seen.forks > baseline.forks;
      case 'pickUp':
        return seen.catches > baseline.catches;
    }
  }

  private next(events: TrainingEvent[]): void {
    const previous = this.steps[this.index]!;
    this.index += 1;
    const step = this.steps[this.index];
    if (!step) {
      this.phaseNow = 'done';
      this.timer = this.config.finish;
      events.push({ type: 'say', line: 'trainingDone' }, { type: 'effect', effect: 'star' });
      return;
    }
    if (step.vehicle !== previous.vehicle) events.push({ type: 'switchVehicle', vehicle: step.vehicle }, { type: 'say', line: 'trainingVan' });
    this.enterStep();
    events.push(...this.stepEvents());
  }

  /** A success (or a step passed by itself): the tick shows; the next step's goal is put on the road. */
  private enterBravo(seconds: number, events: TrainingEvent[]): void {
    this.phaseNow = 'bravo';
    this.timer = seconds;
    this.time = 0;
    if (this.steps[this.index + 1]?.action === 'pickUp') {
      events.push({ type: 'placeParcel' });
      this.parcelPlaced = true;
    }
  }

  private enterStep(): void {
    this.phaseNow = 'step';
    this.time = 0;
    this.progress = 0;
    this.baseline = null;
  }

  private stepEvents(): TrainingEvent[] {
    const step = this.steps[this.index]!;
    const events: TrainingEvent[] = [{ type: 'say', line: step.line }];
    if (step.action === 'pickUp' && !this.parcelPlaced) events.push({ type: 'placeParcel' });
    this.parcelPlaced = false;
    return events;
  }
}

/**
 * How far the goal of `step` lies on the road: metres, null while it is not in sight, undefined
 * when the step has no goal on the road (a button to press).
 */
function goalAhead(step: TrainingStep | undefined, seen: TrainingObservation): number | null | undefined {
  if (step?.action === 'fork') return seen.forkAhead;
  if (step?.action === 'pickUp') return seen.parcelAhead;
  if (step?.action === 'horn') return seen.animalAhead;
  return undefined;
}
