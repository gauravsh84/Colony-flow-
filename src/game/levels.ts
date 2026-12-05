import type { AntBox, BlockColor, PixelLevelBlueprint } from './types';

export const BLOCK_PALETTE: Record<
  BlockColor,
  { fill: string; highlight: string; shadow: string; ant: string; label: string }
> = {
  coral: {
    fill: '#f43f5e',
    highlight: '#fda4af',
    shadow: '#9f1239',
    ant: '#fb7185',
    label: 'Rose',
  },
  amber: {
    fill: '#f59e0b',
    highlight: '#fde68a',
    shadow: '#b45309',
    ant: '#fbbf24',
    label: 'Amber',
  },
  emerald: {
    fill: '#10b981',
    highlight: '#6ee7b7',
    shadow: '#047857',
    ant: '#34d399',
    label: 'Leaf',
  },
  sky: {
    fill: '#0ea5e9',
    highlight: '#7dd3fc',
    shadow: '#0369a1',
    ant: '#38bdf8',
    label: 'Sky',
  },
  violet: {
    fill: '#a855f7',
    highlight: '#d8b4fe',
    shadow: '#6b21a8',
    ant: '#c084fc',
    label: 'Plum',
  },
  cream: {
    fill: '#e2e8f0',
    highlight: '#ffffff',
    shadow: '#64748b',
    ant: '#f8fafc',
    label: 'Ivory',
  },
};

const CHAR_COLOR_MAP: Record<string, BlockColor> = {
  R: 'coral',
  A: 'amber',
  G: 'emerald',
  B: 'sky',
  V: 'violet',
  W: 'cream',
};

function parseArt(art: string[]): (BlockColor | null)[][] {
  return art.map((row) =>
    row.split('').map((ch) => CHAR_COLOR_MAP[ch] ?? null)
  );
}

function isExposedCell(grid: (BlockColor | null)[][], r: number, c: number): boolean {
  if (!grid[r]?.[c]) return false;
  const rows = grid.length;
  const cols = grid[0].length;
  if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) return true;
  return (
    grid[r - 1][c] === null ||
    grid[r + 1][c] === null ||
    grid[r][c - 1] === null ||
    grid[r][c + 1] === null
  );
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates balanced, guaranteed-solvable supply lanes by peeling the pixel grid
 * from the exposed outer perimeter inward, then ordering boxes into lanes
 * so the causal peel order is preserved.
 */
function buildSolvableLanes(
  grid: (BlockColor | null)[][],
  laneCount: number,
  maxBoxSize: number,
  seed: number
): AntBox[][] {
  const rand = mulberry32(seed);
  const sim = grid.map((row) => [...row]);
  const rows = sim.length;
  const cols = sim[0].length;

  const sequence: { color: BlockColor; count: number }[] = [];

  while (true) {
    const exposedByColor = new Map<BlockColor, { r: number; c: number }[]>();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const col = sim[r][c];
        if (col && isExposedCell(sim, r, c)) {
          const arr = exposedByColor.get(col);
          if (arr) arr.push({ r, c });
          else exposedByColor.set(col, [{ r, c }]);
        }
      }
    }

    if (exposedByColor.size === 0) break;

    const colors = Array.from(exposedByColor.keys());
    // Prefer colors with larger exposed clusters for clean puzzle chunks
    colors.sort((a, b) => (exposedByColor.get(b)?.length ?? 0) - (exposedByColor.get(a)?.length ?? 0));
    const pickIdx = rand() < 0.72 ? 0 : Math.floor(rand() * colors.length);
    const chosenColor = colors[pickIdx];

    const targetBatch = Math.min(
      maxBoxSize,
      Math.max(3, Math.floor(4 + rand() * (maxBoxSize - 3)))
    );

    let cleared = 0;
    while (cleared < targetBatch) {
      const candidates: { r: number; c: number }[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (sim[r][c] === chosenColor && isExposedCell(sim, r, c)) {
            candidates.push({ r, c });
          }
        }
      }
      if (candidates.length === 0) break;
      const chosen = candidates[Math.floor(rand() * candidates.length)];
      sim[chosen.r][chosen.c] = null;
      cleared++;
    }

    if (cleared > 0) {
      sequence.push({ color: chosenColor, count: cleared });
    }
  }

  // Distribute boxes across lanes while preserving sequence order (front = index 0)
  const lanes: AntBox[][] = Array.from({ length: laneCount }, () => []);
  sequence.forEach((item, idx) => {
    const laneIdx = idx % laneCount;
    lanes[laneIdx].push({
      id: `box-${seed}-${idx}`,
      color: item.color,
      total: item.count,
      remaining: item.count,
      stalled: false,
    });
  });

  return lanes;
}

function createLevel(
  levelNumber: number,
  id: string,
  name: string,
  subtitle: string,
  art: string[],
  laneCount: number,
  maxBoxSize: number,
  hint?: string
): PixelLevelBlueprint {
  const grid = parseArt(art);
  let totalBlocks = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell) totalBlocks++;
    }
  }
  const lanes = buildSolvableLanes(grid, laneCount, maxBoxSize, levelNumber * 9973 + 41);
  return {
    id,
    levelNumber,
    name,
    subtitle,
    hint,
    rows: grid.length,
    cols: grid[0].length,
    grid,
    lanes,
    totalBlocks,
  };
}

export const PUZZLE_LEVELS: PixelLevelBlueprint[] = [
  createLevel(
    1,
    'pixel-01',
    'Morning Sprout',
    'Peel the outer leaves to uncover the golden bud.',
    [
      '..GGGG..',
      '.GGGGGG.',
      'GGAAAAGG',
      'GGAAAAGG',
      '.GGGGGG.',
      '...GG...',
      '..RRRR..',
      '.RRRRRR.',
    ],
    3,
    6,
    'Tap front ant boxes to clear exposed outer blocks of the matching color.'
  ),
  createLevel(
    2,
    'pixel-02',
    'Berry Heart',
    'Clear the ivory frame before sending the plum core.',
    [
      '.WW..WW.',
      'WRRWWRRW',
      'WRVVVVRW',
      'WRVVVVRW',
      '.WRVVRW.',
      '..WRRW..',
      '...WW...',
    ],
    3,
    6,
    'Avoid filling all 5 waiting slots with colors buried inside.'
  ),
  createLevel(
    3,
    'pixel-03',
    'Honeybee',
    'Unpack the sky background to free the striped bee.',
    [
      'BBWWWWBB',
      'BWWAAWWB',
      'BAAWWAA.',
      'BAAAAAA.',
      'BWWAAWWB',
      'BBWWWWBB',
      '..RRRR..',
    ],
    4,
    7
  ),
  createLevel(
    4,
    'pixel-04',
    'Ladybug',
    'Spot the crimson shell beneath the leafy canopy.',
    [
      '..GGGGGG..',
      '.GGRRRRG..',
      'GGRWWWWGG.',
      'GGRWRRWRG.',
      'GGRRRRRRG.',
      '.GRWWRWRG.',
      '.GGRRRRG..',
      '..GGGGGG..',
    ],
    4,
    7
  ),
  createLevel(
    5,
    'pixel-05',
    'Starlight Rocket',
    'peel the sky ring to ignite the amber thrusters.',
    [
      '....BB....',
      '...BWWB...',
      '..BWRRWB..',
      '..BWBBWB..',
      '.BWWWWWWB.',
      '.BRWWWWWB.',
      'BBRRWWWRRB',
      '..AA..AA..',
      '..RR..RR..',
    ],
    4,
    8
  ),
  createLevel(
    6,
    'pixel-06',
    'Forest Toadstool',
    'Dismantle the spotted cap from the outside in.',
    [
      '..RRRRRR..',
      '.RRWRRWRR.',
      'RRWWWRRWWR',
      'RRRRWRRRRR',
      '.GGGGGGGG.',
      '..WWWWWW..',
      '..WWWWWW..',
      '.GGGGGGGG.',
    ],
    4,
    8
  ),
  createLevel(
    7,
    'pixel-07',
    'Reef Butterfly',
    'Unfold symmetrical wings layer by layer.',
    [
      'VV..BB..VV',
      'VAV.BB.VAV',
      'VAAVBBVAAV',
      'VAAVVVVAAV',
      '.VAVVVVAV.',
      '.VAVVVVAV.',
      'VAAVVVVAAV',
      'VV..AA..VV',
    ],
    4,
    8
  ),
  createLevel(
    8,
    'pixel-08',
    'Royal Crown',
    'Crack the outer sky border to reach the embedded jewels.',
    [
      'B..B..B..B',
      'BA.BA.BA.B',
      'BAAWAAWAAB',
      'BAVRVVRVAB',
      'BAAAAAAAA.',
      'BRRRRRRRRB',
      'BBBBBBBBBB',
    ],
    4,
    9
  ),
  createLevel(
    9,
    'pixel-09',
    'Colony Queen',
    'Coordinate four lanes to clear the royal ant mosaic.',
    [
      '.GG....GG.',
      'GVVG..GVVG',
      '.GVRRRRVG.',
      '..RAAAAR..',
      '.GRWWWWGG.',
      'GGRAAAAARG',
      '.GRRRRRRG.',
      '..G.GG.G..',
      '.BB....BB.',
    ],
    4,
    9
  ),
];

export function generateEndlessPuzzle(seed = Date.now()): PixelLevelBlueprint {
  const rand = mulberry32(seed);
  const rows = 9;
  const cols = 10;
  const colors: BlockColor[] = ['coral', 'amber', 'emerald', 'sky', 'violet', 'cream'];
  // Pick 4 or 5 colors for crisp readability
  const shuffled = [...colors].sort(() => rand() - 0.5).slice(0, rand() > 0.45 ? 5 : 4);

  const grid: (BlockColor | null)[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  );

  // Symmetric concentric pixel art mosaic
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < Math.ceil(cols / 2); c++) {
      const distCenter = Math.hypot(r - (rows - 1) / 2, c - (cols - 1) / 2);
      if (distCenter > 4.9 && rand() < 0.65) continue;
      const ringIdx = Math.min(shuffled.length - 1, Math.floor((distCenter / 4.8) * shuffled.length));
      const color =
        rand() < 0.78 ? shuffled[ringIdx] : shuffled[Math.floor(rand() * shuffled.length)];
      grid[r][c] = color;
      grid[r][cols - 1 - c] = color;
    }
  }

  let totalBlocks = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell) totalBlocks++;
    }
  }

  const lanes = buildSolvableLanes(grid, 4, 8, seed);

  return {
    id: `endless-${seed}`,
    levelNumber: 10,
    name: 'Endless Mosaic',
    subtitle: 'Fresh symmetric ant puzzle generated on demand.',
    rows,
    cols,
    grid,
    lanes,
    totalBlocks,
  };
}
