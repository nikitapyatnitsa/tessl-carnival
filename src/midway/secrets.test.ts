import { describe, expect, it } from 'vitest';
import {
  clickDragon,
  createSecrets,
  enterMidway,
  foundCount,
  pickQuote,
  QUOTES,
  reachBooth,
  recordSecret,
  SECRETS,
  stepSecrets,
  typeKey,
  type Secrets,
} from './secrets';

const type = (secrets: Secrets, text: string) =>
  [...text].map((key) => typeKey(secrets, key)).filter(Boolean);

const gate = { x: 10, y: 20 };

describe('typing a secret word', () => {
  for (const word of ['dracarys', 'hodor', 'winter']) {
    it(`sets off ${word} in lower case and in capitals`, () => {
      const secrets = createSecrets();
      expect(type(secrets, word)).toEqual([word]);
      expect(type(secrets, word.toUpperCase())).toEqual([word]);
    });
  }

  it('only fires on the last letter', () => {
    const secrets = createSecrets();
    expect(type(secrets, 'draca')).toEqual([]);
    expect(type(secrets, 'rys')).toEqual(['dracarys']);
  });

  it('resets on a typo, and the word can then be typed again', () => {
    const secrets = createSecrets();
    expect(type(secrets, 'drak')).toEqual([]);
    expect(type(secrets, 'arys')).toEqual([]);
    expect(type(secrets, 'dracarys')).toEqual(['dracarys']);
  });

  it('starts again from a letter that begins a word', () => {
    const secrets = createSecrets();
    expect(type(secrets, 'hohodor')).toEqual(['hodor']);
  });

  it('ignores keys that are not characters, such as arrows and Shift', () => {
    const secrets = createSecrets();
    type(secrets, 'win');
    expect(typeKey(secrets, 'Shift')).toBeUndefined();
    expect(typeKey(secrets, 'ArrowUp')).toBeUndefined();
    expect(type(secrets, 'ter')).toEqual(['winter']);
  });
});

describe('clicking the dragon', () => {
  it('sets off dragon-fire', () => {
    expect(clickDragon()).toBe('dragon-fire');
  });
});

describe('waiting by the gate', () => {
  it('brings the Night King at ten seconds, and not before', () => {
    const secrets = createSecrets();
    const near = { x: gate.x + 1, y: gate.y - 1 };
    for (let i = 0; i < 9; i++) expect(stepSecrets(secrets, 1, near, gate)).toBeUndefined();
    expect(stepSecrets(secrets, 0.5, near, gate)).toBeUndefined();
    expect(stepSecrets(secrets, 0.5, near, gate)).toBe('night-king');
    expect(stepSecrets(secrets, 1, near, gate)).toBeUndefined();
  });

  it('starts the wait over when the player moves', () => {
    const secrets = createSecrets();
    for (let i = 0; i < 8; i++) stepSecrets(secrets, 1, gate, gate);
    stepSecrets(secrets, 1, { x: gate.x + 0.5, y: gate.y }, gate);
    for (let i = 0; i < 9; i++)
      expect(stepSecrets(secrets, 1, { x: gate.x + 0.5, y: gate.y }, gate)).toBeUndefined();
    expect(stepSecrets(secrets, 1, { x: gate.x + 0.5, y: gate.y }, gate)).toBe('night-king');
  });

  it('never comes to a player standing still away from the gate', () => {
    const secrets = createSecrets();
    const far = { x: gate.x + 3, y: gate.y };
    for (let i = 0; i < 30; i++) expect(stepSecrets(secrets, 1, far, gate)).toBeUndefined();
  });
});

describe('reaching every booth', () => {
  it('sets off the-north-remembers on the last booth', () => {
    const secrets = createSecrets();
    expect(reachBooth(secrets, 0, 3)).toBeUndefined();
    expect(reachBooth(secrets, 2, 3)).toBeUndefined();
    expect(reachBooth(secrets, 0, 3)).toBeUndefined();
    expect(reachBooth(secrets, 1, 3)).toBe('the-north-remembers');
  });

  it('needs every booth', () => {
    const secrets = createSecrets();
    for (let i = 0; i < 5; i++) expect(reachBooth(secrets, i, 6)).toBeUndefined();
  });

  it('starts over on a new visit to the midway', () => {
    const secrets = createSecrets();
    reachBooth(secrets, 0, 2);
    enterMidway(secrets);
    expect(reachBooth(secrets, 1, 2)).toBeUndefined();
    expect(reachBooth(secrets, 0, 2)).toBe('the-north-remembers');
  });
});

describe('the tally', () => {
  it('counts a secret found twice once', () => {
    const secrets = createSecrets();
    expect(recordSecret(secrets, 'hodor')).toBe(true);
    expect(recordSecret(secrets, 'hodor')).toBe(false);
    expect(foundCount(secrets)).toBe(1);
  });

  it('counts up to six', () => {
    const secrets = createSecrets();
    expect(SECRETS).toHaveLength(6);
    SECRETS.forEach((secret, i) => {
      recordSecret(secrets, secret.id);
      expect(foundCount(secrets)).toBe(i + 1);
    });
    expect(foundCount(secrets)).toBe(6);
  });

  it('keeps found secrets across visits to the midway', () => {
    const secrets = createSecrets();
    recordSecret(secrets, 'winter');
    enterMidway(secrets);
    expect(foundCount(secrets)).toBe(1);
  });
});

describe('pickQuote', () => {
  it('always returns a line from the list', () => {
    for (const r of [0, 0.1, 0.5, 0.999, 0.99999999, 1])
      expect(QUOTES).toContain(pickQuote(() => r));
  });
});
