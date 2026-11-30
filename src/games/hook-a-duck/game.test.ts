import { describe, expect, it } from 'vitest';
import {
  CASTS,
  CATCH_RADIUS,
  DROP_TIME,
  DUCK_SPEED,
  DUCK_VALUES,
  cast,
  createState,
  duckInReach,
  duckPoint,
  shuffle,
  step,
  type Duck,
} from './game';

/** A repeatable random source that cycles through `values`. */
function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

const fixed = sequence(0.3, 0.7, 0.1, 0.9, 0.5);

describe('hook a duck', () => {
  it('starts with eight ducks, five casts, no score and playing', () => {
    const state = createState(fixed);
    expect(state.ducks).toHaveLength(8);
    expect(state.casts).toBe(CASTS);
    expect(CASTS).toBe(5);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.hook).toBeNull();
  });

  it('shuffles exactly the eight base numbers', () => {
    const values = createState(fixed).ducks.map((d) => d.value);
    expect([...values].sort((a, b) => a - b)).toEqual([10, 10, 10, 20, 20, 20, 50, 100]);
    expect(values).not.toEqual([...DUCK_VALUES]);
  });

  it('uses the random source it is given', () => {
    expect(shuffle([1, 2, 3, 4], sequence(0))).toEqual([2, 3, 4, 1]);
    expect(shuffle([1, 2, 3, 4], sequence(0.99))).toEqual([1, 2, 3, 4]);
  });

  it('spaces the ducks evenly round the loop', () => {
    const positions = createState(fixed).ducks.map((d) => d.position);
    expect(positions).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((i) => i / 8));
  });

  it('moves every duck the same way at the same steady speed', () => {
    const state = createState(fixed);
    const before = state.ducks.map((d) => d.position);
    step(state, 1);
    state.ducks.forEach((duck, i) => {
      expect(duck.position).toBeCloseTo((before[i] + DUCK_SPEED) % 1);
    });
  });

  it('wraps ducks round the loop', () => {
    const state = createState(fixed);
    state.ducks = [{ position: 0.99, value: 10 }];
    step(state, 0.5);
    expect(state.ducks[0].position).toBeCloseTo((0.99 + DUCK_SPEED * 0.5) % 1);
    expect(state.ducks[0].position).toBeLessThan(0.99);
    expect(duckPoint({ position: 0, value: 10 }).x).toBeCloseTo(
      duckPoint({ position: 1, value: 10 }).x,
    );
  });

  it('starts a cast and uses it up', () => {
    const state = createState(fixed);
    expect(cast(state, 400, 270)).toBe(true);
    expect(state.casts).toBe(CASTS - 1);
    expect(state.hook).not.toBeNull();
  });

  it('refuses a second cast while one is under way', () => {
    const state = createState(fixed);
    cast(state, 400, 270);
    expect(cast(state, 100, 100)).toBe(false);
    expect(state.casts).toBe(CASTS - 1);
  });

  it('refuses a cast when none remain', () => {
    const state = createState(fixed);
    state.casts = 0;
    expect(cast(state, 400, 270)).toBe(false);
    expect(state.hook).toBeNull();
  });

  it('catches a duck in reach when the hook lands and scores its number', () => {
    const state = createState(fixed);
    const duck: Duck = { position: 0.25, value: 50 };
    state.ducks = [duck];
    // Aim where the duck will be once the hook lands.
    const landing = duckPoint({ ...duck, position: duck.position + DUCK_SPEED * DROP_TIME });
    cast(state, landing.x, landing.y);
    step(state, DROP_TIME / 2);
    expect(state.score).toBe(0);
    step(state, DROP_TIME / 2);
    expect(state.score).toBe(50);
    expect(state.hook).toBeNull();
  });

  it('takes a caught duck out of the stream for the rest of the round', () => {
    const state = createState(fixed);
    const caught: Duck = { position: 0.5, value: 100 };
    const other: Duck = { position: 0, value: 10 };
    state.ducks = [caught, other];
    const landing = duckPoint({ ...caught, position: caught.position + DUCK_SPEED * DROP_TIME });
    cast(state, landing.x, landing.y);
    step(state, DROP_TIME);
    expect(state.ducks).toEqual([other]);
    expect(state.ducks.map((d) => d.value)).not.toContain(100);
  });

  it('scores nothing for a cast with no duck in reach, and still uses the cast', () => {
    const state = createState(fixed);
    state.ducks = [{ position: 0, value: 100 }];
    cast(state, 400, 270);
    step(state, DROP_TIME);
    expect(state.score).toBe(0);
    expect(state.casts).toBe(CASTS - 1);
    expect(state.ducks).toHaveLength(1);
  });

  it('judges the catch where the duck is when the hook lands, not when the player clicked', () => {
    const state = createState(fixed);
    const duck: Duck = { position: 0.25, value: 20 };
    state.ducks = [duck];
    // Aim straight at the duck: by the time the hook lands it has floated on.
    const now = duckPoint(duck);
    cast(state, now.x, now.y);
    expect(duckInReach(state.ducks, now.x, now.y)).toBe(duck);
    step(state, DROP_TIME);
    expect(state.score).toBe(0);
    expect(state.ducks).toHaveLength(1);
  });

  it('catches the duck nearest the hook tip, within the catch radius', () => {
    const near: Duck = { position: 0, value: 10 };
    const far: Duck = { position: 0.01, value: 100 };
    const point = duckPoint(near);
    expect(duckInReach([far, near], point.x, point.y)).toBe(near);
    expect(duckInReach([near], point.x, point.y + CATCH_RADIUS - 1)).toBe(near);
    expect(duckInReach([near], point.x, point.y + CATCH_RADIUS + 1)).toBeUndefined();
  });

  it('ends the round only once the fifth cast has resolved', () => {
    const state = createState(fixed);
    for (let i = 0; i < CASTS; i++) {
      expect(cast(state, 400, 270)).toBe(true);
      step(state, DROP_TIME / 2);
      expect(state.phase).toBe('playing');
      step(state, DROP_TIME / 2);
    }
    expect(state.casts).toBe(0);
    expect(state.phase).toBe('over');
    expect(cast(state, 400, 270)).toBe(false);
  });
});
