import {
  FACTION_PALETTE,
  getMaxChannels,
  getNodeRadius,
  getNodeTier,
  getStreamControlPoint,
  quadBezierPoint,
  segmentsIntersect,
  type Vec2,
} from './geometry';
import { haptics } from './haptics';
import { sound } from './sound';
import type {
  ColonyNode,
  Difficulty,
  Faction,
  FloatingCallout,
  FlowStream,
  HudSnapshot,
  LevelBlueprint,
  Particle,
  SporePacket,
  WallSegment,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOutcome: (outcome: 'VICTORY' | 'GAME_OVER', elapsedSec: number) => void;
}

interface BladePoint {
  x: number;
  y: number;
  life: number;
}

export class ColonyFlowEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bgCanvas: HTMLCanvasElement;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private paused = false;
  private attractMode = true;
  private finished = false;
  private elapsedSec = 0;
  private hudSyncTimer = 0;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private isPortrait = false;
  private playX = 40;
  private playY = 72;
  private playW = 1200;
  private playH = 580;
  private nodeScale = 1;

  private level!: LevelBlueprint;
  private difficulty: Difficulty = 'tactical';
  private nodes: ColonyNode[] = [];
  private walls: WallSegment[] = [];
  private streams: FlowStream[] = [];
  private packets: SporePacket[] = [];
  private particles: Particle[] = [];
  private callouts: FloatingCallout[] = [];
  private nextPacketId = 1;

  private aiTimerCrimson = 0.4;
  private aiTimerAmber = 0.6;

  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private shakeX = 0;
  private shakeY = 0;

  // Input state
  private activePointerId: number | null = null;
  private selectedNodeId: string | null = null;
  private dragOriginNodeId: string | null = null;
  private dragPos: Vec2 = { x: 0, y: 0 };
  private dragStartPos: Vec2 = { x: 0, y: 0 };
  private isDraggingConnect = false;
  private isSwipingBlade = false;
  private lastBladePos: Vec2 | null = null;
  private bladeTrail: BladePoint[] = [];

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.bgCanvas = document.createElement('canvas');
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
    this.clearPointerState();
  }

  public loadLevel(blueprint: LevelBlueprint, attractMode = false): void {
    this.level = blueprint;
    this.difficulty = blueprint.difficulty;
    this.attractMode = attractMode;
    this.paused = false;
    this.finished = false;
    this.elapsedSec = 0;
    this.hudSyncTimer = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.aiTimerCrimson = 0.45;
    this.aiTimerAmber = 0.7;

    this.nodes = blueprint.nodes.map((nb) => {
      const tier = getNodeTier(nb.pop);
      return {
        id: nb.id,
        nx: nb.nx,
        ny: nb.ny,
        faction: nb.faction,
        pop: nb.pop,
        maxPop: nb.kind === 'bastion' ? 140 : 100,
        kind: nb.kind,
        tier,
        pulsePhase: Math.random() * Math.PI * 2,
        hitFlash: 0,
        captureFlash: 0,
        scaleBounce: 1,
      };
    });

    this.walls = blueprint.walls.map((w) => ({ ...w }));
    this.streams = [];
    this.packets = [];
    this.particles = [];
    this.callouts = [];
    this.bladeTrail = [];
    this.clearPointerState();
    this.emitHud();
  }

  public severAllPlayerStreams(): number {
    const before = this.streams.length;
    const severed = this.streams.filter((s) => s.faction === 'player');
    this.streams = this.streams.filter((s) => s.faction !== 'player');
    for (const st of severed) {
      const fromNode = this.getNodeById(st.fromId);
      const toNode = this.getNodeById(st.toId);
      if (fromNode && toNode) {
        const p1 = this.nodeScreenPos(fromNode);
        const p2 = this.nodeScreenPos(toNode);
        const mid = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
        this.spawnBurst(mid.x, mid.y, FACTION_PALETTE.player.bright, 7, 90);
      }
    }
    const count = before - this.streams.length;
    if (count > 0) {
      sound.playSever();
      haptics.light();
      this.emitHud();
    }
    return count;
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

    this.isPortrait = this.height > this.width * 1.1;
    const topMargin = this.width < 640 ? 64 : 74;
    const bottomMargin = this.width < 640 ? 74 : 68;
    const sideMargin = this.width < 640 ? 22 : 44;

    this.playX = sideMargin;
    this.playY = topMargin;
    this.playW = Math.max(200, this.width - sideMargin * 2);
    this.playH = Math.max(220, this.height - topMargin - bottomMargin);
    this.nodeScale = Math.max(0.68, Math.min(1.22, Math.min(this.playW, this.playH) / 560));

    this.renderStaticBackground();
  }

  private renderStaticBackground(): void {
    this.bgCanvas.width = Math.round(this.width * this.dpr);
    this.bgCanvas.height = Math.round(this.height * this.dpr);
    const bctx = this.bgCanvas.getContext('2d');
    if (!bctx) return;
    bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const grad = bctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.48,
      20,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.72
    );
    grad.addColorStop(0, '#0d161d');
    grad.addColorStop(0.65, '#091015');
    grad.addColorStop(1, '#060a0e');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, this.width, this.height);

    // Subtle hexagonal substrate lattice
    const hexR = 32;
    const hexH = Math.sqrt(3) * hexR;
    bctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    bctx.lineWidth = 1;
    bctx.beginPath();
    for (let col = -1; col * (hexR * 1.5) < this.width + hexR * 2; col++) {
      for (let row = -1; row * hexH < this.height + hexH; row++) {
        const cx = col * hexR * 1.5;
        const cy = row * hexH + (col % 2 !== 0 ? hexH * 0.5 : 0);
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i;
          const vx = cx + hexR * Math.cos(angle);
          const vy = cy + hexR * Math.sin(angle);
          if (i === 0) bctx.moveTo(vx, vy);
          else bctx.lineTo(vx, vy);
        }
        bctx.closePath();
      }
    }
    bctx.stroke();
  }

  private projectNorm(nx: number, ny: number): Vec2 {
    if (this.isPortrait) {
      // Rotate map so player (nx=0.14) sits at the bottom near thumb and rival sits at top
      const rx = ny;
      const ry = 1 - nx;
      return {
        x: this.playX + rx * this.playW,
        y: this.playY + ry * this.playH,
      };
    }
    return {
      x: this.playX + nx * this.playW,
      y: this.playY + ny * this.playH,
    };
  }

  private nodeScreenPos(node: ColonyNode): Vec2 {
    return this.projectNorm(node.nx, node.ny);
  }

  private wallScreenSeg(wall: WallSegment): { a: Vec2; b: Vec2 } {
    return {
      a: this.projectNorm(wall.x1, wall.y1),
      b: this.projectNorm(wall.x2, wall.y2),
    };
  }

  private getNodeById(id: string): ColonyNode | undefined {
    return this.nodes.find((n) => n.id === id);
  }

  private isPathBlocked(a: Vec2, b: Vec2): Vec2 | null {
    for (const wall of this.walls) {
      const seg = this.wallScreenSeg(wall);
      const hit = segmentsIntersect(a, b, seg.a, seg.b);
      if (hit) return hit;
    }
    return null;
  }

  private getStreamLaneOffset(fromId: string, toId: string): number {
    const reverse = this.streams.some((s) => s.fromId === toId && s.toId === fromId);
    if (reverse) return 11 * this.nodeScale;
    return 7 * this.nodeScale;
  }

  private getOutgoingStreams(nodeId: string): FlowStream[] {
    return this.streams.filter((s) => s.fromId === nodeId);
  }

  public toggleOrConnectStream(fromId: string, toId: string, faction: Faction): boolean {
    if (fromId === toId) return false;
    const from = this.getNodeById(fromId);
    const to = this.getNodeById(toId);
    if (!from || !to || from.faction !== faction) return false;

    const p1 = this.nodeScreenPos(from);
    const p2 = this.nodeScreenPos(to);
    if (this.isPathBlocked(p1, p2)) {
      if (faction === 'player' && !this.attractMode) {
        sound.playBlocked();
        haptics.warning();
        const mid = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
        this.callouts.push({
          x: mid.x,
          y: mid.y,
          text: 'Blocked',
          color: '#fb7185',
          life: 0.7,
          maxLife: 0.7,
        });
      }
      return false;
    }

    const existingIdx = this.streams.findIndex(
      (s) => s.fromId === fromId && s.toId === toId && s.faction === faction
    );
    if (existingIdx !== -1) {
      this.streams.splice(existingIdx, 1);
      if (faction === 'player' && !this.attractMode) {
        sound.playSever();
        haptics.light();
      }
      this.emitHud();
      return true;
    }

    const outgoing = this.getOutgoingStreams(fromId);
    const maxChan = getMaxChannels(from.tier);
    if (outgoing.length >= maxChan) {
      outgoing.sort((a, b) => a.createdAt - b.createdAt);
      const oldest = outgoing[0];
      const idx = this.streams.indexOf(oldest);
      if (idx !== -1) this.streams.splice(idx, 1);
    }

    this.streams.push({
      id: `${fromId}->${toId}`,
      fromId,
      toId,
      faction,
      sendTimer: 0.05,
      createdAt: performance.now(),
    });

    from.scaleBounce = 1.14;
    if (faction === 'player' && !this.attractMode) {
      sound.playConnect();
      haptics.light();
    }
    this.emitHud();
    return true;
  }

  // Pointer handlers (Touch + Mouse unified)
  public handlePointerDown(clientX: number, clientY: number, pointerId: number): void {
    if (this.paused || this.attractMode || this.finished) return;
    sound.unlock();
    const pos = this.clientToLocal(clientX, clientY);
    this.activePointerId = pointerId;
    this.dragPos = pos;
    this.dragStartPos = pos;

    const hitNode = this.findNodeAt(pos, 18);
    if (hitNode && hitNode.faction === 'player') {
      this.dragOriginNodeId = hitNode.id;
      this.isDraggingConnect = true;
      this.isSwipingBlade = false;
      return;
    }

    // If a friendly node was tap-selected and user taps a target node
    if (this.selectedNodeId && hitNode && hitNode.id !== this.selectedNodeId) {
      this.toggleOrConnectStream(this.selectedNodeId, hitNode.id, 'player');
      this.selectedNodeId = null;
      this.activePointerId = null;
      return;
    }

    // Otherwise start Sever Blade swipe
    this.selectedNodeId = null;
    this.dragOriginNodeId = null;
    this.isDraggingConnect = false;
    this.isSwipingBlade = true;
    this.lastBladePos = pos;
    this.bladeTrail.push({ x: pos.x, y: pos.y, life: 0.22 });
  }

  public handlePointerMove(clientX: number, clientY: number, pointerId: number): void {
    if (this.activePointerId !== pointerId) return;
    const pos = this.clientToLocal(clientX, clientY);
    this.dragPos = pos;

    if (this.isSwipingBlade && this.lastBladePos) {
      this.bladeTrail.push({ x: pos.x, y: pos.y, life: 0.22 });
      this.checkBladeSever(this.lastBladePos, pos);
      this.lastBladePos = pos;
    }
  }

  public handlePointerUp(clientX: number, clientY: number, pointerId: number): void {
    if (this.activePointerId !== pointerId) return;
    const pos = this.clientToLocal(clientX, clientY);
    this.dragPos = pos;

    if (this.isDraggingConnect && this.dragOriginNodeId) {
      const targetNode = this.findNodeAt(pos, 20);
      const distMoved = Math.hypot(pos.x - this.dragStartPos.x, pos.y - this.dragStartPos.y);

      if (targetNode && targetNode.id !== this.dragOriginNodeId) {
        this.toggleOrConnectStream(this.dragOriginNodeId, targetNode.id, 'player');
        this.selectedNodeId = null;
      } else if (distMoved < 16) {
        // Tap on friendly node toggles selection for tap-to-tap workflow
        this.selectedNodeId =
          this.selectedNodeId === this.dragOriginNodeId ? null : this.dragOriginNodeId;
        sound.playClick();
      }
    }

    this.clearPointerState();
  }

  public clearPointerState(): void {
    this.activePointerId = null;
    this.dragOriginNodeId = null;
    this.isDraggingConnect = false;
    this.isSwipingBlade = false;
    this.lastBladePos = null;
  }

  private clientToLocal(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  private findNodeAt(pos: Vec2, extraRadius: number): ColonyNode | null {
    let best: ColonyNode | null = null;
    let bestDist = Infinity;
    for (const node of this.nodes) {
      const p = this.nodeScreenPos(node);
      const r = getNodeRadius(node.tier, node.kind, this.nodeScale) + extraRadius;
      const d = Math.hypot(pos.x - p.x, pos.y - p.y);
      if (d <= r && d < bestDist) {
        best = node;
        bestDist = d;
      }
    }
    return best;
  }

  private checkBladeSever(a: Vec2, b: Vec2): void {
    if (Math.hypot(b.x - a.x, b.y - a.y) < 3) return;
    const toRemove = new Set<string>();

    for (const stream of this.streams) {
      if (stream.faction !== 'player') continue;
      const from = this.getNodeById(stream.fromId);
      const to = this.getNodeById(stream.toId);
      if (!from || !to) continue;

      const p0 = this.nodeScreenPos(from);
      const p2 = this.nodeScreenPos(to);
      const cp = getStreamControlPoint(p0, p2, this.getStreamLaneOffset(from.id, to.id));

      // Approximate curve with 5 sub-segments for accurate swipe cutting
      let prev = p0;
      for (let i = 1; i <= 5; i++) {
        const curr = quadBezierPoint(p0, cp, p2, i / 5);
        const hit = segmentsIntersect(a, b, prev, curr);
        if (hit) {
          toRemove.add(stream.id);
          this.spawnBurst(hit.x, hit.y, FACTION_PALETTE.player.bright, 10, 120);
          break;
        }
        prev = curr;
      }
    }

    if (toRemove.size > 0) {
      this.streams = this.streams.filter((s) => !toRemove.has(s.id));
      sound.playSever();
      haptics.light();
      this.emitHud();
    }
  }

  private update(dt: number): void {
    // Camera shake decay
    if (this.shakeIntensity > 0.1) {
      this.shakeX = (Math.random() - 0.5) * this.shakeIntensity * 2;
      this.shakeY = (Math.random() - 0.5) * this.shakeIntensity * 2;
      this.shakeIntensity *= Math.pow(0.001, dt);
    } else {
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Particles & blade trail update even during brief hitstop
    this.updateParticles(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (!this.finished) {
      this.elapsedSec += dt;
    }

    // 1. Update node growth, flashes, and tier stream caps
    for (const node of this.nodes) {
      node.pulsePhase += dt * (node.kind === 'brood' ? 3.2 : 2.1);
      node.hitFlash = Math.max(0, node.hitFlash - dt * 4.5);
      node.captureFlash = Math.max(0, node.captureFlash - dt * 2.5);
      node.scaleBounce += (1 - node.scaleBounce) * Math.min(1, dt * 14);

      if (node.faction !== 'neutral') {
        const tierMult = node.tier === 3 ? 1.48 : node.tier === 2 ? 1.22 : 1.0;
        const kindMult = node.kind === 'brood' ? 1.6 : 1.0;
        const aiDifficultyMult =
          node.faction === 'player'
            ? 1.0
            : this.difficulty === 'chill'
              ? 0.85
              : this.difficulty === 'apex'
                ? 1.12
                : 1.0;
        const regenPerSec = 2.9 * tierMult * kindMult * aiDifficultyMult;
        node.pop = Math.min(node.maxPop, node.pop + regenPerSec * dt);
      }

      const newTier = getNodeTier(node.pop);
      if (newTier !== node.tier) {
        if (newTier > node.tier) {
          node.scaleBounce = 1.15;
        }
        node.tier = newTier;
      }

      // Trim excess outgoing streams if node dropped down a tier
      const outgoing = this.getOutgoingStreams(node.id);
      const maxChan = getMaxChannels(node.tier);
      if (outgoing.length > maxChan) {
        outgoing.sort((a, b) => a.createdAt - b.createdAt);
        const dropCount = outgoing.length - maxChan;
        for (let i = 0; i < dropCount; i++) {
          const idx = this.streams.indexOf(outgoing[i]);
          if (idx !== -1) this.streams.splice(idx, 1);
        }
      }
    }

    // 2. Emit packets from active streams
    for (let i = this.streams.length - 1; i >= 0; i--) {
      const stream = this.streams[i];
      const from = this.getNodeById(stream.fromId);
      const to = this.getNodeById(stream.toId);
      if (!from || !to || from.faction !== stream.faction) {
        this.streams.splice(i, 1);
        continue;
      }

      const saturatedBonus = from.pop >= from.maxPop * 0.94 ? 1.3 : 1.0;
      const tierBonus = from.tier === 3 ? 1.18 : from.tier === 2 ? 1.08 : 1.0;
      const interval = 0.38 / (saturatedBonus * tierBonus);

      stream.sendTimer -= dt;
      if (stream.sendTimer <= 0 && from.pop > 2.2) {
        stream.sendTimer += interval;
        from.pop = Math.max(1, from.pop - 1.0);
        const relayBoost = from.kind === 'relay' || to.kind === 'relay' ? 1.65 : 1.0;
        const distNorm = Math.hypot(to.nx - from.nx, to.ny - from.ny) || 0.2;
        const speedPerSec = (0.19 * relayBoost) / Math.max(0.14, distNorm);

        this.packets.push({
          id: this.nextPacketId++,
          fromId: from.id,
          toId: to.id,
          faction: stream.faction,
          t: 0,
          speed: speedPerSec,
          power: 1,
          lane: this.getStreamLaneOffset(from.id, to.id),
        });
      }
    }

    // 3. Move packets & resolve head-on mid-stream clashes
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const pkt = this.packets[i];
      pkt.t += pkt.speed * dt;
    }

    // Mid-stream opposing packet collision
    const consumed = new Set<number>();
    for (let i = 0; i < this.packets.length; i++) {
      const a = this.packets[i];
      if (consumed.has(a.id)) continue;
      for (let j = i + 1; j < this.packets.length; j++) {
        const b = this.packets[j];
        if (consumed.has(b.id)) continue;
        if (a.faction === b.faction) continue;
        if (a.fromId === b.toId && a.toId === b.fromId) {
          if (Math.abs(a.t + b.t - 1.0) < 0.085) {
            consumed.add(a.id);
            consumed.add(b.id);
            const fromA = this.getNodeById(a.fromId);
            const toA = this.getNodeById(a.toId);
            if (fromA && toA) {
              const p0 = this.nodeScreenPos(fromA);
              const p2 = this.nodeScreenPos(toA);
              const mx = p0.x + (p2.x - p0.x) * a.t;
              const my = p0.y + (p2.y - p0.y) * a.t;
              this.spawnBurst(mx, my, '#f8fafc', 4, 65);
              if (!this.attractMode) sound.playMicroHit();
            }
            break;
          }
        }
      }
    }

    // Packet arrivals
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const pkt = this.packets[i];
      if (consumed.has(pkt.id)) {
        this.packets.splice(i, 1);
        continue;
      }
      if (pkt.t >= 1) {
        this.resolvePacketArrival(pkt);
        this.packets.splice(i, 1);
      }
    }

    // 4. AI Updates
    const aiStep =
      this.difficulty === 'chill' ? 0.8 : this.difficulty === 'apex' ? 0.34 : 0.52;

    this.aiTimerCrimson -= dt;
    if (this.aiTimerCrimson <= 0) {
      this.aiTimerCrimson = aiStep;
      this.runFactionAI('crimson');
    }

    this.aiTimerAmber -= dt;
    if (this.aiTimerAmber <= 0) {
      this.aiTimerAmber = aiStep * 1.08;
      this.runFactionAI('amber');
    }

    if (this.attractMode) {
      this.runFactionAI('player');
    }

    // 5. Victory / Defeat Check
    if (!this.attractMode && !this.finished) {
      this.checkEndConditions();
    }

    // 6. Periodic HUD snapshot
    this.hudSyncTimer -= dt;
    if (this.hudSyncTimer <= 0) {
      this.hudSyncTimer = 0.12;
      this.emitHud();
    }
  }

  private resolvePacketArrival(pkt: SporePacket): void {
    const target = this.getNodeById(pkt.toId);
    if (!target) return;
    const pos = this.nodeScreenPos(target);

    if (target.faction === pkt.faction) {
      target.pop = Math.min(target.maxPop, target.pop + pkt.power);
      target.scaleBounce = Math.max(target.scaleBounce, 1.03);
      return;
    }

    // Hostile arrival
    const armor = target.kind === 'bastion' && target.faction !== 'neutral' ? 0.67 : 1.0;
    target.pop -= pkt.power * armor;
    target.hitFlash = 0.65;
    if (!this.attractMode) sound.playMicroHit();

    if (target.pop <= 0) {
      const wasPlayer = target.faction === 'player';
      target.faction = pkt.faction;
      target.pop = Math.max(2, Math.abs(target.pop) + 2);
      target.tier = getNodeTier(target.pop);
      target.captureFlash = 1.0;
      target.scaleBounce = 1.28;

      // Sever all outgoing streams from previous owner
      this.streams = this.streams.filter((s) => s.fromId !== target.id);

      const pal = FACTION_PALETTE[pkt.faction];
      this.spawnBurst(pos.x, pos.y, pal.bright, 22, 175);
      this.callouts.push({
        x: pos.x,
        y: pos.y - getNodeRadius(target.tier, target.kind, this.nodeScale) - 10,
        text: pkt.faction === 'player' ? 'Captured' : 'Lost',
        color: pal.bright,
        life: 0.9,
        maxLife: 0.9,
      });

      if (!this.attractMode) {
        if (pkt.faction === 'player' || wasPlayer) {
          this.hitstopTimer = 0.036;
          this.shakeIntensity = pkt.faction === 'player' ? 4.5 : 6.0;
          sound.playCapture(pkt.faction === 'player');
          haptics.medium();
        }
        this.emitHud();
      }
    }
  }

  private runFactionAI(faction: Faction): void {
    const myNodes = this.nodes.filter((n) => n.faction === faction);
    if (myNodes.length === 0) return;

    const otherNodes = this.nodes.filter((n) => n.faction !== faction);
    const incomingThreat = new Map<string, number>();
    for (const pkt of this.packets) {
      if (pkt.faction !== faction) {
        incomingThreat.set(pkt.toId, (incomingThreat.get(pkt.toId) || 0) + pkt.power);
      }
    }

    for (const src of myNodes) {
      const pSrc = this.nodeScreenPos(src);
      const outgoing = this.getOutgoingStreams(src.id);
      const threat = incomingThreat.get(src.id) || 0;

      // Sever outgoing streams if node is critically low under threat
      if (src.pop < 10 && threat > 4 && outgoing.length > 0) {
        for (const st of outgoing) {
          const idx = this.streams.indexOf(st);
          if (idx !== -1) this.streams.splice(idx, 1);
        }
        continue;
      }

      // If sending out multiple streams while low, trim one
      if (src.pop < 14 && outgoing.length > 1) {
        const idx = this.streams.indexOf(outgoing[0]);
        if (idx !== -1) this.streams.splice(idx, 1);
        continue;
      }

      const maxChan = getMaxChannels(src.tier);
      if (outgoing.length >= maxChan && src.pop < 70) {
        // Occasionally drop a stream to an already well-defended ally
        const redundant = outgoing.find((st) => {
          const t = this.getNodeById(st.toId);
          return t && t.faction === faction && t.pop > 72;
        });
        if (redundant) {
          const idx = this.streams.indexOf(redundant);
          if (idx !== -1) this.streams.splice(idx, 1);
        } else {
          continue;
        }
      }

      if (src.pop < 13) continue;

      let bestTarget: ColonyNode | null = null;
      let bestScore = -Infinity;

      for (const cand of this.nodes) {
        if (cand.id === src.id) continue;
        if (outgoing.some((s) => s.toId === cand.id)) continue;

        const pCand = this.nodeScreenPos(cand);
        if (this.isPathBlocked(pSrc, pCand)) continue;

        const dist = Math.hypot(cand.nx - src.nx, cand.ny - src.ny);
        const kindBonus =
          cand.kind === 'brood' ? 18 : cand.kind === 'bastion' ? 12 : cand.kind === 'relay' ? 9 : 0;

        let score = -Infinity;
        if (cand.faction === 'neutral') {
          if (src.pop > cand.pop + 5) {
            score = 65 + kindBonus - cand.pop * 1.3 - dist * 55;
          }
        } else if (cand.faction === faction) {
          const candThreat = incomingThreat.get(cand.id) || 0;
          if (cand.pop < 24 || candThreat > 3 || src.pop > 82) {
            score = 35 + candThreat * 3 - cand.pop * 0.7 - dist * 35;
          }
        } else {
          const margin = this.difficulty === 'apex' ? 2 : 9;
          if (src.pop > cand.pop + margin || src.pop > 75) {
            score = 52 + kindBonus + (src.pop - cand.pop) * 0.9 - dist * 50;
          }
        }

        if (score > bestScore) {
          bestScore = score;
          bestTarget = cand;
        }
      }

      if (bestTarget && bestScore > 5) {
        this.toggleOrConnectStream(src.id, bestTarget.id, faction);
      } else if (otherNodes.length === 0 && outgoing.length > 0) {
        for (const st of outgoing) {
          const idx = this.streams.indexOf(st);
          if (idx !== -1) this.streams.splice(idx, 1);
        }
      }
    }
  }

  private checkEndConditions(): void {
    const playerNodes = this.nodes.filter((n) => n.faction === 'player').length;
    const playerPackets = this.packets.filter((p) => p.faction === 'player').length;
    const enemyNodes = this.nodes.filter(
      (n) => n.faction === 'crimson' || n.faction === 'amber'
    ).length;
    const enemyPackets = this.packets.filter(
      (p) => p.faction === 'crimson' || p.faction === 'amber'
    ).length;

    if (enemyNodes === 0 && enemyPackets === 0) {
      this.finished = true;
      sound.playVictory();
      haptics.success();
      this.emitHud();
      this.callbacks.onOutcome('VICTORY', this.elapsedSec);
    } else if (playerNodes === 0 && playerPackets === 0) {
      this.finished = true;
      sound.playDefeat();
      haptics.heavy();
      this.emitHud();
      this.callbacks.onOutcome('GAME_OVER', this.elapsedSec);
    }
  }

  private emitHud(): void {
    let playerNodes = 0;
    let enemyNodes = 0;
    let neutralNodes = 0;
    let playerPop = 0;
    let enemyPop = 0;

    for (const n of this.nodes) {
      if (n.faction === 'player') {
        playerNodes++;
        playerPop += n.pop;
      } else if (n.faction === 'neutral') {
        neutralNodes++;
      } else {
        enemyNodes++;
        enemyPop += n.pop;
      }
    }

    this.callbacks.onHudUpdate({
      playerNodes,
      enemyNodes,
      neutralNodes,
      playerPop: Math.round(playerPop),
      enemyPop: Math.round(enemyPop),
      totalPop: Math.max(1, Math.round(playerPop + enemyPop)),
      elapsedSec: this.elapsedSec,
      activeStreams: this.streams.filter((s) => s.faction === 'player').length,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.4 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        size: 2 + Math.random() * 2.5,
        color,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y -= 18 * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    for (let i = this.bladeTrail.length - 1; i >= 0; i--) {
      this.bladeTrail[i].life -= dt;
      if (this.bladeTrail[i].life <= 0) this.bladeTrail.splice(i, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.drawImage(this.bgCanvas, 0, 0, this.width, this.height);

    ctx.translate(this.shakeX, this.shakeY);

    // 1. Mineral Wall Barriers
    this.renderWalls(ctx);

    // 2. Active Flow Streams
    this.renderStreams(ctx);

    // 3. Drag Preview Tether
    this.renderDragTether(ctx);

    // 4. Spore Packets
    this.renderPackets(ctx);

    // 5. Colony Nodes
    this.renderNodes(ctx);

    // 6. Particles, Blade Trail, and Floating Callouts
    this.renderEffects(ctx);

    ctx.restore();
  }

  private renderWalls(ctx: CanvasRenderingContext2D): void {
    for (const wall of this.walls) {
      const { a, b } = this.wallScreenSeg(wall);
      ctx.save();
      ctx.lineCap = 'round';
      // Outer dark casing
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.lineWidth = 14 * this.nodeScale;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Inner crystalline mineral ridge
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 7 * this.nodeScale;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Subtle amber-slate warning dashed spine
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.42)';
      ctx.lineWidth = 2 * this.nodeScale;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderStreams(ctx: CanvasRenderingContext2D): void {
    const nowSec = performance.now() * 0.001;
    for (const stream of this.streams) {
      const from = this.getNodeById(stream.fromId);
      const to = this.getNodeById(stream.toId);
      if (!from || !to) continue;

      const p0 = this.nodeScreenPos(from);
      const p2 = this.nodeScreenPos(to);
      const lane = this.getStreamLaneOffset(from.id, to.id);
      const cp = getStreamControlPoint(p0, p2, lane);
      const pal = FACTION_PALETTE[stream.faction];

      ctx.save();
      // Ambient glow track
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = (from.tier === 3 ? 10 : 7) * this.nodeScale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p2.x, p2.y);
      ctx.stroke();

      // Crisp directional animated flow filament
      ctx.strokeStyle = pal.bright;
      ctx.lineWidth = 2.2 * this.nodeScale;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = -nowSec * 52;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p2.x, p2.y);
      ctx.stroke();

      // Traveling directional chevron pulse
      const pulseT = (nowSec * 0.85) % 1;
      const pt = quadBezierPoint(p0, cp, p2, pulseT);
      const ptNext = quadBezierPoint(p0, cp, p2, Math.min(1, pulseT + 0.03));
      const ang = Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x);
      ctx.setLineDash([]);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);
      ctx.fillStyle = pal.bright;
      ctx.beginPath();
      ctx.moveTo(5 * this.nodeScale, 0);
      ctx.lineTo(-4 * this.nodeScale, -4 * this.nodeScale);
      ctx.lineTo(-2 * this.nodeScale, 0);
      ctx.lineTo(-4 * this.nodeScale, 4 * this.nodeScale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private renderDragTether(ctx: CanvasRenderingContext2D): void {
    const originId = this.isDraggingConnect ? this.dragOriginNodeId : this.selectedNodeId;
    if (!originId) return;
    const origin = this.getNodeById(originId);
    if (!origin || origin.faction !== 'player') return;

    const p0 = this.nodeScreenPos(origin);
    const target = this.isDraggingConnect ? this.findNodeAt(this.dragPos, 20) : null;
    const p2 = target && target.id !== origin.id ? this.nodeScreenPos(target) : this.dragPos;

    if (!this.isDraggingConnect) {
      // Selected tap ring around origin
      const r = getNodeRadius(origin.tier, origin.kind, this.nodeScale) + 8;
      ctx.save();
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(p0.x, p0.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const blockedHit = this.isPathBlocked(p0, p2);
    const alreadyLinked =
      target &&
      this.streams.some((s) => s.fromId === origin.id && s.toId === target.id && s.faction === 'player');

    ctx.save();
    ctx.lineCap = 'round';
    if (blockedHit) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // X at block intersection
      ctx.setLineDash([]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(blockedHit.x - 7, blockedHit.y - 7);
      ctx.lineTo(blockedHit.x + 7, blockedHit.y + 7);
      ctx.moveTo(blockedHit.x + 7, blockedHit.y - 7);
      ctx.lineTo(blockedHit.x - 7, blockedHit.y + 7);
      ctx.stroke();
    } else {
      ctx.strokeStyle = alreadyLinked ? 'rgba(251, 191, 36, 0.85)' : 'rgba(52, 211, 153, 0.9)';
      ctx.lineWidth = target ? 4 : 2.5;
      ctx.setLineDash(target ? [] : [6, 6]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      if (target && target.id !== origin.id) {
        const tr = getNodeRadius(target.tier, target.kind, this.nodeScale) + 8;
        ctx.setLineDash([]);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, tr, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private renderPackets(ctx: CanvasRenderingContext2D): void {
    for (const pkt of this.packets) {
      const from = this.getNodeById(pkt.fromId);
      const to = this.getNodeById(pkt.toId);
      if (!from || !to) continue;

      const p0 = this.nodeScreenPos(from);
      const p2 = this.nodeScreenPos(to);
      const cp = getStreamControlPoint(p0, p2, pkt.lane);
      const pos = quadBezierPoint(p0, cp, p2, pkt.t);
      const pal = FACTION_PALETTE[pkt.faction];

      ctx.save();
      ctx.fillStyle = pal.glow;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 6.2 * this.nodeScale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 2.7 * this.nodeScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderNodes(ctx: CanvasRenderingContext2D): void {
    for (const node of this.nodes) {
      const pos = this.nodeScreenPos(node);
      const pal = FACTION_PALETTE[node.faction];
      const baseR = getNodeRadius(node.tier, node.kind, this.nodeScale);
      const breathe = 1 + Math.sin(node.pulsePhase) * (node.faction === 'neutral' ? 0.01 : 0.03);
      const r = baseR * breathe * node.scaleBounce;

      ctx.save();
      ctx.translate(pos.x, pos.y);

      // Soft bioluminescent aura
      const aura = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.9);
      aura.addColorStop(0, pal.glow);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Node Kind Silhouette Shell
      ctx.strokeStyle = node.hitFlash > 0.1 ? '#ffffff' : pal.bright;
      ctx.fillStyle = pal.dark;
      ctx.lineWidth = (node.kind === 'bastion' ? 3.5 : 2.5) * this.nodeScale;

      if (node.kind === 'bastion') {
        // Octagonal armored rim
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI / 4) * i + Math.PI / 8;
          const vx = Math.cos(ang) * r;
          const vy = Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (node.kind === 'brood') {
        // Hexagonal nursery crest
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const vx = Math.cos(ang) * (r * 1.05);
          const vy = Math.sin(ang) * (r * 1.05);
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (node.kind === 'relay') {
        // Diamond speed-conduit rim
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = pal.bright;
        ctx.lineWidth = 1.6 * this.nodeScale;
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI / 2) * i;
          const px = Math.cos(ang) * (r + 5 * this.nodeScale);
          const py = Math.sin(ang) * (r + 5 * this.nodeScale);
          ctx.beginPath();
          ctx.arc(px, py, 2.2 * this.nodeScale, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Dark high-contrast inner core disc
      ctx.fillStyle = 'rgba(8, 13, 17, 0.78)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Growth / saturation progress arc inside rim
      const fillFrac = Math.min(1, node.pop / node.maxPop);
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 3 * this.nodeScale;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fillFrac);
      ctx.stroke();

      // Hit or capture flash overlay
      if (node.hitFlash > 0.05 || node.captureFlash > 0.05) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.65, node.hitFlash * 0.5 + node.captureFlash * 0.6)})`;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outgoing channel pips at bottom rim (shows Tier capacity & active streams)
      if (node.faction !== 'neutral') {
        const maxChan = getMaxChannels(node.tier);
        const usedChan = this.getOutgoingStreams(node.id).length;
        const pipSpacing = 8 * this.nodeScale;
        const startX = -((maxChan - 1) * pipSpacing) / 2;
        const pipY = r + 7 * this.nodeScale;
        for (let i = 0; i < maxChan; i++) {
          const active = i < usedChan;
          ctx.fillStyle = active ? pal.bright : 'rgba(148, 163, 184, 0.35)';
          ctx.beginPath();
          ctx.arc(startX + i * pipSpacing, pipY, (active ? 2.8 : 2.1) * this.nodeScale, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Kind tiny text marker above pop number
      if (node.kind !== 'standard') {
        ctx.fillStyle = pal.bright;
        ctx.font = `700 ${Math.round(8.5 * this.nodeScale)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tag = node.kind === 'brood' ? 'BROOD' : node.kind === 'bastion' ? 'SHIELD' : 'RELAY';
        ctx.fillText(tag, 0, -r * 0.38);
      }

      // Population count readout
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${Math.round((node.tier === 3 ? 16 : 14) * this.nodeScale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.floor(node.pop)), 0, node.kind === 'standard' ? 1 : 4 * this.nodeScale);

      ctx.restore();
    }
  }

  private renderEffects(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * this.nodeScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Blade sever trail
    if (this.bladeTrail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < this.bladeTrail.length; i++) {
        const prev = this.bladeTrail[i - 1];
        const curr = this.bladeTrail[i];
        const alpha = Math.max(0, curr.life / 0.22);
        ctx.strokeStyle = `rgba(226, 232, 240, ${alpha * 0.9})`;
        ctx.lineWidth = 4 * alpha;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Floating callouts
    for (const c of this.callouts) {
      const alpha = Math.max(0, c.life / c.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = c.color;
      ctx.font = `700 ${Math.round(12 * this.nodeScale)}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }
  }
}
