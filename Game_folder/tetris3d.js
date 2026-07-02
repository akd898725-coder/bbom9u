// === 3D Block Tetris ===
// Blocks fall into a 3D well (WIDTH x DEPTH x HEIGHT)
// Fill a complete horizontal layer to clear it.

// --- Grid Dimensions ---
const WIDTH = 5;   // X axis
const DEPTH = 5;   // Z axis
const HEIGHT = 12; // Y axis (blocks fall down Y)

// --- Colors ---
const PIECE_COLORS = [
    0x00f0f0, // cyan
    0x0060f0, // blue
    0xf0a000, // orange
    0xf0f000, // yellow
    0x00f000, // green
    0xa000f0, // purple
    0xf04000, // red
];

// --- 3D Piece Definitions ---
// Each piece is defined as an array of [x, y, z] offsets from the pivot
const PIECE_DEFS = [
    // I-piece (4 in a line along X)
    { blocks: [[0,0,0],[1,0,0],[2,0,0],[3,0,0]], color: 0 },
    // L-piece
    { blocks: [[0,0,0],[1,0,0],[2,0,0],[2,0,1]], color: 1 },
    // T-piece
    { blocks: [[0,0,0],[1,0,0],[2,0,0],[1,0,1]], color: 2 },
    // S-piece (3D zigzag)
    { blocks: [[0,0,0],[1,0,0],[1,0,1],[2,0,1]], color: 3 },
    // O-piece (2x2 flat)
    { blocks: [[0,0,0],[1,0,0],[0,0,1],[1,0,1]], color: 4 },
    // Corner piece (3D L)
    { blocks: [[0,0,0],[1,0,0],[0,0,1],[0,1,0]], color: 5 },
    // Tower piece (vertical L)
    { blocks: [[0,0,0],[0,1,0],[0,2,0],[1,0,0]], color: 6 },
];

// --- Three.js Setup ---
let scene, camera, renderer;
let wellGroup, pieceGroup, ghostGroup;
let grid; // 3D array: grid[y][z][x]

// Game State
let currentPiece = null; // { blocks: [[x,y,z],...], color: idx }
let score = 0;
let level = 1;
let linesCleared = 0;
let gameOver = false;
let paused = false;
let started = false;
let dropInterval = 1200;
let lastDrop = 0;

// Camera
let cameraOrbitAngle = 45;
let cameraOrbitTarget = 45;
let cameraPitch = 30;
let cameraPitchTarget = 30;
let cameraDistance = 18;
let cameraDistanceTarget = 18;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

// DOM
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlayStart = document.getElementById('overlay-start');
const overlayPause = document.getElementById('overlay-pause');
const overlayGameover = document.getElementById('overlay-gameover');
const finalScoreEl = document.getElementById('final-score');
const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');

// --- Init Three.js ---
function initThree() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080818);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);

    renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game-canvas'), antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;

    // Lighting
    const ambient = new THREE.AmbientLight(0x404060, 0.7);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(10, 15, 10);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const pointLight = new THREE.PointLight(0x4466ff, 0.5, 30);
    pointLight.position.set(WIDTH / 2, HEIGHT, DEPTH / 2);
    scene.add(pointLight);

    // Groups
    wellGroup = new THREE.Group();
    scene.add(wellGroup);

    pieceGroup = new THREE.Group();
    scene.add(pieceGroup);

    ghostGroup = new THREE.Group();
    scene.add(ghostGroup);

    createWell();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

function createWell() {
    // Clear existing
    while (wellGroup.children.length) wellGroup.remove(wellGroup.children[0]);

    // Floor
    const floorGeo = new THREE.PlaneGeometry(WIDTH, DEPTH);
    const floorMat = new THREE.MeshPhongMaterial({ color: 0x1a1a3a, transparent: true, opacity: 0.8 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(WIDTH / 2 - 0.5, -0.5, DEPTH / 2 - 0.5);
    floor.receiveShadow = true;
    wellGroup.add(floor);

    // Grid on floor
    const gridHelper = new THREE.GridHelper(Math.max(WIDTH, DEPTH), Math.max(WIDTH, DEPTH), 0x333366, 0x222244);
    gridHelper.position.set(WIDTH / 2 - 0.5, -0.49, DEPTH / 2 - 0.5);
    wellGroup.add(gridHelper);

    // Wireframe walls
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x4444aa, transparent: true, opacity: 0.4 });

    // Draw vertical edges of the well
    const corners = [
        [-0.5, -0.5, -0.5],
        [WIDTH - 0.5, -0.5, -0.5],
        [WIDTH - 0.5, -0.5, DEPTH - 0.5],
        [-0.5, -0.5, DEPTH - 0.5],
    ];

    for (const [cx, cy, cz] of corners) {
        const points = [new THREE.Vector3(cx, cy, cz), new THREE.Vector3(cx, HEIGHT - 0.5, cz)];
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        wellGroup.add(new THREE.Line(geo, edgeMat));
    }

    // Bottom edges
    for (let i = 0; i < 4; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        const points = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        wellGroup.add(new THREE.Line(geo, edgeMat));
    }

    // Top edges
    for (let i = 0; i < 4; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        const points = [
            new THREE.Vector3(a[0], HEIGHT - 0.5, a[2]),
            new THREE.Vector3(b[0], HEIGHT - 0.5, b[2]),
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        wellGroup.add(new THREE.Line(geo, edgeMat));
    }

    // Horizontal layer lines (every level)
    const layerLineMat = new THREE.LineBasicMaterial({ color: 0x222244, transparent: true, opacity: 0.2 });
    for (let y = 0; y < HEIGHT; y++) {
        for (let i = 0; i < 4; i++) {
            const a = corners[i];
            const b = corners[(i + 1) % 4];
            const points = [
                new THREE.Vector3(a[0], y + 0.5, a[2]),
                new THREE.Vector3(b[0], y + 0.5, b[2]),
            ];
            const geo = new THREE.BufferGeometry().setFromPoints(points);
            wellGroup.add(new THREE.Line(geo, layerLineMat));
        }
    }

    // Semi-transparent back/side walls
    const wallMat = new THREE.MeshPhongMaterial({
        color: 0x111133,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
    });

    // Back wall (z = -0.5)
    const backGeo = new THREE.PlaneGeometry(WIDTH, HEIGHT);
    const backWall = new THREE.Mesh(backGeo, wallMat);
    backWall.position.set(WIDTH / 2 - 0.5, HEIGHT / 2 - 0.5, -0.5);
    wellGroup.add(backWall);

    // Left wall (x = -0.5)
    const sideGeo = new THREE.PlaneGeometry(DEPTH, HEIGHT);
    const leftWall = new THREE.Mesh(sideGeo, wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-0.5, HEIGHT / 2 - 0.5, DEPTH / 2 - 0.5);
    wellGroup.add(leftWall);
}

// --- Grid ---
function createGrid() {
    grid = Array.from({ length: HEIGHT }, () =>
        Array.from({ length: DEPTH }, () =>
            Array(WIDTH).fill(0)
        )
    );
}

function isOccupied(x, y, z) {
    if (x < 0 || x >= WIDTH || z < 0 || z >= DEPTH || y < 0) return true;
    if (y >= HEIGHT) return false; // Above the well is fine
    return grid[y][z][x] !== 0;
}

// --- Block Meshes ---
let lockedMeshes = []; // flat list of { mesh, x, y, z }

function createBlockMesh(colorIdx, ghost = false) {
    const geo = new THREE.BoxGeometry(0.88, 0.88, 0.88);
    let mat;
    if (ghost) {
        mat = new THREE.MeshPhongMaterial({
            color: PIECE_COLORS[colorIdx],
            transparent: true,
            opacity: 0.15,
            wireframe: true,
        });
    } else {
        mat = new THREE.MeshPhongMaterial({
            color: PIECE_COLORS[colorIdx],
            shininess: 60,
            specular: 0x333333,
            transparent: true,
            opacity: 0.85,
        });
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !ghost;

    if (!ghost) {
        const edges = new THREE.EdgesGeometry(geo);
        const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12 });
        mesh.add(new THREE.LineSegments(edges, edgeMat));
    }

    return mesh;
}

function rebuildLockedMeshes() {
    // Remove all
    for (const item of lockedMeshes) {
        scene.remove(item.mesh);
    }
    lockedMeshes = [];

    for (let y = 0; y < HEIGHT; y++) {
        for (let z = 0; z < DEPTH; z++) {
            for (let x = 0; x < WIDTH; x++) {
                if (grid[y][z][x]) {
                    const mesh = createBlockMesh(grid[y][z][x] - 1);
                    mesh.position.set(x, y, z);
                    scene.add(mesh);
                    lockedMeshes.push({ mesh, x, y, z });
                }
            }
        }
    }
}

function updatePieceMeshes() {
    while (pieceGroup.children.length) pieceGroup.remove(pieceGroup.children[0]);
    if (!currentPiece || gameOver) return;

    for (const [bx, by, bz] of currentPiece.blocks) {
        const mesh = createBlockMesh(currentPiece.color);
        mesh.position.set(bx, by, bz);
        pieceGroup.add(mesh);
    }
}

function updateGhostMeshes() {
    while (ghostGroup.children.length) ghostGroup.remove(ghostGroup.children[0]);
    if (!currentPiece || gameOver) return;

    // Drop ghost to bottom
    let dropDist = 0;
    while (true) {
        let canDrop = true;
        for (const [bx, by, bz] of currentPiece.blocks) {
            if (isOccupied(bx, by - dropDist - 1, bz)) {
                canDrop = false;
                break;
            }
        }
        if (!canDrop) break;
        dropDist++;
    }

    if (dropDist === 0) return;

    for (const [bx, by, bz] of currentPiece.blocks) {
        const mesh = createBlockMesh(currentPiece.color, true);
        mesh.position.set(bx, by - dropDist, bz);
        ghostGroup.add(mesh);
    }
}

// --- Piece Logic ---
function spawnPiece() {
    const def = PIECE_DEFS[Math.floor(Math.random() * PIECE_DEFS.length)];
    const color = def.color;

    // Center the piece in the well, at the top
    const offsetX = Math.floor((WIDTH - maxCoord(def.blocks, 0)) / 2);
    const offsetZ = Math.floor((DEPTH - maxCoord(def.blocks, 2)) / 2);
    const startY = HEIGHT - 1;

    const blocks = def.blocks.map(([x, y, z]) => [x + offsetX, y + startY, z + offsetZ]);

    currentPiece = { blocks, color };

    // Check collision immediately
    for (const [bx, by, bz] of currentPiece.blocks) {
        if (by < HEIGHT && isOccupied(bx, by, bz)) {
            endGame();
            return;
        }
    }

    updatePieceMeshes();
    updateGhostMeshes();
}

function maxCoord(blocks, axis) {
    return Math.max(...blocks.map(b => b[axis])) + 1;
}

function canMove(blocks, dx, dy, dz) {
    for (const [bx, by, bz] of blocks) {
        const nx = bx + dx;
        const ny = by + dy;
        const nz = bz + dz;
        if (nx < 0 || nx >= WIDTH || nz < 0 || nz >= DEPTH || ny < 0) return false;
        if (ny < HEIGHT && grid[ny][nz][nx] !== 0) return false;
    }
    return true;
}

function movePiece(dx, dy, dz) {
    if (!currentPiece) return false;
    if (canMove(currentPiece.blocks, dx, dy, dz)) {
        currentPiece.blocks = currentPiece.blocks.map(([x, y, z]) => [x + dx, y + dy, z + dz]);
        updatePieceMeshes();
        updateGhostMeshes();
        return true;
    }
    return false;
}

// Rotation around an axis. We rotate block positions around the piece center.
function rotatePiece(axis) {
    if (!currentPiece) return;

    // Calculate center of the piece
    const cx = currentPiece.blocks.reduce((s, b) => s + b[0], 0) / currentPiece.blocks.length;
    const cy = currentPiece.blocks.reduce((s, b) => s + b[1], 0) / currentPiece.blocks.length;
    const cz = currentPiece.blocks.reduce((s, b) => s + b[2], 0) / currentPiece.blocks.length;

    const newBlocks = currentPiece.blocks.map(([x, y, z]) => {
        // Translate to origin
        let rx = x - cx;
        let ry = y - cy;
        let rz = z - cz;

        // Rotate 90 degrees
        let nx, ny, nz;
        if (axis === 'x') {
            nx = rx;
            ny = -rz;
            nz = ry;
        } else if (axis === 'y') {
            nx = rz;
            ny = ry;
            nz = -rx;
        } else { // z
            nx = -ry;
            ny = rx;
            nz = rz;
        }

        // Translate back and round
        return [Math.round(nx + cx), Math.round(ny + cy), Math.round(nz + cz)];
    });

    // Check if valid
    if (canMove(newBlocks, 0, 0, 0)) {
        currentPiece.blocks = newBlocks;
        updatePieceMeshes();
        updateGhostMeshes();
        return;
    }

    // Try wall kicks (simple: shift by 1 in each direction)
    const kicks = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]];
    for (const [kx, ky, kz] of kicks) {
        const kickedBlocks = newBlocks.map(([x, y, z]) => [x + kx, y + ky, z + kz]);
        if (canMove(kickedBlocks, 0, 0, 0)) {
            currentPiece.blocks = kickedBlocks;
            updatePieceMeshes();
            updateGhostMeshes();
            return;
        }
    }
}

function hardDrop() {
    if (!currentPiece) return;
    let dist = 0;
    while (canMove(currentPiece.blocks, 0, -1, 0)) {
        currentPiece.blocks = currentPiece.blocks.map(([x, y, z]) => [x, y - 1, z]);
        dist++;
    }
    score += dist * 2;
    lockPiece();
}

function lockPiece() {
    if (!currentPiece) return;

    for (const [bx, by, bz] of currentPiece.blocks) {
        if (by >= 0 && by < HEIGHT) {
            grid[by][bz][bx] = currentPiece.color + 1;
        } else if (by >= HEIGHT) {
            endGame();
            return;
        }
    }

    currentPiece = null;
    clearLayers();
    rebuildLockedMeshes();
    spawnPiece();
}

function clearLayers() {
    let cleared = 0;
    for (let y = 0; y < HEIGHT; y++) {
        let full = true;
        for (let z = 0; z < DEPTH; z++) {
            for (let x = 0; x < WIDTH; x++) {
                if (grid[y][z][x] === 0) {
                    full = false;
                    break;
                }
            }
            if (!full) break;
        }

        if (full) {
            // Remove this layer, shift everything above down
            grid.splice(y, 1);
            grid.push(Array.from({ length: DEPTH }, () => Array(WIDTH).fill(0)));
            cleared++;
            y--; // Re-check same level
        }
    }

    if (cleared > 0) {
        const points = [0, 100, 300, 500, 800, 1200, 1600, 2000];
        score += (points[Math.min(cleared, 7)] || cleared * 300) * level;
        linesCleared += cleared;
        level = Math.floor(linesCleared / 5) + 1;
        dropInterval = Math.max(200, 1200 - (level - 1) * 100);
        updateUI();
        flashEffect();
    }
}

function flashEffect() {
    const flash = new THREE.PointLight(0xffffff, 3, 20);
    flash.position.set(WIDTH / 2, HEIGHT / 2, DEPTH / 2);
    scene.add(flash);
    let intensity = 3;
    const fade = () => {
        intensity -= 0.15;
        flash.intensity = intensity;
        if (intensity > 0) requestAnimationFrame(fade);
        else scene.remove(flash);
    };
    fade();
}

// --- UI ---
function updateUI() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    linesEl.textContent = linesCleared;
}

// --- Camera ---
function updateCamera() {
    cameraOrbitAngle += (cameraOrbitTarget - cameraOrbitAngle) * 0.08;
    cameraPitch += (cameraPitchTarget - cameraPitch) * 0.08;
    cameraDistance += (cameraDistanceTarget - cameraDistance) * 0.08;

    const cx = WIDTH / 2 - 0.5;
    const cy = HEIGHT / 3;
    const cz = DEPTH / 2 - 0.5;

    const angleRad = cameraOrbitAngle * Math.PI / 180;
    const pitchRad = cameraPitch * Math.PI / 180;

    camera.position.x = cx + Math.sin(angleRad) * Math.cos(pitchRad) * cameraDistance;
    camera.position.y = cy + Math.sin(pitchRad) * cameraDistance;
    camera.position.z = cz + Math.cos(angleRad) * Math.cos(pitchRad) * cameraDistance;

    camera.lookAt(cx, cy, cz);
}

// --- Game Loop ---
function gameLoop(timestamp) {
    if (gameOver) return;

    if (!paused && currentPiece) {
        if (timestamp - lastDrop > dropInterval) {
            if (!movePiece(0, -1, 0)) {
                lockPiece();
            }
            lastDrop = timestamp;
        }
        updateUI();
    }

    updateCamera();
    renderer.render(scene, camera);
    requestAnimationFrame(gameLoop);
}

// --- Game Control ---
function startGame() {
    createGrid();
    score = 0;
    level = 1;
    linesCleared = 0;
    gameOver = false;
    paused = false;
    started = true;
    dropInterval = 1200;
    lastDrop = performance.now();

    overlayStart.classList.add('hidden');
    overlayGameover.classList.add('hidden');
    overlayPause.classList.add('hidden');

    while (pieceGroup.children.length) pieceGroup.remove(pieceGroup.children[0]);
    while (ghostGroup.children.length) ghostGroup.remove(ghostGroup.children[0]);
    rebuildLockedMeshes();

    spawnPiece();
    updateUI();
    requestAnimationFrame(gameLoop);
}

function endGame() {
    gameOver = true;
    started = false;
    currentPiece = null;
    finalScoreEl.textContent = `최종 점수: ${score}`;
    overlayGameover.classList.remove('hidden');
}

function togglePause() {
    if (!started || gameOver) return;
    paused = !paused;
    if (paused) {
        overlayPause.classList.remove('hidden');
    } else {
        overlayPause.classList.add('hidden');
        lastDrop = performance.now();
    }
}

// --- Input ---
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
            movePiece(-1, 0, 0);
            break;
        case 'ArrowRight':
            movePiece(1, 0, 0);
            break;
        case 'w':
        case 'W':
            movePiece(0, 0, -1);
            break;
        case 's':
        case 'S':
            movePiece(0, 0, 1);
            break;
        case 'ArrowDown':
            if (movePiece(0, -1, 0)) score += 1;
            break;
        case 'ArrowUp':
            rotatePiece('x');
            break;
        case 'q':
        case 'Q':
            rotatePiece('z');
            break;
        case 'e':
        case 'E':
            rotatePiece('y');
            break;
        case ' ':
            e.preventDefault();
            hardDrop();
            break;
    }
});

// Mouse: camera orbit
document.addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
});

document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    cameraOrbitTarget += dx * 0.4;
    cameraPitchTarget = Math.max(5, Math.min(80, cameraPitchTarget + dy * 0.3));
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
});

document.addEventListener('mouseup', () => { isDragging = false; });

document.addEventListener('wheel', (e) => {
    cameraDistanceTarget = Math.max(8, Math.min(35, cameraDistanceTarget + e.deltaY * 0.01));
});

// Button handlers
btnStart.addEventListener('click', startGame);
btnRestart.addEventListener('click', startGame);

// --- Init ---
initThree();
updateCamera();
renderer.render(scene, camera);

// Pre-game render loop
function preGameLoop() {
    if (!started) {
        updateCamera();
        renderer.render(scene, camera);
        requestAnimationFrame(preGameLoop);
    }
}
preGameLoop();
