export type BlockColor = 'coral' | 'amber' | 'emerald' | 'sky' | 'violet' | 'cream';

export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';

export interface AntBox {
  id: string;
  color: BlockColor;
  total: number;
  remaining: number;
  stalled: boolean;
}

export interface PixelLevelBlueprint {
  id: string;
  levelNumber: number;
  name: string;
  subtitle: string;
  hint?: string;
  rows: number;
  cols: number;
  grid: (BlockColor | null)[][];
  lanes: AntBox[][];
  totalBlocks: number;
}

export interface PuzzleHudSnapshot {
  remainingBlocks: number;
  totalBlocks: number;
  clearedBlocks: number;
  slots: (AntBox | null)[];
  lanes: AntBox[][];
  activeAnts: number;
  movesUsed: number;
  isJammed: boolean;
  starsEarned: number;
}

export interface LevelProgress {
  completedIds: string[];
  bestMoves: Record<string, number>;
  bestStars: Record<string, number>;
}
