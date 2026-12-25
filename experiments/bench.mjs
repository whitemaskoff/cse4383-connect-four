import { createGame, perft } from "../src/othello.mjs";
import { HEURISTICS } from "../src/heuristics.mjs";
import { mulberry32 } from "../src/search.mjs";
import { playMatch } from "../src/match.mjs";

const game = createGame();
const started = performance.now();
const leaves = perft(game.black, game.white, 0, 8);
console.log("perft 8", leaves, "in", Math.round(performance.now() - started), "ms");

for (const depth of [3, 4]) {
  for (const endgame of [0, 6]) {
    const t0 = performance.now();
    const result = playMatch(HEURISTICS[1].fn, HEURISTICS[3].fn, depth, mulberry32(4383), endgame);
    const ms = Math.round(performance.now() - t0);
    console.log(
      "depth", depth, "end", endgame,
      result.winner,
      result.score.black + "-" + result.score.white,
      ms, "ms",
    );
  }
}
