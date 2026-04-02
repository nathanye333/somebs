const GAME_SECONDS = 15;
const MOLE_INTERVAL_MS = 650;
const DEFAULT_HEAD_IMAGE_URL = "sodbayar.png";
const MISS_SOUND_URL = "Fahhh - Sound Effect  SowaSFX.mp3";
const HIT_SOUND_URL = "Sonic Ring Sound Effect.mp3";
const LOBBY_MUSIC_URL = "Lobby Music.mp3";

const startBtn = document.getElementById("startBtn");
const resetBtn = document.getElementById("resetBtn");
const scoreEl = document.getElementById("score");
const timeLeftEl = document.getElementById("timeLeft");
const timerProgressEl = document.getElementById("timerProgress");
const statusText = document.getElementById("statusText");
const endOverlay = document.getElementById("endOverlay");
const endScoreEl = document.getElementById("endScore");
const endMessageEl = document.getElementById("endMessage");
const overlayPlayAgainBtn = document.getElementById("overlayPlayAgainBtn");
const holes = Array.from(document.querySelectorAll(".hole"));
const moles = Array.from(document.querySelectorAll(".mole"));
const TIMER_RING_RADIUS = 54;
const TIMER_RING_CIRCUMFERENCE = 2 * Math.PI * TIMER_RING_RADIUS;

let score = 0;
let timeLeft = GAME_SECONDS;
let gameRunning = false;
let activeIndex = -1;
let lastIndex = -1;
let hitRegistered = false;
let countdownTimerId = null;
let moleTimerId = null;
const missAudio = new Audio(MISS_SOUND_URL);
missAudio.preload = "auto";
const hitAudio = HIT_SOUND_URL ? new Audio(HIT_SOUND_URL) : null;
const lobbyMusicAudio = new Audio(LOBBY_MUSIC_URL);
lobbyMusicAudio.preload = "auto";
lobbyMusicAudio.loop = true;
lobbyMusicAudio.volume = 0.5;

if (hitAudio) {
  hitAudio.preload = "auto";
}

if (timerProgressEl) {
  timerProgressEl.style.strokeDasharray = String(TIMER_RING_CIRCUMFERENCE);
}

function setStatus(text) {
  if (statusText) {
    statusText.textContent = text;
  }
}

function showEndPresentation() {
  if (!endOverlay || !endScoreEl || !endMessageEl) {
    return;
  }

  endScoreEl.textContent = String(score);
  endMessageEl.textContent = score > 15 ? "I guess bro..." : "You suck";
  endOverlay.classList.add("show");
  endOverlay.setAttribute("aria-hidden", "false");
}

function hideEndPresentation() {
  if (!endOverlay) {
    return;
  }
  endOverlay.classList.remove("show");
  endOverlay.setAttribute("aria-hidden", "true");
}

function playMissSound() {
  missAudio.currentTime = 0;
  missAudio.play().catch(() => {});
}

function playHitSound() {
  if (!hitAudio) {
    return;
  }
  hitAudio.currentTime = 0;
  hitAudio.play().catch(() => {});
}

function startLobbyMusic() {
  if (lobbyMusicAudio.paused) {
    lobbyMusicAudio.play().catch(() => {});
  }
}

function stopLobbyMusic() {
  lobbyMusicAudio.pause();
  lobbyMusicAudio.currentTime = 0;
}

function triggerMissScreenFlash() {
  document.body.classList.remove("miss-screen-flash");
  void document.body.offsetWidth;
  document.body.classList.add("miss-screen-flash");
  window.setTimeout(() => {
    document.body.classList.remove("miss-screen-flash");
  }, 230);
}

function spawnTextEffect(hole, text, type) {
  const textEl = document.createElement("span");
  textEl.className = `fx-text ${type}`;
  textEl.textContent = text;
  hole.appendChild(textEl);
  window.setTimeout(() => textEl.remove(), 560);
}

function spawnParticleBurst(hole, type) {
  const points = [
    [-14, -8],
    [0, -16],
    [14, -8],
    [-10, 8],
    [10, 8],
  ];

  points.forEach(([x, y]) => {
    const dot = document.createElement("span");
    dot.className = `fx-particle ${type}`;
    dot.style.left = "50%";
    dot.style.top = "50%";
    dot.style.setProperty("--x", `${x}px`);
    dot.style.setProperty("--y", `${y}px`);
    hole.appendChild(dot);
    window.setTimeout(() => dot.remove(), 440);
  });
}

function triggerHoleEffect(index, type) {
  const hole = holes[index];
  if (!hole) {
    return;
  }

  if (type === "hit") {
    hole.classList.remove("hit-flash");
    void hole.offsetWidth;
    hole.classList.add("hit-flash");
    spawnTextEffect(hole, "+1", "hit");
    spawnParticleBurst(hole, "hit");
    playHitSound();
  } else {
    hole.classList.remove("miss-flash");
    void hole.offsetWidth;
    hole.classList.add("miss-flash");
    spawnTextEffect(hole, "MISS", "miss");
    spawnParticleBurst(hole, "miss");
    playMissSound();
    triggerMissScreenFlash();
  }

  window.setTimeout(() => {
    hole.classList.remove("hit-flash", "miss-flash");
  }, 260);
}

function initializeDefaultHeadImage() {
  const image = new Image();
  image.onload = () => {
    applyUploadedHeadImage(DEFAULT_HEAD_IMAGE_URL);
  };
  image.onerror = () => {
    applyUploadedHeadImage("");
  };
  image.src = DEFAULT_HEAD_IMAGE_URL;
}

function hideAllMoles() {
  holes.forEach((hole) => {
    hole.classList.remove("active", "hit");
  });
  activeIndex = -1;
}

function pickNextHoleIndex() {
  if (holes.length <= 1) {
    return 0;
  }

  let index = Math.floor(Math.random() * holes.length);
  while (index === lastIndex) {
    index = Math.floor(Math.random() * holes.length);
  }

  lastIndex = index;
  return index;
}

function showRandomMole() {
  hideAllMoles();
  const index = pickNextHoleIndex();
  holes[index].classList.add("active");
  activeIndex = index;
  hitRegistered = false;
}

function updateHud() {
  scoreEl.textContent = String(score);
  timeLeftEl.textContent = String(timeLeft);
  updateTimerRing();
}

function updateTimerRing() {
  if (!timerProgressEl) {
    return;
  }

  const clamped = Math.max(0, Math.min(timeLeft, GAME_SECONDS));
  const progress = clamped / GAME_SECONDS;
  const dashOffset = TIMER_RING_CIRCUMFERENCE * (1 - progress);

  timerProgressEl.style.strokeDashoffset = String(dashOffset);

  if (progress <= 0.25) {
    timerProgressEl.style.stroke = "#e63946";
  } else if (progress <= 0.5) {
    timerProgressEl.style.stroke = "#f59f00";
  } else {
    timerProgressEl.style.stroke = "#3f63ff";
  }
}

function stopTimers() {
  if (countdownTimerId !== null) {
    clearInterval(countdownTimerId);
    countdownTimerId = null;
  }
  if (moleTimerId !== null) {
    clearInterval(moleTimerId);
    moleTimerId = null;
  }
}

function endGame() {
  gameRunning = false;
  stopTimers();
  hideAllMoles();
  stopLobbyMusic();
  startBtn.disabled = false;
  setStatus(`Game over! Final score: ${score}`);
  showEndPresentation();
}

function startGame() {
  if (gameRunning) {
    return;
  }

  hideEndPresentation();
  startLobbyMusic();
  gameRunning = true;
  score = 0;
  timeLeft = GAME_SECONDS;
  lastIndex = -1;
  hitRegistered = false;
  startBtn.disabled = true;
  updateHud();
  setStatus("Whack as many as you can!");

  showRandomMole();

  moleTimerId = setInterval(() => {
    if (!gameRunning) {
      return;
    }
    showRandomMole();
  }, MOLE_INTERVAL_MS);

  countdownTimerId = setInterval(() => {
    if (!gameRunning) {
      return;
    }

    timeLeft -= 1;
    updateHud();

    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);
}

function resetGame() {
  stopTimers();
  gameRunning = false;
  stopLobbyMusic();
  hideEndPresentation();
  score = 0;
  timeLeft = GAME_SECONDS;
  lastIndex = -1;
  hitRegistered = false;
  hideAllMoles();
  updateHud();
  startBtn.disabled = false;
  setStatus("Click start to begin.");
}

function applyUploadedHeadImage(imageUrl) {
  moles.forEach((mole) => {
    if (imageUrl) {
      mole.style.backgroundImage = `url("${imageUrl}")`;
    } else {
      mole.style.backgroundImage = "";
    }
  });
}

function handleHit(index) {
  if (!gameRunning) {
    return;
  }
  if (index !== activeIndex) {
    triggerHoleEffect(index, "miss");
    return;
  }
  if (hitRegistered) {
    triggerHoleEffect(index, "miss");
    return;
  }

  hitRegistered = true;
  score += 1;
  updateHud();
  holes[index].classList.add("hit");
  triggerHoleEffect(index, "hit");
}

holes.forEach((hole, index) => {
  hole.addEventListener("click", () => handleHit(index));
});

startBtn.addEventListener("click", startGame);
resetBtn.addEventListener("click", resetGame);
if (overlayPlayAgainBtn) {
  overlayPlayAgainBtn.addEventListener("click", startGame);
}

resetGame();
initializeDefaultHeadImage();
