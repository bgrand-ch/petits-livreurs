import { DRIVING, type DrivingConfig } from '../../config/driving';

/**
 * Assisted driving state along a path (GDD §8.2, §18.3). No physics: the truck follows the
 * centre line and the child moves it sideways between a few virtual lanes inside the road.
 */
export interface DriveState {
  /** Arc length along the current path. */
  readonly s: number;
  /** Signed offset from the centre line, positive to the right: on the road, or on the verge (±vergeLateral). */
  readonly lateral: number;
  /** Offset of the lane the truck settles into when the child is not steering. */
  readonly lane: number;
  /** Forward speed. Never negative: there is no reverse gear (GDD §27.5). */
  readonly speed: number;
  /** The speed the child has chosen (kept a while when the buttons are released). */
  readonly chosenSpeed: number;
  /** Time since the last press on A or B (the chosen speed then glides back to the standard one). */
  readonly speedIdle: number;
  /** Total distance travelled (drives wheel rotation). */
  readonly distance: number;
  /** Small visual yaw offset from the path direction, positive towards the right. */
  readonly yaw: number;
  /** Time spent on the grass verge so far (0 on the road). */
  readonly offRoad: number;
}

export interface DriveCommand {
  /** −1 (left) to 1 (right). */
  readonly steer: number;
  readonly accelerate: boolean;
  readonly brake: boolean;
  /** Optional arc length where the truck must come to a gentle, assisted stop. */
  readonly stopAt?: number | null;
  /** False where the verge is closed (bridge, tunnel, fork, arrival): the truck stays on the road. */
  readonly verge?: boolean;
}

export interface PathExtent {
  readonly length: number;
  readonly closed: boolean;
}

export const initialDrive = (s = 0, chosenSpeed: number = DRIVING.cruiseSpeed): DriveState => ({ s, lateral: 0, lane: 0, speed: 0, chosenSpeed, speedIdle: 0, distance: 0, yaw: 0, offRoad: 0 });

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const approach = (value: number, target: number, maxDelta: number): number =>
  value < target ? Math.min(target, value + maxDelta) : Math.max(target, value - maxDelta);

/** Lane centres, evenly spread across the comfort zone, from left (−) to right (+). */
export function laneOffsets(config: DrivingConfig): number[] {
  if (config.lanes <= 1) return [0];
  const spacing = (2 * config.maxLateral) / (config.lanes - 1);
  return Array.from({ length: config.lanes }, (_, i) => -config.maxLateral + i * spacing);
}

/** True when the truck is on the grass verge rather than on the road. */
export const isOnVerge = (lateral: number, config: DrivingConfig): boolean =>
  config.vergeLateral > config.maxLateral && Math.abs(lateral) > (config.maxLateral + config.vergeLateral) / 2;

/** Road lanes, plus one verge lane on each side where the verge is open. */
function reachableLanes(config: DrivingConfig, verge: boolean): number[] {
  const lanes = laneOffsets(config);
  return verge && config.vergeLateral > config.maxLateral ? [-config.vergeLateral, ...lanes, config.vergeLateral] : lanes;
}

/**
 * Lane the truck heads for while steering: the next lane centre in the steering direction,
 * so a short tap always changes lane and releasing never pulls the truck back.
 */
function laneAhead(lateral: number, direction: number, config: DrivingConfig, verge: boolean): number {
  const lanes = reachableLanes(config, verge);
  const epsilon = 1e-6;
  if (direction > 0) return lanes.find((lane) => lane > lateral + epsilon) ?? lanes.at(-1)!;
  return lanes.findLast((lane) => lane < lateral - epsilon) ?? lanes[0]!;
}

/** One fixed simulation step. Pure function: same inputs, same output. */
export function stepDrive(
  state: DriveState,
  command: DriveCommand,
  path: PathExtent,
  config: DrivingConfig,
  dt: number,
): DriveState {
  const speedIdle = command.accelerate || command.brake ? 0 : state.speedIdle + dt;
  const chosenSpeed = nextChosenSpeed({ ...state, speedIdle }, command, config, dt);
  const speed = nextSpeed({ ...state, chosenSpeed }, command, config, dt);
  const { lateral, lane, yaw } = nextLateral(state, command, speed, config, dt);
  const offRoad = isOnVerge(lateral, config) ? state.offRoad + dt : 0;

  let s = state.s + speed * dt;
  const stopAt = activeStop(state, command);
  if (stopAt !== null) {
    // Snap onto the stop point once close enough; never move backwards.
    s = stopAt - state.s <= config.stopSnapDistance ? stopAt : Math.min(s, stopAt);
  }
  s = path.closed ? ((s % path.length) + path.length) % path.length : Math.min(s, path.length);

  return { s, lateral, lane, speed, chosenSpeed, speedIdle, distance: state.distance + speed * dt, yaw, offRoad };
}

/** A stop point only applies when it is ahead of (or at) the truck. */
function activeStop(state: DriveState, command: DriveCommand): number | null {
  return command.stopAt != null && command.stopAt >= state.s ? command.stopAt : null;
}

/**
 * A held raises the chosen speed, B lowers it, gradually; released, it stays a few seconds, then
 * glides back to the standard speed.
 */
function nextChosenSpeed(state: DriveState, command: DriveCommand, config: DrivingConfig, dt: number): number {
  let chosen = state.chosenSpeed;
  if (command.accelerate) chosen += config.throttleRate * dt;
  if (command.brake) chosen -= config.slowDownRate * dt;
  if (state.speedIdle > config.speedReturnDelay) chosen = approach(chosen, config.cruiseSpeed, config.speedReturnRate * dt);
  return clamp(chosen, config.minSpeed, config.maxSpeed);
}

function nextSpeed(state: DriveState, command: DriveCommand, config: DrivingConfig, dt: number): number {
  let target = Math.min(config.maxSpeed, state.chosenSpeed * config.speedBoost);
  if (isOnVerge(state.lateral, config)) target = Math.min(target, config.vergeMaxSpeed); // Grass is slower.
  const rate = state.speed < target ? config.acceleration : config.coastDeceleration;
  let speed = approach(state.speed, target, rate * dt);

  const stopAt = activeStop(state, command);
  if (stopAt !== null) {
    const remaining = stopAt - state.s;
    // Speed envelope of a constant, comfortable deceleration ending exactly at the stop point.
    speed = remaining <= config.stopSnapDistance ? 0 : Math.min(speed, Math.sqrt(2 * config.assistedStopDeceleration * remaining));
  }
  return clamp(speed, 0, config.maxSpeed);
}

function nextLateral(
  state: DriveState,
  command: DriveCommand,
  speed: number,
  config: DrivingConfig,
  dt: number,
): { lateral: number; lane: number; yaw: number } {
  // Lateral motion follows forward motion: a stopped truck does not slide sideways.
  const motion = Math.min(1, speed / config.cruiseSpeed);
  const steer = Math.abs(command.steer) < config.steerDeadzone ? 0 : clamp(command.steer, -1, 1);

  const verge = command.verge !== false;
  let lateral = state.lateral;
  let lane = state.lane;
  if (!verge || (steer === 0 && state.offRoad >= config.vergeReturnDelay)) {
    // Closed verge ahead, or a while on the grass: glide gently back onto the road (GDD §8.3).
    lane = Math.max(-config.maxLateral, Math.min(config.maxLateral, lane));
  }
  if (steer !== 0) {
    lateral += steer * config.steerRate * motion * dt;
    lane = laneAhead(lateral, steer, config, verge);
  } else {
    // Glide into the chosen lane: fast at first, soft at the end (no jolt, no yaw snap).
    const velocity = clamp((lane - lateral) * config.laneSettleRate, -config.laneSettleSpeed, config.laneSettleSpeed);
    lateral += velocity * motion * dt;
  }
  // Off the verge the limit is the road, but a truck already on the grass glides back, never jumps.
  const limit = verge ? Math.max(config.maxLateral, config.vergeLateral) : Math.max(config.maxLateral, Math.min(Math.abs(state.lateral), Math.max(config.maxLateral, config.vergeLateral)));
  lateral = clamp(lateral, -limit, limit);

  const lateralVelocity = dt > 0 ? (lateral - state.lateral) / dt : 0;
  const yaw = clamp(Math.atan2(lateralVelocity, Math.max(speed, config.cruiseSpeed)), -config.maxYawOffset, config.maxYawOffset);
  return { lateral, lane, yaw };
}
