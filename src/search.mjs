import { COLS, legalColumns, placeForSearch, undoPlace } from "./connect4.mjs";

const WIN = 100000;
const ORDER = [3, 2, 4, 1, 5, 0, 6];

function ordered(columns) {
  const open = new Set(columns);
  const list = [];
  for (const col of ORDER) if (open.has(col)) list.push(col);
  return list;
}

function negamax(game, depth, alpha, beta, evaluate) {
  if (game.over) {
    if (game.winner === 0) return 0;
    return -WIN + depth;
  }
  if (depth === 0) return evaluate(game.cells, game.side, game.side === 1 ? 2 : 1);
  const columns = ordered(legalColumns(game));
  let best = -Infinity;
  let window = alpha;
  for (const col of columns) {
    const placed = placeForSearch(game, col);
    let score;
    if (placed.won) score = WIN + depth;
    else if (placed.full) score = 0;
    else score = -negamax(game, depth - 1, -beta, -window, evaluate);
    undoPlace(game, col, placed.row);
    if (score > best) best = score;
    if (score > window) window = score;
    if (window >= beta) break;
  }
  return best;
}

export function chooseMove(game, depth, evaluate, rng, tieWindow = 0) {
  const columns = ordered(legalColumns(game));
  if (columns.length === 0) return null;
  const scored = [];
  for (const col of columns) {
    const placed = placeForSearch(game, col);
    let score;
    if (placed.won) score = WIN + depth;
    else if (placed.full) score = 0;
    else score = -negamax(game, depth - 1, -Infinity, Infinity, evaluate);
    undoPlace(game, col, placed.row);
    scored.push({ col, score });
  }
  scored.sort((a, b) => b.score - a.score || a.col - b.col);
  const best = scored[0].score;
  const band = scored.filter((item) => best - item.score <= tieWindow);
  return { ...band[rng.nextInt(band.length)], options: scored };
}

export function mulberry32(seed) {
  let state = seed >>> 0;
  return {
    nextInt(limit) {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return Math.floor((((value ^ (value >>> 14)) >>> 0) / 4294967296) * limit);
    },
  };
}

export { COLS };
