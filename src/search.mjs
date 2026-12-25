import { applyMove, legalMoves, popcount, indices } from "./othello.mjs";
import { POSITIONAL_WEIGHTS } from "./heuristics.mjs";

const CORNER_BONUS = 1000;
const ENDGAME_EMPTY = 6;
const WIN = 100000;

function outcome(me, opp) {
  const diff = popcount(me) - popcount(opp);
  if (diff > 0) return WIN + diff;
  if (diff < 0) return -WIN + diff;
  return 0;
}

function keyOf(black, white, side) {
  return (black << 65n) ^ white ^ BigInt(side);
}

function orderedMoves(moves, hint) {
  const list = indices(moves);
  list.sort((a, b) => moveRank(b, hint) - moveRank(a, hint));
  return list;
}

function moveRank(index, hint) {
  let rank = POSITIONAL_WEIGHTS[index];
  if (index === 0 || index === 7 || index === 56 || index === 63) rank += CORNER_BONUS;
  if (index === hint) rank += 5000;
  return rank;
}

function negamax(black, white, side, depth, alpha, beta, evaluate, table, endgameEmpty) {
  const me = side === 0 ? black : white;
  const opp = side === 0 ? white : black;
  const moves = legalMoves(me, opp);
  const empty = 64 - popcount(black | white);

  if (moves === 0n) {
    if (legalMoves(opp, me) === 0n) return outcome(me, opp);
    return -negamax(black, white, side ^ 1, depth, -beta, -alpha, evaluate, table, endgameEmpty);
  }

  const solving = empty <= endgameEmpty;
  const limit = solving ? empty : depth;
  if (!solving && limit <= 0) return evaluate(me, opp);

  const key = keyOf(black, white, side);
  const hit = table.get(key);
  let hint = -1;
  if (hit) {
    hint = hit.move;
    if (hit.depth >= limit) {
      if (hit.flag === 0) return hit.score;
      if (hit.flag === 1 && hit.score >= beta) return hit.score;
      if (hit.flag === 2 && hit.score <= alpha) return hit.score;
    }
  }

  const list = orderedMoves(moves, hint);
  let best = -Infinity;
  let bestMove = list[0];
  let flag = 2;
  let window = alpha;
  for (const move of list) {
    const [nextMe, nextOpp] = applyMove(me, opp, move);
    const nextBlack = side === 0 ? nextMe : nextOpp;
    const nextWhite = side === 0 ? nextOpp : nextMe;
    const score = -negamax(nextBlack, nextWhite, side ^ 1, limit - 1, -beta, -window, evaluate, table, endgameEmpty);
    if (score > best) {
      best = score;
      bestMove = move;
    }
    if (score > window) {
      window = score;
      flag = 0;
    }
    if (window >= beta) {
      flag = 1;
      break;
    }
  }
  table.set(key, { depth: limit, score: best, flag, move: bestMove });
  return best;
}

export function chooseMove(black, white, side, depth, evaluate, rng, tieWindow = 0, endgameEmpty = ENDGAME_EMPTY) {
  const me = side === 0 ? black : white;
  const opp = side === 0 ? white : black;
  const moves = legalMoves(me, opp);
  if (moves === 0n) return null;

  const table = new Map();
  const scored = [];
  for (const move of orderedMoves(moves, -1)) {
    const [nextMe, nextOpp] = applyMove(me, opp, move);
    const nextBlack = side === 0 ? nextMe : nextOpp;
    const nextWhite = side === 0 ? nextOpp : nextMe;
    const score = -negamax(nextBlack, nextWhite, side ^ 1, depth - 1, -Infinity, Infinity, evaluate, table, endgameEmpty);
    scored.push({ move, score });
  }
  scored.sort((a, b) => b.score - a.score || a.move - b.move);
  const best = scored[0].score;
  const band = scored.filter((item) => best - item.score <= tieWindow);
  const pick = band[rng.nextInt(band.length)];
  return { move: pick.move, score: pick.score, band: band.length, options: scored };
}

export function mulberry32(seed) {
  let state = seed >>> 0;
  return {
    nextInt(limit) {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      const unit = ((value ^ (value >>> 14)) >>> 0) / 4294967296;
      return Math.floor(unit * limit);
    },
  };
}
