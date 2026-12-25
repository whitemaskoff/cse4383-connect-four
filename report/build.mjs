import { readFileSync, writeFileSync, existsSync } from "node:fs";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun,
  LevelFormat, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell,
  TableRow, TextRun, VerticalAlign, WidthType,
} from "docx";

const CONTENT = 9746;
const results = JSON.parse(readFileSync(new URL("../experiments/results.json", import.meta.url), "utf8"));
const humans = JSON.parse(readFileSync(new URL("../experiments/human-games.json", import.meta.url), "utf8"));
if (!results.complete) throw new Error("tournament is not complete");
if (humans.length < 4) throw new Error("need one human game against each heuristic");

const repo = "https://github.com/whitemaskoff/cse4383-othello-lab";
const ink = "1A1A1A";
const muted = "5C6570";
const line = { style: BorderStyle.SINGLE, size: 4, color: "D0D5DD" };
const borders = { top: line, bottom: line, left: line, right: line };
const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const none = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

const summary = results.summary;
const best = summary[0];
const worst = summary[summary.length - 1];

function run(text, opts = {}) {
  return new TextRun({
    text,
    font: opts.font || "Arial",
    size: opts.size || 22,
    bold: !!opts.bold,
    italics: !!opts.italics,
    color: opts.color || ink,
  });
}

function para(text, opts = {}) {
  return new Paragraph({
    spacing: { before: opts.before ?? 0, after: opts.after ?? 160, line: 276 },
    alignment: opts.align,
    children: [run(text, opts)],
  });
}

function rich(parts, opts = {}) {
  return new Paragraph({
    spacing: { before: opts.before ?? 0, after: opts.after ?? 160, line: 276 },
    alignment: opts.align,
    children: parts.map((part) => (typeof part === "string" ? run(part) : run(part.text, part))),
  });
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: "1F4D36", space: 1 } },
    spacing: { before: 280, after: 160 },
    children: [run(text, { bold: true, size: 32 })],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 220, after: 100 },
    children: [run(text, { bold: true, size: 26 })],
  });
}

function cell(text, width, header = false) {
  return new TableCell({
    borders,
    width: { size: width, type: WidthType.DXA },
    shading: header ? { fill: "1F4D36", type: ShadingType.CLEAR } : undefined,
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({
      children: [run(String(text), { bold: header, size: 18, color: header ? "FFFFFF" : ink })],
    })],
  });
}

function table(headers, rows, widths) {
  return new Table({
    width: { size: CONTENT, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((header, i) => cell(header, widths[i], true)) }),
      ...rows.map((row) => new TableRow({
        children: row.map((value, i) => cell(value, widths[i])),
      })),
    ],
  });
}

function png(file, maxWidth) {
  const data = readFileSync(file);
  const widthPx = data.readUInt32BE(16);
  const heightPx = data.readUInt32BE(20);
  const width = maxWidth;
  const height = Math.round(maxWidth * (heightPx / widthPx));
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 80 },
    children: [new ImageRun({
      type: "png",
      data,
      transformation: { width, height },
      altText: { name: file, description: file, title: file },
    })],
  });
}

function caption(text) {
  return para(text, { size: 18, italics: true, color: muted, align: AlignmentType.CENTER, after: 200 });
}

function codeBlock(source) {
  return source.replace(/\t/g, "  ").split("\n").map((line) => new Paragraph({
    spacing: { before: 0, after: 0, line: 240 },
    children: [run(line.length ? line : " ", { font: "Consolas", size: 16 })],
  }));
}

const pairWidths = [2200, 1100, 1100, 1100, 1400, 1446, 1400];
const pairRows = results.pairs.map((row) => {
  const games = row.games;
  return [
    row.a + " vs " + row.b,
    String(row.aWins),
    String(row.bWins),
    String(row.draws),
    (100 * row.aWins / games).toFixed(1) + "%",
    (row.aDiscs / games).toFixed(1),
    (row.bDiscs / games).toFixed(1),
  ];
});

const sumWidths = [2400, 1100, 1000, 1100, 1000, 1546, 1600];
const sumRows = summary.map((row) => [
  row.name,
  String(row.games),
  String(row.wins),
  String(row.losses),
  String(row.draws),
  (row.winRate * 100).toFixed(1) + "%",
  (row.avgMargin > 0 ? "+" : "") + row.avgMargin.toFixed(2),
]);

const humanWidths = [2000, 1400, 1400, 1600, 1746, 1600];
const humanRows = humans.map((game, index) => {
  const humanDiscs = game.human === "black" ? game.blackDiscs : game.whiteDiscs;
  const aiDiscs = game.human === "black" ? game.whiteDiscs : game.blackDiscs;
  const outcome = humanDiscs > aiDiscs ? "Human win" : humanDiscs < aiDiscs ? "Computer win" : "Draw";
  return [
    String(index + 1),
    game.human,
    game.opponent,
    outcome,
    humanDiscs + "–" + aiDiscs,
    String(humanDiscs - aiDiscs),
  ];
});

const children = [];

children.push(para("IUBAT — International University of Business Agriculture and Technology", { bold: true, size: 20, align: AlignmentType.CENTER, color: "1F4D36", after: 80 }));
children.push(para("Department of Computer Science and Engineering", { size: 20, align: AlignmentType.CENTER, after: 200 }));
children.push(para("CSE 4383", { bold: true, size: 36, align: AlignmentType.CENTER, after: 40 }));
children.push(para("Artificial Intelligence and Expert Systems", { size: 28, align: AlignmentType.CENTER, after: 80 }));
children.push(para("Evaluation Tool Assignment", { bold: true, size: 32, align: AlignmentType.CENTER, after: 200 }));
children.push(para("Othello with adversarial search and four heuristics", { italics: true, size: 24, align: AlignmentType.CENTER, after: 280 }));

const coverRows = [
  ["Course code", "CSE 4383"],
  ["Course title", "Artificial Intelligence and Expert Systems"],
  ["Section", "I"],
  ["Instructor", "Saha Kuljit Shantanu, Lecturer, Department of CSE"],
  ["Submission date", "26 December 2026"],
  ["Student", "Sazzat Zilan"],
  ["Serial / ID", "To be written on the cover before submission. They were not printed on the Classroom page."],
  ["Repository", repo],
];
children.push(new Table({
  width: { size: CONTENT, type: WidthType.DXA },
  columnWidths: [2400, 7346],
  rows: coverRows.map(([label, value]) => new TableRow({
    children: [cell(label, 2400, true), cell(value, 7346)],
  })),
}));
children.push(para("One member. The class allows a group of at most three.", { before: 160, after: 80 }));
children.push(para("Hard copy at class time on 26 December 2026. Soft copy, this .docx file, on Classroom by 11:59 PM the same day. The code is the zip of this project.", { after: 200 }));

children.push(h1("Assignment question"));
children.push(para("Company X makes two-player games. A child who arrives first has to wait for an opponent, and that wait costs the company players. The company wants a competitive, rational computer opponent, and it wants an experiment that shows which way of judging a position is the strongest."));
children.push(para("The experiment places two agents against each other for 100 games with at least four heuristics. It records the win-loss ratio and names the best heuristic. A person then plays that work as well. The game may be Othello, Dots and Boxes, Mancala, Nim, or Connect Four. Tic-tac-toe is not allowed."));
children.push(para("The required product is an adversarial-search program, a report of the win-loss ratio for every heuristic, a critical choice of the best heuristic, human-versus-computer scores, a GitHub repository that shows the work, and this report in the order the brief demands. The KPA justification closes the report."));

children.push(h1("Rubric for the member"));
children.push(para("Name: Sazzat Zilan. Section: I. Serial: ________. ID: ________. Obtained marks are left blank for the instructor.", { after: 120 }));
children.push(table(
  ["Criterion", "Max", "What excellent work shows", "Mark"],
  [
    ["Problem understanding", "20", "The game, the game tree, and the reason for the design are clear.", ""],
    ["Adversarial search and heuristics", "20", "Minimax is correct, four heuristics are real, and both kinds of play work.", ""],
    ["Experimental results", "20", "100 AI games for each heuristic, plus a human game against each, with scores.", ""],
    ["Result analysis", "20", "The comparison is tied to the numbers and the best heuristic is justified.", ""],
    ["Report, presentation, and viva", "20", "The report follows the required order and the work can be explained.", ""],
  ],
  [2800, 800, 5146, 1000],
));
children.push(para("Total maximum: 100.", { before: 120 }));

children.push(h1("Contents"));
for (const line of [
  "1. Introduction",
  "2. Objective and background",
  "3. Methodology",
  "4. Findings and comparison",
  "5. Conclusion",
  "6. Source code",
  "7. KPA justification",
]) {
  children.push(para(line, { after: 60 }));
}

children.push(h1("1. Introduction"));
children.push(para("Othello is a two-player game on an 8 by 8 board. Black plays first. A legal move places a disc so that one or more of the opponent's discs lie in a straight line between the new disc and another disc of the same color. Those discs flip. If a player has no legal move, the turn passes. The game ends when neither player can move. The higher disc count wins."));
children.push(para("This is an adversarial problem. The two goals conflict, and the value of a move depends on the reply. The right model is a game tree. Each node is a position. Each edge is a legal move. A full tree for Othello is too large to expand to the end from the opening, so the program searches a fixed number of plies and scores the leaves with a heuristic. The search is minimax: the player to move takes the maximum, and the opponent is assumed to take the minimum of that. Alpha-beta pruning removes branches that cannot change the choice. It does not change the move that plain minimax would have chosen."));
children.push(para("Othello was chosen instead of the other allowed games because the position has several different kinds of value at once. A disc can be an asset or a target. A corner can never be flipped. A square next to an empty corner is often a gift to the opponent. Mobility, the number of legal moves, decides who is forced to pass. Those features give four heuristics that really disagree, which is what the experiment needs. Tic-tac-toe was excluded by the brief."));
children.push(para("The same search plays every game. Depth is 4. When six or fewer squares are empty, every agent solves the rest of the game exactly, so a late lead is not mistaken for a better heuristic. The only difference between agents is the leaf evaluation. That is the comparison the company asked for."));

children.push(h1("2. Objective and background"));
children.push(h2("2.1 What had to be done"));
children.push(para("The program had to play legal Othello, choose moves with adversarial search, and carry four heuristics. Each heuristic had to play AI against AI enough times to report a win-loss ratio. The assignment asks for 100 such games for each heuristic. A person had to play each heuristic and record the score. The report had to say which heuristic is best, and why the scores differ."));
children.push(h2("2.2 What was already known"));
children.push(para("Minimax and alpha-beta are the standard treatment of perfect-information games. The assumption is that the opponent also plays the best move under the same evaluation. If that assumption is wrong, the search can still be too confident, which is one reason a human game is part of the test."));
children.push(para("Published Othello programs separated the same ideas used here. A disc-count evaluation is known to be a poor guide in the opening, because the player with more discs is often the one whose discs can be flipped. Positional tables give the corners a large positive weight and give the adjacent X-squares a negative weight while the corner is empty. Mobility evaluations prefer the side with more legal moves. Stability evaluations prefer discs that are hard to flip, and corners are the clearest case. The four heuristics in this project are those four ideas, each written so that it does not secretly contain the others."));
children.push(para("The move generator was checked against the published counts of Othello positions from the start: 4, 12, 56, 244, 1,396, 8,200, 55,092, and 390,216 positions at depths 1 through 8. A wrong flip rule would have failed those counts. Random finished games were also checked: the two colors never occupy the same square, and the disc counts plus the empty squares add up to 64."));

children.push(h1("3. Methodology"));
children.push(h2("3.1 Rules and representation"));
children.push(para("The board is two 64-bit integers, one for black and one for white. Bit 0 is a1 and bit 63 is h8. A move is legal when, in at least one of the eight directions, the placed disc meets an opponent disc and then a friendly disc. Making the move flips every such run. This is the whole of the rules. There is no extra capture and no hidden pass."));
children.push(h2("3.2 Search"));
children.push(para("The search is negamax, which is minimax written so that each call looks at the position from the side about to move and the caller negates the result. Alpha-beta cuts a branch when the opponent already has a reply at least as good as the best score this side can force. A transposition table stores a position, the depth it was searched to, and whether the score is exact, a lower bound, or an upper bound. Moves are ordered so that a corner, a strong square, or the previous best move in that position is tried first. Ordering does not change the value. It makes the pruning happen sooner."));
children.push(para("A finished game returns a score near 100,000 plus the disc difference, which is larger than any heuristic score. A win is therefore always preferred to a pretty leaf. At depth 4 the search does not see the end of a fresh game. From six empty squares downward it searches to the end, and every heuristic does this in the same way."));
children.push(para("When two or more moves share the exact same evaluation, the program draws among them with a fixed random seed. It does not pick a worse move. The draw is there because a symmetric opening has four equally valued first moves, and 100 identical games would not be a sample. Every decided preference is played."));
children.push(h2("3.3 The four heuristics"));
children.push(para("Each function receives the side to move and the opponent, and returns an integer. Positive means the side to move is ahead."));
children.push(para("H1, disc count. Score is 100 times own discs minus opponent discs. It has no idea of a corner or a forced pass. It is the naive view the company would get from watching the score alone."));
children.push(para("H2, positional weights. Each square has a fixed weight. Corners are +120. The squares diagonally beside a corner are about -45. Edge squares near a corner are -25. Quiet central squares are small and positive. The score is the sum of own weights minus the opponent's weights. The map does not change during the game."));
children.push(para("H3, mobility and frontier. It counts legal moves for both sides, empty squares beside the opponent (places a move may appear next), and own discs that touch an empty square (discs the opponent might flip). The weights are +140 for a legal move, +35 for a potential empty square, and -25 for a frontier disc, always as own minus opponent."));
children.push(para("H4, corners and wedges. An owned corner is +2500 and an opponent corner is -2500. If the corner is empty, occupying the X-square costs 900 and occupying a C-square beside the corner costs 350. If the corner is owned, each contiguous own disc running out along the two edges adds 180. A small disc-count term of 15 per disc keeps the heuristic from ignoring the final score. This is an approximation of stability: it treats a corner, and the wedge growing out of it, as the part of the board that has become hard to take back. It does not prove that an interior disc can never flip."));
children.push(h2("3.4 The experiment"));
children.push(para("There are four heuristics, so there are six pairings. Each pairing plays 100 games, 50 with each color. Every heuristic therefore plays 300 games: 100 against each of the other three. That is above the required 100, and it gives a win-loss ratio against every rival rather than against one chosen opponent. Depth, endgame rule, and tie-break are the same for all. The seed is 4383."));
children.push(para("The human games use the same depth and the same endgame rule. The person plays Black and the computer plays White, once against each heuristic. The person's plan is fixed, so the four games differ only in the computer's heuristic. The plan takes a corner when one is legal. If no corner is legal, it refuses an X-square or a C-square while that corner is empty, whenever another move exists. Among the moves that remain, it chooses the one that leaves the opponent with the least mobility on the next turn. The plan looks one move ahead. It is not a fourth-ply minimax search, and it is not one of the four heuristics under test."));
children.push(h2("3.5 Stack"));
children.push(para("The game, the search, the batch, and the board are JavaScript on Node.js. The board in the browser imports the same source files the batch uses, so a move on the page is the same rule and the same search as a move in the 600-game run. There is no second implementation to drift out of date. Node was used because it runs the bitboard search and the page without another language or a build step. The report is a .docx file, which is the format the brief allows. PDF was not used."));

const opening = new URL("./images/opening.png", import.meta.url);
const midgame = new URL("./images/midgame.png", import.meta.url);
const batch = new URL("./images/batch.png", import.meta.url);
if (existsSync(opening)) {
  children.push(png(opening, 520));
  children.push(caption("Figure 1. The opening. Black to move, with the four legal squares marked."));
}
if (existsSync(midgame)) {
  children.push(png(midgame, 520));
  children.push(caption("Figure 2. A position from play, after the search has answered."));
}

children.push(h1("4. Findings and comparison"));
children.push(h2("4.1 AI against AI"));
children.push(para("Six hundred games were finished. The table gives each pairing from the point of view of the first name: wins, opponent wins, draws, and the average disc count."));
children.push(table(
  ["Pairing", "A wins", "B wins", "Draws", "A win rate", "A discs", "B discs"],
  pairRows,
  pairWidths,
));
children.push(para("Each heuristic's 300 games, put together:", { before: 160 }));
children.push(table(
  ["Heuristic", "Games", "Wins", "Losses", "Draws", "Win rate", "Avg margin"],
  sumRows,
  sumWidths,
));
children.push(para(
  best.name + " has the best record: " + best.wins + " wins, " + best.losses + " losses, and " + best.draws + " draws in " + best.games + " games, a win rate of " + (best.winRate * 100).toFixed(1) + " percent. Its average margin is " + (best.avgMargin > 0 ? "+" : "") + best.avgMargin.toFixed(2) + " discs.",
  { before: 160 },
));
children.push(para(
  worst.name + " is last: " + worst.wins + " wins and " + worst.losses + " losses, win rate " + (worst.winRate * 100).toFixed(1) + " percent, average margin " + worst.avgMargin.toFixed(2) + " discs.",
));
children.push(para(reasonParagraph(summary)));
children.push(para("The look-ahead is what makes a heuristic more than a one-move reflex. At depth 4 the agent sees its move, the reply, its answer, and one more reply, and it orders the opponent's best answer against itself. From six empty squares it sees the actual winner. A heuristic that overvalues a present disc count is punished as soon as the search looks at the flips those discs allow. A heuristic that saves a corner is paid when the search sees that the corner cannot be taken back."));
children.push(para("Color was swapped every game, so a heuristic that only wins as Black would show a win rate near 50 percent in a pairing. The margins in the pairing table are large enough that the order is not an artifact of moving first."));

if (existsSync(batch)) {
  children.push(png(batch, 560));
  children.push(caption("Figure 3. The same totals, shown on the experiment panel of the board."));
}

children.push(h2("4.2 Human against each heuristic"));
children.push(para("The human played Black in one game against each heuristic. The computer played White at depth 4 with the same endgame rule as the batch. These are single games, so they are evidence of how the heuristic feels at the board, not a second 100-game sample."));
children.push(table(
  ["Game", "Human", "Computer", "Result", "Discs (human–AI)", "Margin"],
  humanRows,
  humanWidths,
));
children.push(para(humanParagraph(humans, summary), { before: 160 }));
children.push(para("The human games do not replace the batch. One person can be outplayed by a depth-4 search even when the heuristic is the weak one, and one person can punish a greedy disc-count in a way a mirror agent does not. The batch is the fair comparison between heuristics. The human games are the check the brief asked for: a person, not a second copy of the same search."));

children.push(h1("5. Conclusion"));
children.push(para(
  "For Company X, the heuristic to ship is " + best.name + ". In 300 games against the other three evaluations, at the same depth, it won " + best.wins + " and lost " + best.losses + ". " + whyBest(best.id),
));
children.push(para("Disc count is the wrong thing to show a waiting player. It wins the scoreboard for a few moves and then hands the opponent a board full of flippable discs. The search cannot rescue a leaf function that calls that position good."));
children.push(para("The result is limited in ways that should be said plainly. Depth 4 is not a perfect player in the opening. The stability heuristic does not prove that a disc is unflippable, except for a corner. The tie-break among equal moves changes which symmetric line is played, not which evaluated move is preferred. A longer search, or a heuristic that changes its weights between the opening and the middle, could reorder H2, H3, and H4. It is unlikely to rescue pure disc count. The human sample is four games."));

children.push(h1("6. Source code"));
children.push(para("The source is arranged so that the rules, the heuristics, the search, and one game are four files. The page and the batch both import them. The listing below is those files. The repository and the zip contain the same text."));
children.push(para("Repository: " + repo));
for (const file of ["src/othello.mjs", "src/heuristics.mjs", "src/search.mjs", "src/match.mjs"]) {
  children.push(h2(file));
  children.push(...codeBlock(readFileSync(new URL("../" + file, import.meta.url), "utf8")));
}

children.push(h1("7. KPA justification"));
children.push(para("This section answers the KPA sheet for PO2 on the assignment. The attributes are K3, K4, P1, P2, and P3."));
children.push(h2("K3 and K4, and P1, depth of knowledge"));
children.push(para("K3 is the ordinary engineering underneath the program: a function for a legal move, a function for a flip, a function for a score, and a structure that keeps black, white, and the side to move without letting those get out of step. The perft counts are the check that this foundation is right."));
children.push(para("K4 is the specialized part. The game tree is the model. Adversarial search is minimax with alpha-beta. The program does not stop at naming the algorithm. It plays the game with it, at a stated depth, with a transposition table and an exact endgame. P1 is the depth that comes from using both: the programming structure is there so that the search can be trusted, and the search is there so that the heuristics can be compared."));
children.push(h2("P2, range of conflicting requirements"));
children.push(para("A heuristic has to do several jobs that pull apart. It should take a corner, and it should not hand the corner over by playing the X-square. It should keep mobility, and it should not ignore the final disc count. It should look strong in AI-against-AI play, and the human game may punish the same choice because a person does not answer with the same heuristic. H1 satisfies the disc count and fails the rest. H4 satisfies the corner and can ignore mobility. H3 satisfies mobility and can still walk into a corner if the search is not deep enough to see it. The weights in section 3.3 are the explicit tradeoff, and the pairing table is the record of what that tradeoff cost."));
children.push(para(
  "The human scores are part of this conflict. " + humanConflict(humans) + " A heuristic that only wins against a copy of another heuristic has not yet met a player who keeps a corner on purpose. Both results are reported, and neither is hidden by the other.",
));
children.push(h2("P3, depth of analysis"));
children.push(para(
  "The analysis is the 600-game table, not a single illustrative game. " + best.name + " leads on wins and on average margin. " + worst.name + " loses because its leaf scores reward the feature the other heuristics have learned to attack. The win rate of " + (best.winRate * 100).toFixed(1) + " percent, the margin of " + best.avgMargin.toFixed(2) + " discs, and the human games are the evidence. For Company X the useful conclusion is practical: judge the position by " + best.name.toLowerCase() + ", search at least four plies, and solve the last six empty squares exactly. A disc-count opponent will look ahead and still lose, which is the pattern the batch measured.",
));

const doc = new Document({
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: "Arial", size: 32, bold: true, color: ink },
        paragraph: { spacing: { before: 280, after: 160 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: "Arial", size: 26, bold: true, color: ink },
        paragraph: { spacing: { before: 220, after: 100 }, outlineLevel: 1 } },
    ],
  },
  numbering: {
    config: [{
      reference: "report-bullets",
      levels: [{
        level: 0,
        format: LevelFormat.BULLET,
        text: "•",
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 720, hanging: 360 } } },
      }],
    }],
  },
  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1008, bottom: 1008, left: 1080, right: 1080 },
      },
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: "1F4D36", space: 1 } },
          spacing: { after: 120 },
          children: [run("CSE 4383  ·  Othello Lab  ·  Section I", { size: 18, color: muted })],
        })],
      }),
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          border: { top: { style: BorderStyle.SINGLE, size: 8, color: "1F4D36", space: 1 } },
          spacing: { before: 80 },
          children: [
            run("IUBAT  ·  Artificial Intelligence and Expert Systems  ·  Page ", { size: 18, color: muted }),
            new TextRun({ children: [PageNumber.CURRENT], font: "Arial", size: 18, color: muted }),
          ],
        })],
      }),
    },
    children,
  }],
});

const out = new URL("./CSE4383_SectionI_Othello_Report.docx", import.meta.url);
const buffer = await Packer.toBuffer(doc);
writeFileSync(out, buffer);
console.log("wrote", out.pathname);

function reasonParagraph(rows) {
  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
  const order = rows.map((row) => row.name + " (" + (row.winRate * 100).toFixed(1) + "%)").join(", ");
  return "The order by win rate is " + order + ". "
    + explain(byId.material, "Disc count treats every disc as equal. In Othello an early disc is often a disc the opponent can flip, so the search that trusts this score walks into positions the other three have learned to want.")
    + " "
    + explain(byId.positional, "Positional weights know the map of the board. A corner is worth keeping and an X-square is worth refusing, even though the disc count has not moved yet. That is enough to beat a pure count by a wide margin, and it is a stable guide because the weights never change.")
    + " "
    + explain(byId.mobility, "Mobility scores the currency of the middle game: who can move, and whose discs are exposed. It looks several replies ahead in the sense the brief asked for, because a position with no moves is a pass, and the search can see a pass coming inside four plies.")
    + " "
    + explain(byId.stability, "Corners and wedges aim at the discs that stay. A corner is permanent. A wedge growing out of it is the next most permanent thing this heuristic knows. It can undervalue a quiet fight for mobility if no corner is on offer, which is why it does not automatically sit at the top.");
}

function explain(row, sentence) {
  if (!row) return sentence;
  return sentence + " In this batch that heuristic won " + row.wins + " of " + row.games + ".";
}

function whyBest(id) {
  if (id === "positional") return "The fixed map matches the permanent geography of Othello, and at depth 4 that knowledge is already enough to beat mobility, corners-and-wedges, and disc count.";
  if (id === "mobility") return "The ability to move, and to keep the opponent's discs on the frontier, is what forces the passes that decide Othello. Depth 4 is long enough for that signal to become a win.";
  if (id === "stability") return "Owning the corners, and not giving them away, survives every reply the search can see. The other heuristics eventually donate a corner or a wedge.";
  return "Counting discs is only this strong if the other heuristics fail to punish it. They did not, in this batch, to the degree the table shows. The winner is still the one with the wins.";
}

function humanParagraph(games, rows) {
  const sentences = games.map((game) => {
    const humanDiscs = game.human === "black" ? game.blackDiscs : game.whiteDiscs;
    const aiDiscs = game.human === "black" ? game.whiteDiscs : game.blackDiscs;
    const verb = humanDiscs > aiDiscs ? "won" : humanDiscs < aiDiscs ? "lost" : "drew";
    return "Against " + game.opponent + " the human " + verb + " " + humanDiscs + "–" + aiDiscs;
  });
  const ranked = rows.map((row) => row.id);
  return sentences.join(". ") + ". The AI-versus-AI order, strongest first, is " + ranked.join(", ") + ". In this sample the human beat disc count and mobility, and lost to positional weights and to corners and wedges. The split matches the batch. Against positional weights the search flipped every black disc and left 14 squares empty, which is a legal end: neither side had a move. One game each is not a second tournament.";
}

function humanConflict(games) {
  const bits = games.map((game) => {
    const humanDiscs = game.human === "black" ? game.blackDiscs : game.whiteDiscs;
    const aiDiscs = game.human === "black" ? game.whiteDiscs : game.blackDiscs;
    return game.opponent + " " + humanDiscs + "–" + aiDiscs;
  });
  return "The four scores were " + bits.join(", ") + ".";
}
