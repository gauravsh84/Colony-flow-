import { haptics } from './haptics';
import { BLOCK_PALETTE } from './levels';
import { sound } from './sound';
import type {
  AntBox,
  BlockColor,
  PixelLevelBlueprint,
  PuzzleHudSnapshot,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: PuzzleHudSnapshot) => void;
  onOutcome: (outcome: 'VICTORY' | 'GAME_OVER', movesUsed: number, starsEarned: number) => void;
}

interface GridCell {
  color: BlockColor | null;
  targeted: boolean;
}

interface AntEntity {
  id: number;
  slotIdx: number;
  color: BlockColor;
  state: 'to_block' | 'carrying_away';
  targetR: number;
  targetC: number;
  waypoints: { x: number; y: number }[];
  wpIdx: number;
  x: number;
  y: number;
  angle: number;
  walkPhase: number;
  alpha: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  rot: number;
  vRot: number;
}

interface MeadowDeco {
  x: number;
  y: number;
  size: number;
  kind: 'clover' | 'flower' | 'tuft';
  color: string;
}

export class ColonyPuzzleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private paused = false;
  private attractMode = true;
  private finished = false;
  private celebratingVictory = false;
  private victoryDelayTimer = 0;

  private width = 800;
  private height = 600;
  private dpr = 1;

  private boardX = 0;
  private boardY = 0;
  private boardW = 300;
  private boardH = 300;
  private cellSize = 28;
  private trackPad = 26;

  private level!: PixelLevelBlueprint;
  private grid: GridCell[][] = [];
  private lanes: AntBox[][] = [];
  private slots: (AntBox | null)[] = [null, null, null, null, null];
  private dispatchCooldowns: number[] = [0, 0, 0, 0, 0];
  private ants: AntEntity[] = [];
  private particles: Particle[] = [];
  private meadowDecos: MeadowDeco[] = [];
  private nextAntId = 1;

  private totalBlocks = 0;
  private remainingBlocks = 0;
  private movesUsed = 0;
  private maxStalledSlots = 0;
  private jamTimer = 0;
  private attractTimer = 0.6;
  private hudDirty = true;
  private hudThrottle = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.resize();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (!this.paused) {
        this.update(dt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public loadLevel(blueprint: PixelLevelBlueprint, attractMode = false): void {
    this.level = blueprint;
    this.attractMode = attractMode;
    this.paused = false;
    this.finished = false;
    this.celebratingVictory = false;
    this.victoryDelayTimer = 0;
    this.totalBlocks = blueprint.totalBlocks;
    this.remainingBlocks = blueprint.totalBlocks;
    this.movesUsed = 0;
    this.maxStalledSlots = 0;
    this.jamTimer = 0;
    this.attractTimer = 0.45;

    this.grid = blueprint.grid.map((row) =>
      row.map((color) => ({
        color,
        targeted: false,
      }))
    );

    this.lanes = blueprint.lanes.map((lane) =>
      lane.map((box) => ({ ...box }))
    );

    this.slots = [null, null, null, null, null];
    this.dispatchCooldowns = [0, 0, 0, 0, 0];
    this.ants = [];
    this.particles = [];
    this.computeBoardGeometry();
    this.emitHud();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.computeBoardGeometry();
    this.buildMeadowDecos();
  }

  private buildMeadowDecos(): void {
    const decos: MeadowDeco[] = [];
    const flowerColors = ['#fef08a', '#fda4af', '#bae6fd', '#ffffff'];
    for (let i = 0; i < 28; i++) {
      const seed = (i * 2654435761) >>> 0;
      const rx = ((seed % 1000) / 1000) * this.width;
      const ry = (((seed >> 10) % 1000) / 1000) * this.height;
      const kinds: MeadowDeco['kind'][] = ['clover', 'flower', 'tuft'];
      decos.push({
        x: rx,
        y: ry,
        size: 3 + (seed % 4),
        kind: kinds[seed % kinds.length],
        color: flowerColors[seed % flowerColors.length],
      });
    }
    this.meadowDecos = decos;
  }

  private computeBoardGeometry(): void {
    if (!this.level) return;
    const cols = this.level.cols;
    const rows = this.level.rows;
    const padX = this.width < 520 ? 40 : 68;
    const padY = this.width < 520 ? 38 : 52;
    const availW = Math.max(140, this.width - padX * 2);
    const availH = Math.max(140, this.height - padY * 2);

    this.cellSize = Math.max(16, Math.min(40, Math.floor(Math.min(availW / cols, availH / rows))));
    this.boardW = cols * this.cellSize;
    this.boardH = rows * this.cellSize;
    this.boardX = Math.round((this.width - this.boardW) * 0.5);
    this.boardY = Math.round((this.height - this.boardH) * 0.5);
    this.trackPad = Math.max(20, Math.round(this.cellSize * 0.78));
  }

  public deployLane(laneIdx: number): boolean {
    if (this.paused || this.finished || this.celebratingVictory) return false;
    const lane = this.lanes[laneIdx];
    if (!lane || lane.length === 0) return false;

    const freeSlotIdx = this.slots.findIndex((s) => s === null);
    if (freeSlotIdx === -1) {
      if (!this.attractMode) {
        sound.playBlocked();
        haptics.warning();
      }
      return false;
    }

    const box = lane.shift()!;
    this.slots[freeSlotIdx] = { ...box, stalled: false };
    this.dispatchCooldowns[freeSlotIdx] = 0;
    this.movesUsed++;
    this.jamTimer = 0;

    if (!this.attractMode) {
      sound.unlock();
      sound.playConnect();
      haptics.light();
    }

    this.hudDirty = true;
    this.emitHud();
    return true;
  }

  public findSafeHintLane(): number | null {
    const freeSlots = this.slots.filter((s) => s === null).length;
    if (freeSlots === 0) return null;

    for (let i = 0; i < this.lanes.length; i++) {
      const front = this.lanes[i][0];
      if (!front) continue;
      if (this.hasExposedColor(front.color)) {
        return i;
      }
    }
    return null;
  }

  private hasExposedColor(color: BlockColor): boolean {
    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[0].length; c++) {
        const cell = this.grid[r][c];
        if (cell.color === color && !cell.targeted && this.isExposed(r, c)) {
          return true;
        }
      }
    }
    return false;
  }

  private isExposed(r: number, c: number): boolean {
    const cell = this.grid[r]?.[c];
    if (!cell || !cell.color) return false;
    const rows = this.grid.length;
    const cols = this.grid[0].length;
    if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) return true;
    return (
      this.grid[r - 1][c].color === null ||
      this.grid[r + 1][c].color === null ||
      this.grid[r][c - 1].color === null ||
      this.grid[r][c + 1].color === null
    );
  }

  private slotEntrancePoint(slotIdx: number): { x: number; y: number } {
    const frac = (slotIdx + 0.5) / 5;
    return {
      x: this.boardX + this.boardW * frac,
      y: this.boardY + this.boardH + this.trackPad,
    };
  }

  private cellCenter(r: number, c: number): { x: number; y: number } {
    return {
      x: this.boardX + (c + 0.5) * this.cellSize,
      y: this.boardY + (r + 0.5) * this.cellSize,
    };
  }

  private buildAntWaypoints(
    slotIdx: number,
    targetR: number,
    targetC: number
  ): { x: number; y: number }[] {
    const start = this.slotEntrancePoint(slotIdx);
    const target = this.cellCenter(targetR, targetC);

    const leftX = this.boardX - this.trackPad;
    const rightX = this.boardX + this.boardW + this.trackPad;
    const topY = this.boardY - this.trackPad;
    const botY = this.boardY + this.boardH + this.trackPad;

    const dTop = targetR;
    const dBot = this.grid.length - 1 - targetR;
    const dLeft = targetC;
    const dRight = this.grid[0].length - 1 - targetC;
    const minD = Math.min(dTop, dBot, dLeft, dRight);

    const waypoints: { x: number; y: number }[] = [start];

    if (minD === dBot) {
      waypoints.push({ x: target.x, y: botY });
    } else if (minD === dLeft) {
      waypoints.push({ x: leftX, y: botY });
      waypoints.push({ x: leftX, y: target.y });
    } else if (minD === dRight) {
      waypoints.push({ x: rightX, y: botY });
      waypoints.push({ x: rightX, y: target.y });
    } else {
      if (target.x < this.boardX + this.boardW * 0.5) {
        waypoints.push({ x: leftX, y: botY });
        waypoints.push({ x: leftX, y: topY });
      } else {
        waypoints.push({ x: rightX, y: botY });
        waypoints.push({ x: rightX, y: topY });
      }
      waypoints.push({ x: target.x, y: topY });
    }

    waypoints.push(target);
    return waypoints;
  }

  private findNearestExposedCell(
    color: BlockColor,
    origin: { x: number; y: number }
  ): { r: number; c: number } | null {
    let best: { r: number; c: number } | null = null;
    let bestDist = Infinity;

    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[0].length; c++) {
        const cell = this.grid[r][c];
        if (cell.color === color && !cell.targeted && this.isExposed(r, c)) {
          const p = this.cellCenter(r, c);
          const d = Math.hypot(p.x - origin.x, p.y - origin.y);
          if (d < bestDist) {
            bestDist = d;
            best = { r, c };
          }
        }
      }
    }
    return best;
  }

  private computeStars(): number {
    if (this.maxStalledSlots <= 2) return 3;
    if (this.maxStalledSlots === 3) return 2;
    return 1;
  }

  private spawnConfetti(): void {
    const colors = Object.values(BLOCK_PALETTE).map((p) => p.fill);
    const cx = this.boardX + this.boardW * 0.5;
    const cy = this.boardY + this.boardH * 0.45;
    for (let i = 0; i < 65; i++) {
      const ang = -Math.PI + Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 240;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * this.boardW * 0.5,
        y: cy + (Math.random() - 0.5) * this.boardH * 0.3,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        life: 0.9 + Math.random() * 0.6,
        maxLife: 1.5,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length],
        gravity: 340,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
      });
    }
  }

  private update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;
      p.vx *= Math.pow(0.25, dt);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    if (this.celebratingVictory) {
      this.victoryDelayTimer -= dt;
      if (this.victoryDelayTimer <= 0 && !this.finished) {
        this.finished = true;
        this.celebratingVictory = false;
        this.callbacks.onOutcome('VICTORY', this.movesUsed, this.computeStars());
      }
      return;
    }

    if (this.attractMode) {
      this.attractTimer -= dt;
      if (this.attractTimer <= 0) {
        this.attractTimer = 0.7;
        const hintLane = this.findSafeHintLane();
        if (hintLane !== null) {
          this.deployLane(hintLane);
        } else {
          const fallback = this.lanes.findIndex((l) => l.length > 0);
          if (fallback !== -1) this.deployLane(fallback);
        }
      }
    }

    let stalledCount = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const box = this.slots[i];
      if (!box) continue;

      this.dispatchCooldowns[i] = Math.max(0, this.dispatchCooldowns[i] - dt);
      const inFlight = this.ants.filter((a) => a.slotIdx === i && a.state === 'to_block').length;
      const canSend = box.remaining - inFlight;

      if (canSend > 0 && inFlight < 3 && this.dispatchCooldowns[i] <= 0) {
        const origin = this.slotEntrancePoint(i);
        const target = this.findNearestExposedCell(box.color, origin);
        if (target) {
          box.stalled = false;
          this.grid[target.r][target.c].targeted = true;
          const waypoints = this.buildAntWaypoints(i, target.r, target.c);
          this.ants.push({
            id: this.nextAntId++,
            slotIdx: i,
            color: box.color,
            state: 'to_block',
            targetR: target.r,
            targetC: target.c,
            waypoints,
            wpIdx: 1,
            x: waypoints[0].x,
            y: waypoints[0].y,
            angle: -Math.PI / 2,
            walkPhase: Math.random() * Math.PI * 2,
            alpha: 1,
          });
          this.dispatchCooldowns[i] = 0.13;
        } else {
          box.stalled = inFlight === 0;
        }
      } else if (canSend > 0 && inFlight === 0 && !this.hasExposedColor(box.color)) {
        box.stalled = true;
      } else {
        box.stalled = false;
      }

      if (box.stalled) stalledCount++;
    }
    this.maxStalledSlots = Math.max(this.maxStalledSlots, stalledCount);

    const antSpeed = Math.max(215, this.cellSize * 8.4);
    for (let i = this.ants.length - 1; i >= 0; i--) {
      const ant = this.ants[i];
      ant.walkPhase += dt * 24;

      if (ant.state === 'carrying_away') {
        ant.alpha -= dt * 2.1;
        ant.x += Math.cos(ant.angle) * (antSpeed * 0.72) * dt;
        ant.y += Math.sin(ant.angle) * (antSpeed * 0.72) * dt;
        if (ant.alpha <= 0) {
          this.ants.splice(i, 1);
        }
        continue;
      }

      const dest = ant.waypoints[ant.wpIdx];
      if (!dest) {
        this.ants.splice(i, 1);
        continue;
      }

      const dx = dest.x - ant.x;
      const dy = dest.y - ant.y;
      const dist = Math.hypot(dx, dy);
      const step = antSpeed * dt;

      if (dist > 0.5) {
        ant.angle = Math.atan2(dy, dx);
      }

      if (dist <= step) {
        ant.x = dest.x;
        ant.y = dest.y;
        ant.wpIdx++;
        if (ant.wpIdx >= ant.waypoints.length) {
          this.handleAntPickup(ant);
        }
      } else {
        ant.x += (dx / dist) * step;
        ant.y += (dy / dist) * step;
      }
    }

    if (!this.finished && !this.celebratingVictory) {
      if (this.remainingBlocks <= 0) {
        if (this.attractMode) {
          this.loadLevel(this.level, true);
          return;
        }
        this.celebratingVictory = true;
        this.victoryDelayTimer = 0.65;
        sound.playVictory();
        haptics.success();
        this.spawnConfetti();
        this.emitHud();
      } else if (!this.attractMode) {
        const allSlotsOccupied = this.slots.every((s) => s !== null);
        const anyInFlight = this.ants.some((a) => a.state === 'to_block');
        const anySlotCanClear = this.slots.some((s) => s !== null && this.hasExposedColor(s.color));

        if (allSlotsOccupied && !anyInFlight && !anySlotCanClear) {
          this.jamTimer += dt;
          if (this.jamTimer >= 0.55) {
            this.finished = true;
            sound.playDefeat();
            haptics.heavy();
            this.emitHud();
            this.callbacks.onOutcome('GAME_OVER', this.movesUsed, 0);
          }
        } else {
          this.jamTimer = 0;
        }
      }
    }

    this.hudThrottle -= dt;
    if (this.hudDirty && this.hudThrottle <= 0) {
      this.hudDirty = false;
      this.hudThrottle = 0.08;
      this.emitHud();
    }
  }

  private handleAntPickup(ant: AntEntity): void {
    const cell = this.grid[ant.targetR]?.[ant.targetC];
    if (cell && cell.color === ant.color) {
      cell.color = null;
      cell.targeted = false;
      this.remainingBlocks = Math.max(0, this.remainingBlocks - 1);

      const pos = this.cellCenter(ant.targetR, ant.targetC);
      const pal = BLOCK_PALETTE[ant.color];
      this.spawnBurst(pos.x, pos.y, pal.highlight, 6, 85);

      if (!this.attractMode) {
        sound.playMicroHit();
      }

      const box = this.slots[ant.slotIdx];
      if (box) {
        box.remaining = Math.max(0, box.remaining - 1);
        if (box.remaining === 0) {
          this.slots[ant.slotIdx] = null;
          const slotPt = this.slotEntrancePoint(ant.slotIdx);
          this.spawnBurst(slotPt.x, slotPt.y, pal.highlight, 12, 120);
          if (!this.attractMode) {
            sound.playCapture(true);
            haptics.medium();
          }
        }
      }
      this.hudDirty = true;
    }

    const cx = this.boardX + this.boardW * 0.5;
    const cy = this.boardY + this.boardH * 0.5;
    ant.angle = Math.atan2(ant.y - cy, ant.x - cx);
    ant.state = 'carrying_away';
  }

  private emitHud(): void {
    if (this.attractMode) return;
    const allSlotsFull = this.slots.every((s) => s !== null);
    const anyClearable = this.slots.some((s) => s !== null && this.hasExposedColor(s.color));
    this.callbacks.onHudUpdate({
      remainingBlocks: this.remainingBlocks,
      totalBlocks: this.totalBlocks,
      clearedBlocks: this.totalBlocks - this.remainingBlocks,
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      lanes: this.lanes.map((lane) => lane.map((b) => ({ ...b }))),
      activeAnts: this.ants.length,
      movesUsed: this.movesUsed,
      isJammed: allSlotsFull && !anyClearable && this.ants.every((a) => a.state !== 'to_block'),
      starsEarned: this.computeStars(),
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.4 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.3 + Math.random() * 0.2,
        maxLife: 0.5,
        size: 3 + Math.random() * 2.5,
        color,
        gravity: 90,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 6,
      });
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Sunny garden meadow backdrop
    const bgGrad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.42,
      20,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.78
    );
    bgGrad.addColorStop(0, '#3a7a42');
    bgGrad.addColorStop(0.6, '#27572e');
    bgGrad.addColorStop(1, '#18381d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle meadow grass & tiny daisy decorations outside the board
    this.renderMeadowDecos(ctx);

    if (!this.level) return;

    this.renderTrack(ctx);
    this.renderBoard(ctx);
    this.renderAnts(ctx);

    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
      ctx.restore();
    }
  }

  private renderMeadowDecos(ctx: CanvasRenderingContext2D): void {
    const pad = this.trackPad + 24;
    for (const d of this.meadowDecos) {
      if (
        d.x > this.boardX - pad &&
        d.x < this.boardX + this.boardW + pad &&
        d.y > this.boardY - pad &&
        d.y < this.boardY + this.boardH + pad
      ) {
        continue;
      }
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.kind === 'flower') {
        ctx.fillStyle = d.color;
        ctx.globalAlpha = 0.45;
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI / 2) * i;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * d.size * 0.65, Math.sin(ang) * d.size * 0.65, d.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, d.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(134, 239, 172, 0.2)';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-d.size * 0.5, -d.size);
        ctx.moveTo(0, 0);
        ctx.lineTo(d.size * 0.5, -d.size * 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderTrack(ctx: CanvasRenderingContext2D): void {
    const pad = this.trackPad;
    const rx = this.boardX - pad;
    const ry = this.boardY - pad;
    const rw = this.boardW + pad * 2;
    const rh = this.boardH + pad * 2;

    ctx.save();
    // Warm sandstone trail
    ctx.strokeStyle = '#c8bd9e';
    ctx.lineWidth = Math.max(15, this.cellSize * 0.64);
    ctx.lineJoin = 'round';
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.strokeStyle = '#e4dcc6';
    ctx.lineWidth = Math.max(10, this.cellSize * 0.46);
    ctx.strokeRect(rx, ry, rw, rh);

    // Stepping-stone dashed line
    ctx.strokeStyle = 'rgba(120, 100, 74, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 9]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();

    if (!this.attractMode) {
      for (let i = 0; i < 5; i++) {
        const pt = this.slotEntrancePoint(i);
        const box = this.slots[i];
        ctx.save();
        ctx.fillStyle = box ? BLOCK_PALETTE[box.color].fill : '#786c54';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = box ? 2 : 1;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y + 5, box ? 5.2 : 3.4, 0, Math.PI * 2);
        ctx.fill();
        if (box) ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderBoard(ctx: CanvasRenderingContext2D): void {
    const pad = 8;
    ctx.save();
    // Warm wooden toybox frame
    ctx.fillStyle = '#5c361d';
    ctx.strokeStyle = '#8b5732';
    ctx.lineWidth = 4;
    this.roundRect(
      ctx,
      this.boardX - pad - 3,
      this.boardY - pad - 3,
      this.boardW + (pad + 3) * 2,
      this.boardH + (pad + 3) * 2,
      14
    );
    ctx.fill();
    ctx.stroke();

    // Soft earthy soil bed inside frame
    ctx.fillStyle = '#2d1c12';
    this.roundRect(
      ctx,
      this.boardX - pad + 2,
      this.boardY - pad + 2,
      this.boardW + (pad - 2) * 2,
      this.boardH + (pad - 2) * 2,
      10
    );
    ctx.fill();

    // Subtle cell pockets
    ctx.strokeStyle = 'rgba(255, 244, 214, 0.08)';
    ctx.lineWidth = 1;
    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[0].length; c++) {
        ctx.strokeRect(
          this.boardX + c * this.cellSize,
          this.boardY + r * this.cellSize,
          this.cellSize,
          this.cellSize
        );
      }
    }

    const gap = Math.max(1.5, this.cellSize * 0.08);
    const radius = Math.max(4, this.cellSize * 0.22);

    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[0].length; c++) {
        const cell = this.grid[r][c];
        if (!cell.color) continue;

        const pal = BLOCK_PALETTE[cell.color];
        const exposed = this.isExposed(r, c);
        const bx = this.boardX + c * this.cellSize + gap;
        const by = this.boardY + r * this.cellSize + gap;
        const bw = this.cellSize - gap * 2;
        const bh = this.cellSize - gap * 2;

        ctx.save();
        if (!exposed) {
          ctx.globalAlpha = 0.78;
        }

        // Chunky 3D toy-block shadow lip
        ctx.fillStyle = pal.shadow;
        this.roundRect(ctx, bx, by + 2.5, bw, bh, radius);
        ctx.fill();

        // Main glossy block face
        ctx.fillStyle = pal.fill;
        this.roundRect(ctx, bx, by, bw, bh - 2, radius);
        ctx.fill();

        // Bright candy shine highlight for exposed outer blocks
        if (exposed) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
          this.roundRect(ctx, bx + 2.5, by + 2, bw - 5, Math.max(3.5, bh * 0.24), radius * 0.6);
          ctx.fill();
        }

        ctx.globalAlpha = exposed ? 0.55 : 0.28;
        this.drawBlockGlyph(ctx, cell.color, bx + bw * 0.5, by + bh * 0.54, bw * 0.16, pal.shadow);

        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawBlockGlyph(
    ctx: CanvasRenderingContext2D,
    color: BlockColor,
    cx: number,
    cy: number,
    r: number,
    strokeColor: string
  ): void {
    ctx.save();
    ctx.fillStyle = strokeColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (color === 'coral') {
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (color === 'amber') {
      ctx.moveTo(cx, cy - r * 1.15);
      ctx.lineTo(cx + r * 1.15, cy);
      ctx.lineTo(cx, cy + r * 1.15);
      ctx.lineTo(cx - r * 1.15, cy);
      ctx.closePath();
      ctx.fill();
    } else if (color === 'emerald') {
      ctx.moveTo(cx, cy - r * 1.1);
      ctx.lineTo(cx + r * 1.1, cy + r * 0.9);
      ctx.lineTo(cx - r * 1.1, cy + r * 0.9);
      ctx.closePath();
      ctx.fill();
    } else if (color === 'sky') {
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (color === 'violet') {
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.stroke();
    } else {
      ctx.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderAnts(ctx: CanvasRenderingContext2D): void {
    const s = Math.max(0.85, Math.min(1.35, this.cellSize / 24));
    for (const ant of this.ants) {
      const pal = BLOCK_PALETTE[ant.color];
      const hopY = ant.state === 'carrying_away' ? Math.abs(Math.sin(ant.walkPhase * 0.45)) * 3.5 * s : 0;

      ctx.save();
      ctx.globalAlpha = Math.max(0, ant.alpha);
      ctx.translate(ant.x, ant.y - hopY);
      ctx.rotate(ant.angle);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 9 * s, 4.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // 6 cheerful marching legs
      ctx.strokeStyle = '#3b1d0c';
      ctx.lineWidth = 1.8 * s;
      ctx.lineCap = 'round';
      for (let leg = -1; leg <= 1; leg++) {
        const swing = Math.sin(ant.walkPhase + leg * 1.9) * 2.6 * s;
        const lx = leg * 3.5 * s;
        ctx.beginPath();
        ctx.moveTo(lx, -2 * s);
        ctx.lineTo(lx + swing, -6.8 * s);
        ctx.moveTo(lx, 2 * s);
        ctx.lineTo(lx - swing, 6.8 * s);
        ctx.stroke();
      }

      // Cute chestnut abdomen
      ctx.fillStyle = '#5c2d14';
      ctx.beginPath();
      ctx.ellipse(-5.8 * s, 0, 4.2 * s, 3.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Team-colored backpack/thorax
      ctx.fillStyle = pal.fill;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.1 * s, 2.6 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute round head
      ctx.fillStyle = '#713819';
      ctx.beginPath();
      ctx.arc(5 * s, 0, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();

      // Team-colored safety helmet cap
      ctx.fillStyle = pal.fill;
      ctx.beginPath();
      ctx.arc(4.8 * s, 0, 2.7 * s, -Math.PI * 0.75, Math.PI * 0.75, true);
      ctx.fill();

      // Expressive white cartoon eyes with dark pupils
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6.3 * s, -1.4 * s, 1.15 * s, 0, Math.PI * 2);
      ctx.arc(6.3 * s, 1.4 * s, 1.15 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(6.7 * s, -1.4 * s, 0.6 * s, 0, Math.PI * 2);
      ctx.arc(6.7 * s, 1.4 * s, 0.6 * s, 0, Math.PI * 2);
      ctx.fill();

      // Bobbing antennae
      const antBob = Math.sin(ant.walkPhase * 0.6) * 0.8 * s;
      ctx.strokeStyle = '#3b1d0c';
      ctx.lineWidth = 1.3 * s;
      ctx.beginPath();
      ctx.moveTo(7 * s, -1.3 * s);
      ctx.lineTo(10.2 * s, -3.5 * s + antBob);
      ctx.moveTo(7 * s, 1.3 * s);
      ctx.lineTo(10.2 * s, 3.5 * s - antBob);
      ctx.stroke();

      // Glossy pixel block carried proudly when hauling away
      if (ant.state === 'carrying_away') {
        const bs = 9 * s;
        ctx.fillStyle = pal.fill;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.fillRect(6 * s, -bs * 0.5, bs, bs);
        ctx.strokeRect(6 * s, -bs * 0.5, bs, bs);
      }

      ctx.restore();
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}
