import { COLS, ROWS, index, other } from "./connect4.mjs";

// Columns, from the left edge to the right edge.
const CENTER = [1, 2, 4, 7, 4, 2, 1];

// Drawn with the top row first. Stored with row 0 at the bottom.
const MAP_FROM_TOP = [
  [1, 2, 3, 4, 3, 2, 1],
  [2, 3, 4, 6, 4, 3, 2],
  [2, 4, 6, 8, 6, 4, 2],
  [2, 4, 6, 8, 6, 4, 2],
  [2, 3, 5, 7, 5, 3, 2],
  [1, 2, 3, 4, 3, 2, 1],
];

export const POSITIONAL = new Int8Array(ROWS * COLS);
for (let shown = 0; shown < ROWS; shown += 1) {
  const row = ROWS - 1 - shown;
  for (let col = 0; col < COLS; col += 1) {
    POSITIONAL[index(row, col)] = MAP_FROM_TOP[shown][col];
  }
}

const WINDOW_SCORE = [0, 1, 8, 40, 0];

function windows(cells, me, opp) {
  let score = 0;
  const lines = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col <= COLS - 4; col += 1) lines.push([index(row, col), index(row, col + 1), index(row, col + 2), index(row, col + 3)]);
  }
  for (let col = 0; col < COLS; col += 1) {
    for (let row = 0; row <= ROWS - 4; row += 1) lines.push([index(row, col), index(row + 1, col), index(row + 2, col), index(row + 3, col)]);
  }
  for (let row = 0; row <= ROWS - 4; row += 1) {
    for (let col = 0; col <= COLS - 4; col += 1) lines.push([index(row, col), index(row + 1, col + 1), index(row + 2, col + 2), index(row + 3, col + 3)]);
  }
  for (let row = 0; row <= ROWS - 4; row += 1) {
    for (let col = 3; col < COLS; col += 1) lines.push([index(row, col), index(row + 1, col - 1), index(row + 2, col - 2), index(row + 3, col - 3)]);
  }
  for (const line of lines) {
    let mine = 0;
    let theirs = 0;
    for (const cell of line) {
      if (cells[cell] === me) mine += 1;
      else if (cells[cell] === opp) theirs += 1;
    }
    if (mine && !theirs) score += WINDOW_SCORE[mine];
    else if (theirs && !mine) score -= WINDOW_SCORE[theirs];
  }
  return score;
}

export function center(cells, me, opp) {
  let score = 0;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const disc = cells[index(row, col)];
      if (disc === me) score += CENTER[col] * 10;
      else if (disc === opp) score -= CENTER[col] * 10;
    }
  }
  return score;
}

export function windowsOf(cells, me, opp) {
  return windows(cells, me, opp);
}

function supported(cells, row, col) {
  return row === 0 || cells[index(row - 1, col)] !== 0;
}

function threatCount(cells, player) {
  let immediate = 0;
  let hanging = 0;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (cells[index(row, col)] !== 0) continue;
      cells[index(row, col)] = player;
      const wins = wouldWin(cells, row, col, player);
      cells[index(row, col)] = 0;
      if (!wins) continue;
      if (supported(cells, row, col)) immediate += 1;
      else hanging += 1;
    }
  }
  return immediate * 80 + hanging * 15;
}

function wouldWin(cells, row, col, player) {
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (const [dr, dc] of directions) {
    let count = 1;
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && cells[index(r, c)] === player) {
        count += 1;
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (count >= 4) return true;
  }
  return false;
}

export function threats(cells, me, opp) {
  return threatCount(cells, me) - threatCount(cells, opp);
}

export function positional(cells, me, opp) {
  let score = 0;
  for (let i = 0; i < cells.length; i += 1) {
    if (cells[i] === me) score += POSITIONAL[i];
    else if (cells[i] === opp) score -= POSITIONAL[i];
  }
  return score;
}

export const HEURISTICS = [
  {
    id: "center",
    name: "Center columns",
    short: "H1",
    summary: "Values discs only by how close their column is to the middle. It has no idea of a threat.",
    fn: center,
  },
  {
    id: "windows",
    name: "Four-cell windows",
    short: "H2",
    summary: "Scores every line of four cells. Two discs in an open line are useful. Three are urgent. The opponent's lines count against you.",
    fn: windowsOf,
  },
  {
    id: "threats",
    name: "Threats",
    short: "H3",
    summary: "Counts empty cells that would complete four. A threat you can play now is worth much more than one that is still floating.",
    fn: threats,
  },
  {
    id: "positional",
    name: "Positional map",
    short: "H4",
    summary: "Uses a fixed weight for every square. The middle of the board is worth more than the edges and the top row.",
    fn: positional,
  },
];

export function heuristicById(id) {
  const found = HEURISTICS.find((item) => item.id === id);
  if (!found) throw new Error("unknown heuristic " + id);
  return found;
}

export function opponentOf(side) {
  return other(side);
}
