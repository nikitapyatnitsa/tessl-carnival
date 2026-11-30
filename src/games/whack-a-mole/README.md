# Whack-a-Mole

Moles pop up from a three-by-three grid of holes. Whack them before they drop
back down.

## How to play

- Click a mole while it's up to whack it. It drops straight away, with a ring
  to show the hit.
- A round lasts 30 seconds. The score and the time left show along the bottom.
- Moles pop up one at a time, in a random hole that has no mole. As the round
  goes on they come faster and stay up for less time: the gap between moles
  shrinks from 0.9 seconds to 0.4 seconds, and the time a mole stays up from
  1.2 seconds to 0.6 seconds. A mole keeps the up-time it popped up with.
- When time runs out every mole drops. Click the end screen to play again.

## Scoring

Every whack on a mole that is up scores 10 points. A click on an empty hole or
on the grass scores nothing and costs nothing.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `step`, `whack`, `holeAt`,
  `timingsAt`) and the `whackAMole` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
