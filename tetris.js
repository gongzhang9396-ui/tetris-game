const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');

const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;

// 颜色配置
const COLORS = {
    I: '#00f5ff',
    O: '#ffd700',
    T: '#a855f7',
    S: '#22c55e',
    Z: '#ef4444',
    J: '#3b82f6',
    L: '#f97316',
    ghost: 'rgba(255, 255, 255, 0.15)'
};

// 七种方块形状
const SHAPES = {
    I: [[1, 1, 1, 1]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1]],
    S: [[0, 1, 1], [1, 1, 0]],
    Z: [[1, 1, 0], [0, 1, 1]],
    J: [[1, 0, 0], [1, 1, 1]],
    L: [[0, 0, 1], [1, 1, 1]]
};

// 游戏状态
let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let lines = 0;
let level = 1;
let gameLoop = null;
let isGameOver = false;
let isPaused = false;
let isPlaying = false;

// 初始化游戏板
function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

// 创建方块
function createPiece(type) {
    const shape = SHAPES[type];
    return {
        type: type,
        shape: shape.map(row => [...row]),
        x: Math.floor((COLS - shape[0].length) / 2),
        y: 0,
        color: COLORS[type]
    };
}

// 随机生成方块类型
function randomPiece() {
    const types = Object.keys(SHAPES);
    return createPiece(types[Math.floor(Math.random() * types.length)]);
}

// 绘制单个方块
function drawBlock(context, x, y, color, size = BLOCK_SIZE) {
    context.fillStyle = color;
    context.fillRect(x * size, y * size, size, size);
    context.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    context.strokeRect(x * size, y * size, size, size);
    
    // 高光效果
    context.fillStyle = 'rgba(255, 255, 255, 0.2)';
    context.fillRect(x * size + 2, y * size + 2, size - 4, 4);
    context.fillRect(x * size + 2, y * size + 2, 4, size - 4);
}

// 绘制方块到画布
function drawPiece(context, piece, offsetX = 0, offsetY = 0, isGhost = false) {
    if (!piece) return;
    const color = isGhost ? COLORS.ghost : piece.color;
    piece.shape.forEach((row, y) => {
        row.forEach((cell, x) => {
            if (cell) {
                drawBlock(context, piece.x + x + offsetX, piece.y + y + offsetY, color);
            }
        });
    });
}

// 绘制游戏板
function drawBoard() {
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 绘制网格线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= COLS; i++) {
        ctx.beginPath();
        ctx.moveTo(i * BLOCK_SIZE, 0);
        ctx.lineTo(i * BLOCK_SIZE, canvas.height);
        ctx.stroke();
    }
    for (let i = 0; i <= ROWS; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * BLOCK_SIZE);
        ctx.lineTo(canvas.width, i * BLOCK_SIZE);
        ctx.stroke();
    }
    
    // 绘制已固定方块
    board.forEach((row, y) => {
        row.forEach((cell, x) => {
            if (cell) {
                drawBlock(ctx, x, y, cell);
            }
        });
    });
}

// 绘制影子方块
function drawGhost() {
    if (!currentPiece || isGameOver) return;
    const ghost = { ...currentPiece, shape: currentPiece.shape.map(r => [...r]) };
    while (isValidMove(ghost, 0, 1)) {
        ghost.y++;
    }
    drawPiece(ctx, ghost, 0, 0, true);
}

// 绘制当前方块
function drawCurrentPiece() {
    if (currentPiece) {
        drawPiece(ctx, currentPiece);
    }
}

// 绘制下一个方块
function drawNextPiece() {
    nextCtx.fillStyle = '#0a0a0a';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    
    if (nextPiece) {
        const blockSize = 25;
        const offsetX = (nextCanvas.width - nextPiece.shape[0].length * blockSize) / 2 / blockSize;
        const offsetY = (nextCanvas.height - nextPiece.shape.length * blockSize) / 2 / blockSize;
        
        nextPiece.shape.forEach((row, y) => {
            row.forEach((cell, x) => {
                if (cell) {
                    nextCtx.fillStyle = nextPiece.color;
                    nextCtx.fillRect(
                        (offsetX + x) * blockSize,
                        (offsetY + y) * blockSize,
                        blockSize,
                        blockSize
                    );
                    nextCtx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
                    nextCtx.strokeRect(
                        (offsetX + x) * blockSize,
                        (offsetY + y) * blockSize,
                        blockSize,
                        blockSize
                    );
                }
            });
        });
    }
}

// 检查移动是否合法
function isValidMove(piece, dx, dy) {
    return piece.shape.every((row, y) => {
        return row.every((cell, x) => {
            if (!cell) return true;
            const newX = piece.x + x + dx;
            const newY = piece.y + y + dy;
            return (
                newX >= 0 &&
                newX < COLS &&
                newY < ROWS &&
                (newY < 0 || !board[newY][newX])
            );
        });
    });
}

// 旋转方块
function rotatePiece(piece) {
    const rotated = piece.shape[0].map((_, i) =>
        piece.shape.map(row => row[i]).reverse()
    );
    const originalShape = piece.shape;
    piece.shape = rotated;
    
    // 检查旋转后是否越界，尝试壁踩
    if (!isValidMove(piece, 0, 0)) {
        // 尝试左移
        piece.x--;
        if (!isValidMove(piece, 0, 0)) {
            // 尝试右移
            piece.x += 2;
            if (!isValidMove(piece, 0, 0)) {
                // 还原
                piece.x--;
                piece.shape = originalShape;
            }
        }
    }
}

// 固定方块到游戏板
function mergePiece() {
    currentPiece.shape.forEach((row, y) => {
        row.forEach((cell, x) => {
            if (cell) {
                const boardY = currentPiece.y + y;
                if (boardY >= 0) {
                    board[boardY][currentPiece.x + x] = currentPiece.color;
                }
            }
        });
    });
}

// 清除完整行
function clearLines() {
    let linesCleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
        if (board[y].every(cell => cell !== 0)) {
            board.splice(y, 1);
            board.unshift(Array(COLS).fill(0));
            linesCleared++;
            y++; // 重新检查当前行
        }
    }
    
    if (linesCleared > 0) {
        lines += linesCleared;
        // 计算分数
        const points = [0, 100, 300, 500, 800];
        score += points[linesCleared] * level;
        // 每消10行升一级
        level = Math.floor(lines / 10) + 1;
        updateUI();
    }
}

// 更新界面
function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = level;
    document.getElementById('lines').textContent = lines;
}

// 生成新方块
function spawnPiece() {
    currentPiece = nextPiece || randomPiece();
    nextPiece = randomPiece();
    drawNextPiece();
    
    // 检查游戏结束
    if (!isValidMove(currentPiece, 0, 0)) {
        gameOver();
        return false;
    }
    return true;
}

// 游戏结束
function gameOver() {
    isGameOver = true;
    isPlaying = false;
    clearInterval(gameLoop);
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOver').classList.remove('hidden');
    document.getElementById('startBtn').textContent = '开始游戏';
    document.getElementById('startBtn').disabled = false;
    document.getElementById('pauseBtn').disabled = true;
}

// 硬直接落底
function hardDrop() {
    if (!currentPiece || isGameOver || isPaused) return;
    while (isValidMove(currentPiece, 0, 1)) {
        currentPiece.y++;
        score += 2;
    }
    updateUI();
    lockPiece();
}

// 锁定方块
function lockPiece() {
    mergePiece();
    clearLines();
    if (!spawnPiece()) return;
    draw();
}

// 主游戏循环
function gameStep() {
    if (isGameOver || isPaused) return;
    
    if (isValidMove(currentPiece, 0, 1)) {
        currentPiece.y++;
    } else {
        lockPiece();
    }
    draw();
}

// 绘制整个游戏
function draw() {
    drawBoard();
    drawGhost();
    drawCurrentPiece();
}

// 开始游戏
function startGame() {
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    isGameOver = false;
    isPaused = false;
    isPlaying = true;
    currentPiece = null;
    nextPiece = null;
    
    updateUI();
    document.getElementById('gameOver').classList.add('hidden');
    document.getElementById('pauseOverlay').classList.add('hidden');
    document.getElementById('startBtn').textContent = '游戏中...';
    document.getElementById('startBtn').disabled = true;
    document.getElementById('pauseBtn').disabled = false;
    document.getElementById('pauseBtn').textContent = '暂停';
    
    spawnPiece();
    draw();
    
    const speed = Math.max(100, 1000 - (level - 1) * 100);
    gameLoop = setInterval(gameStep, speed);
}

// 暂停/继续
function togglePause() {
    if (!isPlaying || isGameOver) return;
    isPaused = !isPaused;
    
    if (isPaused) {
        document.getElementById('pauseOverlay').classList.remove('hidden');
        document.getElementById('pauseBtn').textContent = '继续';
    } else {
        document.getElementById('pauseOverlay').classList.add('hidden');
        document.getElementById('pauseBtn').textContent = '暂停';
        draw();
    }
}

// 键盘控制
document.addEventListener('keydown', (e) => {
    if (!isPlaying || isGameOver) {
        if (e.key === 'Enter' && !isPlaying) {
            startGame();
        }
        return;
    }
    
    if (e.key === 'p' || e.key === 'P') {
        togglePause();
        return;
    }
    
    if (isPaused) return;
    
    switch (e.key) {
        case 'ArrowLeft':
            e.preventDefault();
            if (isValidMove(currentPiece, -1, 0)) {
                currentPiece.x--;
                draw();
            }
            break;
        case 'ArrowRight':
            e.preventDefault();
            if (isValidMove(currentPiece, 1, 0)) {
                currentPiece.x++;
                draw();
            }
            break;
        case 'ArrowDown':
            e.preventDefault();
            if (isValidMove(currentPiece, 0, 1)) {
                currentPiece.y++;
                score += 1;
                updateUI();
                draw();
            }
            break;
        case 'ArrowUp':
            e.preventDefault();
            rotatePiece(currentPiece);
            draw();
            break;
        case ' ':
            e.preventDefault();
            hardDrop();
            break;
    }
});

// 按钮事件
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('pauseBtn').addEventListener('click', togglePause);
document.getElementById('restartBtn').addEventListener('click', startGame);

// 初始绘制
board = createBoard();
drawBoard();
drawNextPiece();
