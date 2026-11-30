import type { Point } from './world';

/**
 * The midway's easter eggs, as plain functions: no canvas, no DOM. Each input
 * (a key, a click on the dragon, a step of time, reaching a booth) reports the
 * secret it just set off, if any, and `recordSecret` keeps the tally.
 */

export const SECRETS = [
  { id: 'dracarys', name: 'Dracarys' },
  { id: 'hodor', name: 'Hodor' },
  { id: 'winter', name: 'Winter is here' },
  { id: 'dragon-fire', name: "The dragon's fire" },
  { id: 'night-king', name: 'The Night King' },
  { id: 'the-north-remembers', name: 'The North remembers' },
] as const;

export type SecretId = (typeof SECRETS)[number]['id'];

/** The secrets set off by typing their word. */
const WORDS: readonly SecretId[] = ['dracarys', 'hodor', 'winter'];

/** How close to the Wall gate, in tiles, the player waits for the Night King. */
export const GATE_REACH = 2;
/** How long, in seconds, the player stands still by the gate. */
export const GATE_WAIT = 10;

/** Short lines a visitor says now and then. */
export const QUOTES = [
  'Winter is coming.',
  'You know nothing.',
  'Hodor.',
  'Valar morghulis.',
  'The North remembers.',
  'Not today.',
  'A Lannister always pays his debts.',
  'I drink and I know things.',
  'Dracarys!',
] as const;

export interface Secrets {
  /** Found this page load; never saved. */
  found: Set<SecretId>;
  typed: string;
  stillFor: number;
  waited: boolean;
  last?: Point;
  visited: Set<number>;
  toured: boolean;
}

export function createSecrets(): Secrets {
  return {
    found: new Set(),
    typed: '',
    stillFor: 0,
    waited: false,
    visited: new Set(),
    toured: false,
  };
}

/** Starts a fresh visit to the midway: the found secrets stay, the rest starts over. */
export function enterMidway(secrets: Secrets) {
  secrets.typed = '';
  secrets.stillFor = 0;
  secrets.waited = false;
  secrets.last = undefined;
  secrets.visited.clear();
  secrets.toured = false;
}

/** Follows a typed key (a `KeyboardEvent.key`) towards a secret word. */
export function typeKey(secrets: Secrets, key: string): SecretId | undefined {
  if (key.length !== 1) return undefined;
  const letter = key.toLowerCase();
  const continues = (typed: string) => WORDS.some((word) => word.startsWith(typed));
  const next = secrets.typed + letter;
  if (continues(next)) secrets.typed = next;
  else secrets.typed = continues(letter) ? letter : '';
  const word = WORDS.find((w) => w === secrets.typed);
  if (word) secrets.typed = '';
  return word;
}

export function clickDragon(): SecretId {
  return 'dragon-fire';
}

/**
 * Steps time by `dt` seconds with the player at `player`. Standing still
 * within GATE_REACH of `gate` for GATE_WAIT seconds brings the Night King.
 */
export function stepSecrets(
  secrets: Secrets,
  dt: number,
  player: Point,
  gate: Point,
): SecretId | undefined {
  const moved =
    secrets.last !== undefined &&
    Math.hypot(player.x - secrets.last.x, player.y - secrets.last.y) > 1e-6;
  secrets.last = { x: player.x, y: player.y };
  const near = Math.hypot(player.x - gate.x, player.y - gate.y) <= GATE_REACH;
  if (moved || !near) {
    secrets.stillFor = 0;
    secrets.waited = false;
    return undefined;
  }
  secrets.stillFor += dt;
  if (secrets.waited || secrets.stillFor < GATE_WAIT) return undefined;
  secrets.waited = true;
  return 'night-king';
}

/** Marks booth number `booth` of `total` as reached on this visit. */
export function reachBooth(secrets: Secrets, booth: number, total: number): SecretId | undefined {
  secrets.visited.add(booth);
  if (secrets.toured || secrets.visited.size < total) return undefined;
  secrets.toured = true;
  return 'the-north-remembers';
}

/** Counts a found secret, once. True if it's the first time this page load. */
export function recordSecret(secrets: Secrets, id: SecretId): boolean {
  if (secrets.found.has(id)) return false;
  secrets.found.add(id);
  return true;
}

export function foundCount(secrets: Secrets): number {
  return secrets.found.size;
}

export function secretName(id: SecretId): string {
  return SECRETS.find((s) => s.id === id)!.name;
}

/** A line for a visitor to say, picked with `random` (0 to 1). */
export function pickQuote(random: () => number): string {
  return QUOTES[Math.min(QUOTES.length - 1, Math.floor(random() * QUOTES.length))];
}
