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

const imgLeft = el("imgLeft");
const imgRight = el("imgRight");
const capLeft = el("capLeft");
const capRight = el("capRight");

const scoreLeft = el("scoreLeft");
const scoreLeftVal = el("scoreLeftVal");

const scoreRight = el("scoreRight");
const scoreRightVal = el("scoreRightVal");

const nextBtn = el("nextBtn");
const backBtn = el("backBtn");
const taskMsg = el("taskMsg");

const participant_id = (() => {
  const key = "dscqs_pid";
  let pid = localStorage.getItem(key);
  if (!pid) {
    pid = "p_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(key, pid);
  }
  return pid;
})();

let idx = 0;
let responses = [];
let current = null;
let pairStartMs = 0;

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

function showPair(i) {
  taskMsg.textContent = "";
  const pair = CONFIG.pairs[i];

  // If we already visited this pair, reuse stored state
  if (responses[i]) {
    current = responses[i];

    imgLeft.src = current.left_image;
    imgRight.src = current.right_image;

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

    imgLeft.src = left.url;
    imgRight.src = right.url;

    scoreLeft.value = CONFIG.scale.default;
    scoreLeftVal.textContent = scoreLeft.value;

    scoreRight.value = CONFIG.scale.default;
    scoreRightVal.textContent = scoreRight.value;

    leftTouched = false;
    rightTouched = false;
  }

  capLeft.textContent = "Image A";
  capRight.textContent = "Image B";

  progressOut.textContent = `Pair ${i + 1} / ${CONFIG.pairs.length}`;
  pairStartMs = Date.now();

  backBtn.disabled = (i === 0);
  updateNextEnabled();
}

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

startBtn.addEventListener("click", () => {
  if (!consent.checked) {
    introMsg.textContent = "Please check the consent box to continue.";
    return;
  }

  idx = 0;
  responses = [];
  pidOut.textContent = participant_id;

  intro.classList.add("hidden");
  task.classList.remove("hidden");

  showPair(idx);
});

nextBtn.addEventListener("click", () => {
  if (!leftTouched || !rightTouched) {
    taskMsg.textContent = "Please adjust both sliders before continuing.";
    return;
  }

  const duration_ms = Date.now() - pairStartMs;

  // save/update response
  responses[idx] = {
    ...current,
    left_score_0_100: Number(scoreLeft.value),
    right_score_0_100: Number(scoreRight.value),
    duration_ms
  };

  idx += 1;

  if (idx < CONFIG.pairs.length) {
    showPair(idx);
    return;
  }

  submitSurvey();
});

backBtn.addEventListener("click", () => {
  if (idx > 0) {
    idx -= 1;
    showPair(idx);
  }
});

async function submitSurvey() {
  nextBtn.disabled = true;
  backBtn.disabled = true;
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
