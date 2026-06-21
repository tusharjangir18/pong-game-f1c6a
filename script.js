(function () {
    'use strict';

    // ── DOM refs ───────────────────────────────────────────────────────────
    const board          = document.getElementById('gameBoard');
    const playerPaddle   = document.getElementById('playerPaddle');
    const computerPaddle = document.getElementById('computerPaddle');
    const ballEl         = document.getElementById('ball');
    const playerScoreEl  = document.getElementById('playerScore');
    const computerScoreEl= document.getElementById('computerScore');
    const startBtn       = document.getElementById('startBtn');
    const resetBtn       = document.getElementById('resetBtn');

    // ── Constants ──────────────────────────────────────────────────────────
    const BOARD_W        = 700;
    const BOARD_H        = 450;
    const PADDLE_W       = 12;
    const PADDLE_H       = 80;
    const BALL_SIZE      = 14;
    const PADDLE_MARGIN  = 14; // distance from edge
    const PLAYER_SPEED   = 6;
    const BALL_SPEED_INIT= 5;
    const BALL_SPEED_MAX = 12;
    const COMPUTER_SPEED = 4.2;

    // ── State ──────────────────────────────────────────────────────────────
    let playerY       = BOARD_H / 2 - PADDLE_H / 2;
    let computerY     = BOARD_H / 2 - PADDLE_H / 2;
    let ballX         = BOARD_W / 2 - BALL_SIZE / 2;
    let ballY         = BOARD_H / 2 - BALL_SIZE / 2;
    let ballVX        = 0;
    let ballVY        = 0;
    let playerScore   = 0;
    let computerScore = 0;
    let running       = false;
    let paused        = false;
    let animId        = null;

    const keys = { up: false, down: false };

    // ── Helpers ────────────────────────────────────────────────────────────
    function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

    function randomSign() { return Math.random() < 0.5 ? 1 : -1; }

    function launchBall(towardsComputer) {
        const angle = (Math.random() * 40 - 20) * (Math.PI / 180); // ±20°
        const dir   = towardsComputer ? 1 : -1;
        ballVX = dir * Math.cos(angle) * BALL_SPEED_INIT;
        ballVY = Math.sin(angle) * BALL_SPEED_INIT * randomSign();
    }

    function resetBall(towardsComputer) {
        ballX = BOARD_W / 2 - BALL_SIZE / 2;
        ballY = BOARD_H / 2 - BALL_SIZE / 2;
        launchBall(towardsComputer);
    }

    function flashScore(el) {
        el.classList.remove('flash');
        void el.offsetWidth; // reflow to restart animation
        el.classList.add('flash');
        el.addEventListener('animationend', () => el.classList.remove('flash'), { once: true });
    }

    function setOverlay(msg) {
        board.setAttribute('data-message', msg || '');
    }

    function render() {
        playerPaddle.style.top    = playerY + 'px';
        computerPaddle.style.top  = computerY + 'px';
        ballEl.style.left         = ballX + 'px';
        ballEl.style.top          = ballY + 'px';
    }

    function speedUp() {
        const speed = Math.min(Math.hypot(ballVX, ballVY) * 1.05, BALL_SPEED_MAX);
        const angle = Math.atan2(ballVY, ballVX);
        ballVX = Math.cos(angle) * speed;
        ballVY = Math.sin(angle) * speed;
    }

    // ── Game loop ──────────────────────────────────────────────────────────
    function update() {
        // Player movement
        if (keys.up)   playerY -= PLAYER_SPEED;
        if (keys.down) playerY += PLAYER_SPEED;
        playerY = clamp(playerY, 0, BOARD_H - PADDLE_H);

        // Ball movement
        ballX += ballVX;
        ballY += ballVY;

        // Top / bottom wall bounce
        if (ballY <= 0) {
            ballY = 0;
            ballVY = Math.abs(ballVY);
        } else if (ballY + BALL_SIZE >= BOARD_H) {
            ballY = BOARD_H - BALL_SIZE;
            ballVY = -Math.abs(ballVY);
        }

        // ── Player paddle collision ────────────────────────────────────────
        const playerPaddleX = PADDLE_MARGIN;
        if (
            ballVX < 0 &&
            ballX <= playerPaddleX + PADDLE_W &&
            ballX + BALL_SIZE >= playerPaddleX &&
            ballY + BALL_SIZE >= playerY &&
            ballY <= playerY + PADDLE_H
        ) {
            ballX = playerPaddleX + PADDLE_W;
            // Add spin based on where ball hits paddle
            const hitPos = (ballY + BALL_SIZE / 2 - playerY) / PADDLE_H; // 0‥1
            const bounce = (hitPos - 0.5) * 2;                            // -1‥1
            ballVX = Math.abs(ballVX);
            ballVY = bounce * BALL_SPEED_MAX * 0.7;
            speedUp();
        }

        // ── Computer paddle collision ──────────────────────────────────────
        const compPaddleX = BOARD_W - PADDLE_MARGIN - PADDLE_W;
        if (
            ballVX > 0 &&
            ballX + BALL_SIZE >= compPaddleX &&
            ballX <= compPaddleX + PADDLE_W &&
            ballY + BALL_SIZE >= computerY &&
            ballY <= computerY + PADDLE_H
        ) {
            ballX = compPaddleX - BALL_SIZE;
            const hitPos = (ballY + BALL_SIZE / 2 - computerY) / PADDLE_H;
            const bounce = (hitPos - 0.5) * 2;
            ballVX = -Math.abs(ballVX);
            ballVY = bounce * BALL_SPEED_MAX * 0.7;
            speedUp();
        }

        // ── Scoring ────────────────────────────────────────────────────────
        if (ballX + BALL_SIZE < 0) {
            // Ball passed player — computer scores
            computerScore++;
            computerScoreEl.textContent = computerScore;
            flashScore(computerScoreEl);
            resetBall(false); // serve towards player
        } else if (ballX > BOARD_W) {
            // Ball passed computer — player scores
            playerScore++;
            playerScoreEl.textContent = playerScore;
            flashScore(playerScoreEl);
            resetBall(true); // serve towards computer
        }

        // ── AI paddle movement ─────────────────────────────────────────────
        const ballCenter   = ballY + BALL_SIZE / 2;
        const paddleCenter = computerY + PADDLE_H / 2;
        const diff = ballCenter - paddleCenter;
        if (Math.abs(diff) > 4) {
            computerY += diff > 0
                ? Math.min(COMPUTER_SPEED, diff)
                : Math.max(-COMPUTER_SPEED, diff);
        }
        computerY = clamp(computerY, 0, BOARD_H - PADDLE_H);

        render();
        animId = requestAnimationFrame(update);
    }

    // ── Controls ───────────────────────────────────────────────────────────
    function startGame() {
        if (running && !paused) return;
        if (!running) {
            // Fresh start
            playerY   = BOARD_H / 2 - PADDLE_H / 2;
            computerY = BOARD_H / 2 - PADDLE_H / 2;
            resetBall(Math.random() < 0.5);
            running = true;
        }
        paused = false;
        setOverlay('');
        startBtn.textContent = 'Pause';
        animId = requestAnimationFrame(update);
    }

    function pauseGame() {
        if (!running) return;
        paused = true;
        cancelAnimationFrame(animId);
        setOverlay('PAUSED');
        startBtn.textContent = 'Resume';
    }

    function togglePause() {
        if (!running || paused) {
            startGame();
        } else {
            pauseGame();
        }
    }

    function resetScore() {
        playerScore = 0;
        computerScore = 0;
        playerScoreEl.textContent = '0';
        computerScoreEl.textContent = '0';

        cancelAnimationFrame(animId);
        running = false;
        paused  = false;
        startBtn.textContent = 'Start Game';

        playerY   = BOARD_H / 2 - PADDLE_H / 2;
        computerY = BOARD_H / 2 - PADDLE_H / 2;
        ballX     = BOARD_W / 2 - BALL_SIZE / 2;
        ballY     = BOARD_H / 2 - BALL_SIZE / 2;
        ballVX    = 0;
        ballVY    = 0;
        setOverlay('');
        render();
    }

    // ── Event listeners ────────────────────────────────────────────────────
    startBtn.addEventListener('click', togglePause);
    resetBtn.addEventListener('click', resetScore);

    document.addEventListener('keydown', (e) => {
        switch (e.key) {
            case 'ArrowUp':   case 'w': case 'W': keys.up   = true; e.preventDefault(); break;
            case 'ArrowDown': case 's': case 'S': keys.down = true; e.preventDefault(); break;
            case ' ':                              togglePause(); e.preventDefault(); break;
            case 'r': case 'R':                   resetScore(); break;
        }
    });

    document.addEventListener('keyup', (e) => {
        switch (e.key) {
            case 'ArrowUp':   case 'w': case 'W': keys.up   = false; break;
            case 'ArrowDown': case 's': case 'S': keys.down = false; break;
        }
    });

    // Touch support for mobile
    let touchStartY = null;

    board.addEventListener('touchstart', (e) => {
        touchStartY = e.touches[0].clientY;
    }, { passive: true });

    board.addEventListener('touchmove', (e) => {
        if (touchStartY === null) return;
        const dy = e.touches[0].clientY - touchStartY;
        playerY = clamp(playerY + dy * 0.8, 0, BOARD_H - PADDLE_H);
        touchStartY = e.touches[0].clientY;
        if (!running) render();
    }, { passive: true });

    // ── Initial render ─────────────────────────────────────────────────────
    render();
}());
