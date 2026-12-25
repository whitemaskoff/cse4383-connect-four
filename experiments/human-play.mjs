import { writeFileSync } from "node:fs";
import { createGame, drop, legalColumns, placeForSearch, undoPlace, winnerOf } from "../src/connect4.mjs";
import { HEURISTICS, windowsOf } from "../src/heuristics.mjs";
import { chooseMove, mulberry32 } from "../src/search.mjs";

function winsNow(game, col, player) {
  const row = game.heights[col];
  game.cells[row * 7 + col] = player;
  const won = row >= 0 && winsAt(game, row, col, player);
  game.cells[row * 7 + col] = 0;
  return won;
}

function winsAt(game, row, col, player) {
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (const [dr, dc] of directions) {
    let count = 1;
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < 6 && c >= 0 && c < 7 && game.cells[r * 7 + c] === player) {
        count += 1;
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (count >= 4) return true;
  }
  return false;
}

function humanColumn(game) {
  const columns = legalColumns(game);
  for (const col of columns) if (winsNow(game, col, game.side)) return col;
  const opponent = game.side === 1 ? 2 : 1;
  for (const col of columns) if (winsNow(game, col, opponent)) return col;
  let best = columns[0];
  let bestScore = -Infinity;
  for (const col of columns) {
    const placed = placeForSearch(game, col);
    const score = windowsOf(game.cells, placed.player, placed.player === 1 ? 2 : 1) + (col === 3 ? 5 : 0);
    undoPlace(game, col, placed.row);
    if (score > bestScore) {
      bestScore = score;
      best = col;
    }
  }
  return best;
}

const games = [];
for (const heuristic of HEURISTICS) {
  const game = createGame();
  const rng = mulberry32(4383);
  while (!game.over) {
    if (game.side === 1) drop(game, humanColumn(game));
    else drop(game, chooseMove(game, 6, heuristic.fn, rng).col);
  }
  games.push({
    human: "red",
    opponent: heuristic.id,
    depth: 6,
    plan: "win now, otherwise block, otherwise the one-move window score",
    winner: winnerOf(game),
    moves: game.log.length,
    line: game.log.map((item) => item.col).join(" "),
  });
  console.log(heuristic.id, winnerOf(game), game.log.length, "plies");
}

writeFileSync(new URL("./human-games.json", import.meta.url), JSON.stringify(games, null, 2));
