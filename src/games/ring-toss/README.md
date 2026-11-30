# Ring Toss

Toss rings onto the necks of twelve bottles, three rows of four.

## How to play

- Move the mouse to aim. The circle shows where you're aiming.
- Click to throw a ring. It takes 0.6 seconds to land, and you can't throw
  another until it has.
- You have 8 rings. The round ends when the last ring has landed.
- Click again on the end screen to play another round.

## Scoring

A ring that lands within 18 px of a bottle's neck rings that bottle and scores
by its row:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

A ring that lands on no bottle, or on a bottle that is already ringed, scores
nothing and is used up. With eight rings, the best round is 200: all four back
bottles and all four middle ones.

Rings wobble. A ring lands at a random spot around where you aimed, up to 0.12
px for every pixel it travels, and never more than 90 px (the gap between two
rows). Back bottles are further away, so they're harder to ring.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwRing`, `step`, `scoreForRow`,
  `landingSpot`, `maxWobble`, `bottleAt`) and the `ringToss` entry, the default
  export the midway finds.
- `game.test.ts`: tests for the game logic.
