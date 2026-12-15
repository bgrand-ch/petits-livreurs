import { PerspectiveCamera, Vector3 } from 'three';
import { CAMERA } from '../config/camera';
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

  /** Both views stay behind the vehicle: the follow view close, the overview high above. */
  update(dt: number, mode: CameraMode, subject: Pose): void {
    // Never turn abruptly (≤ 45°/s, GDD §31).
    const wanted = shortestAngle(this.heading, subject.heading) * dampFactor(CAMERA.headingDamping, dt);
    const cap = CAMERA.maxHeadingRate * dt;
    this.heading += Math.max(-cap, Math.min(cap, wanted));

    const view = mode === 'follow' ? { distance: CAMERA.distance, height: CAMERA.height, lookAhead: CAMERA.lookAhead, targetHeight: 0.8 } : { ...CAMERA.overview, targetHeight: 0 };
    const dirX = Math.sin(this.heading);
    const dirZ = Math.cos(this.heading);
    const { x, z } = subject.position;
    this.desiredPosition.set(x - dirX * view.distance, view.height, z - dirZ * view.distance);
    this.desiredTarget.set(x + dirX * view.lookAhead, view.targetHeight, z + dirZ * view.lookAhead);

    const k = dampFactor(CAMERA.positionDamping, dt);
    this.position.lerp(this.desiredPosition, k);
    this.lookTarget.lerp(this.desiredTarget, k);
    this.apply();
  }

  private apply(): void {
    this.camera.position.copy(this.position);
    this.camera.lookAt(this.lookTarget);
  }
}
