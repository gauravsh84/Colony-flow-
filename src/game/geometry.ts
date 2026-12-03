import type { Faction, NodeKind } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export const FACTION_PALETTE: Record<
  Faction,
  { primary: string; bright: string; dark: string; glow: string; label: string }
> = {
  player: {
    primary: '#10b981',
    bright: '#34d399',
    dark: '#064e3b',
    glow: 'rgba(16, 185, 129, 0.36)',
    label: 'Emerald',
  },
  crimson: {
    primary: '#f43f5e',
    bright: '#fb7185',
    dark: '#881337',
    glow: 'rgba(244, 63, 94, 0.36)',
    label: 'Crimson',
  },
  amber: {
    primary: '#f59e0b',
    bright: '#fbbf24',
    dark: '#78350f',
    glow: 'rgba(245, 158, 11, 0.36)',
    label: 'Amber',
  },
  neutral: {
    primary: '#64748b',
    bright: '#94a3b8',
    dark: '#1e293b',
    glow: 'rgba(148, 163, 184, 0.20)',
    label: 'Dormant',
  },
};

export function getNodeTier(pop: number): 1 | 2 | 3 {
  if (pop >= 60) return 3;
  if (pop >= 25) return 2;
  return 1;
}

export function getMaxChannels(tier: 1 | 2 | 3): number {
  return tier;
}

export function getNodeRadius(tier: 1 | 2 | 3, kind: NodeKind, scale: number): number {
  const base = tier === 3 ? 33 : tier === 2 ? 27 : 22;
  const kindBonus = kind === 'bastion' ? 2.5 : kind === 'brood' ? 1.5 : 0;
  return (base + kindBonus) * scale;
}

export function segmentsIntersect(
  a: Vec2,
  b: Vec2,
  c: Vec2,
  d: Vec2
): Vec2 | null {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;

  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;

  const uNum = (c.x - a.x) * rY - (c.y - a.y) * rX;
  const tNum = (c.x - a.x) * sY - (c.y - a.y) * sX;

  const t = tNum / denom;
  const u = uNum / denom;

  if (t >= 0.02 && t <= 0.98 && u >= 0.0 && u <= 1.0) {
    return {
      x: a.x + t * rX,
      y: a.y + t * rY,
    };
  }
  return null;
}

export function pointToSegmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function quadBezierPoint(p0: Vec2, cp: Vec2, p2: Vec2, t: number): Vec2 {
  const inv = 1 - t;
  return {
    x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p2.x,
    y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p2.y,
  };
}

export function getStreamControlPoint(from: Vec2, to: Vec2, laneOffset: number): Vec2 {
  const mx = (from.x + to.x) * 0.5;
  const my = (from.y + to.y) * 0.5;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  return {
    x: mx + nx * laneOffset,
    y: my + ny * laneOffset,
  };
}
