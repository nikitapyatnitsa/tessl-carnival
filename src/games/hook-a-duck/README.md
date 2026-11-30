# Hook a Duck

Eight rubber ducks float round a looping stream. Drop the hook on one to catch
it, and the number hidden on its base is what it scores.

## How to play

- Move the pointer to line the hook up over the stream, and click to cast.
- The hook takes half a second to reach the water, and the ducks keep floating
  while it drops, so aim a little ahead of the duck you want.
- One cast at a time: a click while the hook is still dropping does nothing.
- You have 5 casts. The round ends once the fifth cast has reached the water.
- Click again on the end screen to play another round.

## Scoring

- When the hook reaches the water, it catches the duck nearest its tip, if that
  duck is within 30 pixels. The duck flips to show its number, and you score
  that number. A caught duck leaves the stream for the rest of the round.
- A cast that reaches the water with no duck in reach scores nothing, and still
  uses up the cast.
- The ducks' numbers are 10, 10, 10, 20, 20, 20, 50 and 100, shuffled at the
  start of every round and hidden until a duck is caught. The best possible
  round is 100 + 50 + 20 + 20 + 20 = 210.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `shuffle`, `cast`, `step`, `duckPoint`,
  `duckInReach`) and the `hookADuck` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
