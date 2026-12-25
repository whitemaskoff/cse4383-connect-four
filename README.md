# Othello Lab

CSE 4383, Artificial Intelligence and Expert Systems, IUBAT, Section I.

This project is an Othello engine for the adversarial-search assignment. Two agents play a legal game. Both use the same alpha-beta minimax search. They differ only in the heuristic that scores a leaf.

## Run the game

```bash
npm start
```

Open http://localhost:4383

- **You vs computer.** Pick your color and the computer's heuristic.
- **Computer vs computer.** Pick a heuristic for each color, then use Autoplay.
- **Two players.** Play both sides on the same board.

Depth 4 is the setting used in the experiment. When six or fewer squares are empty, the search plays the rest of the game exactly, for every heuristic.

## The four heuristics

| Id | Name | What it values |
| --- | --- | --- |
| `material` | Disc count | More discs, at every stage of the game |
| `positional` | Positional weights | A fixed map: corners high, squares beside an empty corner low |
| `mobility` | Mobility and frontier | More legal moves, more empty squares beside the opponent, fewer of its own exposed discs |
| `stability` | Corners and wedges | Corners, the penalty for an X-square or C-square while the corner is open, and a solid run of discs out from a corner |

## Reproduce the experiment

```bash
npm test
npm run experiment
```

The batch plays every pair of heuristics for 100 games (50 with each color). Equal evaluations are broken by a seeded draw, so tied moves are not always the same move. Results are written to `experiments/results.json` after each pairing.

The move generator is checked against the published Othello perft counts: 4, 12, 56, 244, 1,396, 8,200, 55,092, and 390,216 through depth 8.

The human games use a fixed plan (take a corner, refuse an X-square or C-square beside an empty corner, otherwise leave the opponent with the least mobility). Regenerate them and the report with:

```bash
node experiments/human-play.mjs
node report/build.mjs
```

The report is `report/CSE4383_SectionI_Othello_Report.docx`.

## Layout

- `src/othello.mjs` rules, bitboard, and move generation
- `src/heuristics.mjs` the four evaluation functions
- `src/search.mjs` alpha-beta negamax, move ordering, transposition table
- `src/match.mjs` one complete game
- `web/` the board
- `experiments/tournament.mjs` the 100-game batch
- `report/` the written report
