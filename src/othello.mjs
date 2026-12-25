// Othello board. Bit 0 is a1, bit 7 is h1, bit 63 is h8.
// Black plays first. The start position is black on d5 and e4, white on d4 and e5.

export const MASK = (1n << 64n) - 1n;
const NOT_A = 0xfefefefefefefefen;
const NOT_H = 0x7f7f7f7f7f7f7f7fn;

const north = (b) => (b << 8n) & MASK;
const south = (b) => b >> 8n;
const east = (b) => (b << 1n) & NOT_A;
const west = (b) => (b >> 1n) & NOT_H;
const northEast = (b) => (b << 9n) & NOT_A;
const northWest = (b) => (b << 7n) & NOT_H;
const southEast = (b) => (b >> 7n) & NOT_A;
const southWest = (b) => (b >> 9n) & NOT_H;

export const SHIFTS = [north, south, east, west, northEast, northWest, southEast, southWest];

export function bit(index) {
  return 1n << BigInt(index);
}

export function popcount(n) {
  let count = 0;
  let x = n;
  while (x) {
    x &= x - 1n;
    count += 1;
  }
  return count;
}

export function bitIndex(bit) {
  let n = bit;
  let index = 0;
  if (n >= 0x100000000n) { n >>= 32n; index += 32; }
  if (n >= 0x10000n) { n >>= 16n; index += 16; }
  if (n >= 0x100n) { n >>= 8n; index += 8; }
  if (n >= 0x10n) { n >>= 4n; index += 4; }
  if (n >= 0x4n) { n >>= 2n; index += 2; }
  if (n >= 0x2n) index += 1;
  return index;
}

export function indices(n) {
  const out = [];
  let x = n;
  while (x) {
    const lowest = x & -x;
    out.push(bitIndex(lowest));
    x ^= lowest;
  }
  return out;
}

export function sqName(index) {
  return "abcdefgh"[index % 8] + String((index / 8 | 0) + 1);
}

export function parseSq(name) {
  const file = name.charCodeAt(0) - 97;
  const rank = Number(name[1]) - 1;
  if (file < 0 || file > 7 || rank < 0 || rank > 7) {
    throw new Error("bad square " + name);
  }
  return rank * 8 + file;
}

export function legalMoves(me, opp) {
  const empty = ~(me | opp) & MASK;
  let moves = 0n;
  for (const shift of SHIFTS) {
    let ray = shift(me) & opp;
    ray |= shift(ray) & opp;
    ray |= shift(ray) & opp;
    ray |= shift(ray) & opp;
    ray |= shift(ray) & opp;
    ray |= shift(ray) & opp;
    moves |= shift(ray) & empty;
  }
  return moves;
}

export function applyMove(me, opp, index) {
  const placed = bit(index);
  let flipped = 0n;
  for (const shift of SHIFTS) {
    let ray = 0n;
    let cursor = shift(placed);
    while (cursor && (cursor & opp)) {
      ray |= cursor;
      cursor = shift(cursor);
    }
    if (cursor & me) flipped |= ray;
  }
  if (flipped === 0n) {
    throw new Error("illegal move " + sqName(index));
  }
  return [me | placed | flipped, opp & ~flipped];
}

export function createGame() {
  return {
    black: bit(parseSq("e4")) | bit(parseSq("d5")),
    white: bit(parseSq("d4")) | bit(parseSq("e5")),
    side: 0,
    over: false,
    log: [],
  };
}

export function sideName(side) {
  return side === 0 ? "black" : "white";
}

export function pair(game) {
  return game.side === 0 ? [game.black, game.white] : [game.white, game.black];
}

export function legalOf(game) {
  const [me, opp] = pair(game);
  return legalMoves(me, opp);
}

function settle(game) {
  if (legalOf(game) !== 0n) return;
  game.log.push({ side: sideName(game.side), move: "pass" });
  game.side ^= 1;
  if (legalOf(game) === 0n) {
    game.log.push({ side: sideName(game.side), move: "pass" });
    game.over = true;
  }
}

export function playMove(game, index) {
  if (game.over) throw new Error("game is over");
  const [me, opp] = pair(game);
  const [nextMe, nextOpp] = applyMove(me, opp, index);
  if (game.side === 0) {
    game.black = nextMe;
    game.white = nextOpp;
  } else {
    game.white = nextMe;
    game.black = nextOpp;
  }
  game.log.push({ side: sideName(game.side), move: sqName(index) });
  game.side ^= 1;
  settle(game);
  return game;
}

export function scoreOf(game) {
  const black = popcount(game.black);
  const white = popcount(game.white);
  return { black, white, empty: 64 - black - white };
}

export function winnerOf(game) {
  const score = scoreOf(game);
  if (score.black > score.white) return "black";
  if (score.white > score.black) return "white";
  return "draw";
}

export function boardCells(game) {
  const cells = [];
  for (let i = 0; i < 64; i += 1) {
    const marker = bit(i);
    let color = null;
    if (game.black & marker) color = "black";
    else if (game.white & marker) color = "white";
    cells.push(color);
  }
  return cells;
}

// Counts positions reached after `depth` plies. A pass consumes a ply.
// A position where neither player can move is a leaf even if depth remains.
export function perft(black, white, side, depth) {
  if (depth === 0) return 1;
  const me = side === 0 ? black : white;
  const opp = side === 0 ? white : black;
  const moves = legalMoves(me, opp);
  if (moves === 0n) {
    if (legalMoves(opp, me) === 0n) return 1;
    return perft(black, white, side ^ 1, depth - 1);
  }
  let total = 0;
  for (const index of indices(moves)) {
    const [nextMe, nextOpp] = applyMove(me, opp, index);
    if (side === 0) total += perft(nextMe, nextOpp, 1, depth - 1);
    else total += perft(nextOpp, nextMe, 0, depth - 1);
  }
  return total;
}
