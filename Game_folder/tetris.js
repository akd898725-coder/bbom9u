// === Constants ===
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const COLORS = [
    null,
    '#00f0f0', // I - cyan
    '#0000f0', // J - blue
    '#f0a000', // L - orange
    '#f0f000', // O - yellow
    '#00f000', // S - green
    '#a000f0', // T - purple
    '#f00000', // Z - red
];

// Tetromino shapes (each rotation state)
const SHAPES = {
    I: [
        [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
        [[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],
        [[0,0,0,0],[0,0,0,0],[1,1,1,1],[0,0,0,0]],
        [[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],
    ],
    J: [
        [[2,0,0],[2,2,2],[0,0,0]],
        [[0,2,2],[0,2,0],[0,2,0]],
        [[0,0,0],[2,2,2],[0,0,2]],
        [[0,2,0],[0,2,0],[2,2,0]],
    ],
    L: [
        [[0,0,3],[3,3,3],[0,0,0]],
        [[0,3,0],[0,3,0],[0,3,3]],
        [[0,0,0],[3,3,3],[3,0,0]],
        [[3,3,0],[0,3,0],[0,3,0]],
    ],
    O: [
        [[4,4],[4,4]],
        [[4,4],[4,4]],
        [[4,4],[4,4]],
        [[4,4],[4,4]],
    ],
    S: [
        [[0,5,5],[5,5,0],[0,0,0]],
        [[0,5,0],[0,5,5],[0,0,5]],
        [[0,0,0],[0,5,5],[5,5,0]],
        [[5,0,0],[5,5,0],[0,5,0]],
    ],
    T: [
        [[0,6,0],[6,6,6],[0,0,0]],
        [[0,6,0],[0,6,6],[0,6,0]],
        [[0,0,0],[6,6,6],[0,6,0]],
        [[0,6,0],[6,6,0],[0,6,0]],
    ],
    Z: [
        [[7,7,0],[0,7,7],[0,0,0]],
        [[0,0,7],[0,7,7],[0,7,0]],
        [[0,0,0],[7,7,0],[0,7,7]],
        [[0,7,0],[7,7,0],[7,0,0]],
    ],
};

const PIECE_NAMES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

// Wall kick data (SRS)
const WALL_KICKS = {
    normal: [
        [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
        [[0,0],[1,0],[1,-1],[0,2],[1,2]],
        [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
        [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    ],
    I: [
        [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
        [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
        [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
        [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
    ],
};

// === Game State ===
let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let level = 1;
let lines = 0;
let gameOver = false;
let paused = false;
let started = false;
let dropInterval = 1000;
let lastDrop = 0;
let animationId = null;

// === Canvas Setup ===
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-piece');
const nextCtx = nextCanvas.getContext('2d');

// === DOM Elements ===
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlayStart = document.getElementById('overlay-start');
const overlayPause = document.getElementById('overlay-pause');
const overlayGameover = document.getElementById('overlay-gameover');
const finalScoreEl = document.getElementById('final-score');
const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');

// === Board Functions ===
function createBoard() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function drawBoard() {
    ctx.fillStyle = '#0f0f23';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid lines
    ctx.strokeStyle = '#1a1a3a';
    ctx.lineWidth = 0.5;
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            ctx.strokeRect(c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        }
    }

    // Draw locked blocks
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (board[r][c]) {
                drawBlock(ctx, c, r, COLORS[board[r][c]]);
            }
        }
    }
}

function drawBlock(context, x, y, color) {
    const padding = 1;
    context.fillStyle = color;
    context.fillRect(
        x * BLOCK_SIZE + padding,
        y * BLOCK_SIZE + padding,
        BLOCK_SIZE - padding * 2,
        BLOCK_SIZE - padding * 2
    );

    // Highlight
    context.fillStyle = 'rgba(255,255,255,0.2)';
    context.fillRect(
        x * BLOCK_SIZE + padding,
        y * BLOCK_SIZE + padding,
        BLOCK_SIZE - padding * 2,
        3
    );
    context.fillRect(
        x * BLOCK_SIZE + padding,
        y * BLOCK_SIZE + padding,
        3,
        BLOCK_SIZE - padding * 2
    );

    // Shadow
    context.fillStyle = 'rgba(0,0,0,0.2)';
    context.fillRect(
        x * BLOCK_SIZE + padding,
        (y + 1) * BLOCK_SIZE - 3,
        BLOCK_SIZE - padding * 2,
        3
    );
}

// === Piece Functions ===
function randomPiece() {
    const name = PIECE_NAMES[Math.floor(Math.random() * PIECE_NAMES.length)];
    return {
        name: name,
        rotation: 0,
        shape: SHAPES[name][0],
        x: Math.floor((COLS - SHAPES[name][0][0].length) / 2),
        y: 0,
    };
}

function drawPiece(piece) {
    const shape = SHAPES[piece.name][piece.rotation];
    for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
            if (shape[r][c]) {
                drawBlock(ctx, piece.x + c, piece.y + r, COLORS[shape[r][c]]);
            }
        }
    }
}

function drawGhost(piece) {
    const ghost = { ...piece };
    while (!collides(ghost, 0, 1)) {
        ghost.y++;
    }
    const shape = SHAPES[ghost.name][ghost.rotation];
    for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
            if (shape[r][c]) {
                const gx = ghost.x + c;
                const gy = ghost.y + r;
                ctx.strokeStyle = COLORS[shape[r][c]];
                ctx.globalAlpha = 0.3;
                ctx.strokeRect(
                    gx * BLOCK_SIZE + 2,
                    gy * BLOCK_SIZE + 2,
                    BLOCK_SIZE - 4,
                    BLOCK_SIZE - 4
                );
                ctx.globalAlpha = 1;
            }
        }
    }
}

function drawNextPiece() {
    nextCtx.fillStyle = '#0f0f23';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

    if (!nextPiece) return;

    const shape = SHAPES[nextPiece.name][0];
    const blockSize = 20;
    const offsetX = (nextCanvas.width - shape[0].length * blockSize) / 2;
    const offsetY = (nextCanvas.height - shape.length * blockSize) / 2;

    for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
            if (shape[r][c]) {
                const padding = 1;
                nextCtx.fillStyle = COLORS[shape[r][c]];
                nextCtx.fillRect(
                    offsetX + c * blockSize + padding,
                    offsetY + r * blockSize + padding,
                    blockSize - padding * 2,
                    blockSize - padding * 2
                );
            }
        }
    }
}

// === Collision Detection ===
function collides(piece, dx, dy, newRotation) {
    const rotation = newRotation !== undefined ? newRotation : piece.rotation;
    const shape = SHAPES[piece.name][rotation];
    for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
            if (shape[r][c]) {
                const newX = piece.x + c + dx;
                const newY = piece.y + r + dy;
                if (newX < 0 || newX >= COLS || newY >= ROWS) return true;
                if (newY >= 0 && board[newY][newX]) return true;
            }
        }
    }
    return false;
}

// === Piece Movement ===
function movePiece(dx, dy) {
    if (!collides(currentPiece, dx, dy)) {
        currentPiece.x += dx;
        currentPiece.y += dy;
        return true;
    }
    return false;
}

function rotatePiece() {
    const newRotation = (currentPiece.rotation + 1) % 4;
    const kicks = currentPiece.name === 'I' ? WALL_KICKS.I : WALL_KICKS.normal;
    const kickIndex = currentPiece.rotation;

    for (const [dx, dy] of kicks[kickIndex]) {
        if (!collides(currentPiece, dx, -dy, newRotation)) {
            currentPiece.x += dx;
            currentPiece.y -= dy;
            currentPiece.rotation = newRotation;
            return;
        }
    }
}

function hardDrop() {
    let dropDistance = 0;
    while (!collides(currentPiece, 0, 1)) {
        currentPiece.y++;
        dropDistance++;
    }
    score += dropDistance * 2;
    lockPiece();
}

// === Lock & Line Clear ===
function lockPiece() {
    const shape = SHAPES[currentPiece.name][currentPiece.rotation];
    for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
            if (shape[r][c]) {
                const boardY = currentPiece.y + r;
                const boardX = currentPiece.x + c;
                if (boardY < 0) {
                    endGame();
                    return;
                }
                board[boardY][boardX] = shape[r][c];
            }
        }
    }

    clearLines();
    spawnPiece();
}

function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r].every(cell => cell !== 0)) {
            board.splice(r, 1);
            board.unshift(Array(COLS).fill(0));
            cleared++;
            r++; // Re-check the same row
        }
    }

    if (cleared > 0) {
        const points = [0, 100, 300, 500, 800];
        score += points[cleared] * level;
        lines += cleared;
        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(100, 1000 - (level - 1) * 80);
        updateUI();
    }
}

// === Spawn ===
function spawnPiece() {
    currentPiece = nextPiece || randomPiece();
    nextPiece = randomPiece();
    drawNextPiece();

    if (collides(currentPiece, 0, 0)) {
        endGame();
    }
}

// === UI Update ===
function updateUI() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    linesEl.textContent = lines;
}

// === Game Loop ===
function gameLoop(timestamp) {
    if (gameOver || paused) return;

    if (timestamp - lastDrop > dropInterval) {
        if (!movePiece(0, 1)) {
            lockPiece();
        }
        lastDrop = timestamp;
    }

    drawBoard();
    if (currentPiece && !gameOver) {
        drawGhost(currentPiece);
        drawPiece(currentPiece);
    }
    updateUI();

    animationId = requestAnimationFrame(gameLoop);
}

// === Game Control ===
function startGame() {
    createBoard();
    score = 0;
    level = 1;
    lines = 0;
    gameOver = false;
    paused = false;
    started = true;
    dropInterval = 1000;
    lastDrop = 0;

    overlayStart.classList.add('hidden');
    overlayGameover.classList.add('hidden');
    overlayPause.classList.add('hidden');

    nextPiece = randomPiece();
    spawnPiece();
    updateUI();

    if (animationId) cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
}

function endGame() {
    gameOver = true;
    started = false;
    finalScoreEl.textContent = `최종 점수: ${score}`;
    overlayGameover.classList.remove('hidden');
    if (animationId) cancelAnimationFrame(animationId);
}

function togglePause() {
    if (!started || gameOver) return;
    paused = !paused;
    if (paused) {
        overlayPause.classList.remove('hidden');
    } else {
        overlayPause.classList.add('hidden');
        lastDrop = performance.now();
        animationId = requestAnimationFrame(gameLoop);
    }
}

// === Input Handling ===
document.addEventListener('keydown', (e) => {
    if (!started && e.key === 'Enter') {
        startGame();
        return;
    }

    if (e.key === 'p' || e.key === 'P') {
        togglePause();
        return;
    }

    if (gameOver || paused || !started) return;

    switch (e.key) {
        case 'ArrowLeft':
            movePiece(-1, 0);
            break;
        case 'ArrowRight':
            movePiece(1, 0);
            break;
        case 'ArrowDown':
            if (movePiece(0, 1)) score += 1;
            break;
        case 'ArrowUp':
            rotatePiece();
            break;
        case ' ':
            e.preventDefault();
            hardDrop();
            break;
    }
});

// Button handlers
btnStart.addEventListener('click', startGame);
btnRestart.addEventListener('click', startGame);

// Initial draw
drawBoard();
