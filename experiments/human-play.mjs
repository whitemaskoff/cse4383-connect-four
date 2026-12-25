import { writeFileSync } from "node:fs";
import { applyMove, createGame, legalMoves, indices, playMove, scoreOf, winnerOf } from "../src/othello.mjs";
import { HEURISTICS, mobility } from "../src/heuristics.mjs";
import { chooseMove, mulberry32 } from "../src/search.mjs";

const CORNERS = new Set([0, 7, 56, 63]);
const DANGER = new Map([
  [9, 0], [14, 7], [49, 56], [54, 63],
  [1, 0], [8, 0], [6, 7], [15, 7],
  [57, 56], [48, 56], [62, 63], [55, 63],
]);

function cornerEmpty(me, opp, index) {
  const marker = 1n << BigInt(index);
  return ((me | opp) & marker) === 0n;
}

function humanMove(me, opp) {
  const list = indices(legalMoves(me, opp));
  const corners = list.filter((index) => CORNERS.has(index));
  if (corners.length) return corners[0];
  const safe = list.filter((index) => {
    const corner = DANGER.get(index);
    return corner === undefined || !cornerEmpty(me, opp, corner);
  });
  const pool = safe.length ? safe : list;
  let best = pool[0];
  let bestScore = -Infinity;
  for (const move of pool) {
    const [nextMe, nextOpp] = applyMove(me, opp, move);
    const score = -mobility(nextOpp, nextMe);
    if (score > bestScore || (score === bestScore && move < best)) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

const games = [];
for (const heuristic of HEURISTICS) {
  const game = createGame();
  const rng = mulberry32(4383 + heuristic.id.length * 97);
  let guard = 0;
  while (!game.over && guard < 80) {
    guard += 1;
    if (legalMoves(game.side === 0 ? game.black : game.white, game.side === 0 ? game.white : game.black) === 0n) break;
    if (game.side === 0) {
      const move = humanMove(game.black, game.white);
      playMove(game, move);
    } else {
      const choice = chooseMove(game.black, game.white, 1, 4, heuristic.fn, rng, 0, 6);
      playMove(game, choice.move);
    }
  }
  const score = scoreOf(game);
  games.push({
    human: "black",
    opponent: heuristic.id,
    depth: 4,
    plan: "corner, then avoid X and C beside an empty corner, then minimize opponent mobility",
    winner: winnerOf(game),
    blackDiscs: score.black,
    whiteDiscs: score.white,
    moves: game.log.map((item) => item.move).join(" "),
  });
  if (!game.over) throw new Error(heuristic.id + " did not finish");
  console.log(heuristic.id, score.black + "-" + score.white, "empty", score.empty, winnerOf(game));
}

writeFileSync(new URL("./human-games.json", import.meta.url), JSON.stringify(games, null, 2));
