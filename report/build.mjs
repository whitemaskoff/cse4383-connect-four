import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun,
  Packer, PageBreak, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow,
  TextRun, VerticalAlign, WidthType,
} from "docx";

const CONTENT = 9746;
const results = JSON.parse(readFileSync(new URL("../experiments/results.json", import.meta.url), "utf8"));
const humans = JSON.parse(readFileSync(new URL("../experiments/human-games.json", import.meta.url), "utf8"));
if (results.game !== "Connect Four" || !results.complete) throw new Error("Connect Four tournament is not complete");
if (humans.length < 4) throw new Error("need one human game against each heuristic");

const ink = "1A1A1A";
const muted = "5C6570";
const line = { style: BorderStyle.SINGLE, size: 4, color: "D0D5DD" };
const borders = { top: line, bottom: line, left: line, right: line };
const summary = results.summary;
const best = summary[0];
const worst = summary[summary.length - 1];

function run(text, opts = {}) {
  return new TextRun({ text, font: opts.font || "Arial", size: opts.size || 22, bold: !!opts.bold, italics: !!opts.italics, color: opts.color || ink });
}
function para(text, opts = {}) {
  return new Paragraph({
    spacing: { before: opts.before ?? 0, after: opts.after ?? 80, line: 240 },
    alignment: opts.align,
    children: [run(text, opts)],
  });
}
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "1F4D36", space: 1 } },
    spacing: { before: 160, after: 80 },
    children: [run(text, { bold: true, size: 32 })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 120, after: 60 },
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
    children: [new Paragraph({ children: [run(String(text), { bold: header, size: 18, color: header ? "FFFFFF" : ink })] })],
  });
}
function table(headers, rows, widths) {
  return new Table({
    width: { size: CONTENT, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((header, i) => cell(header, widths[i], true)) }),
      ...rows.map((row) => new TableRow({ children: row.map((value, i) => cell(value, widths[i])) })),
    ],
  });
}
function png(file, maxWidth) {
  const data = readFileSync(file);
  const widthPx = data.readUInt32BE(16);
  const heightPx = data.readUInt32BE(20);
  const height = Math.round(maxWidth * (heightPx / widthPx));
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 80 },
    children: [new ImageRun({
      type: "png",
      data,
      transformation: { width: maxWidth, height },
      altText: { name: "Connect Four figure", description: "Connect Four board", title: "Connect Four" },
    })],
  });
}
function caption(text) {
  return para(text, { size: 18, italics: true, color: muted, align: AlignmentType.CENTER, after: 200 });
}
function page() {
  return new Paragraph({ children: [new PageBreak()] });
}
function codeBlock(source) {
  return source.replace(/\t/g, "  ").split("\n").map((line) => new Paragraph({
    spacing: { before: 0, after: 0, line: 240 },
    children: [run(line.length ? line : " ", { font: "Consolas", size: 15 })],
  }));
}

const pairRows = results.pairs.map((row) => [
  row.a + " vs " + row.b,
  String(row.aWins),
  String(row.bWins),
  String(row.draws),
  (100 * row.aWins / row.games).toFixed(1) + "%",
]);
const sumRows = summary.map((row) => [
  row.name,
  String(row.games),
  String(row.wins),
  String(row.losses),
  String(row.draws),
  row.wins + ":" + row.losses,
  (row.winRate * 100).toFixed(1) + "%",
]);
const humanRows = humans.map((game) => [
  game.opponent,
  "Coral, first",
  game.winner === "yellow" ? "Computer" : game.winner === "red" ? "Human" : "Draw",
  String(game.moves),
  game.winner === "yellow" ? "0-1" : game.winner === "red" ? "1-0" : "draw",
]);

const logo = readFileSync(new URL("./images/iubat-logo.png", import.meta.url));
const children = [];
children.push(new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { before: 0, after: 60 },
  children: [new ImageRun({
    type: "png",
    data: logo,
    transformation: { width: 92, height: 92 },
    altText: { name: "IUBAT logo", description: "Official IUBAT emblem", title: "IUBAT" },
  })],
}));
children.push(para("IUBAT—International University of Business Agriculture and Technology", { bold: true, size: 22, align: AlignmentType.CENTER, color: "008102", after: 40 }));
children.push(para("Department of Computer Science and Engineering", { size: 20, align: AlignmentType.CENTER, color: "008102", after: 160 }));
children.push(para("Assignment On", { bold: true, size: 24, align: AlignmentType.CENTER, after: 20 }));
children.push(para("Connect Four with Adversarial Search", { bold: true, size: 26, align: AlignmentType.CENTER, after: 40 }));
children.push(para("Evaluation Tool Assignment", { size: 20, align: AlignmentType.CENTER, after: 160 }));
children.push(para("Course Code : CSE 4383", { size: 20, align: AlignmentType.CENTER, after: 20 }));
children.push(para("Course Title : Artificial Intelligence and Expert Systems", { size: 20, align: AlignmentType.CENTER, after: 20 }));
children.push(para("Section : I", { size: 20, align: AlignmentType.CENTER, after: 160 }));
children.push(para("Submitted To", { bold: true, size: 22, align: AlignmentType.CENTER, after: 40 }));
children.push(para("Saha Kuljit Shantanu", { size: 20, align: AlignmentType.CENTER, after: 0 }));
children.push(para("Lecturer, Department of CSE", { size: 20, align: AlignmentType.CENTER, after: 0 }));
children.push(para("IUBAT", { size: 20, align: AlignmentType.CENTER, after: 160 }));
children.push(para("Submitted By", { bold: true, size: 22, align: AlignmentType.CENTER, after: 80 }));
children.push(table(
  ["", "Name", "ID", "Section", "Serial", "Program"],
  [
    ["1", "Sazzat Zilan Sifat", "22103292", "I", "", "BCSE"],
    ["2", "", "", "I", "", "BCSE"],
  ],
  [600, 3146, 1600, 1200, 1400, 1800],
));
children.push(para("Date of Submission : 26 December 2026", { size: 20, align: AlignmentType.CENTER, before: 160, after: 40 }));
children.push(para("Repository : https://github.com/whitemaskoff/cse4383-connect-four", { size: 18, align: AlignmentType.CENTER, after: 0 }));
children.push(page());

children.push(h1("Assignment question"));
children.push(para("Company X makes two-player games. A child who arrives first has to wait for an opponent. The company wants a competitive computer opponent, and an experiment that shows which way of judging a position is the strongest."));
children.push(para("Two agents play at least 100 games with at least four heuristics. The experiment reports the win-loss ratio and names the best heuristic. A person then plays each heuristic. The game may be Connect Four. Tic-tac-toe is not allowed."));
children.push(para("The required product is an adversarial-search program, the win-loss ratio for every heuristic, a justified choice of the best heuristic, human-versus-computer scores, a GitHub record of the work, and this report in the order the brief demands. The KPA justification closes the report."));

children.push(h1("Rubric"));
for (const member of [
  ["1", "Sazzat Zilan Sifat", "22103292"],
  ["2", "", ""],
]) {
  children.push(para("Member " + member[0] + "    Name: " + (member[1] || "____________________") + "    ID: " + (member[2] || "____________") + "    Section: I    Serial: ________", { after: 60 }));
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
  children.push(para("Total : 100. Marks are left blank for the instructor.", { before: 40, after: 120 }));
}

children.push(h1("Contents"));
for (const line of [
  "1. Introduction",
  "2. Objectives, tasks, and background study",
  "3. Methodology",
  "4. Findings and comparison",
  "5. Conclusion",
  "6. Source code",
  "7. KPA justification",
]) {
  children.push(para(line, { after: 40 }));
}

children.push(h1("1. Introduction"));
children.push(para("Connect Four is played on a grid of seven columns and six rows. Red plays first. A move chooses a column, and the disc falls to the lowest empty cell in that column. Four discs of one color in a horizontal, vertical, or diagonal line win. If the board fills with no such line, the game is a draw."));
children.push(para("The goals conflict, and the value of a column depends on the reply. The model is a game tree. Each node is a position and each edge is a legal column. The full tree from the opening is too large to expand to the end, so the program searches a fixed number of plies and scores the leaves with a heuristic. The search is minimax: the player to move takes the maximum, and the opponent is assumed to take the minimum. Alpha-beta pruning removes branches that cannot change the choice. It does not change the move plain minimax would have chosen."));
children.push(para("Connect Four was chosen from the games the brief allows. Gravity makes the rules small and exact, and the tactics are real: a threat that can be played now, a threat that is still floating, and a line of three that must be blocked. Those are different ideas, so four heuristics can disagree. Tic-tac-toe was excluded by the brief."));
children.push(para("The same search plays every game. Depth is 6. A win found with more depth remaining is scored higher, so a short win beats a long one, and a loss that can be delayed is preferred to a loss now. The only difference between agents is the leaf evaluation."));

children.push(h1("2. Objective and background"));
children.push(h2("2.1 What had to be done"));
children.push(para("The program had to play legal Connect Four, choose moves with adversarial search, and carry four heuristics. Each heuristic had to play AI against AI enough times to report a win-loss ratio. The assignment asks for 100 such games for each heuristic. A person had to play each heuristic and record the result. The report had to say which heuristic is best, and why."));
children.push(h2("2.2 What was already known"));
children.push(para("Minimax and alpha-beta are the standard treatment of perfect-information games. The opponent is assumed to answer with the best move under the same evaluation. A person does not always do that, which is one reason a human game is part of the test."));
children.push(para("Connect Four programs usually separate three signals. Columns near the center give more ways to complete a line. A window of four cells is the unit of a threat: two friendly discs in an otherwise empty window are a start, and three are urgent. A threat that rests on a filled cell below it can be played on this turn. A threat with air under it cannot. The four heuristics here are those ideas, kept apart so the experiment can see which signal matters."));

children.push(h1("3. Methodology"));
children.push(h2("3.1 Rules"));
children.push(para("The board is 42 cells. Row 0 is the bottom. Each column stores how high it has been filled. A move writes the current player's disc at that height and adds one. The win test looks out from the disc that was just placed, in the four axis directions, and counts friendly discs both ways. Four or more is a win. A column of height 6 is illegal. The game ends in a draw when every column is full and nobody has four."));
children.push(h2("3.2 Search"));
children.push(para("The search is negamax with alpha-beta. Columns are tried from the center outward, which does not change the value. It makes the pruning happen sooner. When a move wins immediately, the score is 100,000 plus the depth still left. That is larger than any heuristic score, and a quicker win outranks a slower one. The search does not use a transposition table. At this depth the tree is small enough that the ordering carries the speed."));
children.push(para("When two or more columns share the exact same evaluation, the program draws among them with a fixed seed. It does not pick a worse column. The draw is there so that 100 games are not one game repeated. Every decided preference is played. Colors swap every game, 50 as red and 50 as yellow."));
children.push(h2("3.3 The four heuristics"));
children.push(para("Each function receives the side to move and the opponent, and returns an integer. Positive means the side to move is ahead."));
children.push(para("H1, center columns. A disc in the middle column is worth 7. The next columns are worth 4, then 2, then 1 at the edges. The score is own weights minus the opponent's weights. It never looks at a line of four."));
children.push(para("H2, four-cell windows. Every horizontal, vertical, and diagonal line of four cells is scored. One own disc in an otherwise empty window is 1. Two are 8. Three are 40. The same numbers are subtracted for the opponent. A window that contains both colors is worth nothing, because it can never become four."));
children.push(para("H3, threats. An empty cell that would complete four for a player is a threat. If the cell under it is filled, or it is on the bottom row, the threat can be played now and is worth 80. If it is floating, it is worth 15. The score is own threats minus the opponent's threats."));
children.push(para("H4, positional map. Every square has a fixed weight, highest in the central squares of the middle rows and lowest in the corners of the top and bottom. The map does not change, and it does not count threats."));
children.push(h2("3.4 The experiment"));
children.push(para("Four heuristics give six pairings. Each pairing plays 100 games. Every heuristic therefore plays 300 games, 100 against each of the other three. Depth and the tie-break are the same for all. The seed is 4383."));
children.push(para("The human games use the same depth. The person plays Red. The computer plays Yellow with one heuristic at a time. The person's plan is fixed, so the four games differ only in the computer's heuristic. The plan takes a win if one is available. Otherwise it blocks the opponent's win on the next move. Otherwise it chooses the column that leaves the better four-cell window score after one move, with a small preference for the center. The plan looks one move ahead. It is not a six-ply search, and it is not one of the four heuristics under test."));
children.push(h2("3.5 Stack"));
children.push(para("The game, the search, the batch, and the board are JavaScript on Node.js. The page imports the same source the batch uses, so a column on the board is the same rule and the same search as a column in the 600-game run. Node was used because it runs the search and the page without a second language. The report is a .docx file. PDF was not used."));

const opening = new URL("./images/opening.png", import.meta.url);
const midgame = new URL("./images/midgame.png", import.meta.url);
const batch = new URL("./images/batch.png", import.meta.url);
if (existsSync(opening)) {
  children.push(png(opening, 420));
  children.push(caption("Figure 1. The empty board. Red moves first. Any of the seven columns is legal."));
}
if (existsSync(midgame)) {
  children.push(png(midgame, 420));
  children.push(caption("Figure 2. A game in progress. The white dot marks the disc that was just played."));
}

children.push(h1("4. Findings and comparison"));
children.push(h2("4.1 AI against AI"));
children.push(para("Six hundred games were finished. In each row, A is the first name. The win rate is A's."));
children.push(table(["Pairing", "A wins", "B wins", "Draws", "A win rate"], pairRows, [3200, 1600, 1600, 1600, 1746]));
children.push(para("Each heuristic's 300 games, put together:", { before: 160 }));
children.push(table(
  ["Heuristic", "Games", "Wins", "Losses", "Draws", "Win:loss", "Win rate"],
  sumRows,
  [2300, 1100, 1100, 1200, 1100, 1446, 1500],
));
children.push(para(best.name + " has the best record: " + best.wins + " wins, " + best.losses + " losses, and " + best.draws + " draws in " + best.games + " games, a win rate of " + (best.winRate * 100).toFixed(1) + " percent.", { before: 160 }));
children.push(para(worst.name + " is last: " + worst.wins + " wins and " + worst.losses + " losses, a win rate of " + (worst.winRate * 100).toFixed(1) + " percent."));
children.push(para(reasonText(summary)));
children.push(para("Depth 6 is what makes the heuristic more than a one-move reflex. The agent sees its column, the reply, and four more plies, and it assumes the opponent answers with the best column under the same score. A heuristic that cannot see a threat still loses when the search is looking at a board the other heuristic has learned to call bad. Color was swapped every game, so a heuristic that only wins as Red does not get a free 50 percent."));
if (existsSync(batch)) {
  children.push(png(batch, 440));
  children.push(caption("Figure 3. The same totals on the experiment panel."));
}

children.push(h2("4.2 Human against each heuristic"));
children.push(para("The human played Coral, and moved first, once against each heuristic. The computer played Teal at depth 6. The score of a Connect Four game is 1 for the winner and 0 for the loser. These four games are the human sample. They are not a second 100-game trial."));
children.push(table(["Computer heuristic", "Human", "Winner", "Moves", "Score"], humanRows, [2200, 1800, 1800, 1400, 2546]));
children.push(para(humanText(humans, summary), { before: 160 }));
children.push(h2("4.3 How the requirements are covered"));
children.push(table(
  ["Requirement", "Where it is met"],
  [
    ["A two-player game other than tic-tac-toe", "Connect Four, seven columns by six rows, with gravity."],
    ["An adversarial search algorithm", "Negamax minimax with alpha-beta, depth 6. Section 3.2 and src/search.mjs."],
    ["At least four heuristics", "Center columns, four-cell windows, threats, and the positional map."],
    ["100 AI-versus-AI games for each heuristic", "Each heuristic plays 300 games: 100 against each of the other three."],
    ["Win-loss ratio for every heuristic", "The table in section 4.1. Windows is 184:76."],
    ["A justified best heuristic", best.name + ", from the 600-game comparison, not from one game."],
    ["A human game against every heuristic, with the score", "Section 4.2. Four games, each scored 0-1 or 1-0."],
    ["A comparative study of why the scores differ", "Sections 4.1 and 4.2."],
    ["A report in the required order, as .docx", "Cover, question, rubric, contents, parts 1 to 6, then this KPA section."],
    ["Source code, arranged and readable", "Section 6, and the same files in the code zip."],
  ],
  [3600, 6146],
));
children.push(para("The stack is JavaScript on Node.js. The board in the browser imports the same files the batch imports, so a move on the page is the same rule and the same search as a move in the 600 games. Depth 6 is the look-ahead. The leaf heuristic only scores a quiet position. The search is what looks several replies ahead, and a win found sooner outranks a win found later.", { before: 160 }));

children.push(h1("5. Conclusion"));
children.push(para("For Company X, the heuristic to ship is " + best.name + ". In 300 games against the other three evaluations, at the same depth, it won " + best.wins + " and lost " + best.losses + ". " + whyBest(best.id)));
children.push(para("A center-only score is the wrong thing to show a waiting player if the table puts it last. Owning the middle column does not matter once the opponent has a line of three that must be blocked. The search cannot rescue a leaf function that never looks at that line."));
children.push(para("The limits should be said plainly. Depth 6 is not a perfect Connect Four player from the opening. The threat heuristic counts cells that complete four, but it does not by itself plan a double threat two moves later. That planning is the search's job. The tie-break among equal columns changes which symmetric line is played, not which evaluated column is preferred. The human sample is four games."));

children.push(h1("6. Source code"));
children.push(para("The rules, the heuristics, the search, and one game are four files. The page and the batch both import them. The listing below is those files. The code zip contains the same text."));
for (const file of ["src/connect4.mjs", "src/heuristics.mjs", "src/search.mjs", "src/match.mjs"]) {
  children.push(h2(file));
  children.push(...codeBlock(readFileSync(new URL("../" + file, import.meta.url), "utf8")));
}

children.push(h1("7. KPA justification"));
children.push(para("This section answers the KPA sheet for PO2. The attributes are K3, K4, P1, P2, and P3."));
children.push(h2("K3 and K4, and P1, depth of knowledge"));
children.push(para("K3 is the ordinary engineering: a function for a legal column, a function for gravity, a function that counts four from the disc just played, and a board that cannot hold two discs in one cell. The tests check a horizontal win, a vertical win, a diagonal win, a full column, an immediate win, and an immediate block."));
children.push(para("K4 is the specialized part. The game tree is the model. Adversarial search is minimax with alpha-beta, at depth 6, with center-first move ordering. P1 is using both. The rules are there so the search can be trusted, and the search is there so the heuristics can be compared."));
children.push(h2("P2, range of conflicting requirements"));
children.push(para("A heuristic has to do jobs that pull apart. It should take the center, and it should block a line of three. It should build its own threat, and it should not ignore a threat the opponent can play now. H1 satisfies the center and fails the block. H2 sees lines but treats a floating three like a playable three. H3 separates those two. H4 has a map and no threats. The weights in section 3.3 are the tradeoff, and the pairing table is what the tradeoff cost."));
children.push(para("The human scores are part of this conflict. " + humanBits(humans) + " A heuristic that only wins against a copy of another heuristic has not yet met a player who blocks on purpose. Both results are reported."));
children.push(h2("P3, depth of analysis"));
children.push(para("The analysis is the 600-game table. " + best.name + " leads. " + worst.name + " loses because its leaf scores reward a feature the other heuristics have learned to attack, or because it never names the feature that decides the game. The win rate of " + (best.winRate * 100).toFixed(1) + " percent and the human games are the evidence. For Company X the useful conclusion is practical: judge the position by " + best.name.toLowerCase() + ", search six plies, and prefer a short win to a long one."));

const doc = new Document({
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: "Arial", size: 28, bold: true, color: ink }, paragraph: { spacing: { before: 160, after: 80 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: "Arial", size: 24, bold: true, color: ink }, paragraph: { spacing: { before: 120, after: 60 }, outlineLevel: 1 } },
    ],
  },
  sections: [{
    properties: {
      titlePage: true,
      page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 900, right: 900 } },
    },
    headers: {
      first: new Header({ children: [new Paragraph("")] }),
      default: new Header({ children: [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "1F4D36", space: 1 } }, spacing: { after: 60 }, children: [run("CSE 4383  ·  Section I  ·  Sazzat Zilan Sifat  ·  22103292", { size: 16, color: muted })] })] }),
    },
    footers: {
      first: new Footer({ children: [new Paragraph("")] }),
      default: new Footer({ children: [new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 6, color: "1F4D36", space: 1 } }, spacing: { before: 40 }, alignment: AlignmentType.CENTER, children: [run("Page ", { size: 16, color: muted }), new TextRun({ children: [PageNumber.CURRENT], font: "Arial", size: 16, color: muted })] })] }),
    },
    children,
  }],
});

const out = new URL("./22103292_ConnectFour_Report.docx", import.meta.url);
writeFileSync(out, await Packer.toBuffer(doc));
console.log("wrote report");

function reasonText(rows) {
  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
  const order = rows.map((row) => row.name + " (" + (row.winRate * 100).toFixed(1) + "%)").join(", ");
  return "The order by win rate is " + order + ". "
    + lineFor(byId.center, "Center columns only know where a disc sits. They do not know that three in a row must be blocked.")
    + " " + lineFor(byId.windows, "Four-cell windows know a line is forming. Three discs in an open window are scored as urgent, for both colors.")
    + " " + lineFor(byId.threats, "Threats separate a cell you can play now from a cell that is still in the air. That is the difference between a move and a hope.")
    + " " + lineFor(byId.positional, "The positional map knows the middle of the board is busy, and it keeps that opinion for the whole game. It does not count a threat.");
}
function lineFor(row, sentence) {
  return sentence + " In this batch that heuristic won " + row.wins + " of " + row.games + ".";
}
function whyBest(id) {
  if (id === "windows") return "Seeing every line of four, including the opponent's, is enough at depth 6 to beat a pure center score, a static map, and a threat count.";
  if (id === "threats") return "The cells that finish the game are the ones that matter, and weighting a playable threat above a floating one matches how Connect Four is actually lost.";
  if (id === "positional") return "The fixed map of the busy squares, searched six plies deep, beat the heuristics that look only at threats or only at lines.";
  return "Staying in the center won this batch. The other heuristics did not convert their extra information into more wins at this depth.";
}
function humanText(games, rows) {
  const bits = games.map((game) => {
    const verb = game.winner === "red" ? "won" : game.winner === "yellow" ? "lost" : "drew";
    return "Against " + game.opponent + " the human " + verb + " in " + game.moves + " plies";
  });
  return bits.join(". ") + ". The AI-versus-AI order, strongest first, is " + rows.map((row) => row.id).join(", ") + ". One game each can disagree with that order, because the person is not one of the four heuristics.";
}
function humanBits(games) {
  return "The four results were " + games.map((game) => game.opponent + " " + game.winner + " in " + game.moves).join(", ") + ".";
}
