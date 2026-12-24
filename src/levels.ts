/**
 * Levels are lists of small map pieces placed side by side.
 * The last two rows of a piece are the ground. Missing rows above are sky.
 *
 *   #  ground          =  cloud you can jump up through
 *   B  solid block     ?  block with a star     H  block with a heart
 *   *  star            h  heart                 F  the house at the end
 *   s  slime           f  frog                  b  bee
 */
export const ROWS = 12;

export type ThemeName = 'meadow' | 'beach' | 'snow';

export interface LevelDef {
  theme: ThemeName;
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
      START, STARS, BLOCKS, HILL, SLIMES, PIT, HEART_BLOCK, FROG,
      CLOUD_STAIRS, REST, CLOUD_PIT, HILL_SLIME, STARS, GOAL,
    ],
  },
  {
    theme: 'beach',
    pieces: [
      START, BLOCKS, PIT, BEE, TOWERS, HEART_BLOCK, CLOUD_PIT, SLIMES, HILL,
      FROG, ISLANDS, REST, CLOUD_STAIRS, BEE, STARS, GOAL,
    ],
  },
  {
    theme: 'snow',
    pieces: [
      START, SLIMES, ISLANDS, HEART_BLOCK, BEE, HILL_SLIME, CLOUD_PIT, BLOCKS,
      REST, TOWERS, FROG, PIT, CLOUD_STAIRS, HEART_BLOCK, SLIMES, CLOUD_PIT,
      HILL, STARS, GOAL,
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
