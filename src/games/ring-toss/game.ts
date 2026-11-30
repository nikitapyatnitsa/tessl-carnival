import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 8;
/** Seconds a ring takes to land, whatever the distance. */
export const FLIGHT_TIME = 0.6;
/** How close to a bottle's neck a ring must land to ring it. */
export const NECK_TOLERANCE = 18;
/** The gap between neighbouring rows of bottles, and the most a ring can wobble. */
export const BOTTLE_SPACING = 90;
/** The largest wobble grows by this much for every pixel a ring travels. */
export const WOBBLE_PER_PIXEL = 0.12;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const BOTTLES_PER_ROW = 4;

export type Row = 'back' | 'middle' | 'front';

/** Back row highest on the canvas, front row lowest. */
const ROWS: { row: Row; y: number }[] = [
  { row: 'back', y: 150 },
  { row: 'middle', y: 150 + BOTTLE_SPACING },
  { row: 'front', y: 150 + BOTTLE_SPACING * 2 },
];

export interface Bottle {
  /** Where the bottle's neck is. */
  x: number;
  y: number;
  row: Row;
  ringed: boolean;
}

export interface Ring {
  fromX: number;
  fromY: number;
  /** Where the ring will land, wobble included. */
  toX: number;
  toY: number;
  age: number;
}

export interface RingTossState {
  bottles: Bottle[];
  ring: Ring | null;
  ringsLeft: number;
  score: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const spacing = WIDTH / BOTTLES_PER_ROW;
  const bottles = ROWS.flatMap(({ row, y }) =>
    Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      x: spacing * i + spacing / 2,
      y,
      row,
      ringed: false,
    })),
  );
  return { bottles, ring: null, ringsLeft: RINGS_PER_ROUND, score: 0, phase: 'playing' };
}

/** Back bottles are worth more: front 10, middle 20, back 30. */
export function scoreForRow(row: Row): number {
  return { front: 10, middle: 20, back: 30 }[row];
}

/** The largest wobble for a throw of this distance, never more than a bottle's spacing. */
export function maxWobble(distance: number): number {
  return Math.min(distance * WOBBLE_PER_PIXEL, BOTTLE_SPACING);
}

/** Where a ring aimed at (aimX, aimY) from the thrower lands. */
export function landingSpot(
  aimX: number,
  aimY: number,
  random: () => number = Math.random,
): { x: number; y: number } {
  const distance = Math.hypot(aimX - THROWER.x, aimY - THROWER.y);
  const angle = random() * Math.PI * 2;
  const size = random() * maxWobble(distance);
  return { x: aimX + Math.cos(angle) * size, y: aimY + Math.sin(angle) * size };
}

/** The bottle whose neck is within the tolerance of (x, y), if any. */
export function bottleAt(bottles: Bottle[], x: number, y: number): Bottle | undefined {
  return bottles.find((b) => Math.hypot(x - b.x, y - b.y) <= NECK_TOLERANCE);
}

/** Throws one ring towards the aim point. Returns false if nothing was thrown. */
export function throwRing(
  state: RingTossState,
  aimX: number,
  aimY: number,
  random: () => number = Math.random,
): boolean {
  if (state.phase !== 'playing' || state.ring || state.ringsLeft === 0) return false;
  const spot = landingSpot(aimX, aimY, random);
  state.ring = { fromX: THROWER.x, fromY: THROWER.y, toX: spot.x, toY: spot.y, age: 0 };
  state.ringsLeft -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  const ring = state.ring;
  if (ring) {
    ring.age += dt;
    if (ring.age >= FLIGHT_TIME) {
      const bottle = bottleAt(state.bottles, ring.toX, ring.toY);
      if (bottle && !bottle.ringed) {
        bottle.ringed = true;
        state.score += scoreForRow(bottle.row);
      }
      state.ring = null;
    }
  }
  if (state.ringsLeft === 0 && !state.ring) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = theme.colors.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const { y } of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(0, y + 50, WIDTH, 8);
  }

  for (const bottle of state.bottles) {
    ctx.fillStyle = colors.water;
    ctx.beginPath();
    ctx.roundRect(bottle.x - 16, bottle.y + 14, 32, 36, 8);
    ctx.fill();
    ctx.fillRect(bottle.x - 5, bottle.y - 4, 10, 20);
    ctx.fillStyle = colors.surface;
    ctx.fillRect(bottle.x - 6, bottle.y - 8, 12, 5);
    if (bottle.ringed) drawRing(ctx, bottle.x, bottle.y + 10);
  }

  // Where the next ring is aimed.
  if (state.phase === 'playing' && !state.ring && state.ringsLeft > 0) {
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(THROWER.x, THROWER.y);
    ctx.lineTo(aim.x, aim.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = colors.text;
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, NECK_TOLERANCE, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (state.ring) {
    const { fromX, fromY, toX, toY, age } = state.ring;
    const t = Math.min(age / FLIGHT_TIME, 1);
    // Arc up and over on the way to the landing spot.
    const lift = Math.sin(t * Math.PI) * 60;
    drawRing(ctx, fromX + (toX - fromX) * t, fromY + (toY - fromY) * t - lift);
  }

  ctx.fillStyle = colors.surface;
  ctx.beginPath();
  ctx.arc(THROWER.x, THROWER.y, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.ringsLeft}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description:
    'Toss eight rings onto the bottle necks. Back bottles score more but are harder to ring.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwRing(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
