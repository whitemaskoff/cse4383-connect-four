import { bit, indices, legalMoves, popcount, MASK } from "./othello.mjs";

// Weights are stored with a1 at index 0. The literal below is drawn with rank 8 on top.
const ROWS_FROM_RANK8 = [
  [120, -25, 10, 6, 6, 10, -25, 120],
  [-25, -45, -3, -3, -3, -3, -45, -25],
  [10, -3, 2, 1, 1, 2, -3, 10],
  [6, -3, 1, 1, 1, 1, -3, 6],
  [6, -3, 1, 1, 1, 1, -3, 6],
  [10, -3, 2, 1, 1, 2, -3, 10],
  [-25, -45, -3, -3, -3, -3, -45, -25],
  [120, -25, 10, 6, 6, 10, -25, 120],
];

export const POSITIONAL_WEIGHTS = new Array(64);
for (let row = 0; row < 8; row += 1) {
  for (let file = 0; file < 8; file += 1) {
    const rankIndex = 7 - row;
    POSITIONAL_WEIGHTS[rankIndex * 8 + file] = ROWS_FROM_RANK8[row][file];
  }
}

const CORNERS = [0, 7, 56, 63];
const X_SQUARES = [9, 14, 49, 54];
const C_SQUARES = [
  [1, 8],
  [6, 15],
  [57, 48],
  [62, 55],
];
const CORNER_WALKS = [
  [1, 8],
  [-1, 8],
  [1, -8],
  [-1, -8],
];

function onBoard(index) {
  return index >= 0 && index < 64;
}

function sameRay(start, index, step) {
  if (!onBoard(index)) return false;
  if (step === 1 || step === -1) return (start / 8 | 0) === (index / 8 | 0);
  return true;
}

function dilate(bb) {
  return (bb
    | ((bb << 1n) & 0xfefefefefefefefen)
    | ((bb >> 1n) & 0x7f7f7f7f7f7f7f7fn)
    | ((bb << 8n) & MASK)
    | (bb >> 8n)
    | ((bb << 9n) & 0xfefefefefefefefen)
    | ((bb << 7n) & 0x7f7f7f7f7f7f7f7fn)
    | ((bb >> 7n) & 0xfefefefefefefefen)
    | ((bb >> 9n) & 0x7f7f7f7f7f7f7f7fn)) & MASK;
}

export function material(me, opp) {
  return (popcount(me) - popcount(opp)) * 100;
}

export function positional(me, opp) {
  let score = 0;
  for (const index of indices(me)) score += POSITIONAL_WEIGHTS[index];
  for (const index of indices(opp)) score -= POSITIONAL_WEIGHTS[index];
  return score;
}

export function mobility(me, opp) {
  const mine = popcount(legalMoves(me, opp));
  const theirs = popcount(legalMoves(opp, me));
  const empty = ~(me | opp) & MASK;
  const myPotential = popcount(dilate(opp) & empty);
  const theirPotential = popcount(dilate(me) & empty);
  const myFrontier = popcount(me & dilate(empty));
  const theirFrontier = popcount(opp & dilate(empty));
  return (mine - theirs) * 140 + (myPotential - theirPotential) * 35 - (myFrontier - theirFrontier) * 25;
}

function wedgeBonus(owner, corner, steps) {
  if ((owner & bit(corner)) === 0n) return 0;
  let bonus = 0;
  for (const step of steps) {
    let index = corner + step;
    while (sameRay(corner, index, step) && (owner & bit(index))) {
      bonus += 180;
      index += step;
    }
  }
  return bonus;
}

export function stability(me, opp) {
  let score = 0;
  for (let i = 0; i < 4; i += 1) {
    const corner = bit(CORNERS[i]);
    if (me & corner) score += 2500;
    else if (opp & corner) score -= 2500;
    else {
      const xSquare = bit(X_SQUARES[i]);
      if (me & xSquare) score -= 900;
      if (opp & xSquare) score += 900;
      for (const cSquare of C_SQUARES[i]) {
        const marker = bit(cSquare);
        if (me & marker) score -= 350;
        if (opp & marker) score += 350;
      }
    }
    score += wedgeBonus(me, CORNERS[i], CORNER_WALKS[i]);
    score -= wedgeBonus(opp, CORNERS[i], CORNER_WALKS[i]);
  }
  score += (popcount(me) - popcount(opp)) * 15;
  return score;
}

export const HEURISTICS = [
  {
    id: "material",
    name: "Disc count",
    short: "H1",
    summary: "Counts discs only. The side with more discs looks better, even early in the game.",
    fn: material,
  },
  {
    id: "positional",
    name: "Positional weights",
    short: "H2",
    summary: "Scores each square from a fixed map. Corners are valuable. Squares beside an empty corner are costly.",
    fn: positional,
  },
  {
    id: "mobility",
    name: "Mobility and frontier",
    short: "H3",
    summary: "Prefers more legal moves, more empty squares beside the opponent, and fewer of its own discs touching an empty square.",
    fn: mobility,
  },
  {
    id: "stability",
    name: "Corners and wedges",
    short: "H4",
    summary: "Takes corners, refuses the X-square and C-square while a corner is open, and rewards a solid wedge running out from a corner.",
    fn: stability,
  },
];

export function heuristicById(id) {
  const found = HEURISTICS.find((item) => item.id === id);
  if (!found) throw new Error("unknown heuristic " + id);
  return found;
}
