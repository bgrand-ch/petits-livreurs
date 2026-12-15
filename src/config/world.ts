import { DRIVING } from './driving';

/**
 * The "small planet" world (user feedback 15/12/2026): the road is generated piece by piece
 * ahead of the vehicle and removed behind it, and the ground is drawn curved so that the horizon
 * hides everything far away. The child only ever sees the next few dozen metres: no big map,
 * no visible recovery loop. Units: metres and radians.
 */
export const WORLD = {
  /** Visual drop of the ground with distance from the vehicle: y −= curvature · d² (round world). */
  curvature: 0.003,
  /** Sky-coloured haze: the far edge of the round world melts into the sky. */
  fog: { near: 45, far: 110 },
  /** Radius of the ground disc that follows the vehicle (its edge is always below the horizon). */
  groundRadius: 140,

  /** Distance between the points that describe a piece (the spline smooths between them). */
  sampleSpacing: 2,
  /** Every piece starts and ends with this much straight road: joins between pieces are seamless. */
  joinStraight: 3,
  /** Ordinary road pieces: length range and largest turn (gentle bends only). */
  roadLength: { min: 22, max: 30 },
  maxRoadTurn: Math.PI / 4,
  /** Tightest bend the generator may draw (comfort: vehicle and camera never swing). */
  minBendRadius: 10,
  /** Long straight before a fork: the sign is visible for a long time (GDD §11.5). */
  approachLength: 24,
  /** Fork branches: they turn away by this angle, towards "another side" of the planet. */
  branchTurn: Math.PI / 3,
  branchRadius: 14,
  branchLength: 26,
  /** Last piece before the shop or station: straight, long enough for the assisted stop. */
  arrivalLength: 30,
  /** Pieces kept generated ahead of the vehicle (all branches included). */
  generationDepth: 2,
  /** The branches not taken stay until the vehicle is this far into its own branch. */
  siblingKeepDistance: 16,
  /** Cruise boost on a detour after a wrong turn: a short, lively way back to the choice. */
  detourBoost: 1.6,
  /** Cruise boost on the extra lap after a train passes its station. */
  /**
   * After this many wrong turns in a row at the same fork, the detour leads on past it:
   * the destination always comes within a bounded drive (GDD §27).
   */
  maxMissesPerFork: 3,
  lapBoost: 1.3,
  /** Shape attempts before falling back to a straight piece. */
  shapeAttempts: 8,

  /** Two pieces that are not joined never come closer than this (centre lines). */
  pieceClearance: DRIVING.roadWidth + 3,
  /**
   * Scenery stays this far from any road centre line: the grass verge beside the road stays free,
   * so the truck can run onto it (off-road, GDD §8.3) without ever touching anything.
   */
  sceneryClearance: DRIVING.roadWidth / 2 + 3,
  houseClearance: DRIVING.roadWidth / 2 + 5,
  /** Room kept free around a shop or station at the end of the arrival piece. */
  shopFootprint: 9,

  /** Scenery along a piece: one tree every few metres on each side, sometimes a house or an animal. */
  treeSpacing: { min: 6, max: 11 },
  sceneryOffset: { min: 6.5, max: 13 },
  /** Bushes, flowers and rocks tried around each tree spot, between the verge and the trees. */
  /** Room between two scenery items (m): an animal keeps its own space, small decor nestles around trees. */
  sceneryGap: { house: 6, animal: 3, tree: 3, decor: 1.5 },
  decorPerStep: 2,
  decorOffset: { min: 5.2, max: 12 },
  houseChance: 0.25,
  animalChance: 0.35,

  /**
   * Varied roads (user request 15/12/2026: "des routes pas toujours identiques"): surfaces,
   * bridges over a stream and short tunnels on ordinary road pieces, never in a decision zone.
   */
  features: {
    surfaces: { asphalt: 0.45, dirt: 0.3, grass: 0.25 },
    landmarkChance: 0.5,
    landmarkWeights: { bridge: 0.5, tunnel: 0.5 },
    tunnelLength: 14,
    /** A tunnel only sits where the road turns less than this (radians) along it: its wide hill would fold over itself in a bend. */
    tunnelMaxTurn: 0.3,
    /** Extra road checked before and after the tunnel, where the hill still reaches. */
    tunnelStraightMargin: 3,
    /** Positions tried along a piece to find a straight enough stretch. */
    landmarkAttempts: 6,
    /** Width of the stream under a bridge (along the road). */
    bridgeLength: 6,
    /** A landmark keeps this far from both ends of its piece. */
    landmarkMargin: 5,
    /** Holes, bumps and puddles keep this far apart, and away from landmarks and piece ends. */
    hazardSpacing: 7,
    hazardMargin: 6,
    hazardWeights: { hole: 0.35, bump: 0.4, puddle: 0.25 },
  },

  /** Calm life: every few seconds at most one creature near the vehicle makes a small idle move. */
  life: {
    idleEvery: 3.5,
    idleRadius: 30,
    lookRadius: 14,
    /**
     * Micro-animations (user feedback 15/12/2026): the world breathes without catching the eye.
     * Trees and plants lean a hair in the breeze (radians, seconds per sway).
     */
    sway: {
      tree: { angle: 0.014, period: { min: 5, max: 8 } },
      decor: { angle: 0.03, period: { min: 3.5, max: 5.5 } },
    },
    /** Slow chimney smoke: a few soft puffs rising and melting away. */
    smoke: { puffs: 3, cycle: 7, rise: 1.6, drift: 0.4, size: { from: 0.12, to: 0.4 }, opacity: 0.6 },
    /** Windmill sails turn very slowly (radians per second). */
    spin: 0.3,
  },

  /** A removed piece sinks gently into the ground before it disappears (≥ 400 ms, GDD §31). */
  sinkDuration: 1.2,
  sinkDepth: 4,
} as const;
