let CONFIG = null;

const el = (id) => document.getElementById(id);

const intro = el("intro");
const task = el("task");
const done = el("done");

const startBtn = el("startBtn");
const introMsg = el("introMsg");

const consent = el("consent");
const ageRange = el("ageRange");
const gender = el("gender");
const background = el("background");

const pidOut = el("pid");
const progressOut = el("progress");

const imgViewer = el("imgViewer");
const currentLabel = el("currentLabel");
const switchBtn = el("switchBtn");
const timerLabel = el("timerLabel");

const scoreLeft = el("scoreLeft");
const scoreLeftVal = el("scoreLeftVal");

const scoreRight = el("scoreRight");
const scoreRightVal = el("scoreRightVal");

const nextBtn = el("nextBtn");
const backBtn = el("backBtn");
const taskMsg = el("taskMsg");

// NEW: fresh participant id per survey run
let participant_id = null;

function generateParticipantId() {
  return "p_" + Math.random().toString(36).slice(2, 10);
}

let idx = 0;
let responses = [];
let current = null;
let pairStartMs = 0;

let currentView = "A";

// switch control
let switchCount = 0;
const MAX_SWITCHES = 3;

// timer
let timer = null;
let countdownInterval = null;
const VIEW_TIME_MS = 10000;

// validation flags
let leftTouched = false;
let rightTouched = false;

function updateNextEnabled() {
  nextBtn.disabled = !(leftTouched && rightTouched);
}

function shuffleTwo(a, b) {
  return Math.random() < 0.5 ? [a, b] : [b, a];
}

async function loadConfig() {
  const r = await fetch("/config");
  CONFIG = await r.json();

  scoreLeft.min = CONFIG.scale.min;
  scoreLeft.max = CONFIG.scale.max;
  scoreLeft.value = CONFIG.scale.default;
  scoreLeftVal.textContent = scoreLeft.value;

  scoreRight.min = CONFIG.scale.min;
  scoreRight.max = CONFIG.scale.max;
  scoreRight.value = CONFIG.scale.default;
  scoreRightVal.textContent = scoreRight.value;
}

function preloadImages(leftSrc, rightSrc) {
  return new Promise((resolve, reject) => {
    let loaded = 0;
    let failed = false;

    const img1 = new Image();
    const img2 = new Image();

    const checkDone = () => {
      if (failed) return;
      loaded++;
      if (loaded === 2) resolve();
    };

    const fail = () => {
      if (failed) return;
      failed = true;
      reject(new Error("Failed to preload images"));
    };

    img1.onload = checkDone;
    img2.onload = checkDone;
    img1.onerror = fail;
    img2.onerror = fail;

    img1.src = leftSrc;
    img2.src = rightSrc;
  });
}

function clearPairTimers() {
  clearTimeout(timer);
  clearInterval(countdownInterval);
}

function startTimer() {
  clearPairTimers();

  let timeLeft = VIEW_TIME_MS / 1000;
  timerLabel.textContent = `Time left: ${timeLeft}s`;

  switchBtn.disabled = false;

  countdownInterval = setInterval(() => {
    timeLeft--;
    if (timeLeft > 0) {
      timerLabel.textContent = `Time left: ${timeLeft}s`;
    } else {
      clearInterval(countdownInterval);
    }
  }, 1000);

  timer = setTimeout(() => {
    switchBtn.disabled = true;
    timerLabel.textContent = "Time is up";
    currentLabel.textContent += " (Time over)";
  }, VIEW_TIME_MS);
}

async function showPair(i) {
  clearPairTimers();

  taskMsg.textContent = "";
  const pair = CONFIG.pairs[i];

  if (responses[i]) {
    current = responses[i];

    scoreLeft.value = current.left_score_0_100;
    scoreLeftVal.textContent = scoreLeft.value;

    scoreRight.value = current.right_score_0_100;
    scoreRightVal.textContent = scoreRight.value;

    leftTouched = true;
    rightTouched = true;
  } else {
    const [left, right] = shuffleTwo(
      { kind: "original", url: pair.original },
      { kind: "compressed", url: pair.compressed }
    );

    current = {
      pair_id: pair.pair_id,
      compression_type: pair.compression_type,
      left_kind: left.kind,
      right_kind: right.kind,
      left_image: left.url,
      right_image: right.url,
      left_score_0_100: CONFIG.scale.default,
      right_score_0_100: CONFIG.scale.default
    };

    scoreLeft.value = CONFIG.scale.default;
    scoreLeftVal.textContent = scoreLeft.value;

    scoreRight.value = CONFIG.scale.default;
    scoreRightVal.textContent = scoreRight.value;

    leftTouched = false;
    rightTouched = false;
  }

  imgViewer.style.opacity = 0.3;
  currentLabel.textContent = "Loading images...";
  timerLabel.textContent = "";

  try {
    await preloadImages(current.left_image, current.right_image);
  } catch (err) {
    taskMsg.textContent = "Failed to load images for this pair.";
    switchBtn.disabled = true;
    return;
  }

  currentView = "A";
  switchCount = 0;
  switchBtn.textContent = `Switch Image (${MAX_SWITCHES} left)`;
  switchBtn.disabled = false;

  imgViewer.src = current.left_image;
  imgViewer.style.opacity = 1;
  currentLabel.textContent = "Viewing: Image A";

  progressOut.textContent = `Pair ${i + 1} / ${CONFIG.pairs.length}`;
  pairStartMs = Date.now();

  backBtn.disabled = (i === 0);
  updateNextEnabled();

  startTimer();
}

switchBtn.addEventListener("click", () => {
  if (switchCount >= MAX_SWITCHES || switchBtn.disabled) return;

  switchCount++;

  if (currentView === "A") {
    currentView = "B";
    imgViewer.src = current.right_image;
    currentLabel.textContent = "Viewing: Image B";
  } else {
    currentView = "A";
    imgViewer.src = current.left_image;
    currentLabel.textContent = "Viewing: Image A";
  }

  const remaining = MAX_SWITCHES - switchCount;

  if (remaining > 0) {
    switchBtn.textContent = `Switch Image (${remaining} left)`;
  } else {
    switchBtn.textContent = "No switches left";
    switchBtn.disabled = true;
  }
});

scoreLeft.addEventListener("input", () => {
  scoreLeftVal.textContent = scoreLeft.value;
  leftTouched = true;
  updateNextEnabled();
});

scoreRight.addEventListener("input", () => {
  scoreRightVal.textContent = scoreRight.value;
  rightTouched = true;
  updateNextEnabled();
});

startBtn.addEventListener("click", async () => {
  if (!consent.checked) {
    introMsg.textContent = "Please check the consent box to continue.";
    return;
  }

  participant_id = generateParticipantId();
  idx = 0;
  responses = [];
  pidOut.textContent = participant_id;

  intro.classList.add("hidden");
  task.classList.remove("hidden");

  await showPair(idx);
});

nextBtn.addEventListener("click", async () => {
  if (!leftTouched || !rightTouched) {
    taskMsg.textContent = "Please adjust both sliders before continuing.";
    return;
  }

  const duration_ms = Date.now() - pairStartMs;

  responses[idx] = {
    ...current,
    left_score_0_100: Number(scoreLeft.value),
    right_score_0_100: Number(scoreRight.value),
    duration_ms
  };

  idx += 1;

  if (idx < CONFIG.pairs.length) {
    await showPair(idx);
    return;
  }

  await submitSurvey();
});

backBtn.addEventListener("click", async () => {
  if (idx > 0) {
    idx -= 1;
    await showPair(idx);
  }
});

async function submitSurvey() {
  clearPairTimers();

  nextBtn.disabled = true;
  backBtn.disabled = true;
  switchBtn.disabled = true;
  taskMsg.textContent = "Submitting…";

  const payload = {
    study_id: CONFIG.study_id,
    participant_id,
    demographics: {
      age_range: ageRange.value,
      gender: gender.value,
      background: background.value
    },
    device: {
      user_agent: navigator.userAgent,
      viewport_w: window.innerWidth,
      viewport_h: window.innerHeight
    },
    responses
  };

  const r = await fetch("/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const out = await r.json();
  if (!out.ok) {
    taskMsg.textContent = `Error: ${out.error || "submit failed"}`;
    nextBtn.disabled = false;
    backBtn.disabled = false;
    return;
  }

  task.classList.add("hidden");
  done.classList.remove("hidden");
}

loadConfig().catch(() => {
  introMsg.textContent = "Failed to load configuration.";
});