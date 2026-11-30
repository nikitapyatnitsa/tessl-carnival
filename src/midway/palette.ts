import { theme } from '../carnival';

const { colors } = theme;

/**
 * The midway map's winter palette: ice and fire. Everything is cold (snow,
 * slate, steel, frost blue and night), and the warm fire colours from the
 * carnival theme only go where the eye should land: booths, the gate's sign,
 * flames and the player. Shades only the map uses live here.
 */
export const palette = {
  // A steel-grey dusk, heavy with snow clouds.
  sky: '#8a95a3',
  skyHigh: '#3b4554',
  cloud: '#aeb8c4',
  cloudShade: '#8d98a6',
  haze: '#c3ccd6',
  mountain: '#6c7787',
  mountainShade: '#556070',

  // Snow, trampled paths and snowy pines.
  snow: '#e9eef3',
  snowLight: '#f6f9fb',
  snowShade: '#d2dbe3',
  snowEdge: '#b4c0cc',
  path: '#c5ced8',
  pathShade: '#a9b5c2',
  pine: '#2f4747',
  pineDark: '#213536',
  pineLight: '#40605d',
  shadow: 'rgba(36, 52, 78, 0.24)',
  snowfall: 'rgba(250, 252, 255, 0.85)',

  // Ice, the Wall and the frozen wheel.
  ice: '#c4e3ef',
  iceShade: '#93c4d8',
  iceDeep: colors.water,
  iceDark: '#5d8ea8',

  // Stone and steel.
  stone: '#7f8790',
  stoneShade: '#626a73',
  stoneLight: '#a0a8b0',
  metal: '#c3cad2',
  metalShade: '#868f9a',
  iron: '#3a3f47',

  // The weirwood: a bone-white trunk and a blood-red canopy.
  bone: '#ebe5d6',
  boneShade: '#c9bfa9',
  leaf: '#a3191f',
  leafDark: '#741017',
  leafLight: '#c2302c',

  // House colours: Stark grey and white, Night's Watch black, Targaryen red.
  stark: colors.stripeA,
  starkShade: '#4a525d',
  white: colors.stripeB,
  whiteShade: '#c4ccd4',
  black: '#1e2128',
  blackShade: '#14161b',
  dragon: '#8e1e1b',
  dragonShade: '#661513',
  fur: '#6e5845',
  furShade: '#55432f',

  // Fire: torches, embers and gold, only where the eye should land.
  fire: colors.accent,
  fireShade: '#c86f17',
  ember: colors.danger,
  emberShade: '#962715',
  gold: '#e7bf52',
  goldShade: '#b88d2a',
  glow: 'rgba(245, 155, 42, 0.28)',

  wood: colors.wood,
  woodDark: '#3f2e23',
  woodLight: '#7d604a',
  board: '#2a2520',
  ink: colors.background,
  opening: '#151a22',
  closed: '#77818c',
  closedShade: '#5a636e',

  /** The AI DevCon billboard's own frame colour, kept as the event's banner has it. */
  billboardFrame: '#c084fc',

  /** The White Walker's eyes, and the glow round them. */
  walkerEyes: '#7fdcff',
  walkerGlow: 'rgba(127, 220, 255, 0.35)',

  /** Ghost, the white direwolf, and his red eyes. */
  ghost: '#f4f6f8',
  ghostShade: '#cdd5dd',
  ghostEyes: '#d1242a',

  skins: ['#f0d3b8', '#d9aa86', '#a8714d', '#e5bc98', '#7a4a31'],
  hairs: ['#e6e6ea', '#1a1b20', '#5a3322', '#4a3a2c', '#9a9ea6'],
  // Cloaks: Night's Watch black, Stark grey and Wildling brown.
  cloaks: ['#1e2128', colors.stripeA, '#6e5845', '#3e4652', '#55432f'],
  furs: ['#8a7660', '#cfc8bc', '#4f4134', '#a0a8b0'],
  pants: ['#2b2f38', '#3d3a36', '#474d57'],
  pennants: [colors.stripeA, colors.stripeB, '#1e2128', '#8e1e1b'],
  eggs: ['#8e1e1b', '#2f4a57', '#cdbd8c', '#1e2128', '#5f6874'],
  ravens: ['#1a1b20', '#23262d', '#2c3038'],
  wares: [colors.stripeA, colors.stripeB, '#a0a8b0', '#4a525d'],
} as const;
