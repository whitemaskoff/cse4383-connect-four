import { HEURISTICS, heuristicById } from "../src/heuristics.mjs";
import { chooseMove, mulberry32 } from "../src/search.mjs";
import {
  COLS, ROWS, cloneGame, createGame, drop, index, legalColumns, sideName, winningCells,
} from "../src/connect4.mjs";

const boardEl = document.querySelector("#board");
const ghostEl = document.querySelector("#ghost");
const statusEl = document.querySelector("#status");
const labEl = document.querySelector("#lab");
const batchEl = document.querySelector("#batch");
const depthInput = document.querySelector("#depth");
const depthOut = document.querySelector("#depth-out");
const redSelect = document.querySelector("#red-h");
const yellowSelect = document.querySelector("#yellow-h");
const colorSelect = document.querySelector("#human-color");
const blurbEl = document.querySelector("#blurb");

let game = createGame();
let history = [];
let mode = "human";
let busy = false;
let autoTimer = null;
let hoverCol = -1;
let previous = new Uint8Array(ROWS * COLS);
let rng = mulberry32(4383);
let resultDismissed = false;

for (const item of HEURISTICS) {
  for (const select of [redSelect, yellowSelect]) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.name;
    select.append(option);
  }
}
redSelect.value = "windows";
yellowSelect.value = "windows";

for (let row = ROWS - 1; row >= 0; row -= 1) {
  for (let col = 0; col < COLS; col += 1) {
    const slot = document.createElement("button");
    slot.type = "button";
    slot.className = "slot";
    slot.dataset.row = String(row);
    slot.dataset.col = String(col);
    slot.setAttribute("aria-label", "Column " + (col + 1));
    slot.addEventListener("click", () => onColumn(col));
    boardEl.append(slot);
  }
}

boardEl.addEventListener("mousemove", (event) => {
  const slot = event.target.closest("[data-col]");
  const next = slot ? Number(slot.dataset.col) : -1;
  if (next !== hoverCol) {
    hoverCol = next;
    placeGhost();
  }
});
boardEl.addEventListener("mouseleave", () => {
  hoverCol = -1;
  ghostEl.hidden = true;
});

document.querySelector("#mode-human").addEventListener("click", () => setMode("human"));
document.querySelector("#mode-watch").addEventListener("click", () => setMode("watch"));
document.querySelector("#mode-two").addEventListener("click", () => setMode("two"));
document.querySelector("#new-game").addEventListener("click", () => reset());
document.querySelector("#undo").addEventListener("click", () => undo());
document.querySelector("#step").addEventListener("click", () => stepOnce());
document.querySelector("#auto").addEventListener("click", () => toggleAuto());
document.querySelector("#lab-toggle").addEventListener("click", () => { labEl.hidden = false; });
document.querySelector("#lab-close").addEventListener("click", () => { labEl.hidden = true; });
document.querySelector("#result-close").addEventListener("click", () => {
  resultDismissed = true;
  document.querySelector("#result").hidden = true;
});
document.querySelector("#result-new").addEventListener("click", () => reset());
labEl.addEventListener("click", (event) => { if (event.target === labEl) labEl.hidden = true; });
depthInput.addEventListener("input", () => { depthOut.textContent = depthInput.value; describe(); });
for (const select of [redSelect, yellowSelect, colorSelect]) select.addEventListener("change", describe);

function setMode(next) {
  stopAuto();
  mode = next;
  document.querySelector("#mode-human").setAttribute("aria-pressed", String(next === "human"));
  document.querySelector("#mode-watch").setAttribute("aria-pressed", String(next === "watch"));
  document.querySelector("#mode-two").setAttribute("aria-pressed", String(next === "two"));
  reset();
}

function reset() {
  stopAuto();
  game = createGame();
  history = [];
  resultDismissed = false;
  previous = new Uint8Array(ROWS * COLS);
  rng = mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  render(false);
  maybeComputerOpens();
}

function undo() {
  stopAuto();
  if (!history.length || busy) return;
  game = history.pop();
  previous = game.cells.slice();
  render(false);
}

function humanTurn() {
  if (mode === "two") return true;
  if (mode === "watch") return false;
  return game.side === Number(colorSelect.value);
}

function onColumn(col) {
  if (busy || game.over || !humanTurn()) return;
  if (!legalColumns(game).includes(col)) return;
  history.push(cloneGame(game));
  drop(game, col);
  thunk();
  render(true);
  if (!game.over && mode === "human") void computerMove();
}

async function computerMove() {
  if (game.over || humanTurn()) return;
  busy = true;
  render(false);
  await wait(40);
  const heuristic = heuristicById(game.side === 1 ? redSelect.value : yellowSelect.value);
  const choice = chooseMove(game, Number(depthInput.value), heuristic.fn, rng);
  history.push(cloneGame(game));
  drop(game, choice.col);
  thunk();
  busy = false;
  render(true);
  if (!game.over && mode === "watch" && autoTimer) scheduleAuto();
  else if (!game.over && mode === "human" && !humanTurn()) void computerMove();
}

function stepOnce() {
  if (busy || game.over || mode === "two" || (mode === "human" && humanTurn())) return;
  void computerMove();
}

function toggleAuto() {
  if (autoTimer) {
    stopAuto();
    render(false);
    return;
  }
  if (mode !== "watch") setMode("watch");
  scheduleAuto();
}

function scheduleAuto() {
  stopAuto();
  autoTimer = setTimeout(() => {
    autoTimer = null;
    if (!game.over) void computerMove();
  }, 360);
  document.querySelector("#auto").textContent = "Stop";
}

function stopAuto() {
  if (autoTimer) clearTimeout(autoTimer);
  autoTimer = null;
  document.querySelector("#auto").textContent = "Autoplay";
}

function maybeComputerOpens() {
  if (mode === "human" && !humanTurn() && !game.over) void computerMove();
}

function render(animate) {
  const wins = winningCells(game.cells);
  const last = game.log[game.log.length - 1];
  const lastCol = last ? last.col - 1 : -1;
  const lastRow = lastCol >= 0 ? game.heights[lastCol] - 1 : -1;
  for (const slot of boardEl.children) {
    const row = Number(slot.dataset.row);
    const col = Number(slot.dataset.col);
    const disc = game.cells[index(row, col)];
    const was = previous[index(row, col)];
    slot.replaceChildren();
    if (!disc) continue;
    const piece = document.createElement("span");
    const color = disc === 1 ? "coral" : "teal";
    const fresh = animate && was === 0;
    piece.className = "disc " + color
      + (fresh ? " fall" : "")
      + (row === lastRow && col === lastCol ? " last" : "")
      + (wins.has(index(row, col)) ? " win" : "");
    if (fresh) piece.style.setProperty("--rows", String(ROWS - 1 - row));
    slot.append(piece);
  }
  previous = game.cells.slice();
  const coralTurn = !game.over && game.side === 1;
  document.querySelector("#player-red").classList.toggle("active", coralTurn || (game.over && game.winner === 1));
  document.querySelector("#player-yellow").classList.toggle("active", (!game.over && game.side === 2) || (game.over && game.winner === 2));
  namePlayers();
  statusEl.textContent = statusText();
  showResult();
  document.querySelector("#undo").disabled = history.length === 0 || busy;
  describe();
  placeGhost();
}

function namePlayers() {
  const coral = document.querySelector("#name-red");
  const teal = document.querySelector("#name-yellow");
  if (mode === "two") {
    coral.textContent = "Player 1";
    teal.textContent = "Player 2";
  } else if (mode === "watch") {
    coral.textContent = "Coral";
    teal.textContent = "Teal";
  } else if (Number(colorSelect.value) === 1) {
    coral.textContent = "You";
    teal.textContent = "Computer";
  } else {
    coral.textContent = "Computer";
    teal.textContent = "You";
  }
}

function showResult() {
  const panel = document.querySelector("#result");
  if (!game.over || resultDismissed) {
    panel.hidden = true;
    return;
  }
  const moves = game.log.length;
  const title = document.querySelector("#result-title");
  const detail = document.querySelector("#result-detail");
  if (game.winner === 0) {
    title.textContent = "Draw";
    detail.textContent = moves + " moves. Score even. Neither color connected four.";
  } else {
    title.textContent = statusText();
    const humanIsCoral = Number(colorSelect.value) === 1;
    const youWon = (game.winner === 1 && humanIsCoral) || (game.winner === 2 && !humanIsCoral);
    const opponent = heuristicById(humanIsCoral ? yellowSelect.value : redSelect.value).name;
    detail.textContent = mode === "human"
      ? (youWon ? "Your score 1-0" : "Your score 0-1") + " against " + opponent + ". " + moves + " moves."
      : "Score 1-0. " + moves + " moves.";
  }
  panel.hidden = false;
}

function statusText() {
  if (busy) return "Thinking";
  if (game.over) {
    if (game.winner === 0) return "Draw";
    const coral = game.winner === 1;
    if (mode === "human") {
      const youWon = (coral && Number(colorSelect.value) === 1) || (!coral && Number(colorSelect.value) === 2);
      return youWon ? "You win" : "Computer wins";
    }
    return (coral ? "Coral" : "Teal") + " wins";
  }
  if (humanTurn()) return mode === "two" ? (game.side === 1 ? "Player 1" : "Player 2") : "Your turn";
  return "Computer";
}

function describe() {
  const shown = heuristicById(mode === "human" && Number(colorSelect.value) === 1 ? yellowSelect.value : redSelect.value);
  blurbEl.textContent = shown.name + ". " + shown.summary;
}

function placeGhost() {
  if (hoverCol < 0 || busy || game.over || !humanTurn() || game.heights[hoverCol] >= ROWS) {
    ghostEl.hidden = true;
    return;
  }
  const row = game.heights[hoverCol];
  const slot = slotAt(row, hoverCol);
  const board = boardEl.getBoundingClientRect();
  const hole = slot.getBoundingClientRect();
  ghostEl.hidden = false;
  ghostEl.className = "ghost " + (game.side === 1 ? "coral" : "teal");
  ghostEl.style.left = (hole.left - board.left + hole.width * 0.07) + "px";
  ghostEl.style.top = (hole.top - board.top + hole.height * 0.07) + "px";
  ghostEl.style.width = (hole.width * 0.86) + "px";
  ghostEl.style.height = (hole.height * 0.86) + "px";
}

function slotAt(row, col) {
  return boardEl.querySelector('[data-row="' + row + '"][data-col="' + col + '"]');
}

function thunk() {
  try {
    const context = new AudioContext();
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.value = 180;
    gain.gain.setValueAtTime(0.05, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + 0.12);
  } catch { /* sound is optional */ }
}

async function loadBatch() {
  try {
    const response = await fetch("../experiments/results.json?ts=" + Date.now());
    if (!response.ok) throw new Error("missing");
    const data = await response.json();
    if (data.game !== "Connect Four") throw new Error("old");
    const table = document.createElement("table");
    const head = document.createElement("tr");
    for (const label of ["Heuristic", "Games", "Win:loss", "Draws", "Win rate"]) {
      const th = document.createElement("th");
      th.textContent = label;
      head.append(th);
    }
    table.append(head);
    const best = data.summary[0];
    document.querySelector("#best-line").textContent = "Best heuristic: " + best.name
      + ". Win-loss ratio " + best.wins + ":" + best.losses
      + " in " + best.games + " games (" + (best.winRate * 100).toFixed(1) + "%).";
    data.summary.forEach((row, n) => {
      const tr = document.createElement("tr");
      if (n === 0) tr.className = "best";
      for (const value of [row.name, row.games, row.wins + ":" + row.losses, row.draws, (row.winRate * 100).toFixed(1) + "%"]) {
        const td = document.createElement("td");
        td.textContent = String(value);
        tr.append(td);
      }
      table.append(tr);
    });
    batchEl.replaceChildren(table);
  } catch {
    batchEl.textContent = "The batch file is not loaded.";
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadHumanScores() {
  const target = document.querySelector("#human-scores");
  try {
    const response = await fetch("../experiments/human-games.json?ts=" + Date.now());
    if (!response.ok) throw new Error("missing");
    const games = await response.json();
    const table = document.createElement("table");
    const head = document.createElement("tr");
    for (const label of ["Heuristic", "Moves", "Winner", "Score"]) {
      const th = document.createElement("th");
      th.textContent = label;
      head.append(th);
    }
    table.append(head);
    for (const game of games) {
      const tr = document.createElement("tr");
      const score = game.winner === "red" ? "1-0" : game.winner === "yellow" ? "0-1" : "draw";
      const winner = game.winner === "red" ? "You" : game.winner === "yellow" ? "Computer" : "Draw";
      for (const value of [game.opponent, String(game.moves), winner, score]) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      table.append(tr);
    }
    target.replaceChildren(table);
  } catch {
    target.textContent = "The human scores are not loaded.";
  }
}

render(false);
loadBatch();
loadHumanScores();
