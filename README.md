# Connect Four Lab

CSE 4383, Artificial Intelligence and Expert Systems, IUBAT, Section I.

Two agents play Connect Four. Both use the same alpha-beta minimax search. They differ only in the heuristic that scores a leaf.

## Run the game

```bash
npm start
```

Open http://localhost:4383

- **You vs computer.** Pick your color and the computer's heuristic.
- **Computer vs computer.** Pick a heuristic for each color, then use Autoplay.
- **Two players.** Play both sides on the same board.

Depth 6 is the setting used in the experiment. A win found sooner is preferred to a win found later.

## The four heuristics

| Id | Name | What it values |
| --- | --- | --- |
| `center` | Center columns | Discs closer to the middle column |
| `windows` | Four-cell windows | Every line of four: two discs, three discs, and the opponent's lines |
| `threats` | Threats | Empty cells that would complete four, with a playable threat worth more than a floating one |
| `positional` | Positional map | A fixed weight for every square, highest in the middle of the board |

## Reproduce the experiment

```bash
npm test
npm run experiment
node experiments/human-play.mjs
node report/build.mjs
```

The batch plays every pair of heuristics for 100 games, 50 with each color. Equal evaluations are broken by a seeded draw. Results are written to `experiments/results.json`.

The report is `report/CSE4383_SectionI_ConnectFour_Report.docx`.

## Layout

- `src/connect4.mjs` rules and gravity
- `src/heuristics.mjs` the four evaluation functions
- `src/search.mjs` alpha-beta negamax
- `src/match.mjs` one complete game
- `web/` the board
- `experiments/tournament.mjs` the 100-game batch
- `report/` the written report
