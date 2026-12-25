import { readFileSync } from "node:fs";
import { bit, createGame, legalOf, parseSq, playMove, scoreOf } from "../src/othello.mjs";

const games = JSON.parse(readFileSync(new URL("./human-games.json", import.meta.url), "utf8"));
for (const item of games) {
  const game = createGame();
  for (const move of item.moves.split(" ")) {
    if (move === "pass") continue;
    const index = parseSq(move);
    if ((legalOf(game) & bit(index)) === 0n) throw new Error("illegal " + item.opponent + " " + move);
    playMove(game, index);
  }
  const score = scoreOf(game);
  console.log(item.opponent, score.black + "-" + score.white, "over", game.over, "logged", item.blackDiscs + "-" + item.whiteDiscs);
}
