import { createGame, legalOf, playMove, scoreOf, winnerOf, indices } from "./othello.mjs";
import { chooseMove } from "./search.mjs";

export function playMatch(blackEval, whiteEval, depth, rng, endgameEmpty = 6) {
  const game = createGame();
  let guard = 0;
  while (!game.over && guard < 80) {
    guard += 1;
    if (legalOf(game) === 0n) break;
    const evaluate = game.side === 0 ? blackEval : whiteEval;
    const choice = chooseMove(game.black, game.white, game.side, depth, evaluate, rng, 0, endgameEmpty);
    playMove(game, choice.move);
  }
  const score = scoreOf(game);
  return {
    winner: winnerOf(game),
    score,
    moves: game.log.filter((item) => item.move !== "pass").map((item) => item.move),
    log: game.log,
  };
}

export function randomGame(rng) {
  const game = createGame();
  let guard = 0;
  while (!game.over && guard < 80) {
    guard += 1;
    const moves = legalOf(game);
    if (moves === 0n) break;
    const list = indices(moves);
    playMove(game, list[rng.nextInt(list.length)]);
  }
  return game;
}
