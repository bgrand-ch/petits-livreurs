import type { PathSampler } from './RoadPath';
import { headingOf, rightOf, type Vec2 } from './vec2';

export interface Pose {
  readonly position: Vec2;
  /** Yaw around Y, 0 when facing +Z. */
  readonly heading: number;
}

/** World pose of a point at arc length `s`, shifted sideways by `lateral` (positive = right). */
export function poseOnPath(path: PathSampler, s: number, lateral = 0): Pose {
  const centre = path.pointAt(s);
  const tangent = path.tangentAt(s);
  const right = rightOf(tangent);
  return {
    position: { x: centre.x + right.x * lateral, z: centre.z + right.z * lateral },
    heading: headingOf(tangent),
  };
}
