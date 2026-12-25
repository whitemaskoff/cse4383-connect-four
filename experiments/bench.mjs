import { HEURISTICS } from "../src/heuristics.mjs";
import { mulberry32 } from "../src/search.mjs";
import { playMatch } from "../src/match.mjs";

for (const depth of [5, 6, 7, 8]) {
  const started = performance.now();
  const result = playMatch(HEURISTICS[1].fn, HEURISTICS[2].fn, depth, mulberry32(4383));
  console.log("depth", depth, result.winner, result.moves, "plies", Math.round(performance.now() - started), "ms");
}
