// ============================================
// SPACE DEFENDER - Pure Game with Google AdSense
// ============================================

// Game variables
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Overlay screens
const welcomeScreen = document.getElementById("welcomeScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const pauseScreen = document.getElementById("pauseScreen");
const gameHUD = document.getElementById("gameHUD");
const powerUpHUD = document.getElementById("powerUpHUD");
const mobileControls = document.getElementById("mobileControls");
const adBanner = document.getElementById("adBanner");

// Buttons
const startGameBtn = document.getElementById("startGameBtn");
const playAgainBtn = document.getElementById("playAgainBtn");
const backToMenuBtn = document.getElementById("backToMenuBtn");
const resumeBtn = document.getElementById("resumeBtn");
const quitBtn = document.getElementById("quitBtn");
const pauseBtn = document.getElementById("pauseBtn");
const soundToggle = document.getElementById("soundToggle");
const helpBtn = document.getElementById("helpBtn");
const closeAd = document.getElementById("closeAd");

// Mobile controls
const leftBtn = document.getElementById("leftBtn");
const rightBtn = document.getElementById("rightBtn");
const shootBtn = document.getElementById("shootBtn");

// HUD elements
const hudScore = document.getElementById("hudScore");
const hudLevel = document.getElementById("hudLevel");
const hudLives = document.getElementById("hudLives");
const hudHighScore = document.getElementById("hudHighScore");
const finalScore = document.getElementById("finalScore");
const finalLevel = document.getElementById("finalLevel");
const highScore = document.getElementById("highScore");
const pauseScore = document.getElementById("pauseScore");
const pauseLevel = document.getElementById("pauseLevel");
const pauseLives = document.getElementById("pauseLives");
const topScoresList = document.getElementById("topScoresList");

// Power-up HUD elements
const rapidFireHUD = document.getElementById("rapidFireHUD");
const shieldHUD = document.getElementById("shieldHUD");
const doubleScoreHUD = document.getElementById("doubleScoreHUD");

// Audio elements
const shootSound = document.getElementById("shootSound");
const explosionSound = document.getElementById("explosionSound");
const powerUpSound = document.getElementById("powerUpSound");
const bgMusic = document.getElementById("bgMusic");

// ============================================
// AD MANAGEMENT SYSTEM
// ============================================

class AdManager {
  constructor() {
    this.sessionCount = parseInt(localStorage.getItem("gameSessions") || "0");
    this.adFrequency = 0.2; // 20% chance
    this.lastAdTime = 0;
    this.adsShownThisSession = 0;
    this.maxAdsPerSession = 3;

    this.init();
  }

  init() {
    // Track session
    this.sessionCount++;
    localStorage.setItem("gameSessions", this.sessionCount.toString());

    // Load leaderboard
    this.loadLeaderboard();

    // Initialize AdSense
    this.initAdSense();
  }

  initAdSense() {
    // Google AdSense initialization
    // Make sure to replace 'YOUR_PUBLISHER_ID' in the HTML
    if (typeof adsbygoogle !== "undefined") {
      try {
        (adsbygoogle = window.adsbygoogle || []).push({});
        console.log("AdSense initialized");
      } catch (e) {
        console.log("AdSense error:", e);
      }
    }
  }

  loadLeaderboard() {
    const leaderboard = JSON.parse(
      localStorage.getItem("spaceDefenderLeaderboard") || "[]"
    );
    topScoresList.innerHTML = "";

    if (leaderboard.length === 0) {
      topScoresList.innerHTML =
        '<div class="score-entry"><span>No scores yet!</span><span>Play to be first!</span></div>';
      return;
    }

    leaderboard.slice(0, 5).forEach((entry, index) => {
      const scoreEntry = document.createElement("div");
      scoreEntry.className = "score-entry";
      scoreEntry.innerHTML = `
                <span class="rank">${index + 1}. ${this.formatDate(
        entry.date
      )}</span>
                <span class="score">${entry.score.toLocaleString()}</span>
            `;
      topScoresList.appendChild(scoreEntry);
    });
  }

  formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  checkForAd() {
    // Don't show too many ads in one session
    if (this.adsShownThisSession >= this.maxAdsPerSession) return;

    const now = Date.now();
    const timeSinceLastAd = now - this.lastAdTime;

    // Show ad every 3 minutes max, with random chance
    if (timeSinceLastAd > 180000 && Math.random() < this.adFrequency) {
      this.showBannerAd();
      this.lastAdTime = now;
      this.adsShownThisSession++;
    }
  }

  showBannerAd() {
    adBanner.style.display = "flex";

    // Auto-remove after 30 seconds
    setTimeout(() => {
      if (adBanner.style.display === "flex") {
        adBanner.style.display = "none";
      }
    }, 30000);

    // Refresh AdSense ad
    setTimeout(() => {
      if (typeof adsbygoogle !== "undefined") {
        try {
          (adsbygoogle = window.adsbygoogle || []).push({});
        } catch (e) {
          console.log("Ad refresh error:", e);
        }
      }
    }, 100);
  }

  submitScoreToLeaderboard(score, level) {
    const leaderboard = JSON.parse(
      localStorage.getItem("spaceDefenderLeaderboard") || "[]"
    );

    leaderboard.push({
      score: score,
      level: level,
      date: new Date().toISOString(),
    });

    // Sort by score
    leaderboard.sort((a, b) => b.score - a.score);

    // Keep top 50 entries
    if (leaderboard.length > 50) {
      leaderboard.length = 50;
    }

    localStorage.setItem(
      "spaceDefenderLeaderboard",
      JSON.stringify(leaderboard)
    );
    this.loadLeaderboard();
  }
}

// Initialize ad manager
const adManager = new AdManager();

// ============================================
// GAME ENGINE
// ============================================

// Game state
let game = {
  running: false,
  paused: false,
  score: 0,
  highScore: localStorage.getItem("spaceDefenderHighScore") || 0,
  level: 1,
  lives: 3,
  soundOn: true,
};

// Player object
let player = {
  x: 0,
  y: 0,
  width: 50,
  height: 60,
  speed: 8,
  color: "#00cec9",
  isShooting: false,
  shootCooldown: 0,
  rapidFire: false,
  shield: false,
  doubleScore: false,
  powerUpTimers: {
    rapidFire: 0,
    shield: 0,
    doubleScore: 0,
  },
};

// Game objects
let bullets = [];
let enemies = [];
let powerUps = [];
let particles = [];
let stars = [];

// Keys state
let keys = {};

// Mobile touch states
let mobileLeft = false;
let mobileRight = false;
let mobileShoot = false;

// Resize canvas to fill window
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  // Position player
  player.x = canvas.width / 2 - player.width / 2;
  player.y = canvas.height - 100;

  // Create stars for background
  if (stars.length === 0) {
    createStars();
  }
}

// Create background stars
function createStars() {
  stars = [];
  const starCount = Math.min(
    200,
    Math.floor((canvas.width * canvas.height) / 2000)
  );

  for (let i = 0; i < starCount; i++) {
    stars.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() * 2 + 1,
      speed: Math.random() * 0.5 + 0.2,
      brightness: Math.random() * 0.8 + 0.2,
    });
  }
}

// Initialize game
function init() {
  // Reset game state
  game.score = 0;
  game.level = 1;
  game.lives = 3;

  // Reset player
  player.x = canvas.width / 2 - player.width / 2;
  player.y = canvas.height - 100;
  player.rapidFire = false;
  player.shield = false;
  player.doubleScore = false;
  player.powerUpTimers = {
    rapidFire: 0,
    shield: 0,
    doubleScore: 0,
  };

  // Clear game objects
  bullets = [];
  enemies = [];
  powerUps = [];
  particles = [];

  // Update HUD
  updateHUD();
  updatePowerUpHUD();

  // Show welcome screen
  showScreen("welcome");

  // Play background music
  if (game.soundOn) {
    bgMusic.volume = 0.3;
    bgMusic.play().catch((e) => console.log("Audio play failed:", e));
  }
}

// Show specific screen
function showScreen(screen) {
  welcomeScreen.style.display = "none";
  gameOverScreen.style.display = "none";
  pauseScreen.style.display = "none";
  gameHUD.style.display = "none";
  powerUpHUD.style.display = "none";

  switch (screen) {
    case "welcome":
      welcomeScreen.style.display = "flex";
      break;
    case "game":
      gameHUD.style.display = "flex";
      powerUpHUD.style.display = "flex";
      if (isTouchDevice()) mobileControls.style.display = "block";
      break;
    case "gameOver":
      finalScore.textContent = game.score;
      finalLevel.textContent = game.level;
      highScore.textContent = game.highScore;
      gameOverScreen.style.display = "flex";

      // Submit score to leaderboard
      adManager.submitScoreToLeaderboard(game.score, game.level);

      // Check for ad
      setTimeout(() => adManager.checkForAd(), 1000);
      break;
    case "pause":
      pauseScore.textContent = game.score;
      pauseLevel.textContent = game.level;
      pauseLives.textContent = game.lives;
      pauseScreen.style.display = "flex";
      break;
  }
}

// Update HUD
function updateHUD() {
  hudScore.textContent = game.score.toLocaleString();
  hudLevel.textContent = game.level;
  hudLives.textContent = game.lives;
  hudHighScore.textContent = game.highScore.toLocaleString();
}

// Update power-up HUD
function updatePowerUpHUD() {
  // Rapid Fire
  if (player.powerUpTimers.rapidFire > 0) {
    rapidFireHUD.classList.add("active");
    const timerBar = rapidFireHUD.querySelector(".power-up-timer");
    if (timerBar) {
      const width = (player.powerUpTimers.rapidFire / 10000) * 100;
      timerBar.style.transform = `scaleX(${width / 100})`;
    }
  } else {
    rapidFireHUD.classList.remove("active");
  }

  // Shield
  if (player.powerUpTimers.shield > 0) {
    shieldHUD.classList.add("active");
    const timerBar = shieldHUD.querySelector(".power-up-timer");
    if (timerBar) {
      const width = (player.powerUpTimers.shield / 15000) * 100;
      timerBar.style.transform = `scaleX(${width / 100})`;
    }
  } else {
    shieldHUD.classList.remove("active");
  }

  // Double Score
  if (player.powerUpTimers.doubleScore > 0) {
    doubleScoreHUD.classList.add("active");
    const timerBar = doubleScoreHUD.querySelector(".power-up-timer");
    if (timerBar) {
      const width = (player.powerUpTimers.doubleScore / 8000) * 100;
      timerBar.style.transform = `scaleX(${width / 100})`;
    }
  } else {
    doubleScoreHUD.classList.remove("active");
  }
}

// Check if device is touch-enabled
function isTouchDevice() {
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

// Draw functions
function drawStars() {
  stars.forEach((star) => {
    ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
    ctx.fillRect(star.x, star.y, star.size, star.size);

    // Move stars
    star.y += star.speed;
    if (star.y > canvas.height) {
      star.y = 0;
      star.x = Math.random() * canvas.width;
    }
  });
}

function drawPlayer() {
  ctx.save();

  // Draw shield if active
  if (player.shield) {
    ctx.beginPath();
    ctx.arc(
      player.x + player.width / 2,
      player.y + player.height / 2,
      player.width * 0.8,
      0,
      Math.PI * 2
    );
    ctx.strokeStyle = "rgba(9, 132, 227, 0.7)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "rgba(9, 132, 227, 0.1)";
    ctx.fill();
  }

  // Draw ship body
  ctx.fillStyle = player.color;
  ctx.beginPath();
  ctx.moveTo(player.x + player.width / 2, player.y);
  ctx.lineTo(player.x + player.width, player.y + player.height);
  ctx.lineTo(player.x, player.y + player.height);
  ctx.closePath();
  ctx.fill();

  // Draw ship details
  ctx.fillStyle = "#0984e3";
  ctx.fillRect(player.x + player.width / 2 - 10, player.y + 20, 20, 15);

  // Draw engine glow
  const engineColor = player.rapidFire ? "#fdcb6e" : "#ff4757";
  ctx.fillStyle = engineColor;
  ctx.beginPath();
  ctx.ellipse(
    player.x + player.width / 2,
    player.y + player.height + 5,
    15,
    8,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.restore();
}

function drawBullets() {
  bullets.forEach((bullet) => {
    ctx.fillStyle = bullet.color;
    ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);

    // Add glow effect
    ctx.shadowColor = bullet.color;
    ctx.shadowBlur = 10;
    ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
    ctx.shadowBlur = 0;
  });
}

function drawEnemies() {
  enemies.forEach((enemy) => {
    // Draw enemy ship
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    ctx.moveTo(enemy.x + enemy.width / 2, enemy.y + enemy.height);
    ctx.lineTo(enemy.x + enemy.width, enemy.y);
    ctx.lineTo(enemy.x, enemy.y);
    ctx.closePath();
    ctx.fill();

    // Draw enemy details
    ctx.fillStyle = "#d63031";
    ctx.fillRect(enemy.x + enemy.width / 2 - 8, enemy.y + 10, 16, 10);

    // Add enemy glow
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 15;
    ctx.fill();
    ctx.shadowBlur = 0;
  });
}

function drawPowerUps() {
  powerUps.forEach((powerUp) => {
    // Draw power-up container
    ctx.fillStyle = powerUp.color;
    ctx.beginPath();
    ctx.arc(powerUp.x, powerUp.y, powerUp.radius, 0, Math.PI * 2);
    ctx.fill();

    // Draw icon based on type
    ctx.fillStyle = "#fff";
    ctx.font = "20px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let icon = "?";
    if (powerUp.type === "rapidFire") icon = "⚡";
    else if (powerUp.type === "shield") icon = "🛡️";
    else if (powerUp.type === "doubleScore") icon = "⭐";

    ctx.fillText(icon, powerUp.x, powerUp.y);

    // Add glow
    ctx.shadowColor = powerUp.color;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(powerUp.x, powerUp.y, powerUp.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });
}

function drawParticles() {
  particles.forEach((particle) => {
    ctx.globalAlpha = particle.life / 100;
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    ctx.globalAlpha = 1.0;
  });
}

// Update functions
function updatePlayer() {
  // Handle movement
  if (keys["ArrowLeft"] || keys["a"] || keys["A"] || mobileLeft) {
    player.x -= player.speed;
  }
  if (keys["ArrowRight"] || keys["d"] || keys["D"] || mobileRight) {
    player.x += player.speed;
  }

  // Keep player in bounds
  player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));

  // Handle shooting
  if (player.shootCooldown > 0) player.shootCooldown--;

  if (
    (keys[" "] || player.isShooting || mobileShoot) &&
    player.shootCooldown === 0
  ) {
    shoot();
    player.shootCooldown = player.rapidFire ? 5 : 15;
  }

  // Update power-up timers
  if (player.powerUpTimers.rapidFire > 0) {
    player.powerUpTimers.rapidFire -= 16; // Assuming 60 FPS
    if (player.powerUpTimers.rapidFire <= 0) {
      player.rapidFire = false;
    }
  }

  if (player.powerUpTimers.shield > 0) {
    player.powerUpTimers.shield -= 16;
    if (player.powerUpTimers.shield <= 0) {
      player.shield = false;
    }
  }

  if (player.powerUpTimers.doubleScore > 0) {
    player.powerUpTimers.doubleScore -= 16;
    if (player.powerUpTimers.doubleScore <= 0) {
      player.doubleScore = false;
    }
  }
}

function updateBullets() {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.y -= bullet.speed;

    // Remove bullets that are off screen
    if (bullet.y < 0) {
      bullets.splice(i, 1);
    }
  }
}

function updateEnemies() {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    enemy.y += enemy.speed;

    // Check collision with player
    if (isColliding(player, enemy)) {
      if (player.shield) {
        player.shield = false;
        player.powerUpTimers.shield = 0;
        createExplosion(
          enemy.x + enemy.width / 2,
          enemy.y + enemy.height / 2,
          enemy.color
        );
      } else {
        game.lives--;
        createExplosion(
          player.x + player.width / 2,
          player.y + player.height / 2,
          player.color
        );

        if (game.lives <= 0) {
          gameOver();
          return;
        }
      }

      enemies.splice(i, 1);
      playSound(explosionSound);
      updateHUD();
    }

    // Remove enemies that are off screen
    else if (enemy.y > canvas.height) {
      enemies.splice(i, 1);
    }
  }

  // Spawn new enemies
  if (Math.random() < 0.02 + game.level * 0.005) {
    spawnEnemy();
  }
}

function updatePowerUps() {
  for (let i = powerUps.length - 1; i >= 0; i--) {
    const powerUp = powerUps[i];
    powerUp.y += powerUp.speed;

    // Check collision with player
    if (isCollidingCircle(player, powerUp)) {
      activatePowerUp(powerUp.type);
      powerUps.splice(i, 1);
      playSound(powerUpSound);
    }

    // Remove power-ups that are off screen
    else if (powerUp.y > canvas.height) {
      powerUps.splice(i, 1);
    }
  }

  // Spawn new power-ups
  if (Math.random() < 0.003) {
    spawnPowerUp();
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.life--;

    if (particle.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function updateCollisions() {
  // Check bullet-enemy collisions
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];

    for (let j = enemies.length - 1; j >= 0; j--) {
      const enemy = enemies[j];

      if (isColliding(bullet, enemy)) {
        // Calculate score
        let scoreEarned = 100;
        if (player.doubleScore) scoreEarned *= 2;

        game.score += scoreEarned;

        // Update high score
        if (game.score > game.highScore) {
          game.highScore = game.score;
          localStorage.setItem("spaceDefenderHighScore", game.highScore);
        }

        // Create explosion
        createExplosion(
          enemy.x + enemy.width / 2,
          enemy.y + enemy.height / 2,
          enemy.color
        );

        // Remove bullet and enemy
        bullets.splice(i, 1);
        enemies.splice(j, 1);

        // Play explosion sound
        playSound(explosionSound);

        // Update HUD
        updateHUD();

        // Check for level up
        if (game.score >= game.level * 5000) {
          game.level++;
          updateHUD();
          createLevelUpEffect();
        }

        break;
      }
    }
  }
}

// Helper functions
function shoot() {
  bullets.push({
    x: player.x + player.width / 2 - 3,
    y: player.y,
    width: 6,
    height: 15,
    speed: 10,
    color: player.rapidFire ? "#fdcb6e" : "#00cec9",
  });

  playSound(shootSound);
}

function spawnEnemy() {
  const size = 30 + Math.random() * 20;
  const speed = 1 + game.level * 0.2 + Math.random() * 1.5;

  enemies.push({
    x: Math.random() * (canvas.width - size),
    y: -size,
    width: size,
    height: size,
    speed: speed,
    color: `hsl(${Math.random() * 60}, 100%, 60%)`,
  });
}

function spawnPowerUp() {
  const types = ["rapidFire", "shield", "doubleScore"];
  const colors = ["#fdcb6e", "#0984e3", "#00b894"];

  const typeIndex = Math.floor(Math.random() * types.length);
  const type = types[typeIndex];
  const color = colors[typeIndex];

  powerUps.push({
    x: Math.random() * (canvas.width - 40) + 20,
    y: -20,
    radius: 15,
    speed: 2,
    type: type,
    color: color,
  });
}

function activatePowerUp(type) {
  if (type === "rapidFire") {
    player.rapidFire = true;
    player.powerUpTimers.rapidFire = 10000; // 10 seconds
  } else if (type === "shield") {
    player.shield = true;
    player.powerUpTimers.shield = 15000; // 15 seconds
  } else if (type === "doubleScore") {
    player.doubleScore = true;
    player.powerUpTimers.doubleScore = 8000; // 8 seconds
  }

  updatePowerUpHUD();
}

function createExplosion(x, y, color) {
  for (let i = 0; i < 20; i++) {
    particles.push({
      x: x,
      y: y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      size: Math.random() * 5 + 2,
      color: color,
      life: 50,
    });
  }
}

function createLevelUpEffect() {
  for (let i = 0; i < 50; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 4,
      vy: (Math.random() - 0.5) * 4,
      size: Math.random() * 4 + 1,
      color: "#00cec9",
      life: 100,
    });
  }
}

function isColliding(rect1, rect2) {
  return (
    rect1.x < rect2.x + rect2.width &&
    rect1.x + rect1.width > rect2.x &&
    rect1.y < rect2.y + rect2.height &&
    rect1.y + rect1.height > rect2.y
  );
}

function isCollidingCircle(rect, circle) {
  const distX = Math.abs(circle.x - (rect.x + rect.width / 2));
  const distY = Math.abs(circle.y - (rect.y + rect.height / 2));

  if (distX > rect.width / 2 + circle.radius) return false;
  if (distY > rect.height / 2 + circle.radius) return false;

  if (distX <= rect.width / 2) return true;
  if (distY <= rect.height / 2) return true;

  const dx = distX - rect.width / 2;
  const dy = distY - rect.height / 2;
  return dx * dx + dy * dy <= circle.radius * circle.radius;
}

function playSound(soundElement) {
  if (game.soundOn) {
    soundElement.currentTime = 0;
    soundElement.play().catch((e) => console.log("Audio play failed:", e));
  }
}

function gameOver() {
  game.running = false;
  showScreen("gameOver");

  if (game.soundOn) {
    bgMusic.pause();
    bgMusic.currentTime = 0;
  }
}

// Game loop
function gameLoop() {
  if (!game.running || game.paused) {
    requestAnimationFrame(gameLoop);
    return;
  }

  // Clear canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw background
  drawStars();

  // Update game state
  updatePlayer();
  updateBullets();
  updateEnemies();
  updatePowerUps();
  updateParticles();
  updateCollisions();

  // Draw game objects
  drawParticles();
  drawEnemies();
  drawPowerUps();
  drawBullets();
  drawPlayer();

  // Update power-up HUD timers
  updatePowerUpHUD();

  requestAnimationFrame(gameLoop);
}

// ============================================
// EVENT LISTENERS
// ============================================

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// Start game
startGameBtn.addEventListener("click", () => {
  game.running = true;
  game.paused = false;
  showScreen("game");

  if (game.soundOn) {
    bgMusic.play().catch((e) => console.log("Audio play failed:", e));
  }
});

// Play again
playAgainBtn.addEventListener("click", () => {
  init();
  game.running = true;
  game.paused = false;
  showScreen("game");

  if (game.soundOn) {
    bgMusic.play().catch((e) => console.log("Audio play failed:", e));
  }
});

// Back to menu
backToMenuBtn.addEventListener("click", () => {
  init();
});

// Pause/resume
pauseBtn.addEventListener("click", pauseGame);
resumeBtn.addEventListener("click", pauseGame);

function pauseGame() {
  if (!game.running) return;

  game.paused = !game.paused;

  if (game.paused) {
    showScreen("pause");
    if (game.soundOn) bgMusic.pause();
  } else {
    showScreen("game");
    if (game.soundOn)
      bgMusic.play().catch((e) => console.log("Audio play failed:", e));
  }
}

// Quit to menu
quitBtn.addEventListener("click", () => {
  game.running = false;
  game.paused = false;
  init();
});

// Sound toggle
soundToggle.addEventListener("click", () => {
  game.soundOn = !game.soundOn;

  if (game.soundOn) {
    soundToggle.innerHTML = '<i class="fas fa-volume-up"></i>';
    if (game.running && !game.paused) {
      bgMusic.play().catch((e) => console.log("Audio play failed:", e));
    }
  } else {
    soundToggle.innerHTML = '<i class="fas fa-volume-mute"></i>';
    bgMusic.pause();
  }
});

// Help button
helpBtn.addEventListener("click", () => {
  game.paused = true;
  showScreen("welcome");
});

// Close ad
closeAd.addEventListener("click", () => {
  adBanner.style.display = "none";
});

// Keyboard controls
document.addEventListener("keydown", (e) => {
  keys[e.key] = true;

  // Prevent spacebar from scrolling page
  if (e.key === " ") {
    e.preventDefault();
  }

  // Toggle pause with 'p' key
  if (e.key === "p" || e.key === "P") {
    if (game.running) pauseGame();
  }

  // Start game with space on welcome screen
  if (
    e.key === " " &&
    !game.running &&
    welcomeScreen.style.display === "flex"
  ) {
    startGameBtn.click();
  }
});

document.addEventListener("keyup", (e) => {
  keys[e.key] = false;
});

// Mouse controls for shooting
canvas.addEventListener("mousedown", () => {
  player.isShooting = true;
});

canvas.addEventListener("mouseup", () => {
  player.isShooting = false;
});

// Mobile controls
leftBtn.addEventListener("mousedown", () => (mobileLeft = true));
leftBtn.addEventListener("mouseup", () => (mobileLeft = false));
leftBtn.addEventListener("touchstart", (e) => {
  e.preventDefault();
  mobileLeft = true;
});
leftBtn.addEventListener("touchend", (e) => {
  e.preventDefault();
  mobileLeft = false;
});

rightBtn.addEventListener("mousedown", () => (mobileRight = true));
rightBtn.addEventListener("mouseup", () => (mobileRight = false));
rightBtn.addEventListener("touchstart", (e) => {
  e.preventDefault();
  mobileRight = true;
});
rightBtn.addEventListener("touchend", (e) => {
  e.preventDefault();
  mobileRight = false;
});

shootBtn.addEventListener("mousedown", () => (mobileShoot = true));
shootBtn.addEventListener("mouseup", () => (mobileShoot = false));
shootBtn.addEventListener("touchstart", (e) => {
  e.preventDefault();
  mobileShoot = true;
});
shootBtn.addEventListener("touchend", (e) => {
  e.preventDefault();
  mobileShoot = false;
});

// Prevent context menu on mobile
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// Initialize game
init();
gameLoop();
