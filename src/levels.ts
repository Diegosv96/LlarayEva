/**
 * Levels are lists of small map pieces placed side by side.
 * The last two rows of a piece are the ground. Missing rows above are sky.
 *
 *   #  ground          =  cloud you can jump up through
 *   B  solid block     ?  block with a star     H  block with a heart
 *   *  star            h  heart                 F  the house at the end
 *   P  box with a power     T  bouncy mushroom
 *   s  slime           f  frog                  b  bee
 *   e  hedgehog: its spikes can't be jumped on
 */
export const ROWS = 12;

export type ThemeName = 'meadow' | 'beach' | 'snow' | 'candy' | 'moon' | 'forest' | 'den';

export interface LevelDef {
  name: string;
  theme: ThemeName;
  pieces: string[][];
  /** How fast the baddies are. 1 is slow. */
  speed: number;
  /** Seconds a girl can't be hurt again after losing a heart. */
  mercy: number;
  /** Below 1, everybody jumps higher and floats down. */
  gravity?: number;
  /** Ends by beating the uncle instead of reaching the house. */
  boss?: boolean;
}

const START = [
  '              ',
  '              ',
  '##############',
  '##############',
];

const STARS = [
  '   **   ',
  ' *    * ',
  '        ',
  '########',
  '########',
];

const BLOCKS = [
  '  ?B?B?     ',
  '            ',
  '          s ',
  '############',
  '############',
];

const HEART_BLOCK = [
  '  ?H?   ',
  '        ',
  '        ',
  '########',
  '########',
];

const HILL = [
  '    ****    ',
  '            ',
  '    ####    ',
  '  ########  ',
  '############',
  '############',
];

const HILL_SLIME = [
  '     s      ',
  '   ######   ',
  '  ########  ',
  '############',
  '############',
];

const PIT = [
  '   **   ',
  '        ',
  '        ',
  '###  ###',
  '###  ###',
];

const CLOUD_PIT = [
  '    ***    ',
  '           ',
  '   =====   ',
  '           ',
  '##       ##',
  '##       ##',
];

const CLOUD_STAIRS = [
  '         ***     ',
  '                 ',
  '        =====    ',
  '    *            ',
  '                 ',
  '   ====      f   ',
  '                 ',
  '#################',
  '#################',
];

const FROG = [
  '            ',
  '       f    ',
  '############',
  '############',
];

const SLIMES = [
  '     **       ',
  '              ',
  '    s     s   ',
  '##############',
  '##############',
];

const BEE = [
  '      b     ',
  '   *     *  ',
  '            ',
  '############',
  '############',
];

const TOWERS = [
  '      *     *    ',
  '                 ',
  '     BB    BB    ',
  '     BB  s BB    ',
  '#################',
  '#################',
];

const ISLANDS = [
  '    *    *    ',
  '              ',
  '              ',
  '###  ###  ####',
  '###  ###  ####',
];

const REST = [
  '   h    ',
  '        ',
  '########',
  '########',
];

const POWER_BOX = [
  '    P     ',
  '          ',
  '        s ',
  '##########',
  '##########',
];

const BOUNCE = [
  '    ***     ',
  '   *   *    ',
  '            ',
  '            ',
  '            ',
  '     T      ',
  '############',
  '############',
];

/** The mushroom throws her up to a path of clouds full of stars. Walking below works too. */
const CLOUD_ROAD = [
  '       * * * * * * *    ',
  '                        ',
  '      ===============   ',
  '                        ',
  '                        ',
  '                        ',
  '   T         s      f   ',
  '########################',
  '########################',
];

const BOUNCE_PIT = [
  '     ***       ',
  '    *   *      ',
  '               ',
  '               ',
  '               ',
  '   T           ',
  '#####  ########',
  '#####  ########',
];

const STEPPING_CLOUDS = [
  '   *    *    *        ',
  '                      ',
  '  ====  ==   ==       ',
  '                      ',
  '###  ###  ###  #######',
  '###  ###  ###  #######',
];

const WALL_OF_BLOCKS = [
  '   ?BHB?     ',
  '             ',
  '             ',
  '   ?B?B?   f ',
  '             ',
  '             ',
  '#############',
  '#############',
];

const BEES = [
  '     b      b     ',
  '   *    *     *   ',
  '                  ',
  '##################',
  '##################',
];

const PYRAMID = [
  '        P        ',
  '                 ',
  '                 ',
  '       ###       ',
  '     #######     ',
  '   ###########   ',
  '#################',
  '#################',
];

const WIDE_PITS = [
  '    *      *     ',
  '                 ',
  '                 ',
  '###   ####   ####',
  '###   ####   ####',
];

const HEDGEHOG = [
  '     **     ',
  '    *  *    ',
  '      e     ',
  '############',
  '############',
];

const HEDGEHOG_HILL = [
  '       **       ',
  '                ',
  '       e        ',
  '    ########    ',
  '  ############  ',
  '################',
  '################',
];

const PATROL = [
  '       b          ',
  '   *      *    *  ',
  '    s   s    f    ',
  '##################',
  '##################',
];

/** Only clouds over the water. */
const CLOUD_CROSSING = [
  '    *     *     *     ',
  '                      ',
  '   ===   ===   ===    ',
  '                      ',
  '##                  ##',
  '##                  ##',
];

const GUARDED_PIT = [
  '      b       ',
  '   *     *    ',
  '              ',
  '#####  #######',
  '#####  #######',
];

const MOON_PITS = [
  '      ***        ***     ',
  '     *   *      *   *    ',
  '                         ',
  '                         ',
  '                         ',
  '####      ####      #####',
  '####      ####      #####',
];

const MOON_CLOUDS = [
  '             * * *        ',
  '                          ',
  '            =======       ',
  '                          ',
  '     ====                 ',
  '                          ',
  '                 s     f  ',
  '##########################',
  '##########################',
];

const GOAL = [
  '                 ',
  '         F       ',
  '#################',
  '#################',
];

// The room ends at DEN_COLS. The rest is only seen on very wide screens.
export const DEN_COLS = 29;
const DEN = [
  '   ====                 ====            ',
  '                                        ',
  '                                        ',
  '########################################',
  '########################################',
];

/** Each level is a little harder than the one before. A test checks it. */
export const LEVELS: LevelDef[] = [
  {
    name: 'La pradera', theme: 'meadow', speed: 1, mercy: 2.5,
    pieces: [
      START, STARS, BLOCKS, HILL, POWER_BOX, PIT, HEART_BLOCK, BOUNCE, FROG, REST, HILL_SLIME, STARS,
      GOAL,
    ],
  },
  {
    name: 'La playa', theme: 'beach', speed: 1.1, mercy: 2.4,
    pieces: [
      START, BLOCKS, PIT, BEE, POWER_BOX, TOWERS, HEART_BLOCK, CLOUD_PIT, SLIMES, BOUNCE, FROG, ISLANDS,
      HILL_SLIME, STARS, GOAL,
    ],
  },
  {
    name: 'La nieve', theme: 'snow', speed: 1.2, mercy: 2.3,
    pieces: [
      START, SLIMES, ISLANDS, POWER_BOX, BEE, HILL_SLIME, BOUNCE_PIT, HEART_BLOCK, TOWERS, FROG,
      STEPPING_CLOUDS, CLOUD_STAIRS, SLIMES, BOUNCE, REST, CLOUD_PIT, BEE, STARS, GOAL,
    ],
  },
  {
    name: 'El país de los dulces', theme: 'candy', speed: 1.3, mercy: 2.2,
    pieces: [
      START, HEDGEHOG, POWER_BOX, WALL_OF_BLOCKS, CLOUD_ROAD, GUARDED_PIT, REST, SLIMES, PYRAMID,
      BOUNCE_PIT, HEART_BLOCK, FROG, STEPPING_CLOUDS, SLIMES, POWER_BOX, HEDGEHOG, REST, BEE, STARS,
      GOAL,
    ],
  },
  {
    name: 'La Luna', theme: 'moon', speed: 1.4, mercy: 2.1, gravity: 0.38,
    pieces: [
      START, STARS, MOON_PITS, POWER_BOX, SLIMES, HEDGEHOG, MOON_CLOUDS, HEART_BLOCK, MOON_PITS, BEES,
      PYRAMID, REST, HEDGEHOG_HILL, WIDE_PITS, POWER_BOX, PATROL, HEART_BLOCK, MOON_PITS, HEDGEHOG,
      STARS, GOAL,
    ],
  },
  {
    name: 'El bosque de noche', theme: 'forest', speed: 1.5, mercy: 2,
    pieces: [
      START, PATROL, GUARDED_PIT, POWER_BOX, HEDGEHOG, REST, CLOUD_CROSSING, BEES, HEART_BLOCK,
      HEDGEHOG_HILL, WIDE_PITS, PATROL, PYRAMID, REST, CLOUD_CROSSING, SLIMES, POWER_BOX, HEDGEHOG,
      TOWERS, HEART_BLOCK, GUARDED_PIT, PATROL, STEPPING_CLOUDS, REST, STARS, GOAL,
    ],
  },
  { name: '¡Acaba con el tío!', theme: 'den', speed: 1.4, mercy: 2.2, boss: true, pieces: [DEN] },
];

/** Joins the pieces into one grid, indexed as grid[row][column]. */
export function buildGrid(level: LevelDef): string[][] {
  const grid: string[][] = Array.from({ length: ROWS }, () => []);
  for (const piece of level.pieces) {
    const width = piece[0].length;
    const sky = ROWS - piece.length;
    for (let row = 0; row < ROWS; row++) {
      const text = row < sky ? ' '.repeat(width) : piece[row - sky];
      if (text.length !== width) throw new Error(`Uneven map piece: "${text}"`);
      grid[row].push(...text);
    }
  }
  return grid;
}

/** Where the stars of a level are, as "column,row", the blocks with a star included. */
export function starKeys(level: LevelDef): string[] {
  return buildGrid(level).flatMap((cells, row) => cells.flatMap((cell, col) => (
    cell === '*' || cell === '?' ? [`${col},${row}`] : []
  )));
}
