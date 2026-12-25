import { HEURISTICS, heuristicById } from "../src/heuristics.mjs";
import { chooseMove, mulberry32 } from "../src/search.mjs";
import {
  bit,
  boardCells,
  createGame,
  legalOf,
  playMove,
  scoreOf,
  sideName,
  indices,
  sqName,
  winnerOf,
} from "../src/othello.mjs";

const boardEl = document.querySelector("#board");
const ranksEl = document.querySelector("#ranks");
const filesEl = document.querySelector("#files");
const statusEl = document.querySelector("#status");
const logEl = document.querySelector("#log");
const blurbEl = document.querySelector("#blurb");
const batchEl = document.querySelector("#batch");
const localEl = document.querySelector("#local-record");
const blackScore = document.querySelector("#black-score");
const whiteScore = document.querySelector("#white-score");
const depthInput = document.querySelector("#depth");
const depthOut = document.querySelector("#depth-out");

const blackSelect = document.querySelector("#black-h");
const whiteSelect = document.querySelector("#white-h");
const colorSelect = document.querySelector("#human-color");

let game = createGame();
let history = [];
let mode = "human";
let lastIndex = null;
let busy = false;
let autoTimer = null;
let rng = mulberry32(4383);
const played = [];

for (const item of HEURISTICS) {
  for (const select of [blackSelect, whiteSelect]) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.short + " · " + item.name;
    select.append(option);
  }
}
blackSelect.value = "stability";
whiteSelect.value = "mobility";

filesEl.textContent = "";
ranksEl.textContent = "";
for (const file of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
  const span = document.createElement("span");
  span.textContent = file;
  filesEl.append(span);
}
for (const rank of ["8", "7", "6", "5", "4", "3", "2", "1"]) {
  const span = document.createElement("span");
  span.textContent = rank;
  ranksEl.append(span);
}

for (let rank = 7; rank >= 0; rank -= 1) {
  for (let file = 0; file < 8; file += 1) {
    const index = rank * 8 + file;
    const button = document.createElement("button");
    button.className = "sq" + ((file + rank) % 2 === 0 ? " dark" : "");
    button.type = "button";
    button.dataset.index = String(index);
    button.setAttribute("aria-label", sqName(index));
    button.addEventListener("click", () => onSquare(index));
    boardEl.append(button);
  }
}

document.querySelector("#mode-human").addEventListener("click", () => setMode("human"));
document.querySelector("#mode-watch").addEventListener("click", () => setMode("watch"));
document.querySelector("#mode-two").addEventListener("click", () => setMode("two"));
document.querySelector("#new-game").addEventListener("click", () => reset());
document.querySelector("#undo").addEventListener("click", () => undo());
document.querySelector("#step").addEventListener("click", () => stepOnce());
document.querySelector("#auto").addEventListener("click", () => toggleAuto());
depthInput.addEventListener("input", () => {
  depthOut.textContent = depthInput.value;
});
for (const select of [blackSelect, whiteSelect, colorSelect]) {
  select.addEventListener("change", describe);
}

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
  lastIndex = null;
  rng = mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  render();
  maybeComputerOpens();
}

function undo() {
  stopAuto();
  if (!history.length || busy) return;
  const previous = history.pop();
  game = previous.game;
  lastIndex = previous.lastIndex;
  render();
}

function snapshot() {
  return {
    game: {
      black: game.black,
      white: game.white,
      side: game.side,
      over: game.over,
      log: game.log.map((item) => ({ ...item })),
    },
    lastIndex,
  };
}

function humanTurn() {
  if (mode === "two") return true;
  if (mode === "watch") return false;
  return game.side === Number(colorSelect.value);
}

function onSquare(index) {
  if (busy || game.over || !humanTurn()) return;
  const legal = legalOf(game);
  if ((legal & bit(index)) === 0n) return;
  history.push(snapshot());
  lastIndex = index;
  playMove(game, index);
  render();
  if (!game.over && mode === "human") void computerMove();
  if (game.over) remember();
}

async function computerMove() {
  if (game.over || humanTurn()) return;
  busy = true;
  render();
  await wait(30);
  const heuristic = heuristicById(game.side === 0 ? blackSelect.value : whiteSelect.value);
  const choice = chooseMove(
    game.black,
    game.white,
    game.side,
    Number(depthInput.value),
    heuristic.fn,
    rng,
    0,
    6,
  );
  history.push(snapshot());
  lastIndex = choice.move;
  playMove(game, choice.move);
  busy = false;
  render();
  if (game.over) remember();
  else if (mode === "watch" && autoTimer) scheduleAuto();
  else if (mode === "human" && !humanTurn()) void computerMove();
}

function stepOnce() {
  if (busy || game.over) return;
  if (mode === "two") return;
  if (mode === "human" && humanTurn()) return;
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
  }, 420);
  render();
}

function stopAuto() {
  if (autoTimer) clearTimeout(autoTimer);
  autoTimer = null;
}

function maybeComputerOpens() {
  if (mode === "human" && !humanTurn() && !game.over) void computerMove();
  if (mode === "watch") render();
}

function render() {
  const score = scoreOf(game);
  blackScore.textContent = String(score.black);
  whiteScore.textContent = String(score.white);
  const legal = game.over ? 0n : legalOf(game);
  const cells = boardCells(game);
  const squares = boardEl.children;
  for (let i = 0; i < 64; i += 1) {
    const square = squares[i];
    const color = cells[i];
    square.classList.toggle("last", i === lastIndex);
    const canPlay = humanTurn() && !busy && (legal & bit(i)) !== 0n;
    square.classList.toggle("legal", canPlay);
    square.replaceChildren();
    if (color) {
      const disc = document.createElement("span");
      disc.className = "disc " + color;
      square.append(disc);
    }
  }
  logEl.replaceChildren();
  let ply = 0;
  for (const item of game.log) {
    const li = document.createElement("li");
    if (item.move !== "pass") ply += 1;
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = (item.move === "pass" ? "" : ply + ". ") + item.side;
    const move = document.createElement("span");
    move.textContent = item.move;
    li.append(who, move);
    logEl.append(li);
  }
  logEl.scrollTop = logEl.scrollHeight;
  statusEl.innerHTML = statusText(score);
  describe();
  document.querySelector("#auto").textContent = autoTimer || busy && mode === "watch" ? "Stop" : "Autoplay";
  document.querySelector("#undo").disabled = history.length === 0 || busy;
}

function statusText(score) {
  if (busy) return "The computer is searching the game tree.";
  if (game.over) {
    const winner = winnerOf(game);
    if (winner === "draw") return "Draw. The board is closed at <em>" + score.black + "–" + score.white + "</em>.";
    const name = winner === "black" ? "Black" : "White";
    return name + " wins <em>" + score.black + "–" + score.white + "</em>.";
  }
  const who = sideName(game.side);
  const label = who === "black" ? "Black" : "White";
  const legalNames = indices(legalOf(game)).map(sqName).join(", ");
  if (humanTurn()) return label + " to move. Legal squares: " + legalNames + ".";
  return label + " to move. Legal squares: " + legalNames + ".";
}

function describe() {
  const shownId = mode === "human"
    ? (Number(colorSelect.value) === 0 ? whiteSelect.value : blackSelect.value)
    : blackSelect.value;
  const shown = heuristicById(shownId);
  blurbEl.textContent = shown.short + " " + shown.name + ". " + shown.summary + " Depth " + depthInput.value + " looks that many plies ahead. With six or fewer empty squares, the search finishes the game exactly.";
}

function remember() {
  if (mode === "watch") return;
  const score = scoreOf(game);
  played.push({
    mode,
    human: mode === "human" ? sideName(Number(colorSelect.value)) : "both",
    black: blackSelect.value,
    white: whiteSelect.value,
    depth: Number(depthInput.value),
    winner: winnerOf(game),
    blackDiscs: score.black,
    whiteDiscs: score.white,
    moves: game.log.map((item) => item.move).join(" "),
  });
  localEl.replaceChildren();
  const table = document.createElement("table");
  const head = document.createElement("tr");
  for (const label of ["#", "You", "Black agent", "White agent", "Result", "Score"]) {
    const th = document.createElement("th");
    th.textContent = label;
    head.append(th);
  }
  table.append(head);
  played.forEach((item, index) => {
    const tr = document.createElement("tr");
    for (const value of [
      String(index + 1),
      item.human,
      item.black,
      item.white,
      item.winner,
      item.blackDiscs + "–" + item.whiteDiscs,
    ]) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    }
    table.append(tr);
  });
  const pre = document.createElement("pre");
  pre.textContent = JSON.stringify(played, null, 2);
  localEl.append(table, pre);
}

async function loadBatch() {
  try {
    const response = await fetch("/experiments/results.json");
    if (!response.ok) throw new Error("missing");
    const data = await response.json();
    const table = document.createElement("table");
    const head = document.createElement("tr");
    for (const label of ["Heuristic", "Games", "Wins", "Losses", "Draws", "Win rate", "Avg margin"]) {
      const th = document.createElement("th");
      th.textContent = label;
      head.append(th);
    }
    table.append(head);
    data.summary.forEach((row, index) => {
      const tr = document.createElement("tr");
      if (index === 0) tr.className = "best";
      for (const value of [
        row.name,
        String(row.games),
        String(row.wins),
        String(row.losses),
        String(row.draws),
        (row.winRate * 100).toFixed(1) + "%",
        (row.avgMargin > 0 ? "+" : "") + row.avgMargin,
      ]) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      table.append(tr);
    });
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent = data.complete
      ? "Complete. Depth " + data.depth + ", exact endgame from " + data.endgameEmpty + " empty squares, " + data.gamesPerPair + " games per pairing."
      : "In progress. " + data.finishedPairs + " of " + data.pairCount + " pairings are saved.";
    batchEl.replaceChildren(note, table);
  } catch {
    batchEl.textContent = "The batch file is not available yet.";
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

render();
loadBatch();
