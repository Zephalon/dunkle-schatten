// Walking on a room's graph of waypoints. Port of the walk code in segment
// 0a9f of XP01: path search f_0a9f_0333, segment setup f_0a9f_0404, start
// f_0a9f_0617, per-tick update f_0a9f_0892 with the interpolation f_0724_0035.
// Arithmetic stays 16 bit where the original is, so positions match per tick.

import type { WalkGraph } from "./data";

/** Game ticks per second: the sound driver's timer advances the counter at 120 Hz. */
export const TICKS_PER_SECOND = 120;

/** Facing of the figure. Left is drawn as the mirrored right frames. */
export const FACING = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 } as const;

/** Speed byte of Karsten's actor record (DS:0x16a7); larger is slower. */
export const KARSTEN_SPEED = 13;

const STATE = { IDLE: 0, ARRIVING: 1, MOVING: 2 } as const;
const T_MAX = 0x7fff;
const STEP_NUMERATOR = 0x2fffa;
const EDGE_COST = 10;
const UNREACHED = 0xffff;
const NO_EDGE = -1;
const WALKING = -1;
const BLOCKED = -1;
const ARRIVED = 0;
const FACING_BASE = 3;
const KEEP_FACING = -1;
/** Frames per direction in PLAY00: six walk frames, then the standing frame. */
export const WALK_FRAMES = 6;
export const STANDING_FRAME = 6;
/** Walk frames in which a step is heard: sound 0 after the first, sound 1 after the second. */
const FOOTFALL_FRAMES = [1, 4];
export const FRAMES_PER_DIRECTION = 7;

/**
 * What differs between figures: `speed` is the delay byte of the actor record
 * (+0x14, larger is slower), `frames` its number of walk frames (+0x15). A
 * figure that was put somewhere shows the frame behind its walk frames; one
 * that has walked there shows `restFrame`.
 */
export type Gait = { speed: number; frames: number; restFrame: number };
export const KARSTEN_GAIT: Gait = { speed: KARSTEN_SPEED, frames: WALK_FRAMES, restFrame: STANDING_FRAME };

const int16 = (v: number) => (v << 16) >> 16;
const fitsInt16 = (v: number) => v === int16(v);
/** High word of a 32-bit product, rounded like the original (adds the low word's top bit). */
const scaled = (t: number, delta2: number) => (t * delta2 + 0x8000) >> 16;

export class Walker {
  x = 0;
  y = 0;
  /** 256 = full size. */
  scale = 256;
  layer = 0;
  facing: number = FACING.DOWN;
  /** Id of the waypoint the figure stands on, -1 while it walks. */
  at = WALKING;
  /**
   * What is drawn. The original moves the sprite only together with its
   * animation frame (f_0883_012a, every `speed` ticks), so the figure advances
   * in steps while the exact position runs on underneath.
   */
  shown = { x: 0, y: 0, scale: 256, frame: STANDING_FRAME };
  /** Sounds of the steps taken since the engine last looked (f_0a9f_0b4c). */
  footfalls: number[] = [];

  private state: number = STATE.IDLE;
  private node = 0;
  private edge = NO_EDGE;
  private target = NO_EDGE;
  private step = 0;
  private t = 0;
  private x0 = 0;
  private y0 = 0;
  private s0 = 0;
  private dx2 = 0;
  private dy2 = 0;
  private ds2 = 0;
  private facingOnArrival = KEEP_FACING;
  private frameClock = 0;
  /** Scratch space of the path search, per node: edge towards the target and distance. */
  private readonly best: number[];
  private readonly dist: number[];

  constructor(
    private readonly graph: WalkGraph,
    private readonly gait: Gait = KARSTEN_GAIT,
  ) {
    this.best = graph.nodes.map(() => NO_EDGE);
    this.dist = graph.nodes.map(() => UNREACHED);
  }

  get moving(): boolean {
    return this.state !== STATE.IDLE;
  }

  hasNode(id: number): boolean {
    return this.find(id) >= 0;
  }

  /** f_0a9f_0c59: puts the figure on the waypoint `id`. */
  place(id: number, facing: number): boolean {
    const n = this.find(id);
    if (n < 0) return false;
    const node = this.graph.nodes[n];
    this.x = node.x;
    this.y = node.y;
    this.scale = node.scale;
    this.layer = node.layer;
    this.at = id;
    this.node = n;
    this.edge = NO_EDGE;
    this.state = STATE.IDLE;
    this.t = 0;
    this.facing = facing;
    this.stand(this.gait.frames);
    return true;
  }

  private stand(frame: number): void {
    this.shown = { x: this.x, y: this.y, scale: this.scale, frame };
    this.frameClock = 0;
  }

  /** One animation step per `speed` ticks: next walk frame, sprite moves up to the exact position. */
  private animate(dt: number): void {
    this.frameClock -= dt;
    while (this.frameClock <= 0) {
      // f_0a9f_0b4c: leaving these two frames a foot comes down.
      const foot = FOOTFALL_FRAMES.indexOf(this.shown.frame);
      if (foot >= 0) this.footfalls.push(foot);
      this.shown = { x: this.x, y: this.y, scale: this.scale, frame: (this.shown.frame + 1) % this.gait.frames };
      this.frameClock += this.gait.speed;
    }
  }

  /**
   * f_0a9f_0617: 0 no such waypoint (or no way), 1 already heading there,
   * 2 walking (or standing there already and only turning).
   */
  start(id: number, facing = KEEP_FACING): number {
    if (this.at === id) {
      if (facing >= 0) this.facing = facing;
      return 2;
    }
    const target = this.find(id);
    if (target < 0) return 0;
    this.facingOnArrival = facing;

    if (this.state !== STATE.MOVING) {
      this.search(target);
      this.target = target;
      const direction = this.nextSegment();
      if (direction < FACING_BASE) return direction;
      this.facing = direction - FACING_BASE;
      return 2;
    }

    // Already walking: keep going or turn around on the current edge.
    if (this.target === target) return 1;
    this.target = target;
    const { a, b } = this.graph.edges[this.edge];
    let towardsA: boolean;
    if (a === target || b === target) {
      this.best[a] = NO_EDGE;
      this.best[b] = NO_EDGE;
      towardsA = a === target;
    } else {
      this.search(target);
      towardsA = this.dist[a] < this.dist[b];
    }
    if (towardsA ? this.step < 0 : this.step > 0) return 1;
    this.step = -this.step;
    this.facing = this.facing ^ 2;
    return 2;
  }

  /** f_0a9f_0892 for one figure. `dt` is the number of game ticks since the last call. */
  tick(dt: number): void {
    if (this.state === STATE.ARRIVING) {
      const node = this.graph.nodes[this.node];
      this.at = node.id;
      this.layer = node.layer;
      this.state = STATE.IDLE;
      if (this.facingOnArrival >= 0) this.facing = this.facingOnArrival;
      this.stand(this.gait.restFrame);
      return;
    }
    if (this.state !== STATE.MOVING || dt === 0) return;

    const advance = dt * this.step;
    const t = int16(advance + this.t);
    if (fitsInt16(advance) && t >= 0) {
      this.t = t;
      this.x = this.x0 + scaled(t, this.dx2);
      this.y = this.y0 + scaled(t, this.dy2);
      this.scale = this.s0 + scaled(t, this.ds2);
      this.animate(dt);
      return;
    }

    // End of the edge: snap to its node and take the next edge of the path.
    const edge = this.graph.edges[this.edge];
    this.node = this.step < 0 ? edge.a : edge.b;
    const node = this.graph.nodes[this.node];
    this.x = node.x;
    this.y = node.y;
    this.scale = node.scale;
    this.shown = { ...this.shown, x: node.x, y: node.y, scale: node.scale };
    const direction = this.nextSegment();
    if (direction >= FACING_BASE) {
      this.facing = direction - FACING_BASE;
      return;
    }
    if (direction === BLOCKED) this.facingOnArrival = FACING.DOWN;
    this.state = STATE.ARRIVING;
  }

  private find(id: number): number {
    return this.graph.nodes.findIndex((n) => n.id === id);
  }

  /** Distances from every node to `target`, and per node the edge that leads there. */
  private search(target: number): void {
    this.best.fill(NO_EDGE);
    this.dist.fill(UNREACHED);
    this.dist[target] = 0;
    this.relax(0, target);
  }

  /** f_0a9f_0333. Walks the circular edge list of `node`. */
  private relax(dist: number, node: number): void {
    const first = this.graph.nodes[node].firstEdge;
    let e = first;
    do {
      const edge = this.graph.edges[e];
      const cost = Math.min(UNREACHED, (edge.blocked | edge.length) + dist + EDGE_COST);
      const isA = edge.a === node;
      const other = isA ? edge.b : edge.a;
      if (cost < this.dist[other]) {
        this.dist[other] = cost;
        this.best[other] = e;
        this.relax(cost, other);
      }
      e = isA ? edge.nextA : edge.nextB;
    } while (e !== first && this.dist[node] === dist);
  }

  /**
   * f_0a9f_0404: sets up the edge that leads on from the current node.
   * Returns 0 at the target, -1 if the edge is blocked, else 3 + facing.
   */
  private nextSegment(): number {
    const e = this.best[this.node];
    this.edge = e;
    if (e < 0) return ARRIVED;
    const edge = this.graph.edges[e];
    if (edge.blocked) return BLOCKED;
    const a = this.graph.nodes[edge.a];
    const b = this.graph.nodes[edge.b];
    this.x0 = a.x;
    this.y0 = a.y;
    this.s0 = a.scale;
    this.dx2 = int16((b.x - a.x) * 2);
    this.dy2 = int16((b.y - a.y) * 2);
    this.ds2 = int16((b.scale - a.scale) * 2);
    this.step = int16(Math.trunc(STEP_NUMERATOR / (edge.length * this.gait.speed))) || 1;
    if (edge.b === this.node) {
      this.step = -this.step;
      this.t = T_MAX;
    } else {
      this.t = 0;
    }
    this.state = STATE.MOVING;
    this.at = WALKING;
    this.layer = edge.layer;
    if (edge.vertical) return (this.dy2 ^ this.step) < 0 ? FACING_BASE + FACING.UP : FACING_BASE + FACING.DOWN;
    return (this.dx2 ^ this.step) < 0 ? FACING_BASE + FACING.LEFT : FACING_BASE + FACING.RIGHT;
  }
}
