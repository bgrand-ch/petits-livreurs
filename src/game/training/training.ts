import type { VehicleId } from '../../config/driving';
import type { LineId } from '../dialogue/lines';

/** What the child learns in one step of the training: one button, one gesture. */
export type TrainingAction = 'accelerate' | 'slowDown' | 'horn' | 'steer' | 'fork' | 'pickUp';

export interface TrainingStep {
  readonly action: TrainingAction;
  /** The vehicle driven during this step: the train first (no steering), then the van. */
  readonly vehicle: VehicleId;
  /** The sentence that asks for the gesture. */
  readonly line: LineId;
}

/**
 * The training (user request: "Entraînement"), as data: the basic buttons with the train, then
 * steering, a fork and picking up a parcel with the van. Adding a step needs no new code unless
 * it teaches a new gesture.
 */
export const TRAINING_STEPS: readonly TrainingStep[] = [
  { action: 'accelerate', vehicle: 'train', line: 'trainingAccelerate' },
  { action: 'slowDown', vehicle: 'train', line: 'trainingSlowDown' },
  { action: 'horn', vehicle: 'train', line: 'trainingHorn' },
  { action: 'steer', vehicle: 'truck', line: 'trainingSteer' },
  { action: 'fork', vehicle: 'truck', line: 'trainingFork' },
  { action: 'pickUp', vehicle: 'truck', line: 'trainingPickUp' },
];
