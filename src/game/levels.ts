import type { Difficulty, LevelBlueprint, NodeBlueprint, NodeKind, WallSegment } from './types';

export const CAMPAIGN_LEVELS: LevelBlueprint[] = [
  {
    id: 'sector-01',
    sectorNumber: 1,
    name: 'First Bloom',
    subtitle: 'Claim dormant colonies and overwhelm the crimson core.',
    hint: 'Drag from emerald to neutral nodes. Swipe across a stream to sever it.',
    difficulty: 'chill',
    nodes: [
      { id: 'p1', nx: 0.16, ny: 0.50, faction: 'player', pop: 32, kind: 'standard' },
      { id: 'n1', nx: 0.36, ny: 0.28, faction: 'neutral', pop: 10, kind: 'standard' },
      { id: 'n2', nx: 0.36, ny: 0.72, faction: 'neutral', pop: 10, kind: 'standard' },
      { id: 'n3', nx: 0.56, ny: 0.50, faction: 'neutral', pop: 16, kind: 'brood' },
      { id: 'e1', nx: 0.84, ny: 0.50, faction: 'crimson', pop: 24, kind: 'standard' },
    ],
    walls: [],
  },
  {
    id: 'sector-02',
    sectorNumber: 2,
    name: 'Twin Bridges',
    subtitle: 'Secure the flanking conduits across the basalt rift.',
    hint: 'Tier 2 colonies (25+) sustain two flow streams at once.',
    difficulty: 'chill',
    nodes: [
      { id: 'p1', nx: 0.14, ny: 0.30, faction: 'player', pop: 28, kind: 'standard' },
      { id: 'p2', nx: 0.14, ny: 0.70, faction: 'player', pop: 22, kind: 'standard' },
      { id: 'n1', nx: 0.40, ny: 0.20, faction: 'neutral', pop: 12, kind: 'relay' },
      { id: 'n2', nx: 0.40, ny: 0.80, faction: 'neutral', pop: 12, kind: 'relay' },
      { id: 'n3', nx: 0.60, ny: 0.20, faction: 'neutral', pop: 14, kind: 'standard' },
      { id: 'n4', nx: 0.60, ny: 0.80, faction: 'neutral', pop: 14, kind: 'standard' },
      { id: 'e1', nx: 0.86, ny: 0.30, faction: 'crimson', pop: 24, kind: 'standard' },
      { id: 'e2', nx: 0.86, ny: 0.70, faction: 'crimson', pop: 24, kind: 'standard' },
    ],
    walls: [
      { x1: 0.50, y1: 0.33, x2: 0.50, y2: 0.67 },
    ],
  },
  {
    id: 'sector-03',
    sectorNumber: 3,
    name: 'The Nursery',
    subtitle: 'Contest the high-yield central brood chamber.',
    hint: 'Brood nodes regenerate biomass 60% faster than standard colonies.',
    difficulty: 'chill',
    nodes: [
      { id: 'p1', nx: 0.14, ny: 0.50, faction: 'player', pop: 36, kind: 'standard' },
      { id: 'n1', nx: 0.33, ny: 0.24, faction: 'neutral', pop: 12, kind: 'standard' },
      { id: 'n2', nx: 0.33, ny: 0.76, faction: 'neutral', pop: 12, kind: 'standard' },
      { id: 'c1', nx: 0.50, ny: 0.50, faction: 'neutral', pop: 22, kind: 'brood' },
      { id: 'n3', nx: 0.67, ny: 0.24, faction: 'neutral', pop: 12, kind: 'standard' },
      { id: 'n4', nx: 0.67, ny: 0.76, faction: 'neutral', pop: 12, kind: 'standard' },
      { id: 'e1', nx: 0.86, ny: 0.50, faction: 'crimson', pop: 34, kind: 'standard' },
    ],
    walls: [],
  },
  {
    id: 'sector-04',
    sectorNumber: 4,
    name: 'Iron Bastion',
    subtitle: 'Flank the armored chokes and reinforce your forward shield.',
    hint: 'Bastion nodes resist 33% of incoming attack damage.',
    difficulty: 'tactical',
    nodes: [
      { id: 'p1', nx: 0.12, ny: 0.50, faction: 'player', pop: 40, kind: 'brood' },
      { id: 'p2', nx: 0.28, ny: 0.22, faction: 'neutral', pop: 14, kind: 'standard' },
      { id: 'p3', nx: 0.28, ny: 0.78, faction: 'neutral', pop: 14, kind: 'standard' },
      { id: 'b1', nx: 0.50, ny: 0.34, faction: 'neutral', pop: 24, kind: 'bastion' },
      { id: 'b2', nx: 0.50, ny: 0.66, faction: 'neutral', pop: 24, kind: 'bastion' },
      { id: 'e2', nx: 0.72, ny: 0.22, faction: 'neutral', pop: 14, kind: 'standard' },
      { id: 'e3', nx: 0.72, ny: 0.78, faction: 'neutral', pop: 14, kind: 'standard' },
      { id: 'e1', nx: 0.88, ny: 0.50, faction: 'crimson', pop: 42, kind: 'brood' },
    ],
    walls: [
      { x1: 0.36, y1: 0.42, x2: 0.64, y2: 0.58 },
    ],
  },
  {
    id: 'sector-05',
    sectorNumber: 5,
    name: 'Relay Nexus',
    subtitle: 'Channel high-velocity streams through outer relay rings.',
    hint: 'Relay nodes accelerate spore packets by 65%.',
    difficulty: 'tactical',
    nodes: [
      { id: 'p1', nx: 0.15, ny: 0.20, faction: 'player', pop: 34, kind: 'standard' },
      { id: 'p2', nx: 0.15, ny: 0.80, faction: 'neutral', pop: 16, kind: 'brood' },
      { id: 'r1', nx: 0.36, ny: 0.50, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'c1', nx: 0.50, ny: 0.18, faction: 'neutral', pop: 20, kind: 'bastion' },
      { id: 'c2', nx: 0.50, ny: 0.82, faction: 'neutral', pop: 20, kind: 'bastion' },
      { id: 'r2', nx: 0.64, ny: 0.50, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'e2', nx: 0.85, ny: 0.20, faction: 'neutral', pop: 16, kind: 'brood' },
      { id: 'e1', nx: 0.85, ny: 0.80, faction: 'crimson', pop: 36, kind: 'standard' },
    ],
    walls: [
      { x1: 0.50, y1: 0.34, x2: 0.50, y2: 0.66 },
    ],
  },
  {
    id: 'sector-06',
    sectorNumber: 6,
    name: 'Three-Way Swarm',
    subtitle: 'Emerald, Crimson, and Amber hives collide for dominance.',
    hint: 'Let rival hives weaken each other before striking their exposed cores.',
    difficulty: 'tactical',
    nodes: [
      { id: 'p1', nx: 0.16, ny: 0.80, faction: 'player', pop: 38, kind: 'standard' },
      { id: 'e1', nx: 0.84, ny: 0.80, faction: 'crimson', pop: 38, kind: 'standard' },
      { id: 'a1', nx: 0.50, ny: 0.16, faction: 'amber', pop: 38, kind: 'standard' },
      { id: 'n1', nx: 0.32, ny: 0.52, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'n2', nx: 0.68, ny: 0.52, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'n3', nx: 0.50, ny: 0.78, faction: 'neutral', pop: 16, kind: 'brood' },
      { id: 'c1', nx: 0.50, ny: 0.46, faction: 'neutral', pop: 26, kind: 'bastion' },
    ],
    walls: [],
  },
  {
    id: 'sector-07',
    sectorNumber: 7,
    name: 'Shattered Reef',
    subtitle: 'Thread narrow corridors between jagged mineral walls.',
    difficulty: 'tactical',
    nodes: [
      { id: 'p1', nx: 0.12, ny: 0.24, faction: 'player', pop: 38, kind: 'brood' },
      { id: 'p2', nx: 0.12, ny: 0.76, faction: 'player', pop: 24, kind: 'standard' },
      { id: 'n1', nx: 0.32, ny: 0.50, faction: 'neutral', pop: 16, kind: 'bastion' },
      { id: 'n2', nx: 0.50, ny: 0.18, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'n3', nx: 0.50, ny: 0.50, faction: 'neutral', pop: 24, kind: 'brood' },
      { id: 'n4', nx: 0.50, ny: 0.82, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'n5', nx: 0.68, ny: 0.50, faction: 'neutral', pop: 16, kind: 'bastion' },
      { id: 'e1', nx: 0.88, ny: 0.24, faction: 'crimson', pop: 30, kind: 'standard' },
      { id: 'e2', nx: 0.88, ny: 0.76, faction: 'crimson', pop: 38, kind: 'brood' },
    ],
    walls: [
      { x1: 0.28, y1: 0.16, x2: 0.28, y2: 0.36 },
      { x1: 0.28, y1: 0.64, x2: 0.28, y2: 0.84 },
      { x1: 0.72, y1: 0.16, x2: 0.72, y2: 0.36 },
      { x1: 0.72, y1: 0.64, x2: 0.72, y2: 0.84 },
    ],
  },
  {
    id: 'sector-08',
    sectorNumber: 8,
    name: 'Hive Citadel',
    subtitle: 'Crack the crimson central fortress before its outer relays feed it.',
    difficulty: 'apex',
    nodes: [
      { id: 'p1', nx: 0.12, ny: 0.20, faction: 'player', pop: 36, kind: 'standard' },
      { id: 'p2', nx: 0.12, ny: 0.80, faction: 'player', pop: 36, kind: 'standard' },
      { id: 'n1', nx: 0.30, ny: 0.50, faction: 'neutral', pop: 18, kind: 'brood' },
      { id: 'n2', nx: 0.44, ny: 0.20, faction: 'neutral', pop: 16, kind: 'relay' },
      { id: 'n3', nx: 0.44, ny: 0.80, faction: 'neutral', pop: 16, kind: 'relay' },
      { id: 'e_boss', nx: 0.62, ny: 0.50, faction: 'crimson', pop: 58, kind: 'bastion' },
      { id: 'e2', nx: 0.84, ny: 0.22, faction: 'crimson', pop: 24, kind: 'brood' },
      { id: 'e3', nx: 0.84, ny: 0.78, faction: 'crimson', pop: 24, kind: 'brood' },
      { id: 'e4', nx: 0.88, ny: 0.50, faction: 'neutral', pop: 16, kind: 'relay' },
    ],
    walls: [
      { x1: 0.46, y1: 0.38, x2: 0.46, y2: 0.62 },
    ],
  },
  {
    id: 'sector-09',
    sectorNumber: 9,
    name: 'Apex Convergence',
    subtitle: 'Full-scale tri-hive war across fourteen interconnected nodes.',
    difficulty: 'apex',
    nodes: [
      { id: 'p1', nx: 0.12, ny: 0.50, faction: 'player', pop: 42, kind: 'brood' },
      { id: 'p2', nx: 0.24, ny: 0.22, faction: 'player', pop: 22, kind: 'standard' },
      { id: 'n1', nx: 0.24, ny: 0.78, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'n2', nx: 0.42, ny: 0.34, faction: 'neutral', pop: 18, kind: 'bastion' },
      { id: 'n3', nx: 0.42, ny: 0.66, faction: 'neutral', pop: 18, kind: 'bastion' },
      { id: 'c1', nx: 0.54, ny: 0.50, faction: 'neutral', pop: 28, kind: 'brood' },
      { id: 'n4', nx: 0.54, ny: 0.16, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'n5', nx: 0.54, ny: 0.84, faction: 'neutral', pop: 14, kind: 'relay' },
      { id: 'a1', nx: 0.74, ny: 0.18, faction: 'amber', pop: 40, kind: 'brood' },
      { id: 'a2', nx: 0.86, ny: 0.34, faction: 'amber', pop: 24, kind: 'standard' },
      { id: 'e1', nx: 0.74, ny: 0.82, faction: 'crimson', pop: 40, kind: 'brood' },
      { id: 'e2', nx: 0.86, ny: 0.66, faction: 'crimson', pop: 24, kind: 'standard' },
    ],
    walls: [
      { x1: 0.68, y1: 0.42, x2: 0.88, y2: 0.50 },
    ],
  },
];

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

export function generateSkirmishLevel(difficulty: Difficulty, seed = Date.now()): LevelBlueprint {
  const rand = mulberry32(seed);
  const threeWay = difficulty === 'apex' && rand() > 0.35;
  const nodes: NodeBlueprint[] = [];
  const kinds: NodeKind[] = ['standard', 'standard', 'brood', 'bastion', 'relay'];

  if (threeWay) {
    nodes.push(
      { id: 'p1', nx: 0.15, ny: 0.78, faction: 'player', pop: 40, kind: 'standard' },
      { id: 'e1', nx: 0.85, ny: 0.78, faction: 'crimson', pop: 40, kind: 'standard' },
      { id: 'a1', nx: 0.50, ny: 0.16, faction: 'amber', pop: 40, kind: 'standard' }
    );
  } else {
    nodes.push(
      { id: 'p1', nx: 0.14, ny: 0.50, faction: 'player', pop: 38, kind: 'standard' },
      { id: 'e1', nx: 0.86, ny: 0.50, faction: 'crimson', pop: difficulty === 'chill' ? 30 : 40, kind: 'standard' }
    );
  }

  const pairCount = threeWay ? 3 : 4;
  for (let i = 0; i < pairCount; i++) {
    const kind = kinds[Math.floor(rand() * kinds.length)];
    const pop = 10 + Math.floor(rand() * 14);
    const nx = 0.26 + rand() * 0.20;
    const ny = 0.18 + rand() * 0.64;

    const tooClose = (x: number, y: number) =>
      nodes.some((n) => Math.hypot(n.nx - x, n.ny - y) < 0.16);

    if (!tooClose(nx, ny) && !tooClose(1 - nx, 1 - ny)) {
      nodes.push({ id: `n_a_${i}`, nx, ny, faction: 'neutral', pop, kind });
      nodes.push({ id: `n_b_${i}`, nx: 1 - nx, ny: 1 - ny, faction: 'neutral', pop, kind });
    }
  }

  nodes.push({
    id: 'center',
    nx: 0.50,
    ny: 0.50,
    faction: 'neutral',
    pop: 20 + Math.floor(rand() * 10),
    kind: rand() > 0.5 ? 'brood' : 'bastion',
  });

  const walls: WallSegment[] = [];
  if (rand() > 0.35 && !threeWay) {
    walls.push({ x1: 0.50, y1: 0.14, x2: 0.50, y2: 0.32 });
    walls.push({ x1: 0.50, y1: 0.68, x2: 0.50, y2: 0.86 });
  }

  return {
    id: `skirmish-${seed}`,
    sectorNumber: 10,
    name: 'Procedural Skirmish',
    subtitle: threeWay ? 'Tri-hive randomized tactical basin.' : 'Symmetric randomized colony basin.',
    difficulty,
    nodes,
    walls,
  };
}
