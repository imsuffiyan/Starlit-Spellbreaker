const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const livesElement = document.getElementById("lives");
const scoreElement = document.getElementById("score");
const levelElement = document.getElementById("level");
const startButton = document.getElementById("startButton");
const overlay = document.getElementById("messageOverlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayMessage = document.getElementById("overlayMessage");
const overlayButton = document.getElementById("overlayButton");
const spellList = document.getElementById("spellList");

const SPELLS = [
  {
    id: "surge",
    name: "Stellar Surge",
    key: "1",
    description: "Break a random row of blocks.",
    cooldown: 0,
  },
  {
    id: "chrono",
    name: "Chrono Bubble",
    key: "2",
    description: "Slow time for a moment.",
    cooldown: 0,
  },
  {
    id: "nova",
    name: "Celestial Nova",
    key: "3",
    description: "Empower the ball with starfire.",
    cooldown: 0,
  },
];

const uiSpells = Array.from(spellList.children);

const config = {
  paddleWidth: 140,
  paddleHeight: 18,
  paddleSpeed: 7,
  ballRadius: 12,
  baseBallSpeed: 5,
  maxBallSpeed: 11,
  block: {
    rows: 6,
    cols: 10,
    width: 80,
    height: 28,
    padding: 8,
    offsetTop: 60,
    offsetLeft: 65,
  },
};

const colors = {
  paddle: "#7fffec",
  ball: "#ffd86b",
  ballEmpowered: "#ff7bed",
  blockTiers: ["#464b9a", "#5c63c7", "#7f8aff", "#b09cff", "#ffd86b"],
  star: "rgba(255, 255, 255, 0.65)",
  starBright: "rgba(255, 255, 255, 0.95)",
};

const state = {
  running: false,
  level: 1,
  lives: 3,
  score: 0,
  ballSpeedMultiplier: 1,
  chronoTimer: 0,
  empoweredTimer: 0,
  starfield: [],
};

const paddle = {
  x: canvas.width / 2 - config.paddleWidth / 2,
  y: canvas.height - 60,
  velocity: 0,
};

const ball = {
  x: canvas.width / 2,
  y: canvas.height - 80,
  dx: config.baseBallSpeed * (Math.random() > 0.5 ? 1 : -1),
  dy: -config.baseBallSpeed,
};

let bricks = [];
let keysPressed = new Set();

function initStarfield() {
  state.starfield = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    size: Math.random() * 2.5 + 0.5,
    speed: Math.random() * 0.7 + 0.1,
    twinkle: Math.random() * Math.PI * 2,
  }));
}

function createLevel(level) {
  bricks = [];
  const { rows, cols } = config.block;
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const durability = Math.min(1 + Math.floor(level / 2) + Math.floor(r / 2), 5);
      const isStardust = Math.random() < 0.15 + level * 0.02;
      bricks.push({
        x:
          c * (config.block.width + config.block.padding) +
          config.block.offsetLeft,
        y:
          r * (config.block.height + config.block.padding) +
          config.block.offsetTop,
        durability,
        maxDurability: durability,
        alive: true,
        stardust: isStardust,
      });
    }
  }
}

function resetBall() {
  ball.x = canvas.width / 2;
  ball.y = canvas.height - 80;
  const direction = Math.random() > 0.5 ? 1 : -1;
  ball.dx = config.baseBallSpeed * direction;
  ball.dy = -config.baseBallSpeed;
}

function updateUI() {
  livesElement.textContent = state.lives;
  scoreElement.textContent = state.score;
  levelElement.textContent = state.level;
}

function toggleOverlay(show, title = "", message = "") {
  if (show) {
    overlay.classList.remove("hidden");
    overlayTitle.textContent = title;
    overlayMessage.textContent = message;
  } else {
    overlay.classList.add("hidden");
  }
}

function drawStarfield(delta) {
  ctx.save();
  for (const star of state.starfield) {
    star.y += star.speed * delta * 0.06;
    if (star.y > canvas.height) star.y = 0;
    const twinkle = (Math.sin(star.twinkle + delta * 0.005) + 1) / 2;
    const radius = star.size * (0.6 + twinkle * 0.6);
    ctx.fillStyle = twinkle > 0.7 ? colors.starBright : colors.star;
    ctx.beginPath();
    ctx.arc(star.x, star.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPaddle() {
  ctx.save();
  const gradient = ctx.createLinearGradient(
    paddle.x,
    paddle.y,
    paddle.x + config.paddleWidth,
    paddle.y + config.paddleHeight
  );
  gradient.addColorStop(0, "rgba(127, 255, 236, 0.5)");
  gradient.addColorStop(0.5, colors.paddle);
  gradient.addColorStop(1, "rgba(127, 255, 236, 0.5)");
  ctx.fillStyle = gradient;
  ctx.shadowColor = "rgba(127, 255, 236, 0.6)";
  ctx.shadowBlur = 15;
  ctx.fillRect(paddle.x, paddle.y, config.paddleWidth, config.paddleHeight);
  ctx.restore();
}

function drawBall() {
  ctx.save();
  const glow = state.empoweredTimer > 0 ? colors.ballEmpowered : colors.ball;
  ctx.fillStyle = glow;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, config.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBricks() {
  bricks.forEach((brick) => {
    if (!brick.alive) return;
    const tierColor = colors.blockTiers[brick.durability - 1];
    ctx.save();
    ctx.fillStyle = tierColor;
    ctx.shadowColor = tierColor;
    ctx.shadowBlur = brick.stardust ? 30 : 12;
    ctx.globalAlpha = 0.75 + (brick.durability / brick.maxDurability) * 0.25;
    ctx.fillRect(brick.x, brick.y, config.block.width, config.block.height);

    if (brick.stardust) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(brick.x + 3, brick.y + 3, config.block.width - 6, config.block.height - 6);
    }
    ctx.restore();
  });
}

function drawTrails() {
  if (state.empoweredTimer <= 0) return;
  const gradient = ctx.createRadialGradient(ball.x, ball.y, 2, ball.x, ball.y, 30);
  gradient.addColorStop(0, "rgba(255, 123, 237, 0.6)");
  gradient.addColorStop(1, "rgba(255, 123, 237, 0)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 40, 0, Math.PI * 2);
  ctx.fill();
}

function render(delta) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawStarfield(delta);
  drawTrails();
  drawBricks();
  drawPaddle();
  drawBall();
}

function update(delta) {
  const speedModifier = state.chronoTimer > 0 ? 0.5 : 1;
  const actualDelta = delta * speedModifier;

  if (keysPressed.has("ArrowLeft")) {
    paddle.velocity = Math.max(paddle.velocity - 0.6, -config.paddleSpeed);
  } else if (keysPressed.has("ArrowRight")) {
    paddle.velocity = Math.min(paddle.velocity + 0.6, config.paddleSpeed);
  } else {
    paddle.velocity *= 0.85;
  }

  paddle.x += paddle.velocity * actualDelta * 0.12;
  paddle.x = Math.max(
    Math.min(paddle.x, canvas.width - config.paddleWidth - 20),
    20
  );

  ball.x += ball.dx * actualDelta * 0.12 * state.ballSpeedMultiplier;
  ball.y += ball.dy * actualDelta * 0.12 * state.ballSpeedMultiplier;

  if (ball.x + config.ballRadius > canvas.width || ball.x - config.ballRadius < 0) {
    ball.dx = -ball.dx;
  }
  if (ball.y - config.ballRadius < 0) {
    ball.dy = -ball.dy;
  }
  if (ball.y + config.ballRadius > canvas.height) {
    state.lives -= 1;
    updateUI();
    if (state.lives <= 0) {
      endGame(false);
    } else {
      resetBall();
    }
    return;
  }

  if (
    ball.x > paddle.x - config.ballRadius &&
    ball.x < paddle.x + config.paddleWidth + config.ballRadius &&
    ball.y + config.ballRadius > paddle.y &&
    ball.y - config.ballRadius < paddle.y + config.paddleHeight
  ) {
    const relativeIntersect = ball.x - (paddle.x + config.paddleWidth / 2);
    const normalized = relativeIntersect / (config.paddleWidth / 2);
    const maxBounce = Math.PI / 3;
    const bounceAngle = normalized * maxBounce;
    const speed = Math.min(
      Math.hypot(ball.dx, ball.dy) * 1.03,
      config.maxBallSpeed
    );
    ball.dx = speed * Math.sin(bounceAngle);
    ball.dy = -Math.abs(speed * Math.cos(bounceAngle));
  }

  bricks.forEach((brick) => {
    if (!brick.alive) return;

    if (
      ball.x + config.ballRadius > brick.x &&
      ball.x - config.ballRadius < brick.x + config.block.width &&
      ball.y + config.ballRadius > brick.y &&
      ball.y - config.ballRadius < brick.y + config.block.height
    ) {
      const overlapX = Math.min(
        ball.x + config.ballRadius - brick.x,
        brick.x + config.block.width - (ball.x - config.ballRadius)
      );
      const overlapY = Math.min(
        ball.y + config.ballRadius - brick.y,
        brick.y + config.block.height - (ball.y - config.ballRadius)
      );

      if (overlapX < overlapY) {
        ball.dx = -ball.dx;
      } else {
        ball.dy = -ball.dy;
      }

      if (state.empoweredTimer > 0) {
        brick.durability = 0;
      } else {
        brick.durability -= 1;
      }

      if (brick.durability <= 0) {
        brick.alive = false;
        state.score += 100 * state.level;
        if (brick.stardust) {
          chargeSpell();
        }
      }
    }
  });

  if (state.chronoTimer > 0) {
    state.chronoTimer -= delta;
    if (state.chronoTimer <= 0) {
      state.chronoTimer = 0;
      notifyOverlay("Chrono Bubble fades", "Time resumes its normal flow.");
    }
  }
  if (state.empoweredTimer > 0) {
    state.empoweredTimer -= delta;
    if (state.empoweredTimer <= 0) {
      state.empoweredTimer = 0;
      state.ballSpeedMultiplier = 1;
      notifyOverlay("Celestial Nova dims", "The orb returns to its usual glow.");
    }
  }

  const remaining = bricks.some((brick) => brick.alive);
  if (!remaining) {
    nextLevel();
  }
}

let lastTime = 0;
function gameLoop(timestamp) {
  if (!state.running) return;
  const delta = timestamp - lastTime;
  lastTime = timestamp;
  update(delta);
  render(delta);
  requestAnimationFrame(gameLoop);
}

function startGame() {
  state.running = true;
  state.level = 1;
  state.lives = 3;
  state.score = 0;
  state.ballSpeedMultiplier = 1;
  state.chronoTimer = 0;
  state.empoweredTimer = 0;
  resetBall();
  createLevel(state.level);
  updateUI();
  initStarfield();
  toggleOverlay(false);
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function nextLevel() {
  state.level += 1;
  updateUI();
  createLevel(state.level);
  resetBall();
  notifyOverlay(
    `Astral Gate ${state.level} Awaits`,
    "The barrier shifts and reforms — ready your spells!"
  );
}

function endGame(victory) {
  state.running = false;
  toggleOverlay(
    true,
    victory ? "Barrier Shattered!" : "Ritual Broken",
    victory
      ? "The Astral Spire glows as the last rune dissolves."
      : "The orb flickers out. Gather more stardust and try again!"
  );
}

function notifyOverlay(title, message) {
  overlayTitle.textContent = title;
  overlayMessage.textContent = message;
  overlay.classList.remove("hidden");
  overlay.style.opacity = 1;
  overlayButton.textContent = "Continue";
  setTimeout(() => {
    overlay.classList.add("hidden");
  }, 1600);
}

function chargeSpell() {
  const unready = uiSpells.filter((li) => !li.classList.contains("ready"));
  if (unready.length === 0) return;
  const next = unready[0];
  next.classList.add("ready");
  next.dataset.charges = (Number(next.dataset.charges) || 0) + 1;
}

function castSpell(index) {
  const element = uiSpells[index];
  if (!element || !element.classList.contains("ready")) return;

  element.classList.remove("ready");
  const spell = SPELLS[index];

  switch (spell.id) {
    case "surge":
      stellarSurge();
      break;
    case "chrono":
      chronoBubble();
      break;
    case "nova":
      celestialNova();
      break;
    default:
      break;
  }
}

function stellarSurge() {
  const rows = new Map();
  bricks.forEach((brick) => {
    if (!brick.alive) return;
    const row = Math.round((brick.y - config.block.offsetTop) / (config.block.height + config.block.padding));
    if (!rows.has(row)) rows.set(row, []);
    rows.get(row).push(brick);
  });
  if (rows.size === 0) return;
  const randomRow = Array.from(rows.keys())[Math.floor(Math.random() * rows.size)];
  rows.get(randomRow).forEach((brick) => {
    if (!brick.alive) return;
    brick.alive = false;
    state.score += 150 * state.level;
  });
  updateUI();
  notifyOverlay("Stellar Surge", "Starfire cascades through a row of blocks!");
}

function chronoBubble() {
  state.chronoTimer = 3500;
  notifyOverlay("Chrono Bubble", "Time slows to a shimmering crawl.");
}

function celestialNova() {
  state.empoweredTimer = 4000;
  state.ballSpeedMultiplier = 1.4;
  notifyOverlay("Celestial Nova", "The orb blazes with stellar fury!");
}

function handleKeyDown(event) {
  if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
    keysPressed.add(event.key);
    event.preventDefault();
  }
  if (event.key === " ") {
    event.preventDefault();
    if (!state.running) startGame();
  }
  const index = SPELLS.findIndex((spell) => spell.key === event.key);
  if (index !== -1) {
    event.preventDefault();
    castSpell(index);
  }
}

function handleKeyUp(event) {
  if (keysPressed.has(event.key)) {
    keysPressed.delete(event.key);
  }
}

startButton.addEventListener("click", startGame);
overlayButton.addEventListener("click", () => {
  if (!state.running) {
    startGame();
  } else {
    overlay.classList.add("hidden");
  }
});

window.addEventListener("keydown", handleKeyDown);
window.addEventListener("keyup", handleKeyUp);

createLevel(state.level);
updateUI();
initStarfield();
render(0);
