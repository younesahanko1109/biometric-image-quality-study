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
const taskMsg = el("taskMsg");

const participant_id = (() => {
  // pseudonymous, stable per browser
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
let current = null; // current pair config with left/right assignment
let pairStartMs = 0;

// Slider validation state (must touch both before Next)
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

  const [left, right] = shuffleTwo(
    { kind: "original", url: pair.original },
    { kind: "compressed", url: pair.compressed }
  );

  current = {
    pair_id: pair.pair_id,
    compression_type: pair.compression_type,
    left_kind: left.kind,
    right_kind: right.kind,
    left_url: left.url,
    right_url: right.url
  };

  imgLeft.src = left.url;
  imgRight.src = right.url;

  // We do NOT label which is original/compressed for participants
  capLeft.textContent = "Image A";
  capRight.textContent = "Image B";

  progressOut.textContent = `Pair ${i + 1} / ${CONFIG.pairs.length}`;

  // Reset sliders
  scoreLeft.value = CONFIG.scale.default;
  scoreLeftVal.textContent = scoreLeft.value;

  scoreRight.value = CONFIG.scale.default;
  scoreRightVal.textContent = scoreRight.value;

  // Reset validation flags for this round
  leftTouched = false;
  rightTouched = false;
  updateNextEnabled(); // disables Next until both sliders are touched

  pairStartMs = Date.now();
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

startBtn.addEventListener("click", async () => {
  introMsg.textContent = "";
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
  updateNextEnabled();
});

nextBtn.addEventListener("click", async () => {
  // Extra guard (in case something enables the button unexpectedly)
  if (!leftTouched || !rightTouched) {
    taskMsg.textContent = "Please adjust both sliders before continuing.";
    return;
  }

  // Record response for current pair
  const duration_ms = Date.now() - pairStartMs;

  responses.push({
    pair_id: current.pair_id,
    compression_type: current.compression_type,

    left_score_0_100: Number(scoreLeft.value),
    right_score_0_100: Number(scoreRight.value),

    left_kind: current.left_kind,
    right_kind: current.right_kind,

    left_image: current.left_url,
    right_image: current.right_url,

    duration_ms
  });

  idx += 1;

  if (idx < CONFIG.pairs.length) {
    showPair(idx);
    return;
  }

  // Submit
  nextBtn.disabled = true;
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
    // keep button disabled until sliders touched (end of survey doesn't matter, but safe)
    updateNextEnabled();
    return;
  }

  // ✅ Create a downloadable JSON file for the participant
  const safeTs = new Date().toISOString().replaceAll(":", "-");
  const filename = `${participant_id}_${safeTs}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  task.classList.add("hidden");
  done.classList.remove("hidden");
});

loadConfig().catch((e) => {
  console.error(e);
  introMsg.textContent = "Failed to load configuration.";
});
