import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyMove,
  createGame,
  legalMoves,
  legalOf,
  parseSq,
  perft,
  playMove,
  popcount,
  scoreOf,
  sqName,
} from "../src/othello.mjs";
import { material, mobility, positional, stability } from "../src/heuristics.mjs";
import { chooseMove, mulberry32 } from "../src/search.mjs";
import { randomGame } from "../src/match.mjs";

test("the start position has the four symmetric opening moves", () => {
  const game = createGame();
  const names = indicesOf(legalOf(game)).map(sqName).sort();
  assert.deepEqual(names, ["c4", "d3", "e6", "f5"]);
  const score = scoreOf(game);
  assert.equal(score.black, 2);
  assert.equal(score.white, 2);
});

test("c4 flips d4 and nothing else", () => {
  const game = createGame();
  const [black, white] = applyMove(game.black, game.white, parseSq("c4"));
  assert.equal(popcount(black), 4);
  assert.equal(popcount(white), 1);
  assert.equal((black & white), 0n);
  playMove(game, parseSq("c4"));
  assert.equal(game.log[0].move, "c4");
  assert.equal(game.side, 1);
});

test("perft matches the published Othello counts through depth 8", () => {
  const game = createGame();
  const expected = [1, 4, 12, 56, 244, 1396, 8200, 55092, 390216];
  for (let depth = 0; depth < expected.length; depth += 1) {
    assert.equal(perft(game.black, game.white, 0, depth), expected[depth], "depth " + depth);
  }
});

test("a random game never overlaps discs and always ends", () => {
  const rng = mulberry32(4383);
  for (let n = 0; n < 30; n += 1) {
    const game = randomGame(rng);
    assert.equal(game.over, true);
    assert.equal(game.black & game.white, 0n);
    const score = scoreOf(game);
    assert.equal(score.black + score.white + score.empty, 64);
    assert.ok(score.black + score.white >= 4);
  }
});

test("depth-1 search takes a corner when it is legal", () => {
  const built = buildCornerChance();
  const choice = chooseMove(built.black, built.white, 0, 1, material, mulberry32(1));
  assert.equal(sqName(choice.move), "a1");
});

test("the four evaluators return finite numbers on the start position", () => {
  const game = createGame();
  for (const fn of [material, positional, mobility, stability]) {
    const value = fn(game.black, game.white);
    assert.equal(Number.isFinite(value), true);
  }
});

function indicesOf(bits) {
  const out = [];
  let x = bits;
  while (x) {
    const lowest = x & -x;
    out.push(lowest.toString(2).length - 1);
    x ^= lowest;
  }
  return out;
}

function buildCornerChance() {
  // Black to move. a1 is the only legal move: it brackets the white disc on b1.
  const black = 1n << 2n;
  const white = 1n << 1n;
  return { black, white };
}
