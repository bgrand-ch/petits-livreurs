/**
 * Single colour palette for the whole game (GDD §4.2). Every 3D and UI colour comes from here.
 * Soft pastel values; colours that carry meaning stay distinguishable from each other.
 */
export const PALETTE = {
  // Sky and ground
  sky: '#cfe8f3',
  skyHorizon: '#e6f3f6',
  skyZenith: '#9fcdea',
  cloud: '#ffffff',
  ground: '#b7d3a8', // sage green
  /** Grass parts of the pack models (bush leaves, flower stems): the meadow green. */
  packGrass: '#79b956',
  /** Nature Kit leaves, brought from turquoise to the meadow's greens. */
  packLeaves: '#6fb35a',
  packLeavesDark: '#4f9a4f',

  // Toy-circuit road
  road: '#e9dcc4', // sand beige
  curb: '#f6efe2', // off-white
  // Varied roads (user request 15/12/2026)
  roadDirt: '#d2a679',
  roadDirtEdge: '#c49468',
  roadGrass: '#a9cf8a',
  roadRut: '#c9a77e',
  hazardHole: '#7a5a43',
  hazardHoleRim: '#b08968',
  hazardBump: '#c49468',
  water: '#8cc8e8',
  waterBank: '#c9b48e',
  hillGrass: '#9fc98a',
  tunnelStone: '#c9c2b4',

  // Toy houses
  roof: ['#e08e79', '#7fa7c9', '#c98fb0', '#d9a066'] as const,
  wood: '#d9b98f',
  window: '#fdfaf3',

  // Truck
  wheel: '#4f5566',

  /**
   * Vehicle colours, earned as decorative rewards (GDD §15.3): the first one is the starting colour,
   * then one per mission completed for the first time. Soft pastels only. The chosen colour paints
   * the truck cab and the locomotive cab: "my vehicle".
   */
  vehicleColours: ['#f28c6f', '#7fb3d9', '#9cd39a', '#f7d26a', '#c9a7e0', '#f6a9c0', '#7fcfc4'] as const,

  // Toy train and rails
  rail: '#9aa3b5',
  sleeper: '#b08968',
  ballast: '#d8cfc0',
  platform: '#e9dcc4',

  // Products
  popsicle: '#a9d8e8',
  stick: '#e9d3a8',
  chocolate: '#8a5a44',
  bread: '#e3b077',
  banana: '#f5dc72',
  pear: '#c7dc7a',
  carrot: '#f2a25c',
  strawberry: '#ec6f7a',

  // Friendly animals by the road (appendix A4)
  cat: '#b8a7c9',
  dog: '#d4b08c',

  // Signs
  signBoard: '#fdfaf3',
  signPost: '#b08968',
  signHintGlow: '#fff2a8',

  // UI (off-white, pastel)
  uiBackground: '#fdfaf3',
  uiInk: '#4a4a5a',
  uiAccent: '#7fb3d9',
} as const;
