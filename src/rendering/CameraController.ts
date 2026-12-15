import { PerspectiveCamera, Vector3 } from 'three';
import { CAMERA } from '../config/camera';
import { DRIVING } from '../config/driving';
import type { Pose } from '../game/driving/pose';

export type CameraMode = 'follow' | 'overview';

const dampFactor = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

const shortestAngle = (from: number, to: number): number => {
  let delta = (to - from) % (2 * Math.PI);
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  return delta;
};

/**
 * Third-person camera behind the vehicle (GDD §6): exponential damping, slight anticipation,
 * heading rotation capped at 45°/s, no free rotation, no zoom, no shake.
 */
export class CameraController {
  readonly camera: PerspectiveCamera;
  private heading = 0;
  private readonly position = new Vector3();
  private readonly lookTarget = new Vector3();
  private readonly desiredPosition = new Vector3();
  private readonly desiredTarget = new Vector3();
  /** Small swing to the outside of a bend (rad), eased. */
  private lean = 0;
  private lastSubjectHeading: number | null = null;
  /** Time since the departure view started, or Infinity when none plays. */
  private introTime = Infinity;

  constructor(aspect: number) {
    this.camera = new PerspectiveCamera(CAMERA.fov, aspect, 0.3, 400);
    const { distance, height, lookAhead } = CAMERA.overview;
    this.position.set(0, height, -distance);
    this.lookTarget.set(0, 0, lookAhead);
    this.apply();
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Starts the departure view: high on the vehicle's side, then a slow glide round behind it. */
  startIntro(): void {
    this.introTime = 0;
  }

  /**
   * Both views stay behind the vehicle: the follow view close, the overview high above.
   * `yaw`: the vehicle's small steering yaw (lane change), positive to the right.
   */
  update(dt: number, mode: CameraMode, subject: Pose, yaw = 0, speed = 0): void {
    // The swing to the outside: from how fast the road turns, and from a lane change.
    const turnRate = this.lastSubjectHeading === null || dt <= 0 ? 0 : shortestAngle(this.lastSubjectHeading, subject.heading) / dt;
    this.lastSubjectHeading = subject.heading;
    const wantedLean = mode === 'follow' ? Math.max(-CAMERA.lean.max, Math.min(CAMERA.lean.max, -turnRate * CAMERA.lean.fromTurn + yaw * CAMERA.lean.fromSteer)) : 0;
    this.lean += (wantedLean - this.lean) * dampFactor(CAMERA.lean.rate, dt);
    if (mode === 'follow' && this.introTime < CAMERA.intro.hold + CAMERA.intro.glide) {
      this.updateIntro(dt, subject);
      return;
    }
    // Never turn abruptly (≤ 45°/s, GDD §31).
    const wanted = shortestAngle(this.heading, subject.heading) * dampFactor(CAMERA.headingDamping, dt);
    const cap = CAMERA.maxHeadingRate * dt;
    this.heading += Math.max(-cap, Math.min(cap, wanted));

    // Going faster than the standard speed, the camera drops back a little: the child feels it.
    const pullBack = Math.max(0, speed - DRIVING.cruiseSpeed) * CAMERA.speedPullBack;
    const view = mode === 'follow' ? { distance: CAMERA.distance + pullBack, height: CAMERA.height, lookAhead: CAMERA.lookAhead, targetHeight: 0.8 } : { ...CAMERA.overview, targetHeight: 0 };
    // The camera swings round the vehicle by the lean; it still looks along the road.
    const dirX = Math.sin(this.heading + this.lean);
    const dirZ = Math.cos(this.heading + this.lean);
    const { x, z } = subject.position;
    this.desiredPosition.set(x - dirX * view.distance, view.height, z - dirZ * view.distance);
    this.desiredTarget.set(x + Math.sin(this.heading) * view.lookAhead, view.targetHeight, z + Math.cos(this.heading) * view.lookAhead);

    const k = dampFactor(CAMERA.positionDamping, dt);
    this.position.lerp(this.desiredPosition, k);
    this.lookTarget.lerp(this.desiredTarget, k);
    this.apply();
  }

  /**
   * The departure view orbits from the vehicle's side to behind it. It is placed exactly (no
   * damping), so its turn speed is the eased orbit itself, kept under 45°/s.
   */
  private updateIntro(dt: number, subject: Pose): void {
    const intro = CAMERA.intro;
    const first = this.introTime === 0;
    this.introTime += dt;
    const t = Math.min(1, Math.max(0, (this.introTime - intro.hold) / intro.glide));
    const eased = t * t * (3 - 2 * t);
    const orbit = intro.angle * (1 - eased);
    const distance = intro.distance + (CAMERA.distance - intro.distance) * eased;
    const height = intro.height + (CAMERA.height - intro.height) * eased;
    const targetHeight = intro.targetHeight + (0.8 - intro.targetHeight) * eased;
    const lookAhead = CAMERA.lookAhead * eased;
    this.heading = subject.heading;
    // Behind the vehicle is heading + π; the orbit swings the camera to its right side (the depot
    // stands on its left at the start).
    const around = subject.heading + Math.PI + orbit;
    const { x, z } = subject.position;
    this.position.set(x + Math.sin(around) * distance, height, z + Math.cos(around) * distance);
    this.lookTarget.set(x + Math.sin(subject.heading) * lookAhead, targetHeight, z + Math.cos(subject.heading) * lookAhead);
    if (first) this.desiredPosition.copy(this.position);
    this.apply();
  }

  private apply(): void {
    this.camera.position.copy(this.position);
    this.camera.lookAt(this.lookTarget);
  }
}
