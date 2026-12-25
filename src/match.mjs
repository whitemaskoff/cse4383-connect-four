import { createGame, drop, legalColumns, winnerOf } from "./connect4.mjs";
import { chooseMove } from "./search.mjs";

export function playMatch(redEval, yellowEval, depth, rng) {
  const game = createGame();
  let guard = 0;
  while (!game.over && guard < 42) {
    guard += 1;
    const evaluate = game.side === 1 ? redEval : yellowEval;
    const choice = chooseMove(game, depth, evaluate, rng);
    if (!legalColumns(game).includes(choice.col)) throw new Error("illegal column");
    drop(game, choice.col);
  }
  if (!game.over) throw new Error("game did not finish");
  return {
    winner: winnerOf(game),
    moves: game.log.length,
    log: game.log.map((item) => item.col).join(" "),
  };
}
