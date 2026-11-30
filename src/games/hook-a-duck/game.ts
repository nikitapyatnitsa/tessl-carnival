import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const CASTS = 5;
/** The numbers on the ducks' bases, before the shuffle. */
export const DUCK_VALUES = [10, 10, 10, 20, 20, 20, 50, 100] as const;
/** Seconds the hook takes to reach the water. */
export const DROP_TIME = 0.5;
/** How far from the hook's tip a duck can be and still be caught, in pixels. */
export const CATCH_RADIUS = 30;
/** How far round the loop every duck moves each second, as a fraction of the loop. */
export const DUCK_SPEED = 0.06;
/** The stream: an oval loop in the middle of the booth. */
export const STREAM = { x: WIDTH / 2, y: 270, radiusX: 290, radiusY: 150 } as const;
const REVEAL_TIME = 1.2;

export interface Duck {
  /** Where the duck is round the loop, from 0 up to (not including) 1. */
  position: number;
  /** The hidden number on the duck's base, which is what it scores. */
  value: number;
}

export interface Hook {
  x: number;
  y: number;
  /** Seconds until the hook reaches the water. */
  drop: number;
}

export interface Reveal {
  x: number;
  y: number;
  value: number;
  age: number;
}

export interface HookADuckState {
  /** The ducks still in the stream. */
  ducks: Duck[];
  hook: Hook | null;
  reveals: Reveal[];
  casts: number;
  score: number;
  phase: 'playing' | 'over';
}

/** A shuffled copy of `values` (Fisher-Yates), using `random` for each swap. */
export function shuffle<T>(values: readonly T[], random: () => number = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createState(random: () => number = Math.random): HookADuckState {
  const values = shuffle(DUCK_VALUES, random);
  const ducks = values.map((value, i) => ({ position: i / values.length, value }));
  return { ducks, hook: null, reveals: [], casts: CASTS, score: 0, phase: 'playing' };
}

/** Where a duck is on the booth, from its position round the loop. */
export function duckPoint(duck: Duck): { x: number; y: number } {
  const angle = duck.position * Math.PI * 2;
  return {
    x: STREAM.x + Math.cos(angle) * STREAM.radiusX,
    y: STREAM.y + Math.sin(angle) * STREAM.radiusY,
  };
}

/** The duck nearest the hook's tip at (x, y), if it is within the catch radius. */
export function duckInReach(ducks: readonly Duck[], x: number, y: number): Duck | undefined {
  let nearest: Duck | undefined;
  let nearestDistance = CATCH_RADIUS;
  for (const duck of ducks) {
    const point = duckPoint(duck);
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance <= nearestDistance) {
      nearest = duck;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** Drops the hook at (x, y). Returns false if no cast started. */
export function cast(state: HookADuckState, x: number, y: number): boolean {
  if (state.phase !== 'playing' || state.hook || state.casts === 0) return false;
  state.hook = { x, y, drop: DROP_TIME };
  state.casts -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: HookADuckState, dt: number): void {
  for (const duck of state.ducks) {
    duck.position = (duck.position + DUCK_SPEED * dt) % 1;
  }

  const hook = state.hook;
  if (hook) {
    hook.drop -= dt;
    if (hook.drop <= 0) {
      // The catch is judged where the ducks are now, as the hook lands.
      const duck = duckInReach(state.ducks, hook.x, hook.y);
      if (duck) {
        state.score += duck.value;
        state.reveals.push({ ...duckPoint(duck), value: duck.value, age: 0 });
        state.ducks = state.ducks.filter((d) => d !== duck);
      }
      state.hook = null;
    }
  }

  for (const reveal of state.reveals) reveal.age += dt;
  state.reveals = state.reveals.filter((r) => r.age < REVEAL_TIME);

  if (state.casts === 0 && !state.hook) state.phase = 'over';
}

function drawDuck(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const { colors } = theme;
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 12, y - 14, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.danger;
  ctx.beginPath();
  ctx.moveTo(x + 20, y - 16);
  ctx.lineTo(x + 30, y - 12);
  ctx.lineTo(x + 20, y - 9);
  ctx.fill();
  ctx.fillStyle = colors.background;
  ctx.beginPath();
  ctx.arc(x + 14, y - 17, 2, 0, Math.PI * 2);
  ctx.fill();
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: HookADuckState,
  pointer: { x: number; y: number },
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // The stream, with its bank either side.
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 84;
  ctx.beginPath();
  ctx.ellipse(STREAM.x, STREAM.y, STREAM.radiusX, STREAM.radiusY, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = colors.water;
  ctx.lineWidth = 70;
  ctx.stroke();

  for (const duck of state.ducks) {
    const point = duckPoint(duck);
    drawDuck(ctx, point.x, point.y);
  }

  // A caught duck flips over to show the number on its base.
  for (const reveal of state.reveals) {
    const y = reveal.y - reveal.age * 30;
    ctx.globalAlpha = 1 - reveal.age / REVEAL_TIME;
    ctx.fillStyle = colors.stripeB;
    ctx.beginPath();
    ctx.arc(reveal.x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.background;
    ctx.font = canvasFont('body', 'bold');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(reveal.value), reveal.x, y);
  }
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';

  // The hook: it follows the pointer until it is cast, then drops to the water.
  if (state.phase === 'playing') {
    const target = state.hook ?? { ...pointer, drop: 0 };
    const tipY = target.y - 80 * (state.hook ? target.drop / DROP_TIME : 1);
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(target.x, target.y, CATCH_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(target.x, 40);
    ctx.lineTo(target.x, tipY);
    ctx.stroke();
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(target.x - 6, tipY, 6, 0, Math.PI);
    ctx.stroke();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Casts ${state.casts}/${CASTS}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of casts! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const hookADuck: CarnivalGame = {
  id: 'hook-a-duck',
  name: 'Hook a Duck',
  description: 'Drop the hook on a passing duck: the number hidden underneath is what it scores.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const pointer = { x: WIDTH / 2, y: STREAM.y };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(pointer, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(pointer, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        cast(state, pointer.x, pointer.y);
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
        recordScore(hookADuck.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, pointer);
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

export default hookADuck;
