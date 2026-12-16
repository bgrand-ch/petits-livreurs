/**
 * Single colour palette for the whole game (GDD §4.2). Every 3D and UI colour comes from here.
 * Soft pastel values; colours that carry meaning stay distinguishable from each other.
 */
export const PALETTE = {
  // Sky and ground
  sky: '#cfe8f3',
  /** A joyful blue sky, light blue at the horizon (never white: it must not melt into the snow, user feedback). */
  skyHorizon: '#cbe6f6',
  skyZenith: '#6fb2e6',
  /** Soft warm glow of the sky on the sun's side. */
  skyGlow: '#fff1d8',
  cloud: '#ffffff',
  /** Soft blue-grey underside of the clouds, for their volume. */
  cloudShade: '#dde8f2',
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
  hazardHole: '#7a5a43',
  hazardHoleRim: '#b08968',
  hazardBump: '#c49468',
  water: '#8cc8e8',
  /** The little sound waves of the horn: a soft warm white, seen on the road and the sky. */
  honkWave: '#fff3c4',
  /** Confetti of every success or addition, in the 3D world as in the UI (styles.css: --accent, --star, --pink, --coral, --success). */
  confetti: ['#7fb3d9', '#f7d26a', '#f6a9c0', '#f28c6f', '#8fcf9a'] as const,
  waterBank: '#c9b48e',
  hillGrass: '#9fc98a',
  /** Winter ambiance: the meadow and the little hills under the snow. */
  snowGround: '#eef3f6',
  snowHill: '#f6f9fb',
  tunnelStone: '#d9cfbd',
  /** Inside of the tunnel: a light warm stone, with a little glow of its own so the shade never turns dark. */
  tunnelVault: '#f3e6d2',
  tunnelVaultGlow: '#6b5d4c',
  /** The paved square in front of the shop (the arrival's own ground). */
  plaza: '#e6d9c3',
  /** The red buffer stop at the end of the station track. */
  bufferStop: '#e8837a',
  /** Level crossing barrier: soft red and white stripes. */
  barrierRed: '#e8837a',
  barrierWhite: '#fdfaf3',
  /** The little rocky mountain the tunnel goes through. */
  mountainRock: '#c4b8a6',
  // Car wash: glass walls, a coral and cream striped awning, two soft brushes, white bubbles
  washPipe: '#86c9f2',
  washFloor: '#d8ecf3',
  washGlass: '#a9defa',
  washCoral: '#f29a84',
  washCream: '#fdf3e0',
  washSoap: '#9cd9b0',
  washRollerA: '#f6a9c0',
  washRollerB: '#9cd39a',
  bubble: '#ffffff',
  washWater: '#8fcff2',
  washSparkle: '#fff1a8',

  // Toy houses
  roof: ['#e08e79', '#7fa7c9', '#c98fb0', '#d9a066'] as const,
  wood: '#d9b98f',
  /** Buildings of the packs: slate trims become soft sand, charcoal roofs soft terracotta. */
  buildingTrim: '#cdb294',
  buildingRoof: '#dd9c86',
  /** Side boards of the train wagon (a little trailer wagon), and their top rail. */
  wagonBoard: '#c98e5e',
  wagonRail: '#a86f45',
  window: '#fdfaf3',

  // Truck
  wheel: '#4f5566',

  /**
   * Vehicle colours, earned as decorative rewards (GDD §15.3): the first one is the starting colour,
   * then one per mission completed for the first time. Soft pastels only. The chosen colour paints
   * the truck cab and the locomotive cab: "my vehicle".
   */
  vehicleColours: ['#f28c6f', '#7fb3d9', '#9cd39a', '#f7d26a', '#c9a7e0', '#f6a9c0', '#7fcfc4', '#e8b98a', '#a9b8f0'] as const,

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
  /** A ticked item (loaded): soft green. */
  uiCheck: '#7cc48a',
} as const;
