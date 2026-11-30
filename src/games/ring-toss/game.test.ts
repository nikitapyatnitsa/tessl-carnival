import { describe, expect, it } from 'vitest';
import {
  BOTTLE_SPACING,
  FLIGHT_TIME,
  NECK_TOLERANCE,
  RINGS_PER_ROUND,
  bottleAt,
  createState,
  landingSpot,
  maxWobble,
  scoreForRow,
  step,
  throwRing,
  type RingTossState,
} from './game';

/** A random source that returns the given rolls in turn, then repeats the last. */
const rolls =
  (...values: number[]) =>
  () =>
    values.length > 1 ? values.shift()! : values[0];
const noWobble = rolls(0);

const bottleIn = (state: RingTossState, row: 'back' | 'middle' | 'front') =>
  state.bottles.find((b) => b.row === row)!;

describe('ring toss', () => {
  it('starts with eight rings, no score and twelve bottles in three rows of four', () => {
    const state = createState();
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND);
    expect(RINGS_PER_ROUND).toBe(8);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(12);
    for (const row of ['back', 'middle', 'front'] as const) {
      expect(state.bottles.filter((b) => b.row === row)).toHaveLength(4);
    }
    expect(state.bottles.some((b) => b.ringed)).toBe(false);
  });

  it('puts the back row highest on the canvas and the front row lowest', () => {
    const state = createState();
    expect(bottleIn(state, 'back').y).toBeLessThan(bottleIn(state, 'middle').y);
    expect(bottleIn(state, 'middle').y).toBeLessThan(bottleIn(state, 'front').y);
  });

  it('scores 10, 20 and 30 from front to back', () => {
    expect(scoreForRow('front')).toBe(10);
    expect(scoreForRow('middle')).toBe(20);
    expect(scoreForRow('back')).toBe(30);
  });

  it('uses one ring per throw', () => {
    const state = createState();
    expect(throwRing(state, 400, 200, noWobble)).toBe(true);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.ring).not.toBeNull();
  });

  it('refuses a second throw while a ring is in the air', () => {
    const state = createState();
    throwRing(state, 400, 200, noWobble);
    expect(throwRing(state, 400, 200, noWobble)).toBe(false);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
  });

  it('refuses a throw once the rings run out', () => {
    const state = createState();
    state.ringsLeft = 0;
    expect(throwRing(state, 400, 200, noWobble)).toBe(false);
    expect(state.ring).toBeNull();
  });

  it('resolves the landing when the flight ends, not when the ring is thrown', () => {
    const state = createState();
    const bottle = bottleIn(state, 'front');
    throwRing(state, bottle.x, bottle.y, noWobble);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    expect(bottle.ringed).toBe(false);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(10);
    expect(bottle.ringed).toBe(true);
    expect(state.ring).toBeNull();
  });

  it("scores a ring that lands on a neck its row's value", () => {
    for (const row of ['back', 'middle', 'front'] as const) {
      const state = createState();
      const bottle = bottleIn(state, row);
      throwRing(state, bottle.x, bottle.y, noWobble);
      step(state, FLIGHT_TIME);
      expect(state.score).toBe(scoreForRow(row));
      expect(bottle.ringed).toBe(true);
    }
  });

  it('scores nothing for a ring that misses every bottle, and still uses it up', () => {
    const state = createState();
    throwRing(state, 400, 60, noWobble);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.bottles.some((b) => b.ringed)).toBe(false);
  });

  it('scores nothing for a second ring on a ringed bottle', () => {
    const state = createState();
    const bottle = bottleIn(state, 'middle');
    throwRing(state, bottle.x, bottle.y, noWobble);
    step(state, FLIGHT_TIME);
    throwRing(state, bottle.x, bottle.y, noWobble);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(20);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 2);
  });

  it('finds a bottle within the neck tolerance and none outside it', () => {
    const { bottles } = createState();
    const bottle = bottles[0];
    expect(bottleAt(bottles, bottle.x + NECK_TOLERANCE, bottle.y)).toBe(bottle);
    expect(bottleAt(bottles, bottle.x + NECK_TOLERANCE + 1, bottle.y)).toBeUndefined();
  });

  it('wobbles back-row throws more than front-row throws for the same roll', () => {
    const state = createState();
    const back = bottleIn(state, 'back');
    const front = bottleIn(state, 'front');
    const backSpot = landingSpot(back.x, back.y, rolls(0.25, 0.9));
    const frontSpot = landingSpot(front.x, front.y, rolls(0.25, 0.9));
    const backMiss = Math.hypot(backSpot.x - back.x, backSpot.y - back.y);
    const frontMiss = Math.hypot(frontSpot.x - front.x, frontSpot.y - front.y);
    expect(backMiss).toBeGreaterThan(frontMiss);
  });

  it('never wobbles more than a bottle spacing', () => {
    expect(maxWobble(10_000)).toBe(BOTTLE_SPACING);
    const spot = landingSpot(0, 0, rolls(0, 0.999));
    expect(Math.hypot(spot.x, spot.y)).toBeLessThanOrEqual(BOTTLE_SPACING);
  });

  it('can knock a ring off its neck with enough wobble', () => {
    const state = createState();
    const bottle = bottleIn(state, 'back');
    throwRing(state, bottle.x, bottle.y, rolls(0, 0.999));
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
  });

  it('ends the round only once the last ring has landed', () => {
    const state = createState();
    state.ringsLeft = 1;
    throwRing(state, 400, 60, noWobble);
    expect(state.ringsLeft).toBe(0);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('over');
  });

  it('counts the last ring if it lands on a bottle', () => {
    const state = createState();
    state.ringsLeft = 1;
    const bottle = bottleIn(state, 'back');
    throwRing(state, bottle.x, bottle.y, noWobble);
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
    expect(state.score).toBe(30);
  });

  it('refuses throws once the round is over', () => {
    const state = createState();
    state.phase = 'over';
    state.ringsLeft = 3;
    expect(throwRing(state, 400, 200, noWobble)).toBe(false);
  });
});
