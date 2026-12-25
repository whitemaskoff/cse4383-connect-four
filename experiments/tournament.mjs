import { writeFileSync } from "node:fs";
import { HEURISTICS } from "../src/heuristics.mjs";
import { mulberry32 } from "../src/search.mjs";
import { playMatch } from "../src/match.mjs";

const DEPTH = 4;
const ENDGAME_EMPTY = 6;
const GAMES_PER_PAIR = 100;
const SEED = 4383;

const pairs = [];
for (let i = 0; i < HEURISTICS.length; i += 1) {
  for (let j = i + 1; j < HEURISTICS.length; j += 1) pairs.push([HEURISTICS[i], HEURISTICS[j]]);
}

const summary = Object.fromEntries(HEURISTICS.map((item) => [item.id, {
  id: item.id,
  name: item.name,
  games: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  discsFor: 0,
  discsAgainst: 0,
}]));

const pairResults = [];
const games = [];
const started = Date.now();

for (const [a, b] of pairs) {
  const row = {
    a: a.id,
    b: b.id,
    games: 0,
    aWins: 0,
    bWins: 0,
    draws: 0,
    aDiscs: 0,
    bDiscs: 0,
  };
  for (let n = 0; n < GAMES_PER_PAIR; n += 1) {
    const aIsBlack = n % 2 === 0;
    const black = aIsBlack ? a : b;
    const white = aIsBlack ? b : a;
    const rng = mulberry32(SEED + games.length * 17 + 1);
    const result = playMatch(black.fn, white.fn, DEPTH, rng, ENDGAME_EMPTY);
    const blackDiscs = result.score.black;
    const whiteDiscs = result.score.white;
    const aDiscs = aIsBlack ? blackDiscs : whiteDiscs;
    const bDiscs = aIsBlack ? whiteDiscs : blackDiscs;
    let outcome = "draw";
    if (result.winner === "black") outcome = aIsBlack ? "a" : "b";
    if (result.winner === "white") outcome = aIsBlack ? "b" : "a";
    if (outcome === "a") row.aWins += 1;
    else if (outcome === "b") row.bWins += 1;
    else row.draws += 1;
    row.games += 1;
    row.aDiscs += aDiscs;
    row.bDiscs += bDiscs;
    addSummary(a.id, outcome === "a", outcome === "b", outcome === "draw", aDiscs, bDiscs);
    addSummary(b.id, outcome === "b", outcome === "a", outcome === "draw", bDiscs, aDiscs);
    games.push({
      n: games.length + 1,
      black: black.id,
      white: white.id,
      winner: result.winner,
      blackDiscs,
      whiteDiscs,
      moves: result.moves.join(" "),
    });
    if ((n + 1) % 25 === 0) {
      console.log(`${a.id} vs ${b.id}: ${n + 1}/${GAMES_PER_PAIR}  ${elapsed()}`);
    }
  }
  pairResults.push(row);
  writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(snapshot(), null, 2));
  console.log(`PAIR DONE ${a.id} vs ${b.id}: ${row.aWins}-${row.draws}-${row.bWins}`);
}

writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(snapshot(), null, 2));
console.log("TOURNAMENT DONE");

function addSummary(id, win, loss, draw, discsFor, discsAgainst) {
  const row = summary[id];
  row.games += 1;
  row.wins += win ? 1 : 0;
  row.losses += loss ? 1 : 0;
  row.draws += draw ? 1 : 0;
  row.discsFor += discsFor;
  row.discsAgainst += discsAgainst;
}

function elapsed() {
  const seconds = Math.round((Date.now() - started) / 1000);
  return seconds + "s";
}

function snapshot() {
  const rows = HEURISTICS.map((item) => {
    const row = summary[item.id];
    return {
      ...row,
      winRate: row.games ? Number((row.wins / row.games).toFixed(4)) : 0,
      drawRate: row.games ? Number((row.draws / row.games).toFixed(4)) : 0,
      avgDiscsFor: row.games ? Number((row.discsFor / row.games).toFixed(2)) : 0,
      avgDiscsAgainst: row.games ? Number((row.discsAgainst / row.games).toFixed(2)) : 0,
      avgMargin: row.games ? Number(((row.discsFor - row.discsAgainst) / row.games).toFixed(2)) : 0,
    };
  }).sort((a, b) => b.wins - a.wins || b.avgMargin - a.avgMargin);
  return {
    game: "Othello",
    depth: DEPTH,
    endgameEmpty: ENDGAME_EMPTY,
    gamesPerPair: GAMES_PER_PAIR,
    seed: SEED,
    tieBreak: "uniform among moves with the same evaluation",
    colors: "alternating, 50 games each color",
    finishedPairs: pairResults.length,
    pairCount: pairs.length,
    complete: pairResults.length === pairs.length,
    elapsedSeconds: Math.round((Date.now() - started) / 1000),
    pairs: pairResults,
    summary: rows,
    games,
  };
}
