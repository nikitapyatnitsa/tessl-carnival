import { describe, expect, it } from 'vitest';
import {
  HOLES,
  HOLE_RADIUS,
  POINTS_PER_WHACK,
  ROUND_SECONDS,
  createState,
  holeAt,
  step,
  timingsAt,
  whack,
  type WhackAMoleState,
} from './game';

/** A random source that always picks the first empty hole. */
const first = () => 0;

const molesUp = (state: WhackAMoleState) => state.holes.flatMap((mole, i) => (mole ? [i] : []));

describe('whack-a-mole', () => {
  it('starts with no score, a full clock and no moles', () => {
    const state = createState();
    expect(state.score).toBe(0);
    expect(state.timeLeft).toBe(ROUND_SECONDS);
    expect(molesUp(state)).toEqual([]);
    expect(state.phase).toBe('playing');
  });

  it('pops a mole up once the first spawn interval has passed', () => {
    const state = createState();
    step(state, 0.85, first);
    expect(molesUp(state)).toEqual([]);
    step(state, 0.1, first);
    expect(molesUp(state)).toEqual([0]);
  });

  it('pops moles up in the hole the random roll picks', () => {
    const state = createState();
    step(state, 0.9, () => 0.5);
    expect(molesUp(state)).toEqual([4]);
  });

  it('drops a mole after the up-time it was given when it popped up', () => {
    const state = createState();
    step(state, 0.9, first);
    const { upTime } = timingsAt(0.9);
    step(state, upTime - 0.005, first);
    expect(molesUp(state)).toContain(0);
    step(state, 0.01, first);
    expect(molesUp(state)).not.toContain(0);
  });

  it('never puts a second mole in a hole that has one', () => {
    const state = createState();
    step(state, 0.9, first);
    step(state, 0.9, first);
    expect(molesUp(state)).toEqual([0, 1]);
  });

  it('skips a spawn when every hole has a mole', () => {
    const state = createState();
    state.holes = HOLES.map(() => ({ age: 0, upTime: 10 }));
    step(state, 0.9, first);
    expect(molesUp(state)).toHaveLength(HOLES.length);
  });

  it('scores 10 for a whack on a mole that is up, and drops it', () => {
    const state = createState();
    step(state, 0.9, first);
    expect(whack(state, 0)).toBe(true);
    expect(state.score).toBe(POINTS_PER_WHACK);
    expect(molesUp(state)).toEqual([]);
    expect(whack(state, 0)).toBe(false);
    expect(state.score).toBe(POINTS_PER_WHACK);
  });

  it('scores nothing for a whack on an empty hole or the grass', () => {
    const state = createState();
    step(state, 0.9, first);
    expect(whack(state, 5)).toBe(false);
    expect(whack(state, null)).toBe(false);
    expect(state.score).toBe(0);
    expect(molesUp(state)).toEqual([0]);
  });

  it('speeds up in a straight line from the start of the round to the end', () => {
    expect(timingsAt(0).spawnInterval).toBeCloseTo(0.9);
    expect(timingsAt(0).upTime).toBeCloseTo(1.2);
    expect(timingsAt(ROUND_SECONDS / 2).spawnInterval).toBeCloseTo(0.65);
    expect(timingsAt(ROUND_SECONDS / 2).upTime).toBeCloseTo(0.9);
    expect(timingsAt(ROUND_SECONDS).spawnInterval).toBeCloseTo(0.4);
    expect(timingsAt(ROUND_SECONDS).upTime).toBeCloseTo(0.6);
  });

  it('maps a pointer position to the hole under it', () => {
    expect(holeAt(HOLES[0].x, HOLES[0].y)).toBe(0);
    expect(holeAt(HOLES[4].x + HOLE_RADIUS - 1, HOLES[4].y)).toBe(4);
    expect(holeAt(HOLES[8].x, HOLES[8].y)).toBe(8);
    expect(HOLES[1].x).toBeGreaterThan(HOLES[0].x);
    expect(HOLES[3].y).toBeGreaterThan(HOLES[0].y);
  });

  it('maps a click between holes to no hole', () => {
    const between = (HOLES[0].x + HOLES[1].x) / 2;
    expect(holeAt(between, HOLES[0].y)).toBeNull();
    expect(holeAt(0, 0)).toBeNull();
  });

  it('ends the round at zero with every mole down', () => {
    const state = createState();
    for (let t = 0; t < ROUND_SECONDS - 0.05; t += 0.05) step(state, 0.05, first);
    expect(state.phase).toBe('playing');
    step(state, 0.1, first);
    expect(state.timeLeft).toBe(0);
    expect(state.phase).toBe('over');
    expect(molesUp(state)).toEqual([]);
    expect(whack(state, 0)).toBe(false);
  });
});
