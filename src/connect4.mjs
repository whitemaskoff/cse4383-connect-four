// Connect Four. Row 0 is the bottom. A piece dropped in a column falls to the lowest empty row.

export const ROWS = 6;
export const COLS = 7;
export const RED = 1;
export const YELLOW = 2;

export function createGame() {
  return {
    cells: new Uint8Array(ROWS * COLS),
    heights: new Uint8Array(COLS),
    side: RED,
    over: false,
    winner: 0,
    log: [],
  };
}

export function index(row, col) {
  return row * COLS + col;
}

export function sideName(side) {
  if (side === RED) return "red";
  if (side === YELLOW) return "yellow";
  return "draw";
}

export function other(side) {
  return side === RED ? YELLOW : RED;
}

export function legalColumns(game) {
  const columns = [];
  for (let col = 0; col < COLS; col += 1) {
    if (game.heights[col] < ROWS) columns.push(col);
  }
  return columns;
}

function inRange(row, col) {
  return row >= 0 && row < ROWS && col >= 0 && col < COLS;
}

function runLength(cells, row, col, dr, dc, player) {
  let count = 0;
  let r = row + dr;
  let c = col + dc;
  while (inRange(r, c) && cells[index(r, c)] === player) {
    count += 1;
    r += dr;
    c += dc;
  }
  return count;
}

export function isWin(cells, row, col, player) {
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (const [dr, dc] of directions) {
    const total = 1 + runLength(cells, row, col, dr, dc, player) + runLength(cells, row, col, -dr, -dc, player);
    if (total >= 4) return true;
  }
  return false;
}

export function drop(game, col) {
  if (game.over) throw new Error("game is over");
  const row = game.heights[col];
  if (row === undefined || row >= ROWS) throw new Error("column is full");
  const player = game.side;
  game.cells[index(row, col)] = player;
  game.heights[col] = row + 1;
  game.log.push({ side: sideName(player), col: col + 1 });
  if (isWin(game.cells, row, col, player)) {
    game.over = true;
    game.winner = player;
  } else if (legalColumns(game).length === 0) {
    game.over = true;
    game.winner = 0;
  } else {
    game.side = other(player);
  }
  return game;
}

export function cloneGame(game) {
  return {
    cells: game.cells.slice(),
    heights: game.heights.slice(),
    side: game.side,
    over: game.over,
    winner: game.winner,
    log: game.log.map((item) => ({ ...item })),
  };
}

export function placeForSearch(game, col) {
  const row = game.heights[col];
  const player = game.side;
  game.cells[index(row, col)] = player;
  game.heights[col] = row + 1;
  const won = isWin(game.cells, row, col, player);
  const full = !won && game.heights.every((height) => height === ROWS);
  game.side = other(player);
  return { row, won, full, player };
}

export function undoPlace(game, col, row) {
  game.side = other(game.side);
  game.cells[index(row, col)] = 0;
  game.heights[col] = row;
}

export function winnerOf(game) {
  return sideName(game.winner);
}

export function winningCells(cells) {
  const marked = new Set();
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const player = cells[index(row, col)];
      if (!player) continue;
      for (const [dr, dc] of directions) {
        const line = [];
        for (let step = 0; step < 4; step += 1) {
          const r = row + dr * step;
          const c = col + dc * step;
          if (!inRange(r, c) || cells[index(r, c)] !== player) break;
          line.push(index(r, c));
        }
        if (line.length === 4) line.forEach((cell) => marked.add(cell));
      }
    }
  }
  return marked;
}
