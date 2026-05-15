/* ECG Diagnostic Trainer
   Static, browser-only synthetic ECG game.
   Generated ECGs are educational simulations, not clinical data.
*/

const ECG = (() => {
  const fs = 500;
  const duration = 8;
  const leadNames = ["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"];

  const diagnoses = [
    {
      id: "normal_sinus",
      label: "Normal sinus rhythm",
      category: "rhythm",
      difficulty: "basic",
      aliases: ["normal", "sinus rhythm", "normal sinus"],
      explanation: "Regular RR intervals, clear P wave before each narrow QRS, and a physiologic rate."
    },
    {
      id: "atrial_fibrillation",
      label: "Atrial fibrillation",
      category: "arrhythmia",
      difficulty: "basic",
      aliases: ["af", "afib", "atrial fibrillation", "irregularly irregular"],
      explanation: "Irregularly irregular RR intervals, absent organized P waves, and fibrillatory baseline activity."
    },
    {
      id: "atrial_flutter",
      label: "Atrial flutter with variable block",
      category: "arrhythmia",
      difficulty: "advanced",
      aliases: ["flutter", "atrial flutter", "sawtooth", "variable block"],
      explanation: "Sawtooth flutter waves with ventricular conduction that is not perfectly fixed."
    },
    {
      id: "svt",
      label: "Supraventricular tachycardia",
      category: "arrhythmia",
      difficulty: "basic",
      aliases: ["svt", "avnrt", "narrow complex tachycardia"],
      explanation: "Regular narrow-complex tachycardia with P waves hidden or retrograde."
    },
    {
      id: "ventricular_tachycardia",
      label: "Ventricular Tachycardia",
      category: "arrhythmia",
      difficulty: "basic",
      aliases: [
        "vt",
        "v tach",
        "v-tach",
        "ventricular tachycardia",
        "wide complex tachycardia",
        "monomorphic vt"
      ],
      explanation: "Regular fast wide-complex rhythm with no clear organized P-QRS relationship."
    },
    {
      id: "complete_heart_block",
      label: "Complete heart block",
      category: "arrhythmia",
      difficulty: "advanced",
      aliases: ["third degree av block", "complete av block", "complete heart block", "chb"],
      explanation: "Atria and ventricles beat independently; P waves march through unrelated to QRS complexes."
    },
    {
      id: "stemi_inferior",
      label: "Inferior STEMI",
      category: "ischemia",
      difficulty: "advanced",
      aliases: ["inferior stemi", "st elevation mi", "inferior myocardial infarction", "stemi"],
      explanation: "ST elevation is strongest in inferior leads II, III, and aVF with reciprocal depression in I/aVL."
    },
    {
      id: "hyperkalemia",
      label: "Hyperkalemia pattern",
      category: "metabolic",
      difficulty: "advanced",
      aliases: ["hyperkalemia", "peaked t waves", "tall peaked t waves"],
      explanation: "Tall narrow peaked T waves with reduced/flattened P waves and mild QRS widening."
    }
  ];

  function randn(rng) {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function makeRng(seed) {
    let s = seed >>> 0;
    return () => {
      s += 0x6D2B79F5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gauss(x, mu, sigma, amp) {
    const z = (x - mu) / sigma;
    return amp * Math.exp(-0.5 * z * z);
  }

  function addBeat(y, t, rt, opts = {}) {
    const p = opts.p ?? 0.12;
    const qrs = opts.qrs ?? 1.0;
    const wide = opts.wide ?? false;
    const tAmp = opts.tAmp ?? 0.28;
    const st = opts.st ?? 0;
    const invert = opts.invert ?? 1;
    const qrsW = wide ? 0.036 : 0.010;

    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (p !== 0) y[i] += gauss(x, rt - 0.18, 0.028, p * invert);
      y[i] += gauss(x, rt - 0.018, wide ? 0.020 : 0.007, -0.10 * qrs * invert);
      y[i] += gauss(x, rt, qrsW, 1.05 * qrs * invert);
      y[i] += gauss(x, rt + 0.024, wide ? 0.026 : 0.011, -0.24 * qrs * invert);
      y[i] += gauss(x, rt + 0.25, wide ? 0.085 : 0.065, tAmp * invert);

      if (st !== 0) {
        const start = rt + 0.055;
        const end = rt + 0.18;
        if (x >= start && x <= end) y[i] += st * invert;
      }
    }
  }

  function blankSignal() {
    const n = Math.floor(fs * duration);
    const t = new Float64Array(n);
    const y = new Float64Array(n);
    for (let i = 0; i < n; i++) t[i] = i / fs;
    return { t, y };
  }

  function addNoise(y, t, rng, amount = 0.01) {
    for (let i = 0; i < y.length; i++) {
      y[i] += 0.018 * Math.sin(2 * Math.PI * 0.22 * t[i]);
      y[i] += amount * randn(rng);
    }
  }

  function generateBase(caseId, seed) {
    const rng = makeRng(seed);
    const { t, y } = blankSignal();

    if (caseId === "normal_sinus") {
      const hr = 62 + Math.floor(rng() * 24);
      const rr = 60 / hr;
      for (let rt = 0.75; rt < duration; rt += rr) addBeat(y, t, rt, { p: 0.13, qrs: 1, tAmp: 0.28 });
      addNoise(y, t, rng, 0.007);
      return { t, y, meta: `${hr} bpm, regular` };
    }

    if (caseId === "atrial_fibrillation") {
      let rt = 0.45;
      let count = 0;
      while (rt < duration) {
        const rr = Math.min(1.15, Math.max(0.34, 0.66 + 0.20 * randn(rng)));
        rt += rr;
        if (rt < duration) {
          addBeat(y, t, rt, { p: 0, qrs: 0.95 + 0.12 * randn(rng), tAmp: 0.22 + 0.04 * randn(rng) });
          count++;
        }
      }
      for (let i = 0; i < y.length; i++) {
        y[i] += 0.045 * Math.sin(2 * Math.PI * 6.1 * t[i] + 0.8 * Math.sin(2 * Math.PI * 0.4 * t[i]));
        y[i] += 0.025 * Math.sin(2 * Math.PI * 8.4 * t[i] + 1.7);
      }
      addNoise(y, t, rng, 0.012);
      return { t, y, meta: `~${Math.round(count * 60 / duration)} bpm, irregular` };
    }

    if (caseId === "atrial_flutter") {
      const rrPattern = [0.40, 0.40, 0.80, 0.40, 0.80, 0.40];
      let rt = 0.7;
      let idx = 0;
      while (rt < duration) {
        addBeat(y, t, rt, { p: 0, qrs: 0.95, tAmp: 0.18 });
        rt += rrPattern[idx++ % rrPattern.length];
      }
      for (let i = 0; i < y.length; i++) {
        const phase = (t[i] * 4.7) % 1;
        y[i] += 0.12 * (2 * Math.abs(2 * phase - 1) - 1); // sawtooth-like triangle
      }
      addNoise(y, t, rng, 0.008);
      return { t, y, meta: "flutter waves, variable block" };
    }

    if (caseId === "svt") {
      const hr = 155 + Math.floor(rng() * 25);
      const rr = 60 / hr;
      for (let rt = 0.5; rt < duration; rt += rr) addBeat(y, t, rt, { p: 0.025, qrs: 0.95, tAmp: 0.16 });
      addNoise(y, t, rng, 0.008);
      return { t, y, meta: `${hr} bpm, regular narrow complex` };
    }

    if (caseId === "ventricular_tachycardia") {
      const hr = 135 + Math.floor(rng() * 35);
      const rr = 60 / hr;
      for (let rt = 0.55; rt < duration; rt += rr) {
        addBeat(y, t, rt, { p: 0, qrs: 1.0 + 0.07 * randn(rng), tAmp: -0.12, wide: true });
      }
      addNoise(y, t, rng, 0.009);
      return { t, y, meta: `${hr} bpm, regular wide complex` };
    }

    if (caseId === "complete_heart_block") {
      for (let pt = 0.3; pt < duration; pt += 0.72) {
        for (let i = 0; i < t.length; i++) y[i] += gauss(t[i], pt, 0.028, 0.12);
      }
      for (let rt = 0.95; rt < duration; rt += 1.55) addBeat(y, t, rt, { p: 0, qrs: 0.95, tAmp: 0.25, wide: true });
      addNoise(y, t, rng, 0.007);
      return { t, y, meta: "AV dissociation, slow escape" };
    }

    if (caseId === "stemi_inferior") {
      const hr = 78 + Math.floor(rng() * 15);
      const rr = 60 / hr;
      for (let rt = 0.72; rt < duration; rt += rr) addBeat(y, t, rt, { p: 0.12, qrs: 1, tAmp: 0.33, st: 0.13 });
      addNoise(y, t, rng, 0.008);
      return { t, y, meta: `${hr} bpm, ST changes` };
    }

    if (caseId === "hyperkalemia") {
      const hr = 64 + Math.floor(rng() * 18);
      const rr = 60 / hr;
      for (let rt = 0.78; rt < duration; rt += rr) addBeat(y, t, rt, { p: 0.035, qrs: 0.95, tAmp: 0.72, wide: true });
      addNoise(y, t, rng, 0.007);
      return { t, y, meta: `${hr} bpm, peaked T waves` };
    }

    throw new Error(`Unknown case: ${caseId}`);
  }

  const leadProfiles = {
    I:  { scale: 0.75, invert: 1, stFactor: -0.45 },
    II: { scale: 1.00, invert: 1, stFactor: 1.00 },
    III:{ scale: 0.86, invert: 1, stFactor: 1.15 },
    aVR:{ scale: 0.65, invert: -1, stFactor: 0.20 },
    aVL:{ scale: 0.55, invert: 1, stFactor: -0.55 },
    aVF:{ scale: 0.90, invert: 1, stFactor: 1.05 },
    V1: { scale: 0.55, invert: -0.6, stFactor: -0.10 },
    V2: { scale: 0.65, invert: -0.3, stFactor: 0.10 },
    V3: { scale: 0.75, invert: 0.5, stFactor: 0.20 },
    V4: { scale: 0.95, invert: 1, stFactor: 0.25 },
    V5: { scale: 0.85, invert: 1, stFactor: 0.10 },
    V6: { scale: 0.70, invert: 1, stFactor: -0.05 },
  };

  function leadTransform(base, lead, caseId) {
    const profile = leadProfiles[lead];
    const y = new Float64Array(base.y.length);
    for (let i = 0; i < y.length; i++) {
      y[i] = base.y[i] * profile.scale * profile.invert;
      if (caseId === "stemi_inferior") {
        // Emphasize inferior STEMI distribution beyond base waveform.
        y[i] += 0.06 * profile.stFactor * Math.max(0, Math.sin(2 * Math.PI * 1.1 * base.t[i]));
      }
      if (caseId === "hyperkalemia" && ["V2", "V3", "V4"].includes(lead)) y[i] *= 1.15;
    }
    return { t: base.t, y };
  }

  function drawGrid(ctx, w, h) {
    ctx.fillStyle = "#fffafa";
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 10) {
      ctx.strokeStyle = x % 50 === 0 ? "rgba(235, 80, 80, 0.26)" : "rgba(235, 80, 80, 0.10)";
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 10) {
      ctx.strokeStyle = y % 50 === 0 ? "rgba(235, 80, 80, 0.26)" : "rgba(235, 80, 80, 0.10)";
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
  }

  function drawSignal(canvas, signal) {
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width * ratio));
    const h = Math.max(120, Math.floor(rect.height * ratio));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    drawGrid(ctx, w, h);

    let min = Infinity, max = -Infinity;
    for (const v of signal.y) { min = Math.min(min, v); max = Math.max(max, v); }
    const pad = 0.28;
    min -= pad; max += pad;

    ctx.strokeStyle = "#0f5fa8";
    ctx.lineWidth = 1.7 * ratio;
    ctx.beginPath();
    for (let i = 0; i < signal.t.length; i++) {
      const x = (signal.t[i] / duration) * w;
      const yy = h - ((signal.y[i] - min) / (max - min)) * h;
      if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  return { diagnoses, leadNames, generateBase, leadTransform, drawSignal };
})();

const state = {
  current: null,
  score: 0,
  total: 0,
  answered: false,
  classifier: null,
  classifierPromise: null,
  classifierReady: false,
  classifierFailed: false,
  transformersModule: null,
};

const TRANSFORMERS_JS_URL = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm";

window.addEventListener("error", event => {
  const feedback = document.getElementById("feedback");
  if (feedback) {
    feedback.className = "feedback bad";
    feedback.textContent = `App error: ${event.message}`;
  }
});

window.addEventListener("unhandledrejection", event => {
  const feedback = document.getElementById("feedback");
  if (feedback) {
    feedback.className = "feedback bad";
    feedback.textContent = `App error: ${event.reason?.message || event.reason}`;
  }
});

const els = {
  mode: document.getElementById("modeSelect"),
  leadMode: document.getElementById("leadModeSelect"),
  difficulty: document.getElementById("difficultySelect"),
  canvasGrid: document.getElementById("canvasGrid"),
  mcqArea: document.getElementById("mcqArea"),
  freeTextArea: document.getElementById("freeTextArea"),
  freeText: document.getElementById("freeTextInput"),
  feedback: document.getElementById("feedback"),
  explanation: document.getElementById("explanation"),
  score: document.getElementById("scoreText"),
  newBtn: document.getElementById("newBtn"),
  revealBtn: document.getElementById("revealBtn"),
  submitFree: document.getElementById("submitFreeBtn"),
  debugAnswer: document.getElementById("debugAnswer"),
  caseTitle: document.getElementById("caseTitle"),
  caseMeta: document.getElementById("caseMeta"),
  leadBadge: document.getElementById("leadBadge"),
  judge: document.getElementById("judgeSelect"),
  judgeStatus: document.getElementById("judgeStatus"),
};

function chooseCase() {
  const difficulty = els.difficulty.value;
  let pool = ECG.diagnoses;
  if (difficulty !== "mixed") pool = pool.filter(d => d.difficulty === difficulty);
  return pool[Math.floor(Math.random() * pool.length)];
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeOptions(correct) {
  const wrong = ECG.diagnoses.filter(d => d.id !== correct.id);
  return shuffle([correct, ...shuffle(wrong).slice(0, 4)]);
}

function setFeedback(text, type = "neutral") {
  els.feedback.className = `feedback ${type}`;
  els.feedback.textContent = text;
}

function updateScore() {
  els.score.textContent = `${state.score} / ${state.total}`;
}

function newCase() {
  const diagnosis = chooseCase();
  const seed = Date.now() ^ Math.floor(Math.random() * 1e9);
  const base = ECG.generateBase(diagnosis.id, seed);

  state.current = { diagnosis, base, options: makeOptions(diagnosis) };
  state.answered = false;

  els.caseTitle.textContent = "Interpret this ECG";
  els.caseMeta.textContent = base.meta;
  els.debugAnswer.textContent = `Debug answer: ${diagnosis.label}`;
  els.freeText.value = "";
  els.explanation.textContent = "";
  setFeedback("Choose or enter a diagnosis.");

  renderCanvases();
  renderAnswerMode();
}

function renderCanvases() {
  if (!state.current) return;
  const twelve = els.leadMode.value === "twelve";
  const leads = twelve ? ECG.leadNames : ["II"];
  els.leadBadge.textContent = twelve ? "12 leads" : "Lead II";
  els.canvasGrid.className = `canvas-grid ${twelve ? "twelve" : "single"}`;
  els.canvasGrid.innerHTML = "";

  for (const lead of leads) {
    const tile = document.createElement("div");
    tile.className = "ecg-tile";
    const label = document.createElement("div");
    label.className = "lead-label";
    label.textContent = lead;
    const canvas = document.createElement("canvas");
    tile.append(label, canvas);
    els.canvasGrid.appendChild(tile);
    const sig = ECG.leadTransform(state.current.base, lead, state.current.diagnosis.id);
    ECG.drawSignal(canvas, sig);
  }
}

function renderAnswerMode() {
  const free = els.mode.value === "free";
  els.mcqArea.classList.toggle("hidden", free);
  els.freeTextArea.classList.toggle("hidden", !free);
  updateSubmitAvailability();

  if (!free) {
    const grid = document.createElement("div");
    grid.className = "options-grid";
    for (const opt of state.current.options) {
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.textContent = opt.label;
      btn.onclick = () => answerMcq(opt, btn);
      grid.appendChild(btn);
    }
    els.mcqArea.innerHTML = "";
    els.mcqArea.appendChild(grid);
  }
}

function finishAnswer(correct, message) {
  if (!state.answered) {
    state.total++;
    if (correct) state.score++;
    state.answered = true;
    updateScore();
  }
  setFeedback(message, correct ? "ok" : "bad");
  els.explanation.textContent = `${state.current.diagnosis.label}: ${state.current.diagnosis.explanation}`;
}

function answerMcq(opt, btn) {
  if (state.answered) return;
  const correct = opt.id === state.current.diagnosis.id;
  document.querySelectorAll(".option-btn").forEach(b => {
    const dx = ECG.diagnoses.find(d => d.label === b.textContent);
    if (dx?.id === state.current.diagnosis.id) b.classList.add("correct");
  });
  if (!correct) btn.classList.add("wrong");
  finishAnswer(correct, correct ? "Correct." : `Incorrect. Answer: ${state.current.diagnosis.label}`);
}

function revealAnswer() {
  if (!state.current) return;
  els.explanation.textContent = `${state.current.diagnosis.label}: ${state.current.diagnosis.explanation}`;
  setFeedback(`Answer: ${state.current.diagnosis.label}`, "warn");
}

function normalizeAnswer(s) {
  return s
    .toLowerCase()
    .replace(/[-_/]/g, " ")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshteinDistance(a, b) {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev.splice(0, prev.length, ...curr);
  }

  return prev[b.length];
}

function similarityScore(a, b) {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  return 1 - levenshteinDistance(a, b) / Math.max(a.length, b.length);
}

function tokenOverlap(answer, candidate) {
  const answerTokens = new Set(answer.split(" ").filter(Boolean));
  const candidateTokens = candidate.split(" ").filter(Boolean);
  if (candidateTokens.length < 2 || answerTokens.size === 0) return 0;
  const matches = candidateTokens.filter(token => answerTokens.has(token)).length;
  return matches / candidateTokens.length;
}

function fuzzyJudge(answer, diagnosis) {
  const normalizedAnswer = normalizeAnswer(answer);
  const candidates = [diagnosis.label, ...diagnosis.aliases].map(value => ({
    raw: value,
    normalized: normalizeAnswer(value)
  }));

  const exact = candidates.find(candidate => candidate.normalized === normalizedAnswer);
  if (exact) {
    return {
      correct: true,
      confidence: 1,
      method: "exact",
      acceptedAs: diagnosis.label,
      reason: exact.raw === diagnosis.label ? "Matched diagnosis label" : `Matched alias: ${exact.raw}`
    };
  }

  let best = { raw: diagnosis.label, similarity: 0, overlap: 0 };
  for (const candidate of candidates) {
    const similarity = similarityScore(normalizedAnswer, candidate.normalized);
    const overlap = tokenOverlap(normalizedAnswer, candidate.normalized);
    if (Math.max(similarity, overlap) > Math.max(best.similarity, best.overlap)) {
      best = { raw: candidate.raw, similarity, overlap };
    }
  }

  const correct = best.similarity >= 0.82 || best.overlap >= 0.75;
  const confidence = Math.max(best.similarity, best.overlap);
  const reason = best.similarity >= 0.82
    ? `Similar to: ${best.raw}`
    : best.overlap >= 0.75
      ? `Token overlap with: ${best.raw}`
      : `Closest match: ${best.raw}`;

  return {
    correct,
    confidence: Number(confidence.toFixed(2)),
    method: "fuzzy",
    acceptedAs: diagnosis.label,
    reason
  };
}

function setJudgeStatus(text) {
  els.judgeStatus.textContent = text;
}

function updateSubmitAvailability() {
  const semanticSelected = els.judge.value === "transformers";
  els.submitFree.disabled = semanticSelected && state.classifierPromise && !state.classifierReady && !state.classifierFailed;
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error("Model load timed out; using fuzzy matching.")), ms);
    })
  ]);
}

async function ensureClassifier() {
  if (state.classifierReady) return state.classifier;
  if (state.classifierFailed) return null;
  if (!navigator.onLine) {
    state.classifierFailed = true;
    setJudgeStatus("Offline; using fast local matching.");
    return null;
  }

  if (!state.classifierPromise) {
    setJudgeStatus("Loading local AI model...");
    state.classifierPromise = import(TRANSFORMERS_JS_URL).then(module => {
      state.transformersModule = module;
      return module.pipeline(
        "zero-shot-classification",
        "Xenova/mobilebert-uncased-mnli"
      );
    });
  }

  updateSubmitAvailability();

  try {
    state.classifier = await withTimeout(state.classifierPromise, 20000);
    state.classifierReady = true;
    setJudgeStatus("Local AI model ready.");
    return state.classifier;
  } catch (err) {
    state.classifierFailed = true;
    setJudgeStatus(`${err.message || "Model failed to load."} Fallback: fast local matching.`);
    return null;
  } finally {
    updateSubmitAvailability();
  }
}

async function transformersJudge(answer, diagnosis) {
  const classifier = await ensureClassifier();
  if (!classifier) {
    const fallback = fuzzyJudge(answer, diagnosis);
    return { ...fallback, reason: `AI unavailable. ${fallback.reason}` };
  }

  try {
    const candidateLabels = ECG.diagnoses.map(dx => dx.label);
    const result = await classifier(answer, candidateLabels);
    const topLabel = Array.isArray(result.labels) ? result.labels[0] : "";
    const score = Array.isArray(result.scores) ? result.scores[0] : 0;

    if (topLabel === diagnosis.label && score >= 0.55) {
      return {
        correct: true,
        confidence: Number(score.toFixed(2)),
        method: "transformers",
        acceptedAs: diagnosis.label,
        reason: `Top semantic match: ${topLabel}`
      };
    }

    if (score < 0.55) {
      const fallback = fuzzyJudge(answer, diagnosis);
      return { ...fallback, reason: `AI score inconclusive. ${fallback.reason}` };
    }

    return {
      correct: false,
      confidence: Number(score.toFixed(2)),
      method: "transformers",
      acceptedAs: topLabel || "Unclear",
      reason: topLabel ? `Top semantic match: ${topLabel}` : "No semantic match returned"
    };
  } catch (err) {
    const fallback = fuzzyJudge(answer, diagnosis);
    return { ...fallback, reason: `AI check failed. ${fallback.reason}` };
  }
}

async function judgeFreeText(answer, diagnosis) {
  if (els.judge.value === "transformers") return transformersJudge(answer, diagnosis);
  return fuzzyJudge(answer, diagnosis);
}

async function submitFreeText() {
  if (state.answered) return;
  if (els.submitFree.disabled) return;
  const answer = els.freeText.value.trim();
  if (!answer) {
    setFeedback("Enter a diagnosis first.", "warn");
    return;
  }
  els.submitFree.disabled = true;
  setFeedback("Checking answer...", "neutral");
  try {
    const result = await judgeFreeText(answer, state.current.diagnosis);
    finishAnswer(result.correct, result.correct ? "Correct." : `Incorrect. Answer: ${state.current.diagnosis.label}`);
    els.explanation.textContent += ` Judge: ${result.reason} (${result.method}, confidence ${result.confidence}).`;
  } finally {
    els.submitFree.disabled = false;
    updateSubmitAvailability();
  }
}

function handleJudgeChange() {
  if (els.judge.value === "transformers") {
    ensureClassifier();
  } else {
    setJudgeStatus("");
    updateSubmitAvailability();
  }
}

els.newBtn.addEventListener("click", newCase);
els.revealBtn.addEventListener("click", revealAnswer);
els.mode.addEventListener("change", renderAnswerMode);
els.leadMode.addEventListener("change", renderCanvases);
els.difficulty.addEventListener("change", newCase);
els.submitFree.addEventListener("click", submitFreeText);
els.judge.addEventListener("change", handleJudgeChange);
window.addEventListener("resize", () => renderCanvases());

newCase();
