import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const ROUND_SECONDS = 30;
export const POINTS_PER_WHACK = 10;
export const HOLE_RADIUS = 50;
const GRID_SIZE = 3;
const HOLE_SPACING = { x: 150, y: 130 };
const GRID_CENTRE = { x: WIDTH / 2, y: 260 };
const SPAWN_INTERVAL = { start: 0.9, end: 0.4 };
const UP_TIME = { start: 1.2, end: 0.6 };
const HIT_MARKER_SECONDS = 0.3;

/** Holes 0 to 8, left to right and top to bottom. */
export const HOLES = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => ({
  x: GRID_CENTRE.x + ((i % GRID_SIZE) - 1) * HOLE_SPACING.x,
  y: GRID_CENTRE.y + (Math.floor(i / GRID_SIZE) - 1) * HOLE_SPACING.y,
}));

export interface Mole {
  /** Seconds since it popped up. */
  age: number;
  /** Seconds it stays up, fixed when it pops up. */
  upTime: number;
}

export interface HitMarker {
  hole: number;
  age: number;
}

export interface WhackAMoleState {
  /** One entry per hole: the mole that is up there, or null. */
  holes: (Mole | null)[];
  hits: HitMarker[];
  /** Seconds until the next mole pops up. */
  nextSpawn: number;
  timeLeft: number;
  score: number;
  phase: 'playing' | 'over';
}

export type Random = () => number;

/** The spawn interval and up-time at `elapsed` seconds into the round. */
export function timingsAt(elapsed: number): { spawnInterval: number; upTime: number } {
  const progress = Math.min(Math.max(elapsed / ROUND_SECONDS, 0), 1);
  return {
    spawnInterval: SPAWN_INTERVAL.start + (SPAWN_INTERVAL.end - SPAWN_INTERVAL.start) * progress,
    upTime: UP_TIME.start + (UP_TIME.end - UP_TIME.start) * progress,
  };
}

export function createState(): WhackAMoleState {
  return {
    holes: HOLES.map(() => null),
    hits: [],
    nextSpawn: timingsAt(0).spawnInterval,
    timeLeft: ROUND_SECONDS,
    score: 0,
    phase: 'playing',
  };
}

/** The hole under a point on the canvas, or null for the grass between holes. */
export function holeAt(x: number, y: number): number | null {
  const index = HOLES.findIndex((hole) => Math.hypot(x - hole.x, y - hole.y) <= HOLE_RADIUS);
  return index === -1 ? null : index;
}

/** Whacks a hole. Returns true if a mole was up there and got hit. */
export function whack(state: WhackAMoleState, hole: number | null): boolean {
  if (state.phase !== 'playing' || hole === null || !state.holes[hole]) return false;
  state.holes[hole] = null;
  state.hits.push({ hole, age: 0 });
  state.score += POINTS_PER_WHACK;
  return true;
}

/** Pops a mole up in a random empty hole. Skipped when every hole has a mole. */
function spawn(state: WhackAMoleState, upTime: number, random: Random): void {
  const empty = state.holes.flatMap((mole, i) => (mole ? [] : [i]));
  if (empty.length === 0) return;
  const hole = empty[Math.min(Math.floor(random() * empty.length), empty.length - 1)];
  state.holes[hole] = { age: 0, upTime };
}

/** Advances the game by `dt` seconds. */
export function step(state: WhackAMoleState, dt: number, random: Random = Math.random): void {
  if (state.phase !== 'playing') return;

  for (const hit of state.hits) hit.age += dt;
  state.hits = state.hits.filter((hit) => hit.age < HIT_MARKER_SECONDS);

  state.timeLeft = Math.max(state.timeLeft - dt, 0);
  if (state.timeLeft === 0) {
    state.holes = state.holes.map(() => null);
    state.phase = 'over';
    return;
  }

  state.holes = state.holes.map((mole) => {
    if (!mole) return null;
    mole.age += dt;
    return mole.age >= mole.upTime ? null : mole;
  });

  state.nextSpawn -= dt;
  if (state.nextSpawn <= 0) {
    const { spawnInterval, upTime } = timingsAt(ROUND_SECONDS - state.timeLeft);
    spawn(state, upTime, random);
    state.nextSpawn += spawnInterval;
  }
}

function draw(ctx: CanvasRenderingContext2D, state: WhackAMoleState) {
  const { colors } = theme;

  // The grass: the theme has no green, so the field uses the surface colour.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  HOLES.forEach((hole, i) => {
    ctx.fillStyle = colors.background;
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y + 20, HOLE_RADIUS, HOLE_RADIUS * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (state.holes[i]) {
      ctx.fillStyle = colors.wood;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, HOLE_RADIUS * 0.7, Math.PI, 0);
      ctx.lineTo(hole.x + HOLE_RADIUS * 0.7, hole.y + 20);
      ctx.lineTo(hole.x - HOLE_RADIUS * 0.7, hole.y + 20);
      ctx.fill();
      ctx.fillStyle = colors.text;
      ctx.beginPath();
      ctx.arc(hole.x - 12, hole.y - 12, 5, 0, Math.PI * 2);
      ctx.arc(hole.x + 12, hole.y - 12, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.accent;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 4;
  for (const hit of state.hits) {
    const hole = HOLES[hit.hole];
    ctx.globalAlpha = 1 - hit.age / HIT_MARKER_SECONDS;
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, 20 + hit.age * 100, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${Math.ceil(state.timeLeft)}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Time's up! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const whackAMole: CarnivalGame = {
  id: 'whack-a-mole',
  name: 'Whack-a-Mole',
  description: 'Whack the moles as they pop up, before they drop back into their holes.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
      const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      whack(state, holeAt(x, y));
    };
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't skip the round.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(whackAMole.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default whackAMole;
