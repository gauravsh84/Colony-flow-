export type Faction = 'player' | 'crimson' | 'amber' | 'neutral';

export type NodeKind = 'standard' | 'brood' | 'bastion' | 'relay';

export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';

export type Difficulty = 'chill' | 'tactical' | 'apex';

export interface WallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface NodeBlueprint {
  id: string;
  nx: number;
  ny: number;
  faction: Faction;
  pop: number;
  kind: NodeKind;
}

export interface LevelBlueprint {
  id: string;
  sectorNumber: number;
  name: string;
  subtitle: string;
  hint?: string;
  difficulty: Difficulty;
  nodes: NodeBlueprint[];
  walls: WallSegment[];
}

export interface ColonyNode {
  id: string;
  nx: number;
  ny: number;
  faction: Faction;
  pop: number;
  maxPop: number;
  kind: NodeKind;
  tier: 1 | 2 | 3;
  pulsePhase: number;
  hitFlash: number;
  captureFlash: number;
  scaleBounce: number;
}

export interface FlowStream {
  id: string;
  fromId: string;
  toId: string;
  faction: Faction;
  sendTimer: number;
  createdAt: number;
}

export interface SporePacket {
  id: number;
  fromId: string;
  toId: string;
  faction: Faction;
  t: number;
  speed: number;
  power: number;
  lane: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface LevelProgress {
  completedIds: string[];
  bestTimes: Record<string, number>;
}

export interface HudSnapshot {
  playerNodes: number;
  enemyNodes: number;
  neutralNodes: number;
  playerPop: number;
  enemyPop: number;
  totalPop: number;
  elapsedSec: number;
  activeStreams: number;
}
