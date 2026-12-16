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
  /**
   * Sky-coloured haze: the far edge of the round world melts into the sky. Past the horizon (about
   * 45 m from the camera) only tall shapes show, and they rise fast as the vehicle comes (round
   * world): they must come out of a thick haze, never pop up clearly (user feedback: a blue patch
   * moving in the sky). Near: where the haze begins; far: where it is total.
   */
  fog: { near: 35, far: 75 },
  /** The meadow's nuances: wide soft patches and a fine grain (shares of brightness, faint). */
  meadow: { patchScale: 0.05, patches: 0.13, grainScale: 2.4, grain: 0.05 },
  /** Little waves on the water: faint light bands rippling slowly (period about 7 s). */
  water: { scale: 1.6, speed: 0.9, lightness: 0.18 },
  /**
   * The sky's nuances: sun direction (rad) and the strength of its warm glow, horizon haze, faint ripples.
   * `band`: height (share of the dome) of the flat horizon band, exactly the fog colour, where far
   * fogged hills and mountains rise: they melt into it instead of showing as a pale blue patch (user feedback).
   */
  sky: { sunAzimuth: 0.9, sunElevation: 0.32, glow: 0.35, haze: 0.12, ripple: 0.12, band: 0.08 },
  /**
   * Clouds on a ring around the vehicle, low enough to be seen just above the horizon by the
   * follow camera (it sees up to about 9° above it). Each drifts round slowly at its own pace.
   */
  clouds: { count: 12, distance: { min: 85, max: 120 }, height: { min: 9, max: 17 }, size: { min: 0.9, max: 1.5 }, drift: { min: 0.25, max: 0.45 } },
  /** Radius of the ground disc that follows the vehicle (its edge is always below the horizon). */
  groundRadius: 140,

  /** Distance between the points that describe a piece (the spline smooths between them). */
  sampleSpacing: 2,
  /** Every piece starts and ends with this much straight road: joins between pieces are seamless. */
  joinStraight: 3,
  /** Ordinary road pieces: length range and largest turn (gentle bends only). */
  roadLength: { min: 22, max: 30 },
  maxRoadTurn: Math.PI / 4,
  /**
   * Bends lean back towards the starting direction by this share of the current heading: the road
   * meanders instead of winding one way (user feedback: scenery was thinner on the inside of the bends).
   */
  headingPull: 0.5,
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
  /** The branches not taken stay along the whole branch, then until the vehicle is this far into the next road. */
  siblingKeepDistance: 16,
  /** Cruise boost on a detour after a wrong turn: a short, lively way back to the choice. */
  detourBoost: 1.6,
  /**
   * After this many wrong turns in a row at the same fork, the detour leads on past it:
   * the destination always comes within a bounded drive (GDD §27).
   */
  maxMissesPerFork: 3,
  /** Cruise boost on the extra lap after a train passes its station. */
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
  /** Room between two scenery items (m): an animal keeps its own space, small decor nestles around trees. */
  sceneryGap: { house: 11, patch: 5, animal: 3, tree: 3, decor: 1.5 },  // house: room for its front garden too
  /** Bushes, flowers and rocks tried around each tree spot, between the verge and the trees. */
  decorPerStep: 2,
  decorOffset: { min: 5.2, max: 12 },
  houseChance: 0.25,
  animalChance: 0.35,
  /** Each play draws its ambiance (trees and small things along the road, see AMBIANCES). */
  ambiances: { summer: 0.35, spring: 0.25, autumn: 0.22, winter: 0.18 },
  /** Little grassy hills, low and round, now and then far from the road (any ambiance). */
  hills: { chance: 0.12, offset: { min: 11, max: 14 } },
  /**
   * Summer patches (user request): now and then a little wheat or corn field, a flower bed, a camping
   * tent, farther from the road than a tree; water lilies on the stream under a bridge.
   */
  summer: { patchChance: 0.2, offset: { min: 9, max: 12 }, weights: { wheat: 0.35, corn: 0.3, flowers: 0.2, tent: 0.15 }, lilyChance: 0.7, lilyOffset: 6.5 },
  /**
   * Road surprises (user request): on an ordinary piece, sometimes a peekaboo, a parrot or a
   * balloon; under a bridge, sometimes a jumping fish or ducklings. At most one per piece: a rare treat, never a show.
   */
  surprises: { chance: 0.4, bridgeChance: 0.6, weights: { peekaboo: 0.4, parrot: 0.3, balloon: 0.3 }, bridgeWeights: { fish: 0.5, ducks: 0.5 }, offset: 6.5, fishOffset: 5.5, parrotClearance: 12 },

  /**
   * Varied roads (user request 15/12/2026: "des routes pas toujours identiques"): surfaces,
   * bridges, short tunnels, car washes and level crossings on ordinary road pieces, never in a
   * decision zone.
   */
  features: {
    surfaces: { asphalt: 0.55, dirt: 0.45 },
    /** More landmarks, and the car wash more often (user feedback: it was rarely met). */
    landmarkChance: 0.7,
    landmarkWeights: { bridge: 0.26, tunnel: 0.24, wash: 0.3, crossing: 0.2 },
    /** The car wash (user request: "une station de lavage"), on truck roads only. */
    washLength: 6,
    /** The level crossing (user request): the width of the railway across the road. */
    crossingLength: 3,
    /**
     * The railway runs this far on each side of the road (m): past the horizon of the round world,
     * so it never just stops in the grass (user feedback). Its ground is kept free of scenery and
     * roads, checked every `railwayStep` metres from `railwayClear` out.
     */
    railwayHalfLength: 45,
    railwayClear: 4,
    railwayStep: 2,
    tunnelLength: 14,
    /** A tunnel only sits where the road turns less than this (radians) along it: its wide mountain would fold over itself in a bend. */
    tunnelMaxTurn: 0.3,
    /** Extra road checked before and after the tunnel, where the mountain still reaches. */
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

  /**
   * The village decorations around the depot (one per mission completed), on the right of the
   * start road: the depot stands on its left. Roads and scenery keep clear of these spots.
   * Buildings (mill, tower) turn their front to the road and the camera behind the depot
   * (front towards +X and −Z: 3π/4).
   */
  village: {
    radius: 3.4,
    /** Free room kept around each spot (m). */
    margin: 1.5,
    spots: {
      pond: { x: -10, z: -6, rotation: 0.4 },
      garden: { x: -17.5, z: -6, rotation: 0 },
      picnic: { x: -10, z: 2.5, rotation: -0.6 },
      mill: { x: -17.5, z: 2.5, rotation: (3 * Math.PI) / 4 },
      flowers: { x: -10, z: 11, rotation: 0 },
      tower: { x: -17.5, z: 11, rotation: (3 * Math.PI) / 4 },
      orchard: { x: -17.5, z: 19.5, rotation: 0.3 },
      vegetablePatch: { x: -17.5, z: 28, rotation: 0 },
      /** Always there: the fountain that marks the start (the depot's own landmark). */
      fountain: { x: -10, z: 19.5, rotation: 0 },
    },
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
