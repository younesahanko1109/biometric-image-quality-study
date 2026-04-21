let CONFIG = null;

const el = (id) => document.getElementById(id);

const intro = el("intro");
const idScreen = el("id-screen");
const task = el("task");
const done = el("done");

const startBtn = el("startBtn");
const continueBtn = el("continue-btn");
const confirmIdCheckbox = el("confirm-id");
const displayParticipantId = el("display-participant-id");

const introMsg = el("introMsg");

const consent = el("consent");
const ageRange = el("ageRange");
const gender = el("gender");
const background = el("background");

const pidOut = el("pid");
const progressOut = el("progress");

const imgOriginal = el("imgOriginal");
const imgCompressed = el("imgCompressed");

const score = el("scoreCompressed");
const scoreVal = el("scoreCompressedVal");

const nextBtn = el("nextBtn");

/* NEW: slider hint element */
const sliderHint = el("sliderHint");

const taskMsg = el("taskMsg");

let participant_id = null;

function generateParticipantId() {
  return "p_" + Math.random().toString(36).slice(2, 10);
}

let idx = 0;
let responses = [];
let current = null;
let pairStartMs = 0;

/* Slider interaction flag */
let hasMovedSlider = false;

/* =========================
   FIXED ORDER:
   avoids repeating same ID and compression type when possible,
   but NEVER drops any pairs
========================= */
function fixedOrderBalanced(array) {
  const remaining = [...array];
  const result = [];

  let lastId = null;
  let lastCompression = null;

  while (remaining.length > 0) {
    let candidates = remaining.filter(
      p => p.subject_id !== lastId && p.compression_type !== lastCompression
    );

    if (candidates.length === 0) {
      candidates = remaining.filter(p => p.subject_id !== lastId);
    }

    if (candidates.length === 0) {
      candidates = remaining.filter(p => p.compression_type !== lastCompression);
    }

    if (candidates.length === 0) {
      candidates = [...remaining];
    }

    candidates.sort((a, b) => {
      const countA = remaining.filter(x => x.subject_id === a.subject_id).length;
      const countB = remaining.filter(x => x.subject_id === b.subject_id).length;
      return countB - countA || a.subject_id.localeCompare(b.subject_id);
    });

    const chosen = candidates[0];
    const chosenIndex = remaining.indexOf(chosen);

    result.push(remaining.splice(chosenIndex, 1)[0]);
    lastId = chosen.subject_id;
    lastCompression = chosen.compression_type;
  }

  return result;
}

/* =========================
   DEMO SETUP (ID 00162)
========================= */

const DEMO_ID = "00162";
const DEMO_FILENAME = "00162_931230_fa.png";

const demoPairs = [
  {
    pair_id: "demo_jpeg_ai",
    compression_type: "JPEG-AI",
    original: `/static/images/dataset/Color-Uncompressed/${DEMO_ID}/${DEMO_FILENAME}`,
    compressed: `/static/images/dataset/Color-JPEG-AI/${DEMO_ID}/${DEMO_FILENAME}`
  },
  {
    pair_id: "demo_jpeg_xl",
    compression_type: "JPEG-XL",
    original: `/static/images/dataset/Color-Uncompressed/${DEMO_ID}/${DEMO_FILENAME}`,
    compressed: `/static/images/dataset/Color-JPEG-XL/${DEMO_ID}/${DEMO_FILENAME}`
  },
  {
    pair_id: "demo_avif",
    compression_type: "AVIF",
    original: `/static/images/dataset/Color-Uncompressed/${DEMO_ID}/${DEMO_FILENAME}`,
    compressed: `/static/images/dataset/Color-AVIF/${DEMO_ID}/${DEMO_FILENAME}`
  }
];

let isDemo = true;
let demoIdx = 0;

/* ========================= */

async function loadConfig() {
  const r = await fetch("/config");
  CONFIG = await r.json();

  CONFIG.pairs = fixedOrderBalanced(CONFIG.pairs);

  score.min = CONFIG.scale.min;
  score.max = CONFIG.scale.max;
  score.value = CONFIG.scale.default;
  scoreVal.textContent = score.value;
}

function preloadImages(src1, src2) {
  return Promise.all([
    new Promise((res, rej) => {
      const img = new Image();
      img.onload = res;
      img.onerror = rej;
      img.src = src1;
    }),
    new Promise((res, rej) => {
      const img = new Image();
      img.onload = res;
      img.onerror = rej;
      img.src = src2;
    })
  ]);
}

async function showPair(i) {
  taskMsg.textContent = "";

  let pair;

  if (isDemo) {
    pair = demoPairs[demoIdx];
    progressOut.textContent = `Practice ${demoIdx + 1} / ${demoPairs.length}`;
    taskMsg.textContent = "Practice round (not recorded)";
  } else {
    pair = CONFIG.pairs[i];
    progressOut.textContent = `Pair ${i + 1} / ${CONFIG.pairs.length}`;
  }

  current = pair;

  score.value = CONFIG.scale.default;
  scoreVal.textContent = score.value;

  hasMovedSlider = false;
  nextBtn.disabled = true;

  imgOriginal.style.opacity = 0.3;
  imgCompressed.style.opacity = 0.3;

  await preloadImages(pair.original, pair.compressed);

  imgOriginal.src = pair.original;
  imgCompressed.src = pair.compressed;

  imgOriginal.style.opacity = 1;
  imgCompressed.style.opacity = 1;

  pairStartMs = Date.now();
}

score.addEventListener("input", () => {
  scoreVal.textContent = score.value;

  if (!hasMovedSlider) {
    hasMovedSlider = true;
    nextBtn.disabled = false;
  }
});

startBtn.addEventListener("click", () => {
  if (!consent.checked) {
    introMsg.textContent = "Please check the consent box to continue.";
    return;
  }

  participant_id = generateParticipantId();

  displayParticipantId.textContent = participant_id;

  intro.classList.add("hidden");
  idScreen.classList.remove("hidden");
});

confirmIdCheckbox.addEventListener("change", function () {
  continueBtn.disabled = !this.checked;
});

continueBtn.addEventListener("click", async () => {
  idx = 0;
  responses = [];
  demoIdx = 0;
  isDemo = true;

  pidOut.textContent = participant_id;

  idScreen.classList.add("hidden");
  task.classList.remove("hidden");

  await showPair(0);
});

nextBtn.addEventListener("click", async () => {
  const duration_ms = Date.now() - pairStartMs;

  if (isDemo) {
    demoIdx++;

    if (demoIdx < demoPairs.length) {
      await showPair(0);
      return;
    } else {
      isDemo = false;
      idx = 0;
      await showPair(idx);
      return;
    }
  }

  responses[idx] = {
    pair_id: current.pair_id,
    compression_type: current.compression_type,
    original_image: current.original,
    compressed_image: current.compressed,
    compressed_score_0_100: Number(score.value),
    duration_ms
  };

  idx++;

  if (idx < CONFIG.pairs.length) {
    await showPair(idx);
  } else {
    submitSurvey();
  }
});

async function submitSurvey() {
  nextBtn.disabled = true;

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
    taskMsg.textContent = "Submit failed";
    nextBtn.disabled = false;
    return;
  }

  task.classList.add("hidden");
  done.classList.remove("hidden");
}

loadConfig();