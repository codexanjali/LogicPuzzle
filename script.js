
const app = document.getElementById("app");

let currentGame = "";
let difficulty = "Easy";
let score = 0;
let moves = 0;
let seconds = 0;
let timer = null;

let stats = JSON.parse(localStorage.getItem("puzzleStats")) || {
    played: 0,
    completed: 0,
    bestScore: 0
};

function saveStats(completed) {
    stats.played++;

    if (completed) {
        stats.completed++;
    }

    stats.bestScore = Math.max(stats.bestScore, score);

    localStorage.setItem("puzzleStats", JSON.stringify(stats));
}

function startTimer() {
    clearInterval(timer);
    seconds = 0;

    timer = setInterval(() => {
        seconds++;
        const time = document.getElementById("time");

        if (time) {
            time.textContent = seconds + " sec";
        }
    }, 1000);
}

function stopTimer() {
    clearInterval(timer);
}

function showHome() {
    stopTimer();

    app.innerHTML = `
        <section class="hero">
            <div class="hero-content">
                <span class="kicker">5 Games · 1 Place to Play</span>
                <h1>A little challenge for your brain.</h1>
                <p>
                    Play quick puzzles that test your memory,
                    logic and problem-solving skills.
                    No account needed.
                </p>
                <button class="btn" onclick="showGames()">Choose a Game →</button>
            </div>

            <div class="puzzle-art">
                <span>4</span><span>2</span><span>7</span>
                <span>1</span><span>?</span><span>3</span>
                <span>8</span><span>5</span><span>6</span>
            </div>
        </section>
    `;
}

const games = [
    {
        id: "sudoku",
        icon: "▦",
        name: "Sudoku Lite",
        description: "Fill the grid using numbers without repeating them."
    },
    {
        id: "memory",
        icon: "▣",
        name: "Memory Grid",
        description: "Find matching pairs by remembering card positions."
    },
    {
        id: "sequence",
        icon: "123",
        name: "Sequence Puzzle",
        description: "Find the missing number in a number sequence."
    },
    {
        id: "sliding",
        icon: "▤",
        name: "Sliding Puzzle",
        description: "Arrange the numbers in the correct order."
    },
    {
        id: "word",
        icon: "Aa",
        name: "Word Scramble",
        description: "Unscramble the letters to find the hidden word."
    }
];

function showGames() {
    stopTimer();

    let cards = "";

    games.forEach(game => {
        cards += `
            <div class="game-card">
                <div class="game-icon">${game.icon}</div>
                <h3>${game.name}</h3>
                <p>${game.description}</p>
                <button class="btn" onclick="chooseDifficulty('${game.id}')">
                    Play Game →
                </button>
            </div>
        `;
    });

    app.innerHTML = `
        <div class="section-title">
            <span class="kicker">Game Library</span>
            <h1>Choose Your Challenge</h1>
            <p>Select a game and test your skills.</p>
        </div>

        <div class="game-grid">${cards}</div>
    `;
}

function chooseDifficulty(game) {
    currentGame = game;

    app.innerHTML = `
        <div class="panel">
            <span class="kicker">Game Setup</span>
            <h2>Select Difficulty</h2>
            <p>Choose the level you want to play.</p>

            <div class="info-row">
                <strong>Selected Game</strong>
                <span>${getGameName(game)}</span>
            </div>

            <select id="difficulty">
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
            </select>

            <br><br>

            <button class="btn" onclick="startSelectedGame()">
                Start Game →
            </button>

            <button class="btn secondary" onclick="showGames()">
                Back
            </button>
        </div>
    `;
}

function getGameName(id) {
    const game = games.find(item => item.id === id);
    return game ? game.name : "Puzzle";
}

function startSelectedGame() {
    difficulty = document.getElementById("difficulty").value;
    score = 0;
    moves = 0;

    if (currentGame === "memory") startMemory();
    if (currentGame === "sequence") startSequence();
    if (currentGame === "sliding") startSliding();
    if (currentGame === "word") startWord();
    if (currentGame === "sudoku") startSudoku();
}

function gameLayout(title, content) {
    app.innerHTML = `
        <section class="panel game-area">
            <span class="kicker">${difficulty} Level</span>
            <h2>${title}</h2>

            <div class="game-info">
                <span>Score: <b id="score">0</b></span>
                <span>Moves: <b id="moves">0</b></span>
                <span>Time: <b id="time">0 sec</b></span>
            </div>

            ${content}

            <p id="message" class="message"></p>

            <button class="btn secondary" onclick="showGames()">
                Exit Game
            </button>
        </section>
    `;

    startTimer();
}

function updateScore(points) {
    score += points;

    const scoreElement = document.getElementById("score");

    if (scoreElement) {
        scoreElement.textContent = score;
    }
}

function updateMoves() {
    moves++;

    const movesElement = document.getElementById("moves");

    if (movesElement) {
        movesElement.textContent = moves;
    }
}

function finishGame(won, message) {
    stopTimer();
    saveStats(won);

    app.innerHTML = `
        <div class="panel">
            <span class="kicker">Game Result</span>
            <h1>${won ? "Puzzle Completed!" : "Game Over"}</h1>

            <p>${message}</p>

            <div class="stats-grid">
                <div class="stat-card">
                    <h2>${score}</h2>
                    <p>Score</p>
                </div>

                <div class="stat-card">
                    <h2>${moves}</h2>
                    <p>Moves</p>
                </div>

                <div class="stat-card">
                    <h2>${seconds}s</h2>
                    <p>Time</p>
                </div>
            </div>

            <button class="btn" onclick="showGames()">Play Again</button>
            <button class="btn secondary" onclick="showHome()">Home</button>
        </div>
    `;
}

// ---------------- MEMORY GRID ----------------

let memoryCards = [];
let firstCard = null;
let lockCards = false;
let matchedCards = 0;

function startMemory() {
    const pairs = difficulty === "Easy" ? 4 :
                  difficulty === "Medium" ? 6 : 8;

    const symbols = ["★", "♥", "♦", "♣", "●", "▲", "■", "✦"];

    memoryCards = [...symbols.slice(0, pairs), ...symbols.slice(0, pairs)];

    memoryCards.sort(() => Math.random() - 0.5);

    firstCard = null;
    lockCards = false;
    matchedCards = 0;
    moves = 0;

    let cardsHTML = "";

    memoryCards.forEach((symbol, index) => {
        cardsHTML += `
            <button class="memory-card" id="card${index}"
                onclick="flipCard(${index})">?</button>
        `;
    });

    gameLayout("Memory Grid", `
        <p>Find all matching pairs.</p>
        <div class="memory-grid">${cardsHTML}</div>
    `);
}

function flipCard(index) {
    if (lockCards) return;

    const card = document.getElementById("card" + index);

    if (card.classList.contains("open") || card.disabled) return;

    card.textContent = memoryCards[index];
    card.classList.add("open");

    if (firstCard === null) {
        firstCard = index;
        return;
    }

    updateMoves();

    if (memoryCards[firstCard] === memoryCards[index]) {
        document.getElementById("card" + firstCard).disabled = true;
        card.disabled = true;

        matchedCards++;
        updateScore(10);
        firstCard = null;

        if (matchedCards === memoryCards.length / 2) {
            finishGame(true, "You matched every pair!");
        }
    } else {
        lockCards = true;

        const previousCard = firstCard;
        firstCard = null;

        setTimeout(() => {
            document.getElementById("card" + previousCard).textContent = "?";
            card.textContent = "?";

            document.getElementById("card" + previousCard).classList.remove("open");
            card.classList.remove("open");

            lockCards = false;
        }, 800);
    }
}

// ---------------- SEQUENCE PUZZLE ----------------

let correctAnswer = 0;

function startSequence() {
    const sequences = [
        { numbers: [2, 4, 6, 8], answer: 10 },
        { numbers: [3, 6, 9, 12], answer: 15 },
        { numbers: [1, 4, 9, 16], answer: 25 },
        { numbers: [5, 10, 15, 20], answer: 25 },
        { numbers: [2, 4, 8, 16], answer: 32 },
        { numbers: [1, 2, 4, 8], answer: 16 }
    ];

    const question = sequences[Math.floor(Math.random() * sequences.length)];

    correctAnswer = question.answer;

    gameLayout("Sequence Puzzle", `
        <p>Find the missing number.</p>

        <div class="sequence-box">
            ${question.numbers.join(" , ")} , ?
        </div>

        <input type="number" id="sequenceAnswer" placeholder="Your answer">

        <br><br>

        <button class="btn" onclick="checkSequence()">Submit Answer</button>
    `);
}

function checkSequence() {
    const answer = Number(document.getElementById("sequenceAnswer").value);

    if (document.getElementById("sequenceAnswer").value === "") {
        document.getElementById("message").textContent = "Enter an answer first.";
        return;
    }

    updateMoves();

    if (answer === correctAnswer) {
        updateScore(20);
        finishGame(true, "Correct! You found the missing number.");
    } else {
        finishGame(false, "Incorrect answer. The correct answer was " + correctAnswer + ".");
    }
}

// ---------------- SLIDING PUZZLE ----------------

let slidingTiles = [];

function startSliding() {
    slidingTiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];

    // Shuffle by making legal moves, so the puzzle remains solvable.
    let empty = 8;

    for (let i = 0; i < 100; i++) {
        const possible = getNeighbours(empty);
        const next = possible[Math.floor(Math.random() * possible.length)];

        slidingTiles[empty] = slidingTiles[next];
        slidingTiles[next] = 0;
        empty = next;
    }

    drawSlidingBoard();
}

function getNeighbours(index) {
    const row = Math.floor(index / 3);
    const col = index % 3;
    const neighbours = [];

    if (row > 0) neighbours.push(index - 3);
    if (row < 2) neighbours.push(index + 3);
    if (col > 0) neighbours.push(index - 1);
    if (col < 2) neighbours.push(index + 1);

    return neighbours;
}

function drawSlidingBoard() {
    let board = "";

    slidingTiles.forEach((number, index) => {
        board += `
            <button class="tile ${number === 0 ? "empty" : ""}"
                onclick="moveTile(${index})">
                ${number === 0 ? "" : number}
            </button>
        `;
    });

    gameLayout("Sliding Puzzle", `
        <p>Arrange the tiles from 1 to 8.</p>
        <div class="sliding-grid">${board}</div>
        <button class="btn" onclick="startSliding()">Restart</button>
    `);

    document.getElementById("moves").textContent = moves;
    document.getElementById("score").textContent = score;
}

function moveTile(index) {
    const empty = slidingTiles.indexOf(0);

    if (!getNeighbours(empty).includes(index)) return;

    slidingTiles[empty] = slidingTiles[index];
    slidingTiles[index] = 0;

    updateMoves();
    updateScore(1);

    if (slidingTiles.join(",") === "1,2,3,4,5,6,7,8,0") {
        finishGame(true, "You arranged all the tiles correctly!");
        return;
    }

    drawSlidingBoard();
}

// ---------------- WORD SCRAMBLE ----------------

const wordList = [
    { word: "PUZZLE", hint: "A game that tests your thinking." },
    { word: "MEMORY", hint: "Ability to remember information." },
    { word: "LOGIC", hint: "Reasoning based on facts." },
    { word: "BRAIN", hint: "Organ that helps you think." },
    { word: "CODING", hint: "Writing instructions for computers." },
    { word: "COMPUTER", hint: "An electronic processing machine." }
];

let wordIndex = 0;
let currentWord = "";

function scrambleWord(word) {
    let letters = word.split("");

    do {
        letters.sort(() => Math.random() - 0.5);
    } while (letters.join("") === word);

    return letters.join("");
}

function startWord() {
    wordIndex = 0;
    moves = 0;
    score = 0;
    showWord();
}

function showWord() {
    if (wordIndex >= wordList.length) {
        finishGame(true, "You completed all the words!");
        return;
    }

    currentWord = wordList[wordIndex].word;

    gameLayout("Word Scramble", `
        <p>Unscramble the letters to find the word.</p>

        <div class="word-box">${scrambleWord(currentWord)}</div>

        <p>Hint: ${wordList[wordIndex].hint}</p>

        <br>

        <input type="text" id="wordAnswer" placeholder="Enter the correct word">

        <br><br>

        <button class="btn" onclick="checkWord()">Submit</button>
        <button class="btn secondary" onclick="skipWord()">Skip</button>
    `);

    document.getElementById("moves").textContent = moves;
    document.getElementById("score").textContent = score;
}

function checkWord() {
    const answer = document.getElementById("wordAnswer").value.trim().toUpperCase();

    if (!answer) {
        document.getElementById("message").textContent = "Enter a word first.";
        return;
    }

    updateMoves();

    if (answer === currentWord) {
        updateScore(10);
        wordIndex++;
        showWord();
    } else {
        document.getElementById("message").textContent = "Incorrect. Try again!";
    }
}

function skipWord() {
    updateMoves();
    wordIndex++;
    showWord();
}

// ---------------- SUDOKU LITE ----------------

const sudokuSolution = [
    1, 2, 3, 4,
    3, 4, 1, 2,
    2, 1, 4, 3,
    4, 3, 2, 1
];

const sudokuPuzzle = [
    1, 0, 0, 4,
    0, 4, 1, 0,
    0, 1, 4, 0,
    4, 0, 0, 1
];

function startSudoku() {
    let cells = "";

    sudokuPuzzle.forEach((number, index) => {
        cells += `
            <input
                class="sudoku-cell"
                id="sudoku${index}"
                type="number"
                min="1"
                max="4"
                value="${number || ""}"
                ${number ? "disabled" : ""}
            >
        `;
    });

    gameLayout("Sudoku Lite", `
        <p>Fill each row and column with numbers 1 to 4.</p>

        <div class="sudoku-grid">${cells}</div>

        <button class="btn" onclick="checkSudoku()">Check Grid</button>
        <button class="btn secondary" onclick="startSudoku()">Restart</button>
    `);
}

function checkSudoku() {
    let correct = true;

    for (let i = 0; i < 16; i++) {
        const value = Number(document.getElementById("sudoku" + i).value);

        if (value !== sudokuSolution[i]) {
            correct = false;
            break;
        }
    }

    updateMoves();

    if (correct) {
        updateScore(50);
        finishGame(true, "You solved the Sudoku grid!");
    } else {
        document.getElementById("message").textContent =
            "Some numbers are incorrect. Check the grid again.";
    }
}

// ---------------- STATISTICS ----------------

function showStats() {
    stopTimer();

    app.innerHTML = `
        <div class="section-title">
            <span class="kicker">Your Progress</span>
            <h1>Statistics</h1>
            <p>Your saved game activity.</p>
        </div>

        <div class="stats-grid">
            <div class="stat-card">
                <h2>${stats.played}</h2>
                <p>Games Played</p>
            </div>

            <div class="stat-card">
                <h2>${stats.completed}</h2>
                <p>Games Completed</p>
            </div>

            <div class="stat-card">
                <h2>${stats.bestScore}</h2>
                <p>Best Score</p>
            </div>
        </div>

        <button class="btn" onclick="showGames()">Play a Game</button>
        <button class="btn secondary" onclick="resetStats()">Reset Statistics</button>
    `;
}

function resetStats() {
    stats = {
        played: 0,
        completed: 0,
        bestScore: 0
    };

    localStorage.setItem("puzzleStats", JSON.stringify(stats));
    showStats();
}

// ---------------- INSTRUCTIONS ----------------

function showInstructions() {
    stopTimer();

    app.innerHTML = `
        <div class="section-title">
            <span class="kicker">Game Guide</span>
            <h1>How to Play</h1>
        </div>

        <div class="panel">
            <h3>1. Sudoku Lite</h3>
            <p>Fill the empty cells with numbers from 1 to 4. Avoid repeating numbers in a row or column.</p>
            <br>

            <h3>2. Memory Grid</h3>
            <p>Click two cards at a time and find matching pairs.</p>
            <br>

            <h3>3. Sequence Puzzle</h3>
            <p>Study the number pattern and enter the missing number.</p>
            <br>

            <h3>4. Sliding Puzzle</h3>
            <p>Move the tiles into the correct order using the empty space.</p>
            <br>

            <h3>5. Word Scramble</h3>
            <p>Rearrange the mixed letters to form the correct word.</p>
        </div>

        <button class="btn" onclick="showGames()">Start Playing</button>
    `;
}

// Open the home page when the project starts.
showHome();
