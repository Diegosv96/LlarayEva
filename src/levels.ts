/**
 * Levels are lists of small map pieces placed side by side.
 * The last two rows of a piece are the ground. Missing rows above are sky.
 *
 *   #  ground          =  cloud you can jump up through
 *   B  solid block     ?  block with a star     H  block with a heart
 *   *  star            h  heart                 F  the house at the end
 *   G  present: a surprise inside                T  bouncy mushroom
 *   s  slime           f  frog                  b  bee
 */
export const ROWS = 12;

export type ThemeName = 'meadow' | 'beach' | 'snow' | 'candy' | 'forest' | 'moon';

export interface LevelDef {
  theme: ThemeName;
  /** Below 1, everybody jumps higher and falls more slowly. */
  gravity?: number;
  pieces: string[][];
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

const PRESENT = [
  '    G     ',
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
  '      ***      ',
  '     *   *     ',
  '               ',
  '               ',
  '               ',
  '   T           ',
  '#####  ########',
  '#####  ########',
];

const STEPPING_CLOUDS = [
  '   *     *     *    ',
  '                    ',
  '  ===   ===   ===   ',
  '                    ',
  '##  ##  ##  ##  ####',
  '##  ##  ##  ##  ####',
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
  '        G        ',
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

const GOAL = [
  '                 ',
  '         F       ',
  '#################',
  '#################',
];

export const LEVELS: LevelDef[] = [
  {
    theme: 'meadow',
    pieces: [
      START, STARS, BLOCKS, HILL, PRESENT, SLIMES, PIT, HEART_BLOCK, BOUNCE, FROG,
      CLOUD_STAIRS, REST, CLOUD_PIT, HILL_SLIME, STARS, GOAL,
    ],
  },
  {
    theme: 'beach',
    pieces: [
      START, BLOCKS, PIT, BEE, TOWERS, HEART_BLOCK, CLOUD_PIT, SLIMES, HILL,
      PRESENT, FROG, BOUNCE, ISLANDS, REST, CLOUD_STAIRS, BEE, STARS, GOAL,
    ],
  },
  {
    theme: 'snow',
    pieces: [
      START, SLIMES, ISLANDS, HEART_BLOCK, BEE, HILL_SLIME, CLOUD_PIT, BLOCKS,
      PRESENT, REST, BOUNCE, TOWERS, FROG, PIT, CLOUD_STAIRS, HEART_BLOCK, SLIMES, CLOUD_PIT,
      HILL, STARS, GOAL,
    ],
  },
  {
    theme: 'candy',
    pieces: [
      START, PRESENT, BOUNCE, WALL_OF_BLOCKS, CLOUD_ROAD, PIT, SLIMES, PYRAMID, BOUNCE_PIT,
      HEART_BLOCK, BEE, STEPPING_CLOUDS, REST, PRESENT, FROG, BOUNCE, HILL, STARS, GOAL,
    ],
  },
  {
    theme: 'forest',
    pieces: [
      START, BEES, HILL_SLIME, PRESENT, STEPPING_CLOUDS, FROG, CLOUD_ROAD, HEART_BLOCK, ISLANDS,
      TOWERS, PYRAMID, BOUNCE_PIT, REST, SLIMES, WALL_OF_BLOCKS, CLOUD_PIT, PRESENT, BEE, STARS, GOAL,
    ],
  },
  {
    theme: 'moon',
    gravity: 0.55,
    pieces: [
      START, STARS, WIDE_PITS, PRESENT, HILL_SLIME, BOUNCE, SLIMES, WALL_OF_BLOCKS, BEES,
      WIDE_PITS, PYRAMID, REST, CLOUD_ROAD, FROG, HEART_BLOCK, CLOUD_PIT, TOWERS, PRESENT, WIDE_PITS,
      STARS, GOAL,
    ],
  },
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
