import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame, drop, isWin, legalColumns } from "../src/connect4.mjs";
import { center, positional, threats, windowsOf } from "../src/heuristics.mjs";
import { chooseMove, mulberry32 } from "../src/search.mjs";

test("a piece falls to the bottom of an empty column", () => {
  const game = createGame();
  drop(game, 3);
  assert.equal(game.cells[3], 1);
  assert.equal(game.heights[3], 1);
  assert.equal(game.side, 2);
});

test("four across is a win", () => {
  const game = createGame();
  for (const col of [0, 0, 1, 1, 2, 2, 3]) drop(game, col);
  assert.equal(game.over, true);
  assert.equal(game.winner, 1);
});

test("four up is a win", () => {
  const game = createGame();
  for (let n = 0; n < 3; n += 1) {
    drop(game, 0);
    drop(game, 1);
  }
  drop(game, 0);
  assert.equal(game.over, true);
  assert.equal(game.winner, 1);
  assert.equal(isWin(game.cells, 3, 0, 1), true);
});

test("a rising diagonal is a win", () => {
  const game = createGame();
  const script = [0, 1, 1, 2, 3, 2, 2, 3, 3, 5, 3];
  for (const col of script) drop(game, col);
  assert.equal(game.winner, 1);
});

test("a full column is not legal", () => {
  const game = createGame();
  for (let n = 0; n < 3; n += 1) {
    drop(game, 0);
    drop(game, 0);
    drop(game, 2);
    drop(game, 2);
  }
  assert.equal(game.over, false);
  assert.equal(legalColumns(game).includes(0), false);
  assert.equal(legalColumns(game).includes(2), false);
  assert.throws(() => drop(game, 0));
});

test("depth 2 takes an immediate win", () => {
  const game = createGame();
  for (const col of [0, 0, 1, 1, 2, 2]) drop(game, col);
  const choice = chooseMove(game, 2, center, mulberry32(1));
  assert.equal(choice.col, 3);
});

test("depth 2 blocks an immediate loss", () => {
  const game = createGame();
  for (const col of [0, 6, 1, 6, 2]) drop(game, col);
  const choice = chooseMove(game, 2, center, mulberry32(1));
  assert.equal(choice.col, 3);
});

test("the four evaluators are finite on the opening", () => {
  const game = createGame();
  for (const fn of [center, windowsOf, threats, positional]) {
    assert.equal(Number.isFinite(fn(game.cells, 1, 2)), true);
  }
});
