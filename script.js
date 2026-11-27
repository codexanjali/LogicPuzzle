var GAME_IDS = ["sudoku", "memory", "sequence", "sliding", "word"];

var GAME_INFO = {
  sudoku:   { name: "Sudoku Lite",     file: "games/sudoku.html",        hasDifficulty: true  },
  memory:   { name: "Memory Grid",     file: "games/memory.html",        hasDifficulty: true  },
  sequence: { name: "Sequence Puzzle", file: "games/sequence.html",      hasDifficulty: true  },
  sliding:  { name: "Sliding Puzzle",  file: "games/sliding.html",       hasDifficulty: true  },
  word:     { name: "Word Scramble",   file: "games/word-scramble.html", hasDifficulty: true  }
};

var KEY_RECORDS = "lpa_records_v1";
var KEY_DIFFICULTY = "lpa_difficulty_v1";
var KEY_LAST_RESULT = "lpa_last_result_v1";
var LEVELS = ["easy", "medium", "hard"];

// ---- Safe Local Storage wrappers -----------------------------------------
// Local Storage can be blocked or hold broken text, so every call is wrapped.
function readJSON(key) {
  try {
    var text = localStorage.getItem(key);
    if (text === null) { return null; }
    return JSON.parse(text);
  } catch (error) {
    return null; // missing, blocked or invalid JSON -> treat as "nothing saved"
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

// ---- Records -------------------------------------------------------------
function toNumberOrNull(value) {
  return (typeof value === "number" && isFinite(value)) ? value : null;
}

function emptyRecord() {
  return { played: 0, bestScore: null, bestTime: null, bestMoves: null,
           bestRound: null, totalTime: 0, lastPlayed: null, history: [] };
}

// Rebuilds one record and throws away anything that is not the right type.
function cleanRecord(raw) {
  var rec = emptyRecord();
  if (!raw || typeof raw !== "object") { return rec; }
  rec.played = Math.max(0, toNumberOrNull(raw.played) || 0);
  rec.bestScore = toNumberOrNull(raw.bestScore);
  rec.bestTime = toNumberOrNull(raw.bestTime);
  rec.bestMoves = toNumberOrNull(raw.bestMoves);
  rec.bestRound = toNumberOrNull(raw.bestRound);
  rec.totalTime = Math.max(0, toNumberOrNull(raw.totalTime) || 0);
  rec.lastPlayed = toNumberOrNull(raw.lastPlayed);
  if (Array.isArray(raw.history)) {
    for (var i = 0; i < raw.history.length && i < 50; i++) {
      var h = raw.history[i];
      if (h && typeof h.score === "number") {
        // keep the details needed for the high-score table (missing ones become null)
        rec.history.push({ score: h.score, difficulty: typeof h.difficulty === "string" ? h.difficulty : null,
                           time: toNumberOrNull(h.time), moves: toNumberOrNull(h.moves), date: toNumberOrNull(h.date) });
      }
    }
  }
  return rec;
}

function loadRecords() {
  var saved = readJSON(KEY_RECORDS);
  var records = {};
  for (var i = 0; i < GAME_IDS.length; i++) {
    var id = GAME_IDS[i];
    records[id] = cleanRecord(saved ? saved[id] : null);
  }
  return records;
}

function saveRecords(records) {
  return writeJSON(KEY_RECORDS, records);
}

// ---- Difficulty ----------------------------------------------------------
function getDifficulty(gameId) {
  var saved = readJSON(KEY_DIFFICULTY);
  if (saved && LEVELS.indexOf(saved[gameId]) !== -1) { return saved[gameId]; }
  return "easy";
}

function setDifficulty(gameId, level) {
  if (LEVELS.indexOf(level) === -1) { return; }
  var saved = readJSON(KEY_DIFFICULTY);
  if (!saved || typeof saved !== "object") { saved = {}; }
  saved[gameId] = level;
  writeJSON(KEY_DIFFICULTY, saved);
}

function levelLabel(level) {
  return level.charAt(0).toUpperCase() + level.slice(1);
}

// ---- Saving a finished session -------------------------------------------
// result = { game, difficulty, completed, score, time, moves, round, message }
function saveResult(result) {
  var records = loadRecords();
  var rec = records[result.game];
  var previousBest = rec.bestScore;

  rec.played += 1;
  rec.lastPlayed = Date.now();
  rec.totalTime += result.time || 0;
  // one history entry per finished session: game data + date of completion
  rec.history.push({ score: result.score, difficulty: result.difficulty || null,
                     time: result.time, moves: (typeof result.moves === "number") ? result.moves : null,
                     date: Date.now() });
  if (rec.history.length > 50) { rec.history.shift(); }

  if (rec.bestScore === null || result.score > rec.bestScore) { rec.bestScore = result.score; }
  if (result.completed && result.time !== null) {
    if (rec.bestTime === null || result.time < rec.bestTime) { rec.bestTime = result.time; }
  }
  if (result.completed && typeof result.moves === "number") {
    if (rec.bestMoves === null || result.moves < rec.bestMoves) { rec.bestMoves = result.moves; }
  }
  if (typeof result.round === "number") {
    if (rec.bestRound === null || result.round > rec.bestRound) { rec.bestRound = result.round; }
  }

  // Rank = position of this score in the saved history (1 = best).
  var better = 0;
  for (var i = 0; i < rec.history.length - 1; i++) {
    if (rec.history[i].score > result.score) { better += 1; }
  }
  result.isNewBest = (previousBest === null || result.score > previousBest);
  result.rank = better + 1;
  result.rankTotal = rec.history.length;

  saveRecords(records);
  writeJSON(KEY_LAST_RESULT, result);
  return result;
}

// Top scores across all games (best first). Used by the statistics page.
function getHighScores(limit) {
  var records = loadRecords();
  var all = [];
  for (var i = 0; i < GAME_IDS.length; i++) {
    var list = records[GAME_IDS[i]].history;
    for (var j = 0; j < list.length; j++) {
      var entry = list[j];
      all.push({ game: GAME_IDS[i], score: entry.score, difficulty: entry.difficulty,
                 time: entry.time, moves: entry.moves, date: entry.date });
    }
  }
  all.sort(function (a, b) { return b.score - a.score; });
  return all.slice(0, limit || 10);
}

function loadLastResult() {
  var r = readJSON(KEY_LAST_RESULT);
  if (!r || typeof r !== "object" || !GAME_INFO[r.game]) { return null; }
  return r;
}

function resetAllProgress() {
  try {
    localStorage.removeItem(KEY_RECORDS);
    localStorage.removeItem(KEY_LAST_RESULT);
    localStorage.removeItem(KEY_DIFFICULTY);
  } catch (error) { /* nothing to do */ }
}

// ---- Formatting ----------------------------------------------------------
function pad2(n) { return (n < 10 ? "0" : "") + n; }

function formatTime(totalSeconds) {
  if (typeof totalSeconds !== "number" || !isFinite(totalSeconds)) { return "—"; }
  var s = Math.max(0, Math.round(totalSeconds));
  return pad2(Math.floor(s / 60)) + ":" + pad2(s % 60);
}

var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(timestamp) {
  if (typeof timestamp !== "number") { return "—"; }
  var d = new Date(timestamp);
  return pad2(d.getDate()) + " " + MONTHS[d.getMonth()];
}

function formatDateFull(timestamp) {
  if (typeof timestamp !== "number") { return "—"; }
  return formatDate(timestamp) + " " + new Date(timestamp).getFullYear();
}

// ---- Game timer ----------------------------------------------------------
// Usage: var timer = createTimer(function (seconds) { ...update screen... });
function createTimer(onTick) {
  var seconds = 0;
  var handle = null;
  return {
    start: function () {
      if (handle !== null) { return; }
      handle = setInterval(function () {
        seconds += 1;
        if (onTick) { onTick(seconds); }
      }, 1000);
    },
    stop: function () {
      if (handle !== null) { clearInterval(handle); handle = null; }
    },
    reset: function () {
      this.stop();
      seconds = 0;
      if (onTick) { onTick(0); }
    },
    getSeconds: function () { return seconds; },
    isRunning: function () { return handle !== null; }
  };
}

// ---- Small DOM helpers ---------------------------------------------------
function byId(id) { return document.getElementById(id); }

function setText(id, text) {
  var el = byId(id);
  if (el) { el.textContent = text; }
}

function showMessage(text, isError) {
  var el = byId("game-message");
  if (!el) { return; }
  el.textContent = text;
  el.style.color = isError ? "var(--error)" : "var(--ink-mute)";
}

// Saves the session, shows a message, then opens the result page.
// pathToRoot is "../" because all games live inside /games/.
function finishSession(result, message) {
  showMessage(message, !result.completed);
  saveResult(result);
  setTimeout(function () { navigateTo("result.html"); }, 1400);
}

// Shuffle a copy of an array (Fisher–Yates).
function shuffleArray(list) {
  var copy = list.slice();
  for (var i = copy.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var temp = copy[i]; copy[i] = copy[j]; copy[j] = temp;
  }
  return copy;
}

/* ===== Application router ===== */


function init_dashboard() {
/* dashboard.js — fills the dashboard from saved records. */

var records = loadRecords();

function setEntryStats(card, bestText, playedCount) {
  var values = card.querySelectorAll(".entry__stats strong");
  if (values.length >= 2) {
    values[0].textContent = bestText;
    values[1].textContent = playedCount + "×";
  }
}

function setDots(card, level) {
  var dots = card.querySelectorAll(".diff-dots span");
  if (dots.length !== 3) { return; }
  var filled = LEVELS.indexOf(level) + 1;
  for (var i = 0; i < 3; i++) {
    if (i < filled) { dots[i].setAttribute("data-filled", "true"); }
    else { dots[i].removeAttribute("data-filled"); }
  }
  card.querySelector(".diff-dots").setAttribute("aria-label", "Difficulty: " + levelLabel(level));
}

var totalSessions = 0;
var bestSet = 0;

for (var i = 0; i < GAME_IDS.length; i++) {
  var id = GAME_IDS[i];
  var rec = records[id];
  var card = document.querySelector('.entry[data-game="' + id + '"]');
  totalSessions += rec.played;
  if (rec.bestScore !== null) { bestSet += 1; }
  if (!card) { continue; }

  var best = "—";
  if (id === "sudoku" && rec.bestTime !== null) { best = formatTime(rec.bestTime); }
  if ((id === "memory" || id === "sliding") && rec.bestMoves !== null) { best = rec.bestMoves + " MOVES"; }
  if (id === "sequence" && rec.bestRound !== null) { best = pad2(rec.bestRound); }
  if (id === "word" && rec.bestScore !== null) { best = rec.bestScore + " PTS"; }
  setEntryStats(card, best, rec.played);

  if (id === "sudoku" || id === "memory" || id === "sequence" || id === "sliding" || id === "word") { setDots(card, getDifficulty(id)); }
  if (id === "word") {
    var tag = card.querySelector(".entry__action .tag");
    if (tag) { tag.textContent = rec.played === 0 ? "NOT YET PLAYED" : "5 WORDS"; }
  }
}

setText("sum-sessions", String(totalSessions));
setText("sum-best", String(bestSet));
var last = loadLastResult();
setText("sum-last-time", last ? formatTime(last.time) : "—");
}


function init_difficulty() {
/* difficulty.js — difficulty.html?game=memory (etc.)
   Reads the game name from the URL, shows matching descriptions,
   saves the chosen level to Local Storage, then links to the game. */

var DIFFICULTY_TEXT = {
  sudoku:  ["9×9 GRID · MORE CELLS PRE-FILLED · NO TIME PRESSURE",
            "9×9 GRID · STANDARD DENSITY · MODERATE PACE",
            "9×9 GRID · FEWER GIVENS · FOR EXPERIENCED SOLVERS"],
  memory:  ["4×4 GRID · 8 PAIRS · GENTLE START",
            "4×5 GRID · 10 PAIRS · STANDARD PACE",
            "4×6 GRID · 12 PAIRS · FOR SHARP MEMORIES"],
  sliding: ["4×4 GRID · LIGHT SCRAMBLE · QUICKER TO SOLVE",
            "4×4 GRID · MEDIUM SCRAMBLE · MODERATE PACE",
            "4×4 GRID · HEAVY SCRAMBLE · FOR EXPERIENCED SOLVERS"],
  sequence: ["SIMPLE PATTERNS · 100 PTS PER ROUND · 3 LIVES",
             "ADDS GROWING & GEOMETRIC PATTERNS · 150 PTS PER ROUND",
             "ALL PATTERNS FROM ROUND 1 · 200 PTS PER ROUND"],
  word:    ["5 WORDS · 5-LETTER WORDS · SIMPLE",
            "5 WORDS · 6–7 LETTER WORDS · STANDARD",
            "5 WORDS · 8–10 LETTER WORDS · CHALLENGING"]
};

function getGameFromUrl() {
  var game = "sudoku";   // default
  try {
    var asked = new URLSearchParams(window.location.search).get("game");
    if (asked && GAME_INFO[asked] && GAME_INFO[asked].hasDifficulty) { game = asked; }
  } catch (error) { /* keep default */ }
  return game;
}

var gameId = getGameFromUrl();
var info = GAME_INFO[gameId];
var options = document.querySelectorAll(".option");
var chosen = getDifficulty(gameId);

function showSelection() {
  for (var i = 0; i < options.length; i++) {
    options[i].setAttribute("data-selected", LEVELS[i] === chosen ? "true" : "false");
  }
}

// Page text
setText("locator-game", info.name + " — Select Difficulty");
byId("difficulty-intro").innerHTML = 'Choose a tier before entering <strong style="color:var(--ink)">' +
  info.name + '</strong>. Difficulty is fixed for the session.';
byId("begin-btn").setAttribute("href", info.file);

for (var i = 0; i < options.length; i++) {
  options[i].querySelector(".option__desc").textContent = DIFFICULTY_TEXT[gameId][i];
  (function (level) {
    options[i].addEventListener("click", function () {
      chosen = level;
      setDifficulty(gameId, level);
      showSelection();
    });
  })(LEVELS[i]);
}

// Save the current choice again when starting (covers the "never clicked" case).
byId("begin-btn").addEventListener("click", function () { setDifficulty(gameId, chosen); });
showSelection();
}


function init_statistics() {
/* statistics.js — builds the statistics table and bars from saved records. */

var records = loadRecords();
var totalSessions = 0, modulesPlayed = 0, totalTime = 0, lastPlayed = null, maxPlayed = 0;

for (var i = 0; i < GAME_IDS.length; i++) {
  var r = records[GAME_IDS[i]];
  totalSessions += r.played;
  totalTime += r.totalTime;
  if (r.played > 0) { modulesPlayed += 1; }
  if (r.played > maxPlayed) { maxPlayed = r.played; }
  if (r.lastPlayed !== null && (lastPlayed === null || r.lastPlayed > lastPlayed)) { lastPlayed = r.lastPlayed; }
}

setText("stat-total", String(totalSessions));
setText("stat-modules", modulesPlayed + " / 5");
setText("stat-avg", totalSessions > 0 ? formatTime(totalTime / totalSessions) : "—");
setText("stat-last", lastPlayed !== null ? formatDate(lastPlayed).toUpperCase() : "—");

function bestScoreText(id, r) {
  if (r.played === 0 || r.bestScore === null) { return "—"; }
  if (id === "sequence") { return "Round " + r.bestRound; }
  if ((id === "memory" || id === "sliding") && r.bestMoves !== null) {
    return r.bestScore + " pts (" + r.bestMoves + " moves)";
  }
  return r.bestScore + " pts";
}

function addCell(row, text, isMono) {
  var td = document.createElement("td");
  if (isMono) { td.className = "mono"; }
  td.textContent = text;
  row.appendChild(td);
}

var body = byId("stat-body");
var bars = byId("bar-list");
body.innerHTML = "";
bars.innerHTML = "";

for (var j = 0; j < GAME_IDS.length; j++) {
  var id = GAME_IDS[j];
  var rec = records[id];

  var row = document.createElement("tr");
  addCell(row, GAME_INFO[id].name, false);
  addCell(row, bestScoreText(id, rec), true);
  addCell(row, (id !== "sequence" && rec.bestTime !== null) ? formatTime(rec.bestTime) : "—", true);
  addCell(row, String(rec.played), true);
  addCell(row, rec.lastPlayed !== null ? formatDate(rec.lastPlayed) : "— not yet played", true);
  body.appendChild(row);

  var width = maxPlayed > 0 ? Math.round(rec.played / maxPlayed * 100) : 0;
  var bar = document.createElement("div");
  bar.className = "bar-row";
  bar.innerHTML = '<span class="bar-row__label"></span><span class="bar-row__track"><span class="bar-row__fill" style="width:' +
    width + '%"></span></span><span class="bar-row__value mono"></span>';
  bar.querySelector(".bar-row__label").textContent = GAME_INFO[id].name;
  bar.querySelector(".bar-row__value").textContent = String(rec.played);
  bars.appendChild(bar);
}

// ---- Best session within each game (scores use different scales) ----
var highBody = byId("high-body");
highBody.innerHTML = "";
var rank = 0;
for (var k = 0; k < GAME_IDS.length; k++) {
  var gameId = GAME_IDS[k];
  var history = records[gameId].history;
  if (history.length === 0) { continue; }
  var best = history[0];
  for (var h = 1; h < history.length; h++) {
    if (history[h].score > best.score) { best = history[h]; }
  }
  rank += 1;
  var hRow = document.createElement("tr");
  addCell(hRow, String(rank), true);
  addCell(hRow, GAME_INFO[gameId].name, false);
  addCell(hRow, String(best.score), true);
  addCell(hRow, best.difficulty ? levelLabel(best.difficulty) : "—", true);
  addCell(hRow, formatTime(best.time), true);
  addCell(hRow, best.moves !== null ? String(best.moves) : "—", true);
  addCell(hRow, formatDateFull(best.date), true);
  highBody.appendChild(hRow);
}
if (rank === 0) {
  var emptyRow = document.createElement("tr");
  var emptyCell = document.createElement("td");
  emptyCell.colSpan = 7;
  emptyCell.textContent = "— no sessions recorded yet";
  emptyRow.appendChild(emptyCell);
  highBody.appendChild(emptyRow);
}

}


function init_result() {
/* result.js — shows the session that was just saved by a game. */

var last = loadLastResult();
var playAgain = byId("play-again");

if (last === null) {
  // Opened directly with no saved session.
  setText("result-status", "NO SESSION RECORDED");
  setText("result-title", "Nothing to Show Yet");
  setText("result-message", "Play one of the five modules and your result will appear here.");
  setText("result-time", "—");
  setText("result-score", "—");
  setText("result-rank", "—");
  playAgain.textContent = "Open Dashboard";
  playAgain.setAttribute("href", "dashboard.html");
  byId("result-ref-panel").style.display = "none";
} else {
  var info = GAME_INFO[last.game];
  var name = info.name.toUpperCase();
  var titles = { sudoku: "Grid Solved", memory: "Grid Cleared", sliding: "Puzzle Solved", word: "Words Unscrambled" };

  if (last.completed) {
    setText("result-status", "SESSION COMPLETE — " + name);
    setText("result-title", titles[last.game] || "Session Complete");
  } else if (last.game === "sequence") {
    setText("result-status", "RUN ENDED — " + name);
    setText("result-title", "Run Ended at Round " + last.round);
  } else {
    setText("result-status", "SESSION ENDED — " + name);
    setText("result-title", "No Words Solved");
  }

  if (!last.completed) {   // switch the icon to the error colour / cross
    var icon = byId("result-icon");
    icon.style.borderColor = "var(--error)";
    icon.style.color = "var(--error)";
    byId("result-icon-use").setAttribute("href", "#icon-close");
  }

  setText("result-message", (last.message || "") + " Result logged to this module's history.");
  setText("result-time", formatTime(last.time));
  setText("result-score", String(last.score));
  setText("result-rank", last.isNewBest ? "NEW BEST" : "#" + last.rank + " OF " + last.rankTotal);

  byId("locator-game-link").textContent = info.name;
  byId("locator-game-link").setAttribute("href", info.file);
  playAgain.setAttribute("href", info.hasDifficulty ? "difficulty.html?game=" + last.game : info.file);
  byId("result-ref-panel").style.display = "none";   // hide the prototype "reference only" panel
}
}


function init_reset() {
/* reset.js — "type RESET to confirm" page. */

var records = loadRecords();
var listEl = byId("reset-list");
var inputEl = byId("confirm-input");
var buttonEl = byId("confirm-btn");

listEl.innerHTML = "";
for (var i = 0; i < GAME_IDS.length; i++) {
  var id = GAME_IDS[i];
  var line = document.createElement("span");
  line.textContent = GAME_INFO[id].name + " — ";
  var count = document.createElement("strong");
  count.className = "mono";
  count.textContent = records[id].played + (records[id].played === 1 ? " session" : " sessions");
  line.appendChild(count);
  line.appendChild(document.createTextNode(" will be cleared"));
  listEl.appendChild(line);
}

function isConfirmed() { return inputEl.value.trim() === "RESET"; }

inputEl.addEventListener("input", function () {
  buttonEl.setAttribute("aria-disabled", isConfirmed() ? "false" : "true");
});

buttonEl.addEventListener("click", function () {
  if (!isConfirmed()) { return; }   // ignore clicks until RESET has been typed
  resetAllProgress();
  navigateTo("statistics.html");
});
}


function init_memory() {
/* memory.js — Memory Grid
   Flip two cards: same icon = match, otherwise they flip back.
   Difficulty changes the number of pairs (grid always has 4 columns). */

var MEMORY_ICONS = ["sudoku", "memory", "sequence", "sliding", "word", "dashboard",
                    "stats", "manual", "warn", "check", "timer", "hint"];
var MEMORY_PAIRS = { easy: 8, medium: 10, hard: 12 };   // 4×4, 4×5, 4×6
var MEMORY_ROWS = { easy: 4, medium: 5, hard: 6 };

var difficulty = getDifficulty("memory");
var totalPairs = MEMORY_PAIRS[difficulty];
var cardIcons = [];       // icon name for each card position
var firstIndex = -1;      // index of the first flipped card (or -1)
var lockBoard = false;    // true while two unmatched cards are showing
var moves = 0;
var matchedPairs = 0;
var gameOver = false;
var flipBackTimeout = null;   // pending "flip back" timer

var gridEl = byId("memory-grid");
var timer = createTimer(function (seconds) { setText("time-value", formatTime(seconds)); });

function iconMarkup(name) {
  return '<svg width="22" height="22"><use href="#icon-' + name + '"></use></svg>';
}

function updateReadouts() {
  setText("moves-value", pad2(moves));
  setText("matched-value", matchedPairs + "/" + totalPairs);
}

function startGame() {
  clearTimeout(flipBackTimeout);   // cancel a pending flip-back from the old grid
  timer.reset();
  moves = 0;
  matchedPairs = 0;
  firstIndex = -1;
  lockBoard = false;
  gameOver = false;
  difficulty = getDifficulty("memory");
  totalPairs = MEMORY_PAIRS[difficulty];

  // Pick icons, double them to make pairs, then shuffle.
  var icons = shuffleArray(MEMORY_ICONS).slice(0, totalPairs);
  cardIcons = shuffleArray(icons.concat(icons));

  gridEl.innerHTML = "";
  for (var i = 0; i < cardIcons.length; i++) {
    var card = document.createElement("div");
    card.className = "memory-card";
    card.textContent = "?";
    card.setAttribute("data-index", i);
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", "Face-down card " + (i + 1));
    card.setAttribute("tabindex", "0");
    gridEl.appendChild(card);
  }
  setText("difficulty-tag", levelLabel(difficulty).toUpperCase() + " · 4×" + MEMORY_ROWS[difficulty]);
  updateReadouts();
  showMessage("Flip a card to begin.", false);
}

function showFace(index) {
  var card = gridEl.children[index];
  card.className = "memory-card memory-card--revealed";
  card.setAttribute("aria-label", "Revealed card: " + cardIcons[index]);
  card.innerHTML = iconMarkup(cardIcons[index]);
}

function hideFace(index) {
  var card = gridEl.children[index];
  card.className = "memory-card";
  card.setAttribute("aria-label", "Face-down card " + (index + 1));
  card.textContent = "?";
}

function markMatched(index) {
  gridEl.children[index].className = "memory-card memory-card--matched";
  gridEl.children[index].setAttribute("aria-label", "Matched card: " + cardIcons[index]);
}

function calculateScore() {
  // 1000 minus penalties for moves and time, never below 50.
  return Math.max(50, 1000 - moves * 10 - timer.getSeconds() * 2);
}

function handleCardClick(index) {
  if (gameOver || lockBoard) { return; }
  var card = gridEl.children[index];
  if (card.className !== "memory-card") { return; }  // already face-up or matched

  timer.start();
  showFace(index);

  if (firstIndex === -1) {        // first card of a pair
    firstIndex = index;
    return;
  }

  // second card of a pair
  moves += 1;
  var secondIndex = index;
  if (cardIcons[firstIndex] === cardIcons[secondIndex]) {
    markMatched(firstIndex);
    markMatched(secondIndex);
    matchedPairs += 1;
    firstIndex = -1;
    updateReadouts();
    showMessage("Match found.", false);
    if (matchedPairs === totalPairs) { winGame(); }
  } else {
    lockBoard = true;
    var a = firstIndex;
    firstIndex = -1;
    updateReadouts();
    showMessage("No match — try again.", true);
    flipBackTimeout = setTimeout(function () {
      hideFace(a);
      hideFace(secondIndex);
      lockBoard = false;
    }, 800);
  }
}

function winGame() {
  gameOver = true;
  timer.stop();
  var result = {
    game: "memory", difficulty: difficulty, completed: true,
    score: calculateScore(), time: timer.getSeconds(), moves: moves, round: null,
    message: "All " + totalPairs + " pairs matched in " + moves + " moves."
  };
  finishSession(result, "Grid cleared! Opening result…");
}

// ---- Events ----
gridEl.addEventListener("click", function (event) {
  var card = event.target.closest(".memory-card");
  if (card && gridEl.contains(card)) { handleCardClick(Number(card.getAttribute("data-index"))); }
});
gridEl.addEventListener("keydown", function (event) {
  if (event.key !== "Enter" && event.key !== " ") { return; }
  var card = event.target.closest(".memory-card");
  if (card) { event.preventDefault(); handleCardClick(Number(card.getAttribute("data-index"))); }
});
byId("restart-btn").addEventListener("click", startGame);

startGame();
}


function init_sudoku() {
/* sudoku.js — Sudoku Lite (9×9)
   Uses ONE predefined solution. Difficulty only changes how many cells are
   given at the start (each starting grid has exactly one valid solution).
   Every number you enter is checked against the stored solution. */

var SOLUTION = "534678912672195348198342567859761423426853791713924856961537284287419635345286179";
var PUZZLES = {
  easy:   "530070000600195308198002067800060003400803001703924056060000284000419605005286079",
  medium: "530070000600195000098000060800060003400803001700020006060000280000419005000080079",
  hard:   "000078012000100000090002007000060000406050001003000850901037080200409030300000000"
};
var BASE_SCORE = 1000;

var difficulty = getDifficulty("sudoku");
var given = [];        // true if the cell came with the puzzle (locked)
var values = [];       // current number in each cell (0 = empty)
var hinted = [];       // true if the cell was filled by a hint
var selected = -1;     // index of the selected cell (-1 = none)
var mistakes = 0;
var hintsUsed = 0;
var started = false;
var gameOver = false;

var gridEl = byId("sudoku-grid");
var timer = createTimer(function (seconds) {
  setText("time-value", formatTime(seconds));
  setText("score-value", String(calculateScore()));
});

function solutionAt(index) { return Number(SOLUTION.charAt(index)); }

function calculateScore() {
  // 1000 minus 1/second, 25 per wrong entry, 50 per hint. Never below 50.
  return Math.max(50, BASE_SCORE - timer.getSeconds() - mistakes * 25 - hintsUsed * 50);
}

// A Sudoku conflict exists when the same non-empty number appears
// elsewhere in the cell's row, column, or 3x3 box.
function isWrong(index) {
  var value = values[index];
  if (value === 0) { return false; }
  var row = Math.floor(index / 9);
  var col = index % 9;
  var boxRow = Math.floor(row / 3) * 3;
  var boxCol = Math.floor(col / 3) * 3;

  for (var i = 0; i < 9; i++) {
    var rowIndex = row * 9 + i;
    var colIndex = i * 9 + col;
    if (rowIndex !== index && values[rowIndex] === value) { return true; }
    if (colIndex !== index && values[colIndex] === value) { return true; }
  }
  for (var r = boxRow; r < boxRow + 3; r++) {
    for (var c = boxCol; c < boxCol + 3; c++) {
      var boxIndex = r * 9 + c;
      if (boxIndex !== index && values[boxIndex] === value) { return true; }
    }
  }
  return false;
}

// Repaint one cell from the data arrays.
function drawCell(index) {
  var cell = gridEl.children[index];
  var cls = "cell";
  if (given[index]) { cls += " cell--given"; }
  else if (isWrong(index)) { cls += " cell--conflict"; }
  else if (hinted[index]) { cls += " cell--success"; }
  if (index === selected) { cls += " cell--selected"; }
  cell.className = cls;
  cell.setAttribute("role", "gridcell");
  cell.setAttribute("aria-label", "Row " + (Math.floor(index / 9) + 1) + ", column " + (index % 9 + 1) + ", " + (values[index] === 0 ? "empty" : "value " + values[index]) + (given[index] ? ", fixed" : ""));
  cell.textContent = values[index] === 0 ? "" : values[index];
}

function updateReadouts() {
  setText("conflicts-value", pad2(mistakes));
  setText("score-value", String(calculateScore()));
}

function startGame() {
  timer.reset();
  difficulty = getDifficulty("sudoku");
  var puzzle = PUZZLES[difficulty];
  given = []; values = []; hinted = [];
  gridEl.innerHTML = "";
  for (var i = 0; i < 81; i++) {
    var n = Number(puzzle.charAt(i));
    given.push(n !== 0);
    values.push(n);
    hinted.push(false);
    var cell = document.createElement("div");
    cell.setAttribute("data-index", i);
    gridEl.appendChild(cell);
    drawCell(i);
  }
  selected = -1;
  mistakes = 0;
  hintsUsed = 0;
  started = false;
  gameOver = false;
  setText("difficulty-tag", levelLabel(difficulty).toUpperCase() + " · 9×9");
  updateReadouts();
  showMessage("Select a cell, then type or tap a number.", false);
}

function beginTimerOnce() {
  if (!started) { started = true; timer.start(); }
}

function selectCell(index) {
  if (gameOver) { return; }
  var old = selected;
  selected = index;
  if (old !== -1) { drawCell(old); }
  drawCell(index);
}

function isComplete() {
  for (var i = 0; i < 81; i++) {
    if (values[i] === 0 || isWrong(i)) { return false; }
  }
  return true;
}

function enterNumber(number) {   // number 1-9, or 0 to erase
  if (gameOver) { return; }
  if (selected === -1) { showMessage("Select a cell first.", true); return; }
  if (given[selected]) { showMessage("That cell is locked.", true); return; }
  beginTimerOnce();

  values[selected] = number;
  hinted[selected] = false;
  if (number === 0) {
    showMessage("Cell cleared.", false);
  } else if (isWrong(selected)) {
    mistakes += 1;
    showMessage("Conflict — check this row, column, or 3×3 box.", true);
  } else {
    showMessage("Number entered.", false);
  }
  // Redraw every cell so both sides of a duplicate are marked.
  for (var i = 0; i < 81; i++) { drawCell(i); }
  updateReadouts();
  if (isComplete()) { winGame(); }
}

function useHint() {
  if (gameOver) { return; }
  var target = selected;
  // use the selected cell if it is editable and not already correct, else the first unsolved cell
  if (target === -1 || given[target] || values[target] === solutionAt(target)) {
    target = -1;
    for (var i = 0; i < 81; i++) {
      if (values[i] !== solutionAt(i)) { target = i; break; }
    }
  }
  if (target === -1) { return; }
  beginTimerOnce();
  hintsUsed += 1;
  values[target] = solutionAt(target);
  hinted[target] = true;
  selectCell(target);
  drawCell(target);
  updateReadouts();
  showMessage("Hint used: −50 points.", true);
  if (isComplete()) { winGame(); }
}

function checkGrid() {
  if (gameOver) { return; }
  var empty = 0, wrong = 0;
  for (var i = 0; i < 81; i++) {
    if (values[i] === 0) { empty += 1; }
    else if (isWrong(i)) { wrong += 1; }
  }
  if (wrong === 0 && empty === 0) { winGame(); return; }
  showMessage(empty + " empty and " + wrong + " conflicting cell(s) remaining.", wrong > 0);
}

function winGame() {
  gameOver = true;
  timer.stop();
  var result = {
    game: "sudoku", difficulty: difficulty, completed: true,
    score: calculateScore(), time: timer.getSeconds(), moves: null, round: null,
    message: "Every row, column, and 3×3 box is valid (" + mistakes + " incorrect entries, " + hintsUsed + " hints)."
  };
  finishSession(result, "Grid solved! Opening result…");
}

// ---- Events ----
gridEl.addEventListener("click", function (event) {
  var cell = event.target.closest(".cell");
  if (cell && gridEl.contains(cell)) { selectCell(Number(cell.getAttribute("data-index"))); }
});

byId("number-pad").addEventListener("click", function (event) {
  var button = event.target.closest("button");
  if (!button) { return; }
  var label = button.textContent.trim();
  enterNumber(label === "⌫" ? 0 : Number(label));
});

document.addEventListener("keydown", function (event) {
  if (event.target && event.target.tagName === "INPUT") { return; }
  if (event.key >= "1" && event.key <= "9") { enterNumber(Number(event.key)); }
  else if (event.key === "Backspace" || event.key === "Delete" || event.key === "0") { enterNumber(0); }
  else if (event.key.indexOf("Arrow") === 0 && selected !== -1) {
    var row = Math.floor(selected / 9), col = selected % 9;
    if (event.key === "ArrowUp" && row > 0) { row -= 1; }
    if (event.key === "ArrowDown" && row < 8) { row += 1; }
    if (event.key === "ArrowLeft" && col > 0) { col -= 1; }
    if (event.key === "ArrowRight" && col < 8) { col += 1; }
    event.preventDefault();
    selectCell(row * 9 + col);
  }
});

byId("hint-btn").addEventListener("click", useHint);
byId("check-btn").addEventListener("click", checkGrid);
byId("restart-btn").addEventListener("click", startGame);

startGame();
}


function init_sliding() {
/* sliding.js — Sliding Puzzle (4×4, tiles 1-15 + one blank)
   The board starts solved and is scrambled with random legal moves,
   so every puzzle is guaranteed to be solvable.
   Difficulty = how many scramble moves are made. */

var SIZE = 4;
var SHUFFLE_MOVES = { easy: 30, medium: 80, hard: 200 };

var difficulty = getDifficulty("sliding");
var board = [];         // 16 numbers; 0 means the blank space
var moves = 0;
var started = false;    // timer starts on the first player move
var gameOver = false;

var gridEl = byId("sliding-grid");
var timer = createTimer(function (seconds) { setText("time-value", formatTime(seconds)); });

function solvedBoard() {
  var list = [];
  for (var i = 1; i < SIZE * SIZE; i++) { list.push(i); }
  list.push(0);
  return list;
}

// Returns the board positions that touch position "index" (up, down, left, right).
function neighbours(index) {
  var row = Math.floor(index / SIZE), col = index % SIZE, list = [];
  if (row > 0) { list.push(index - SIZE); }
  if (row < SIZE - 1) { list.push(index + SIZE); }
  if (col > 0) { list.push(index - 1); }
  if (col < SIZE - 1) { list.push(index + 1); }
  return list;
}

function swapWithBlank(index) {
  var blank = board.indexOf(0);
  board[blank] = board[index];
  board[index] = 0;
}

function isSolved() {
  var goal = solvedBoard();
  for (var i = 0; i < goal.length; i++) {
    if (board[i] !== goal[i]) { return false; }
  }
  return true;
}

function scrambleBoard(count) {
  board = solvedBoard();
  var previousBlank = -1;
  for (var i = 0; i < count; i++) {
    var blank = board.indexOf(0);
    var options = neighbours(blank);
    var choice = options[Math.floor(Math.random() * options.length)];
    if (choice === previousBlank && options.length > 1) { i -= 1; continue; } // don't undo last move
    previousBlank = blank;
    swapWithBlank(choice);
  }
  if (isSolved()) { scrambleBoard(count); }   // very unlikely, but never start solved
}

function drawBoard() {
  gridEl.innerHTML = "";
  for (var i = 0; i < board.length; i++) {
    var tile = document.createElement("div");
    tile.setAttribute("data-index", i);
    if (board[i] === 0) {
      tile.className = "tile tile--blank";
      tile.setAttribute("aria-label", "Empty space");
    } else {
      tile.className = "tile";
      tile.setAttribute("aria-label", "Tile " + board[i]);
      tile.textContent = board[i];
      tile.setAttribute("role", "button");
      tile.setAttribute("tabindex", "0");
    }
    gridEl.appendChild(tile);
  }
}

function startGame() {
  timer.reset();
  difficulty = getDifficulty("sliding");
  moves = 0;
  started = false;
  gameOver = false;
  scrambleBoard(SHUFFLE_MOVES[difficulty]);
  drawBoard();
  setText("moves-value", pad2(moves));
  setText("difficulty-tag", levelLabel(difficulty).toUpperCase() + " · 4×4 GRID");
  showMessage("Click a tile next to the blank space to slide it.", false);
}

function calculateScore() {
  // 1000 minus penalties for moves and time, never below 50.
  return Math.max(50, 1000 - moves * 5 - timer.getSeconds());
}

function handleTileClick(index) {
  if (gameOver) { return; }
  var blank = board.indexOf(0);
  if (board[index] === 0 || neighbours(blank).indexOf(index) === -1) {
    showMessage("That tile can't move — it must touch the blank space.", true);
    return;
  }

  if (!started) { started = true; timer.start(); }
  swapWithBlank(index);
  moves += 1;
  drawBoard();
  setText("moves-value", pad2(moves));
  showMessage("Tile moved.", false);

  if (isSolved()) { winGame(); }
}

function winGame() {
  gameOver = true;
  timer.stop();
  var result = {
    game: "sliding", difficulty: difficulty, completed: true,
    score: calculateScore(), time: timer.getSeconds(), moves: moves, round: null,
    message: "Puzzle solved in " + moves + " moves."
  };
  finishSession(result, "Puzzle solved! Opening result…");
}

// ---- Events ----
gridEl.addEventListener("click", function (event) {
  var tile = event.target.closest(".tile");
  if (tile && gridEl.contains(tile)) { handleTileClick(Number(tile.getAttribute("data-index"))); }
});
gridEl.addEventListener("keydown", function (event) {
  if (event.key !== "Enter" && event.key !== " ") { return; }
  var tile = event.target.closest(".tile");
  if (tile) { event.preventDefault(); handleTileClick(Number(tile.getAttribute("data-index"))); }
});
byId("restart-btn").addEventListener("click", startGame);

startGame();
}


function init_word() {
/* word-scramble.js — Word Scramble
   5 words per session. Correct word = +100, a hint costs 10 (charged when used), skip = 0. */

var WORD_BANK = {
  easy: [["RIVER","GEOGRAPHY"],["OCEAN","GEOGRAPHY"],["CLOUD","COMPUTING"],["INPUT","COMPUTING"],
         ["LOGIC","PUZZLES"],["TILES","PUZZLES"],["CLOCK","OBJECTS"],["PAPER","OBJECTS"]],
  medium: [["DESERT","GEOGRAPHY"],["VOLCANO","GEOGRAPHY"],["BROWSER","COMPUTING"],["NETWORK","COMPUTING"],
           ["PUZZLES","PUZZLES"],["PATTERN","PUZZLES"],["LIBRARY","PLACES"],["PLANNER","OBJECTS"]],
  hard: [["MOUNTAIN","GEOGRAPHY"],["PENINSULA","GEOGRAPHY"],["ALGORITHM","COMPUTING"],["JAVASCRIPT","COMPUTING"],
         ["STRATEGY","PUZZLES"],["DEDUCTION","PUZZLES"],["UNIVERSITY","PLACES"],["KEYBOARD","COMPUTING"]]
};
var TOTAL_ROUNDS = 5;
var POINTS_PER_WORD = 100;
var HINT_PENALTY = 10;

var difficulty = getDifficulty("word");
var words = [];          // the 5 words chosen for this session
var round = 0;           // 0-based index of the current word
var score = 0;
var solvedCount = 0;
var hintUsed = false;
var gameOver = false;

var tilesEl = byId("scramble-tiles");
var inputEl = byId("word-input");
var timer = createTimer(function (seconds) { setText("time-value", formatTime(seconds)); });

function scrambleWord(word) {
  var scrambled = word;
  var tries = 0;
  while (scrambled === word && tries < 20) {
    scrambled = shuffleArray(word.split("")).join("");
    tries += 1;
  }
  // Guarantee a different order if random shuffles repeatedly return the original.
  if (scrambled === word && word.length > 1) {
    scrambled = word.slice(1) + word.charAt(0);
  }
  return scrambled;
}

function updateReadouts() {
  setText("score-value", String(score).padStart(3, "0"));
  setText("round-value", Math.min(round + 1, TOTAL_ROUNDS) + "/" + TOTAL_ROUNDS);
}

function showRound() {
  var word = words[round][0];
  var scrambled = scrambleWord(word);
  tilesEl.innerHTML = "";
  for (var i = 0; i < scrambled.length; i++) {
    var tile = document.createElement("div");
    tile.className = "letter-tile";
    tile.textContent = scrambled.charAt(i);
    tilesEl.appendChild(tile);
  }
  hintUsed = false;
  setText("hint-line", "");
  inputEl.value = "";
  inputEl.focus();
  updateReadouts();
}

function startGame() {
  timer.reset();
  difficulty = getDifficulty("word");
  words = shuffleArray(WORD_BANK[difficulty]).slice(0, TOTAL_ROUNDS);
  round = 0;
  score = 0;
  solvedCount = 0;
  gameOver = false;
  setText("difficulty-tag", levelLabel(difficulty).toUpperCase() + " · " + TOTAL_ROUNDS + " WORDS");
  showMessage("Type your answer and press Enter.", false);
  showRound();
}

function nextRound() {
  round += 1;
  if (round >= TOTAL_ROUNDS) { endGame(); } else { showRound(); }
}

function submitAnswer() {
  if (gameOver) { return; }
  var answer = inputEl.value.trim().toUpperCase();
  if (answer === "") { showMessage("Type a word first.", true); return; }
  timer.start();

  if (answer === words[round][0]) {
    score += POINTS_PER_WORD;   // a hint was already charged when it was revealed
    solvedCount += 1;
    showMessage("Correct! +" + POINTS_PER_WORD + " points.", false);
    nextRound();
  } else {
    showMessage("Not quite — try again.", true);
    inputEl.select();
  }
  updateReadouts();
}

function revealHint() {
  if (gameOver || hintUsed) { return; }
  hintUsed = true;
  timer.start();
  var word = words[round][0];
  setText("hint-line", "CATEGORY: " + words[round][1] + " · STARTS WITH " + word.charAt(0));
  // mark the first matching tile as "hinted"
  for (var i = 0; i < tilesEl.children.length; i++) {
    if (tilesEl.children[i].textContent === word.charAt(0)) {
      tilesEl.children[i].className = "letter-tile letter-tile--filled";
      break;
    }
  }
  score = Math.max(0, score - HINT_PENALTY);
  updateReadouts();
  showMessage("Hint used: −" + HINT_PENALTY + " points.", true);
}

function skipWord() {
  if (gameOver) { return; }
  timer.start();
  showMessage("Skipped — the word was " + words[round][0] + ".", true);
  nextRound();
  updateReadouts();
}

function endGame() {
  gameOver = true;
  timer.stop();
  updateReadouts();
  var result = {
    game: "word", difficulty: difficulty, completed: true,
    score: score, time: timer.getSeconds(), moves: null, round: null,
    message: "Session finished. You solved " + solvedCount + " of " + TOTAL_ROUNDS + " words."
  };
  finishSession(result, "Session complete! Opening result…");
}

// ---- Events ----
byId("submit-btn").addEventListener("click", submitAnswer);
byId("hint-btn").addEventListener("click", revealHint);
byId("skip-btn").addEventListener("click", skipWord);
byId("restart-btn").addEventListener("click", startGame);
inputEl.addEventListener("keydown", function (event) {
  if (event.key === "Enter") { submitAnswer(); }
});

startGame();
}


function init_sequence() {
/* sequence.js — Sequence Puzzle
   Endless run: each round shows 6 numbers with one missing.
   Type the missing number. 3 lives; a wrong answer costs 1 life.
   Score = 100 per correct round. Patterns get harder as rounds go up. */

var START_LIVES = 3;
// Difficulty: easy starts with simple patterns, hard uses every pattern from round 1.
var POINTS_BY_LEVEL = { easy: 100, medium: 150, hard: 200 };
var START_TIER = { easy: 0, medium: 1, hard: 2 };   // pattern tier a run starts at

var difficulty = getDifficulty("sequence");
var POINTS_PER_ROUND = POINTS_BY_LEVEL[difficulty];

var round = 1;
var lives = START_LIVES;
var score = 0;
var answer = 0;          // the correct missing number
var gameOver = false;

var tilesEl = byId("sequence-tiles");
var inputEl = byId("sequence-input");
var timer = createTimer(null);   // runs silently so the session time can be saved

function randomInt(min, max) {   // whole number from min to max (inclusive)
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Each pattern builder returns an array of 6 numbers.
function arithmetic() {
  var start = randomInt(1, 20), step = randomInt(2, 9), list = [];
  for (var i = 0; i < 6; i++) { list.push(start + step * i); }
  return list;
}
function squares() {
  var offset = randomInt(1, 6), list = [];
  for (var i = 0; i < 6; i++) { list.push((offset + i) * (offset + i)); }
  return list;
}
function geometric() {
  var start = randomInt(1, 4), ratio = randomInt(2, 3), list = [start];
  for (var i = 1; i < 6; i++) { list.push(list[i - 1] * ratio); }
  return list;
}
function growingStep() {          // +1, +2, +3, +4 ...
  var list = [randomInt(1, 10)];
  for (var i = 1; i < 6; i++) { list.push(list[i - 1] + i); }
  return list;
}
function alternating() {          // +a, +b, +a, +b ...
  var a = randomInt(2, 6), b = randomInt(7, 12), list = [randomInt(1, 10)];
  for (var i = 1; i < 6; i++) { list.push(list[i - 1] + (i % 2 === 1 ? a : b)); }
  return list;
}
function fibonacciLike() {        // each term = sum of the previous two
  var list = [randomInt(1, 4), randomInt(1, 5)];
  for (var i = 2; i < 6; i++) { list.push(list[i - 1] + list[i - 2]); }
  return list;
}

function pickPattern() {
  // tier 0 = basic patterns, 1 = adds geometric/growing, 2 = adds alternating/fibonacci.
  // The tier goes up with the round number, starting from the chosen difficulty.
  var tier = START_TIER[difficulty];
  if (round >= 4) { tier += 1; }
  if (round >= 7) { tier += 1; }
  var pool = [arithmetic, squares];
  if (tier >= 1) { pool = pool.concat([geometric, growingStep]); }
  if (tier >= 2) { pool = pool.concat([alternating, fibonacciLike]); }
  return pool[randomInt(0, pool.length - 1)]();
}

function showPuzzle() {
  var list = pickPattern();
  var hiddenIndex = randomInt(2, 5);    // never hide the first two numbers
  answer = list[hiddenIndex];

  tilesEl.innerHTML = "";
  for (var i = 0; i < list.length; i++) {
    var tile = document.createElement("div");
    tile.className = "letter-tile";
    tile.style.width = "auto";
    tile.style.minWidth = "44px";
    tile.style.padding = "0 0.6rem";
    if (i === hiddenIndex) {
      tile.className = "letter-tile letter-tile--filled";
      tile.textContent = "?";
    } else {
      tile.textContent = list[i];
    }
    tilesEl.appendChild(tile);
  }
  inputEl.value = "";
  inputEl.focus();
}

function bestRoundSaved() {
  var best = loadRecords().sequence.bestRound;
  return best === null ? 0 : best;
}

function updateReadouts() {
  setText("round-value", pad2(round));
  setText("lives-value", String(lives));
  setText("best-value", pad2(Math.max(bestRoundSaved(), gameOver ? round : 0)));
  setText("progress-label", "ROUND " + round + " OF ∞ · " + levelLabel(difficulty).toUpperCase());
  byId("progress-fill").style.width = Math.min(100, (round % 10 === 0 ? 10 : round % 10) * 10) + "%";
}

function startGame() {
  timer.reset();
  difficulty = getDifficulty("sequence");
  POINTS_PER_ROUND = POINTS_BY_LEVEL[difficulty];
  round = 1;
  lives = START_LIVES;
  score = 0;
  gameOver = false;
  showMessage("Type the missing number and press Enter.", false);
  updateReadouts();
  showPuzzle();
}

function submitAnswer() {
  if (gameOver) { return; }
  var text = inputEl.value.trim();
  if (text === "" || isNaN(Number(text))) {
    showMessage("Enter a number first.", true);
    return;
  }
  timer.start();

  if (Number(text) === answer) {
    score += POINTS_PER_ROUND;
    round += 1;
    showMessage("Correct! +" + POINTS_PER_ROUND + " points.", false);
    updateReadouts();
    showPuzzle();
  } else {
    lives -= 1;
    updateReadouts();
    if (lives <= 0) {
      endRun("Out of lives. The missing number was " + answer + ".");
    } else {
      showMessage("Incorrect — " + lives + (lives === 1 ? " life" : " lives") + " left.", true);
      inputEl.select();
    }
  }
}

function endRun(reason) {
  if (gameOver) { return; }
  gameOver = true;
  timer.stop();
  updateReadouts();
  var result = {
    game: "sequence", difficulty: difficulty, completed: false,   // a run always ends in a "fail" state
    score: score, time: timer.getSeconds(), moves: null, round: round,
    message: "Run ended at Round " + round + ". " + (reason || "")
  };
  finishSession(result, reason + " Opening result…");
}

// ---- Events ----
byId("submit-btn").addEventListener("click", submitAnswer);
byId("restart-btn").addEventListener("click", startGame);
byId("end-btn").addEventListener("click", function () { endRun("Run ended by player."); });
inputEl.addEventListener("keydown", function (event) {
  if (event.key === "Enter") { submitAnswer(); }
});

startGame();
}

var PAGE_KEYS = {
  "index.html":"home", "dashboard.html":"dashboard", "difficulty.html":"difficulty",
  "statistics.html":"statistics", "result.html":"result", "how-to-play.html":"manual",
  "reset-confirm.html":"reset", "memory.html":"memory", "sudoku.html":"sudoku",
  "sliding.html":"sliding", "word-scramble.html":"word", "sequence.html":"sequence"
};
var ACTIVE_VIEW = "home";

function resolveViewFromUrl() {
  var params = new URLSearchParams(window.location.search);
  var view = params.get("view");
  if (view && document.getElementById("tpl-" + view)) return view;
  var path = window.location.pathname.toLowerCase();
  if (path.endsWith("/dashboard.html")) return "dashboard";
  if (path.endsWith("/difficulty.html")) return "difficulty";
  if (path.endsWith("/statistics.html")) return "statistics";
  if (path.endsWith("/result.html")) return "result";
  if (path.endsWith("/how-to-play.html")) return "manual";
  if (path.endsWith("/reset-confirm.html")) return "reset";
  if (path.endsWith("/memory.html")) return "memory";
  if (path.endsWith("/sudoku.html")) return "sudoku";
  if (path.endsWith("/sliding.html")) return "sliding";
  if (path.endsWith("/word-scramble.html")) return "word";
  if (path.endsWith("/sequence.html")) return "sequence";
  return "home";
}
function navigateTo(target, replace) {
  var url = new URL(target, window.location.href);
  var path = url.pathname.toLowerCase();
  var view = "home";
  Object.keys(PAGE_KEYS).forEach(function (name) {
    if (path.endsWith("/" + name) || path.endsWith(name)) view = PAGE_KEYS[name];
  });
  if (path.endsWith("/games/memory.html")) view = "memory";
  if (path.endsWith("/games/sudoku.html")) view = "sudoku";
  if (path.endsWith("/games/sliding.html")) view = "sliding";
  if (path.endsWith("/games/word-scramble.html")) view = "word";
  if (path.endsWith("/games/sequence.html")) view = "sequence";
  var params = new URLSearchParams(url.search);
  params.set("view", view);
  var next = window.location.pathname + "?" + params.toString();
  if (replace) history.replaceState({}, "", next); else history.pushState({}, "", next);
  renderView(view);
}
function renderView(view) {
  ACTIVE_VIEW = view;
  var template = document.getElementById("tpl-" + view) || document.getElementById("tpl-home");
  document.getElementById("app").innerHTML = template.innerHTML;
  var initializers = {
    dashboard:init_dashboard, difficulty:init_difficulty, statistics:init_statistics,
    result:init_result, reset:init_reset, memory:init_memory, sudoku:init_sudoku,
    sliding:init_sliding, word:init_word, sequence:init_sequence
  };
  if (initializers[view]) initializers[view]();
  window.scrollTo(0, 0);
  document.title = ({
    home:"Logic Puzzle Arena", dashboard:"Games — Logic Puzzle Arena",
    difficulty:"Select Difficulty — Logic Puzzle Arena",
    statistics:"Statistics — Logic Puzzle Arena", result:"Session Result — Logic Puzzle Arena",
    manual:"How to Play — Logic Puzzle Arena", reset:"Reset Progress — Logic Puzzle Arena",
    memory:"Memory Grid — Logic Puzzle Arena", sudoku:"Sudoku Lite — Logic Puzzle Arena",
    sliding:"Sliding Puzzle — Logic Puzzle Arena", word:"Word Scramble — Logic Puzzle Arena",
    sequence:"Sequence Puzzle — Logic Puzzle Arena"
  })[view] || "Logic Puzzle Arena";
}
document.addEventListener("click", function(event) {
  var link = event.target.closest("a[href]");
  if (!link) return;
  var href = link.getAttribute("href");
  if (!href || href.charAt(0) === "#" && href.length > 1) return;
  if (/^(https?:|mailto:|tel:|javascript:)/i.test(href)) return;
  event.preventDefault();
  navigateTo(href);
});
window.addEventListener("popstate", function() { renderView(resolveViewFromUrl()); });
document.addEventListener("DOMContentLoaded", function() {
  var view = resolveViewFromUrl();
  if (!new URLSearchParams(location.search).get("view")) {
    history.replaceState({}, "", location.pathname + "?view=" + view + (location.search ? "&" + location.search.slice(1) : ""));
  }
  renderView(view);
});
