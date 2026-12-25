import { HEURISTICS, heuristicById } from "../src/heuristics.mjs";
import { chooseMove, mulberry32 } from "../src/search.mjs";
import { COLS, ROWS, cloneGame, createGame, drop, index, legalColumns, sideName } from "../src/connect4.mjs";

const boardEl = document.querySelector("#board");
const columnsEl = document.querySelector("#columns");
const statusEl = document.querySelector("#status");
const logEl = document.querySelector("#log");
const blurbEl = document.querySelector("#blurb");
const batchEl = document.querySelector("#batch");
const localEl = document.querySelector("#local-record");
const redCount = document.querySelector("#red-count");
const yellowCount = document.querySelector("#yellow-count");
const depthInput = document.querySelector("#depth");
const depthOut = document.querySelector("#depth-out");
const redSelect = document.querySelector("#red-h");
const yellowSelect = document.querySelector("#yellow-h");
const colorSelect = document.querySelector("#human-color");

let game = createGame();
let history = [];
let mode = "human";
let busy = false;
let autoTimer = null;
let rng = mulberry32(4383);
const played = [];

for (const item of HEURISTICS) {
  for (const select of [redSelect, yellowSelect]) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.short + " · " + item.name;
    select.append(option);
  }
}
redSelect.value = "windows";
yellowSelect.value = "threats";

for (let col = 0; col < COLS; col += 1) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = String(col + 1);
  button.addEventListener("click", () => onColumn(col));
  columnsEl.append(button);
}
for (let row = ROWS - 1; row >= 0; row -= 1) {
  for (let col = 0; col < COLS; col += 1) {
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.dataset.row = String(row);
    slot.dataset.col = String(col);
    boardEl.append(slot);
  }
}

document.querySelector("#mode-human").addEventListener("click", () => setMode("human"));
document.querySelector("#mode-watch").addEventListener("click", () => setMode("watch"));
document.querySelector("#mode-two").addEventListener("click", () => setMode("two"));
document.querySelector("#new-game").addEventListener("click", () => reset());
document.querySelector("#undo").addEventListener("click", () => undo());
document.querySelector("#step").addEventListener("click", () => stepOnce());
document.querySelector("#auto").addEventListener("click", () => toggleAuto());
depthInput.addEventListener("input", () => { depthOut.textContent = depthInput.value; });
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
  rng = mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  render();
  maybeComputerOpens();
}

function undo() {
  stopAuto();
  if (!history.length || busy) return;
  game = history.pop();
  render();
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
  render();
  if (game.over) remember();
  else if (mode === "human") void computerMove();
}

async function computerMove() {
  if (game.over || humanTurn()) return;
  busy = true;
  render();
  await wait(20);
  const heuristic = heuristicById(game.side === 1 ? redSelect.value : yellowSelect.value);
  const choice = chooseMove(game, Number(depthInput.value), heuristic.fn, rng);
  history.push(cloneGame(game));
  drop(game, choice.col);
  busy = false;
  render();
  if (game.over) remember();
  else if (mode === "watch" && autoTimer) scheduleAuto();
  else if (mode === "human" && !humanTurn()) void computerMove();
}

function stepOnce() {
  if (busy || game.over || mode === "two" || (mode === "human" && humanTurn())) return;
  void computerMove();
}

function toggleAuto() {
  if (autoTimer) {
    stopAuto();
    render();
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
  }, 280);
  render();
}

function stopAuto() {
  if (autoTimer) clearTimeout(autoTimer);
  autoTimer = null;
}

function maybeComputerOpens() {
  if (mode === "human" && !humanTurn() && !game.over) void computerMove();
}

function render() {
  let red = 0;
  let yellow = 0;
  for (const disc of game.cells) {
    if (disc === 1) red += 1;
    if (disc === 2) yellow += 1;
  }
  redCount.textContent = String(red);
  yellowCount.textContent = String(yellow);
  const open = new Set(legalColumns(game));
  for (let col = 0; col < COLS; col += 1) {
    const button = columnsEl.children[col];
    button.disabled = busy || game.over || !humanTurn() || !open.has(col);
  }
  const slots = boardEl.children;
  for (let i = 0; i < slots.length; i += 1) {
    const row = Number(slots[i].dataset.row);
    const col = Number(slots[i].dataset.col);
    const disc = game.cells[index(row, col)];
    slots[i].replaceChildren();
    if (disc) {
      const piece = document.createElement("span");
      piece.className = "disc " + (disc === 1 ? "red" : "yellow");
      slots[i].append(piece);
    }
  }
  logEl.replaceChildren();
  game.log.forEach((item, n) => {
    const li = document.createElement("li");
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = (n + 1) + ". " + item.side;
    const move = document.createElement("span");
    move.textContent = "column " + item.col;
    li.append(who, move);
    logEl.append(li);
  });
  logEl.scrollTop = logEl.scrollHeight;
  statusEl.innerHTML = statusText(open);
  describe();
  document.querySelector("#auto").textContent = autoTimer ? "Stop" : "Autoplay";
  document.querySelector("#undo").disabled = history.length === 0 || busy;
}

function statusText(open) {
  if (busy) return "The computer is searching the game tree.";
  if (game.over) {
    if (game.winner === 0) return "Draw. The board is full.";
    return "<em>" + (game.winner === 1 ? "Red" : "Yellow") + "</em> connects four.";
  }
  const who = sideName(game.side);
  const label = who === "red" ? "Red" : "Yellow";
  const columns = [...open].map((col) => col + 1).join(", ");
  return label + " to move. Open columns: " + columns + ".";
}

function describe() {
  const shownId = mode === "human"
    ? (Number(colorSelect.value) === 1 ? yellowSelect.value : redSelect.value)
    : redSelect.value;
  const shown = heuristicById(shownId);
  blurbEl.textContent = shown.short + " " + shown.name + ". " + shown.summary + " Depth " + depthInput.value + " looks that many plies ahead, and a shorter win is preferred to a later one.";
}

function remember() {
  if (mode === "watch") return;
  played.push({
    human: mode === "human" ? sideName(Number(colorSelect.value)) : "both",
    red: redSelect.value,
    yellow: yellowSelect.value,
    depth: Number(depthInput.value),
    winner: sideName(game.winner),
    moves: game.log.length,
  });
  const table = document.createElement("table");
  const head = document.createElement("tr");
  for (const label of ["#", "You", "Red", "Yellow", "Winner", "Plies"]) {
    const th = document.createElement("th");
    th.textContent = label;
    head.append(th);
  }
  table.append(head);
  played.forEach((item, n) => {
    const tr = document.createElement("tr");
    for (const value of [String(n + 1), item.human, item.red, item.yellow, item.winner, String(item.moves)]) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    }
    table.append(tr);
  });
  localEl.replaceChildren(table);
}

async function loadBatch() {
  try {
    const response = await fetch("/experiments/results.json?ts=" + Date.now());
    if (!response.ok) throw new Error("missing");
    const data = await response.json();
    if (data.game !== "Connect Four") throw new Error("old results");
    const table = document.createElement("table");
    const head = document.createElement("tr");
    for (const label of ["Heuristic", "Games", "Wins", "Losses", "Draws", "Win rate"]) {
      const th = document.createElement("th");
      th.textContent = label;
      head.append(th);
    }
    table.append(head);
    data.summary.forEach((row, n) => {
      const tr = document.createElement("tr");
      if (n === 0) tr.className = "best";
      for (const value of [row.name, String(row.games), String(row.wins), String(row.losses), String(row.draws), (row.winRate * 100).toFixed(1) + "%"]) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      table.append(tr);
    });
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent = data.complete
      ? "Complete. Depth " + data.depth + ", " + data.gamesPerPair + " games per pairing, colors swapped every game."
      : "In progress. " + data.finishedPairs + " of " + data.pairCount + " pairings are saved.";
    batchEl.replaceChildren(note, table);
  } catch {
    batchEl.textContent = "The Connect Four batch is not available yet.";
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

render();
loadBatch();
