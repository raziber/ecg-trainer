/* ECG Diagnostic Trainer
   Static, browser-only ECG game.
   Default: real ECGs from PTB-XL (built offline via scripts/build_ptbxl_data.py).
   Secondary: synthetic generated ECGs for rhythms PTB-XL can't teach.
*/

const FS = 500;
const SYNTH_DURATION = 8;
const PTBXL_DURATION = 10;
const LEAD_NAMES = ["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"];

const STORAGE_KEYS = {
  mode: "ecgTrainer.mode",
  level: "ecgTrainer.level",
  score: "ecgTrainer.score",
};

/* ------------------------------------------------------------------ */
/* Diagnosis catalogs                                                 */
/* ------------------------------------------------------------------ */

const PTBXL_DIAGNOSES = [
  {
    id: "normal_sinus",
    label: "Normal sinus rhythm",
    aliases: ["normal", "sinus rhythm", "normal sinus", "normal ecg", "nsr", "sinus",
              "קצב סינוס", "סינוס תקין", "אקג תקין", "תקין", "הכל תקין", "ללא ממצא"],
    explanation: "Regular RR intervals, a P wave before each narrow QRS, rate 60–100/min.",
  },
  {
    id: "atrial_fibrillation",
    label: "Atrial fibrillation",
    aliases: ["af", "afib", "a fib", "atrial fibrillation", "irregularly irregular",
              "פרפור פרוזדורים", "פרפור עליות", "פיברילציה עלייתית"],
    explanation: "Irregularly irregular RR, no organized P waves, fibrillatory baseline.",
  },
  {
    id: "atrial_flutter",
    label: "Atrial flutter",
    aliases: ["flutter", "atrial flutter", "aflut", "sawtooth", "flutter waves",
              "רפרוף פרוזדורים", "רפרוף עליות"],
    explanation: "Sawtooth flutter waves at ~250–350/min, often with fixed or variable AV block.",
  },
  {
    id: "sinus_tachycardia",
    label: "Sinus tachycardia",
    aliases: ["sinus tach", "sinus tachycardia", "stach",
              "סינוס מהיר", "טכיקרדיה סינוסית"],
    explanation: "Sinus rhythm at >100/min; P waves present with normal morphology.",
  },
  {
    id: "sinus_bradycardia",
    label: "Sinus bradycardia",
    aliases: ["sinus brady", "sinus bradycardia", "sbrad",
              "סינוס איטי", "ברדיקרדיה סינוסית"],
    explanation: "Sinus rhythm at <60/min; P waves present with normal morphology.",
  },
  {
    id: "first_degree_av_block",
    label: "First-degree AV block",
    aliases: ["first degree av block", "first degree block", "1st degree av block",
              "1avb", "long pr", "prolonged pr", "pr prolongation",
              "חסם av מדרגה ראשונה", "בלוק av מדרגה ראשונה", "חסם מדרגה ראשונה"],
    explanation: "PR interval >200 ms; every P conducts to a QRS, just slowly.",
  },
  {
    id: "high_grade_av_block",
    label: "High-grade AV block",
    aliases: ["second degree av block", "third degree av block",
              "2nd degree av block", "3rd degree av block",
              "complete heart block", "complete av block",
              "av block", "high grade av block", "high-grade av block",
              "wenckebach", "mobitz", "chb",
              "חסם av מתקדם", "חסם לב", "חסם לב מלא", "בלוק לב מלא", "חסימת לב",
              "בלוק av מלא"],
    explanation: "2°/3° AV conduction failure: dropped beats (Mobitz) or full AV dissociation (3°).",
  },
  {
    id: "lbbb",
    label: "Left bundle branch block",
    aliases: ["lbbb", "left bundle branch block", "left bbb",
              "חסם צרור שמאלי", "חסם ענף שמאלי"],
    explanation: "Wide QRS ≥120 ms, broad notched R in I/V5/V6, deep S in V1, absent septal Q in lateral leads.",
  },
  {
    id: "rbbb",
    label: "Right bundle branch block",
    aliases: ["rbbb", "right bundle branch block", "right bbb", "rsr", "rsr prime",
              "חסם צרור ימני", "חסם ענף ימני"],
    explanation: "Wide QRS ≥120 ms, rSR' pattern in V1, wide S wave in I/V6.",
  },
  {
    id: "lvh",
    label: "Left ventricular hypertrophy",
    aliases: ["lvh", "left ventricular hypertrophy", "lv hypertrophy",
              "היפרטרופיה של חדר שמאל", "היפרטרופיה חדר שמאל", "lvh עם strain"],
    explanation: "Increased QRS voltage in left-sided leads, often with strain pattern (ST depression / T inversion in I/aVL/V5/V6).",
  },
  {
    id: "inferior_mi",
    label: "Inferior MI pattern",
    aliases: ["inferior mi", "imi", "inferior infarct", "inferior myocardial infarction",
              "inferior stemi", "old inferior mi",
              "אוטם תחתון", "אוטם שריר הלב תחתון", "סטמי תחתון", "אוטם תחתון ישן"],
    explanation: "Q waves and/or ST-T changes in inferior leads (II, III, aVF). May be acute or old.",
  },
  {
    id: "anterior_mi",
    label: "Anterior MI pattern",
    aliases: ["anterior mi", "ami", "anterior infarct", "anterior myocardial infarction",
              "anterior stemi", "anteroseptal mi", "old anterior mi",
              "אוטם קדמי", "אוטם קדמי ספטלי"],
    explanation: "Q waves, poor R-wave progression, or ST-T changes across precordial leads (V1–V4).",
  },
  {
    id: "ischemia",
    label: "Ischemia / ST-T changes",
    aliases: ["ischemia", "ischaemia", "st depression", "st depressions",
              "t inversion", "t wave inversion", "inverted t waves",
              "non specific st changes", "non-specific st changes",
              "stt changes", "st elevation", "st-t changes",
              "איסכמיה", "שינויי st", "שינויי st-t", "דכאון st",
              "היפוך גלי t", "עליות st"],
    explanation: "ST depression, T-wave inversion, or non-specific ST-T abnormalities suggesting ischemia or strain.",
  },
];

const PTBXL_LEVEL_DX = {
  1: ["normal_sinus", "atrial_fibrillation", "atrial_flutter",
      "sinus_tachycardia", "sinus_bradycardia"],
  2: ["first_degree_av_block", "high_grade_av_block", "lbbb", "rbbb", "lvh"],
  3: ["inferior_mi", "anterior_mi", "ischemia"],
};

const SYNTHETIC_DIAGNOSES = [
  {
    id: "normal_sinus",
    label: "Normal sinus rhythm",
    level: 1,
    aliases: ["normal", "sinus rhythm", "normal sinus", "nsr",
              "קצב סינוס", "סינוס תקין", "קצב סינוס תקין", "הכל תקין", "אקג תקין"],
    explanation: "Regular RR intervals, clear P wave before each narrow QRS, physiologic rate.",
  },
  {
    id: "atrial_fibrillation",
    label: "Atrial fibrillation",
    level: 1,
    aliases: ["af", "afib", "atrial fibrillation", "irregularly irregular",
              "פרפור פרוזדורים", "פרפור עליות", "פיברילציה עלייתית"],
    explanation: "Irregularly irregular RR, absent organized P waves, fibrillatory baseline.",
  },
  {
    id: "svt",
    label: "Supraventricular tachycardia",
    level: 1,
    aliases: ["svt", "avnrt", "narrow complex tachycardia",
              "טכיקרדיה על חדרית", "טכיקרדיה סופרה ונטריקולרית"],
    explanation: "Regular narrow-complex tachycardia with P waves hidden or retrograde.",
  },
  {
    id: "atrial_flutter",
    label: "Atrial flutter with variable block",
    level: 2,
    aliases: ["flutter", "atrial flutter", "sawtooth", "variable block",
              "רפרוף פרוזדורים", "רפרוף עליות"],
    explanation: "Sawtooth flutter waves with ventricular conduction that is not perfectly fixed.",
  },
  {
    id: "complete_heart_block",
    label: "Complete heart block",
    level: 2,
    aliases: ["third degree av block", "complete av block", "complete heart block", "chb",
              "חסם לב", "חסם לב מלא", "חסימת לב", "חסימת לב מלאה",
              "חסם עלייתי חדרי מלא", "בלוק לב מלא", "בלוק av מלא"],
    explanation: "Atria and ventricles beat independently; P waves march through unrelated to QRS.",
  },
  {
    id: "ventricular_tachycardia",
    label: "Ventricular tachycardia",
    level: 3,
    aliases: ["vt", "v tach", "v-tach", "ventricular tachycardia",
              "wide complex tachycardia", "monomorphic vt",
              "טכיקרדיה חדרית", "טכיקרדיה רחבת קומפלקס"],
    explanation: "Regular fast wide-complex rhythm with no clear organized P-QRS relationship.",
  },
  {
    id: "stemi_inferior",
    label: "Inferior STEMI",
    level: 3,
    aliases: ["inferior stemi", "st elevation mi", "inferior myocardial infarction", "stemi",
              "סטמי תחתון", "אוטם תחתון", "אוטם עם עליות st"],
    explanation: "ST elevation strongest in inferior leads II/III/aVF with reciprocal depression in I/aVL.",
  },
  {
    id: "hyperkalemia",
    label: "Hyperkalemia pattern",
    level: 3,
    aliases: ["hyperkalemia", "hyperkalaemia", "peaked t waves", "tall peaked t waves",
              "tented t waves", "high potassium",
              "היפרקלמיה", "יתר אשלגן", "גלי t מחודדים"],
    explanation: "Tall narrow peaked T waves with reduced/flattened P waves and mild QRS widening.",
  },
];

function dxIndex(list) { return new Map(list.map(d => [d.id, d])); }
const PTBXL_BY_ID = dxIndex(PTBXL_DIAGNOSES);
const SYNTH_BY_ID = dxIndex(SYNTHETIC_DIAGNOSES);

function catalog(mode) { return mode === "synthetic" ? SYNTHETIC_DIAGNOSES : PTBXL_DIAGNOSES; }
function catalogById(mode) { return mode === "synthetic" ? SYNTH_BY_ID : PTBXL_BY_ID; }

/* ------------------------------------------------------------------ */
/* Synthetic generator                                                */
/* ------------------------------------------------------------------ */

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

function blankSignal(duration) {
  const n = Math.floor(FS * duration);
  const t = new Float64Array(n);
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) t[i] = i / FS;
  return { t, y };
}

function addNoise(y, t, rng, amount = 0.01) {
  for (let i = 0; i < y.length; i++) {
    y[i] += 0.018 * Math.sin(2 * Math.PI * 0.22 * t[i]);
    y[i] += amount * randn(rng);
  }
}

function generateSyntheticBase(caseId, seed) {
  const rng = makeRng(seed);
  const duration = SYNTH_DURATION;
  const { t, y } = blankSignal(duration);

  if (caseId === "normal_sinus") {
    const hr = 62 + Math.floor(rng() * 24);
    const rr = 60 / hr;
    for (let rt = 0.75; rt < duration; rt += rr) addBeat(y, t, rt, { p: 0.13, qrs: 1, tAmp: 0.28 });
    addNoise(y, t, rng, 0.007);
    return { t, y, meta: `${hr} bpm, regular`, hr };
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
    const hr = Math.round(count * 60 / duration);
    return { t, y, meta: `~${hr} bpm, irregular`, hr };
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
      y[i] += 0.12 * (2 * Math.abs(2 * phase - 1) - 1);
    }
    addNoise(y, t, rng, 0.008);
    return { t, y, meta: "flutter waves, variable block", hr: null };
  }

  if (caseId === "svt") {
    const hr = 155 + Math.floor(rng() * 25);
    const rr = 60 / hr;
    for (let rt = 0.5; rt < duration; rt += rr) addBeat(y, t, rt, { p: 0.025, qrs: 0.95, tAmp: 0.16 });
    addNoise(y, t, rng, 0.008);
    return { t, y, meta: `${hr} bpm, regular narrow complex`, hr };
  }

  if (caseId === "ventricular_tachycardia") {
    const hr = 135 + Math.floor(rng() * 35);
    const rr = 60 / hr;
    for (let rt = 0.55; rt < duration; rt += rr) {
      addBeat(y, t, rt, { p: 0, qrs: 1.0 + 0.07 * randn(rng), tAmp: -0.12, wide: true });
    }
    addNoise(y, t, rng, 0.009);
    return { t, y, meta: `${hr} bpm, regular wide complex`, hr };
  }

  if (caseId === "complete_heart_block") {
    for (let pt = 0.3; pt < duration; pt += 0.72) {
      for (let i = 0; i < t.length; i++) y[i] += gauss(t[i], pt, 0.028, 0.12);
    }
    for (let rt = 0.95; rt < duration; rt += 1.55) addBeat(y, t, rt, { p: 0, qrs: 0.95, tAmp: 0.25, wide: true });
    addNoise(y, t, rng, 0.007);
    return { t, y, meta: "AV dissociation, slow escape", hr: null };
  }

  if (caseId === "stemi_inferior") {
    const hr = 78 + Math.floor(rng() * 15);
    const rr = 60 / hr;
    for (let rt = 0.72; rt < duration; rt += rr) addBeat(y, t, rt, { p: 0.12, qrs: 1, tAmp: 0.33, st: 0.13 });
    addNoise(y, t, rng, 0.008);
    return { t, y, meta: `${hr} bpm, ST changes`, hr };
  }

  if (caseId === "hyperkalemia") {
    const hr = 64 + Math.floor(rng() * 18);
    const rr = 60 / hr;
    for (let rt = 0.78; rt < duration; rt += rr) addBeat(y, t, rt, { p: 0.035, qrs: 0.95, tAmp: 0.72, wide: true });
    addNoise(y, t, rng, 0.007);
    return { t, y, meta: `${hr} bpm, peaked T waves`, hr };
  }

  throw new Error(`Unknown synthetic case: ${caseId}`);
}

const leadProfiles = {
  I:  { scale: 0.75, invert: 1,    stFactor: -0.45 },
  II: { scale: 1.00, invert: 1,    stFactor:  1.00 },
  III:{ scale: 0.86, invert: 1,    stFactor:  1.15 },
  aVR:{ scale: 0.65, invert: -1,   stFactor:  0.20 },
  aVL:{ scale: 0.55, invert: 1,    stFactor: -0.55 },
  aVF:{ scale: 0.90, invert: 1,    stFactor:  1.05 },
  V1: { scale: 0.55, invert: -0.6, stFactor: -0.10 },
  V2: { scale: 0.65, invert: -0.3, stFactor:  0.10 },
  V3: { scale: 0.75, invert: 0.5,  stFactor:  0.20 },
  V4: { scale: 0.95, invert: 1,    stFactor:  0.25 },
  V5: { scale: 0.85, invert: 1,    stFactor:  0.10 },
  V6: { scale: 0.70, invert: 1,    stFactor: -0.05 },
};

function syntheticLeadTransform(base, lead, caseId) {
  const profile = leadProfiles[lead];
  const y = new Float64Array(base.y.length);
  for (let i = 0; i < y.length; i++) {
    y[i] = base.y[i] * profile.scale * profile.invert;
    if (caseId === "stemi_inferior") {
      y[i] += 0.06 * profile.stFactor * Math.max(0, Math.sin(2 * Math.PI * 1.1 * base.t[i]));
    }
    if (caseId === "hyperkalemia" && ["V2", "V3", "V4"].includes(lead)) y[i] *= 1.15;
  }
  return { t: base.t, y };
}

function buildSyntheticCase(level) {
  const pool = SYNTHETIC_DIAGNOSES.filter(d => d.level <= level);
  if (pool.length === 0) throw new Error(`No synthetic diagnoses at level ${level}`);
  const diagnosis = pool[Math.floor(Math.random() * pool.length)];
  const seed = Date.now() ^ Math.floor(Math.random() * 1e9);
  const base = generateSyntheticBase(diagnosis.id, seed);
  const leads = {};
  for (const lead of LEAD_NAMES) leads[lead] = syntheticLeadTransform(base, lead, diagnosis.id);
  return {
    source: "synthetic",
    diagnosisIds: [diagnosis.id],
    leads,
    duration: SYNTH_DURATION,
    meta: { hrText: base.meta, hr: base.hr, age: null, sex: null, regularity: null },
    report: null,
  };
}

/* ------------------------------------------------------------------ */
/* PTB-XL data layer                                                  */
/* ------------------------------------------------------------------ */

const PTBXL_INDEX_URL = "data/index.json";
const PTBXL_RECORD_URL = id => `data/records/${id}.bin`;

const ptbxl = {
  index: null,
  indexPromise: null,
  failed: false,
  prefetch: null,           // { id, levelKey, case: Promise<case> }
  recordCache: new Map(),   // id → decoded {leads, duration}
};

async function loadPtbxlIndex() {
  if (ptbxl.index) return ptbxl.index;
  if (ptbxl.failed) return null;
  if (!ptbxl.indexPromise) {
    ptbxl.indexPromise = fetch(PTBXL_INDEX_URL, { cache: "force-cache" })
      .then(r => {
        if (!r.ok) throw new Error(`index ${r.status}`);
        return r.json();
      })
      .then(idx => {
        ptbxl.index = idx;
        return idx;
      })
      .catch(err => {
        ptbxl.failed = true;
        console.warn("PTB-XL index unavailable:", err);
        return null;
      });
  }
  return ptbxl.indexPromise;
}

function eligibleRecords(index, level) {
  if (!index || !Array.isArray(index.records)) return [];
  const maxLevel = level;
  return index.records.filter(r => {
    if (r.max_level > maxLevel) return false;
    if (level === 1 && r.n_findings !== 1) return false;
    if (level === 2 && r.n_findings > 3) return false;
    return true;
  });
}

async function decodeRecord(id, index) {
  if (ptbxl.recordCache.has(id)) return ptbxl.recordCache.get(id);
  const res = await fetch(PTBXL_RECORD_URL(id), { cache: "force-cache" });
  if (!res.ok) throw new Error(`record ${id} → ${res.status}`);
  const buf = await res.arrayBuffer();
  const n = index.n_samples;
  const view = new DataView(buf);
  const scale = index.scale || 1000;
  const leads = {};
  // Layout: lead-major int16 little-endian, in index.lead_order.
  for (let l = 0; l < index.n_leads; l++) {
    const name = index.lead_order[l];
    const y = new Float64Array(n);
    const offset = l * n * 2;
    for (let i = 0; i < n; i++) {
      y[i] = view.getInt16(offset + i * 2, true) / scale;
    }
    const t = new Float64Array(n);
    const dt = 1 / (index.sample_rate || FS);
    for (let i = 0; i < n; i++) t[i] = i * dt;
    leads[name] = { t, y };
  }
  const decoded = { leads, duration: n / (index.sample_rate || FS) };
  ptbxl.recordCache.set(id, decoded);
  // Cap cache to ~20 records.
  if (ptbxl.recordCache.size > 20) {
    const oldest = ptbxl.recordCache.keys().next().value;
    ptbxl.recordCache.delete(oldest);
  }
  return decoded;
}

function pickPtbxlRecord(level, excludeId = null) {
  const eligible = eligibleRecords(ptbxl.index, level);
  if (eligible.length === 0) return null;
  let pool = eligible;
  if (excludeId != null && eligible.length > 1) {
    pool = eligible.filter(r => r.id !== excludeId);
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

async function buildPtbxlCase(level, excludeId = null) {
  const index = await loadPtbxlIndex();
  if (!index) return null;
  const meta = pickPtbxlRecord(level, excludeId);
  if (!meta) return null;
  const decoded = await decodeRecord(meta.id, index);
  return {
    source: "ptbxl",
    recordId: meta.id,
    diagnosisIds: [...meta.findings],
    leads: decoded.leads,
    duration: decoded.duration,
    meta: {
      age: meta.age,
      sex: meta.sex,
      hr: meta.hr,
      hrText: meta.hr != null ? `${meta.hr} bpm` : null,
      regularity: null,
    },
    report: meta.report || null,
  };
}

function ptbxlPrefetch(level, excludeId = null) {
  if (ptbxl.failed) return;
  const key = `${level}|${excludeId ?? ""}`;
  if (ptbxl.prefetch && ptbxl.prefetch.levelKey === key) return;
  ptbxl.prefetch = {
    levelKey: key,
    promise: buildPtbxlCase(level, excludeId).catch(err => {
      console.warn("Prefetch failed:", err);
      return null;
    }),
  };
}

async function takePrefetchedOrBuild(level, excludeId = null) {
  if (ptbxl.prefetch) {
    const p = ptbxl.prefetch.promise;
    ptbxl.prefetch = null;
    const c = await p;
    if (c) return c;
  }
  return buildPtbxlCase(level, excludeId);
}

/* ------------------------------------------------------------------ */
/* Drawing                                                            */
/* ------------------------------------------------------------------ */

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
  const last = signal.y.length - 1;
  for (let i = 0; i < signal.y.length; i++) {
    const x = (i / last) * w;
    const yy = h - ((signal.y[i] - min) / (max - min)) * h;
    if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
  }
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/* Free-text utilities (concept matching, bilingual)                  */
/* ------------------------------------------------------------------ */

function normalizeAnswer(s) {
  return s
    .toLowerCase()
    .replace(/[-_/]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const MEDICAL_TERM_EXPANSIONS = [
  ["all good", "normal sinus rhythm normal ecg no abnormality"],
  ["looks good", "normal sinus rhythm normal ecg no abnormality"],
  ["looks normal", "normal sinus rhythm normal ecg no abnormality"],
  ["seems normal", "normal sinus rhythm normal ecg no abnormality"],
  ["normal ecg", "normal sinus rhythm nsr"],
  ["normal ekg", "normal sinus rhythm nsr"],
  ["normal tracing", "normal sinus rhythm nsr"],
  ["no abnormality", "normal sinus rhythm normal ecg"],
  ["nothing abnormal", "normal sinus rhythm normal ecg"],
  ["everything normal", "normal sinus rhythm normal ecg"],
  ["fine", "normal sinus rhythm normal ecg"],
  ["normal sinus rhythm", "normal sinus rhythm nsr"],
  ["sinus rhythm", "sinus rhythm nsr"],
  ["irregularly irregular", "atrial fibrillation afib irregular"],
  ["wide complex tachycardia", "ventricular tachycardia vt wide complex"],
  ["narrow complex tachycardia", "supraventricular tachycardia svt narrow complex"],
  ["third degree av block", "complete heart block complete av block chb high grade av block"],
  ["complete av block", "complete heart block chb high grade av block"],
  ["complete heart block", "complete av block chb high grade av block"],
  ["second degree av block", "high grade av block mobitz wenckebach"],
  ["first degree av block", "long pr prolonged pr"],
  ["prolonged pr", "first degree av block long pr"],
  ["long pr", "first degree av block prolonged pr"],
  ["inferior myocardial infarction", "inferior stemi inferior mi imi"],
  ["inferior mi", "inferior myocardial infarction imi"],
  ["anterior myocardial infarction", "anterior mi ami anterior stemi"],
  ["anterior mi", "anterior myocardial infarction ami"],
  ["st elevation mi", "stemi st elevation myocardial infarction"],
  ["st depression", "ischemia st-t changes"],
  ["t inversion", "ischemia t wave inversion st-t changes"],
  ["t wave inversion", "ischemia t inversion st-t changes"],
  ["peaked t waves", "hyperkalemia tall peaked t waves"],
  ["tall peaked t waves", "hyperkalemia peaked t waves"],
  ["tented t waves", "hyperkalemia peaked t waves"],
  ["high potassium", "hyperkalemia"],
  ["left bundle branch block", "lbbb"],
  ["right bundle branch block", "rbbb rsr"],
  ["left ventricular hypertrophy", "lvh lv hypertrophy"],
  ["lv hypertrophy", "lvh left ventricular hypertrophy"],
  ["sinus tachycardia", "sinus tach stach"],
  ["sinus bradycardia", "sinus brady sbrad"],
  ["sinus tach", "sinus tachycardia"],
  ["sinus brady", "sinus bradycardia"],
  // Hebrew
  ["קצב סינוס תקין", "normal sinus rhythm nsr"],
  ["קצב סינוס", "sinus rhythm nsr"],
  ["סינוס תקין", "normal sinus rhythm nsr"],
  ["אקג תקין", "normal sinus rhythm normal ecg"],
  ["הכל תקין", "normal sinus rhythm normal ecg"],
  ["נראה תקין", "normal sinus rhythm normal ecg"],
  ["אין פתולוגיה", "normal sinus rhythm normal ecg no abnormality"],
  ["ללא ממצא", "normal sinus rhythm normal ecg no abnormality"],
  ["ללא ממצאים", "normal sinus rhythm normal ecg no abnormality"],
  ["פרפור פרוזדורים", "atrial fibrillation afib"],
  ["פרפור עליות", "atrial fibrillation afib"],
  ["פיברילציה עלייתית", "atrial fibrillation afib"],
  ["רפרוף פרוזדורים", "atrial flutter"],
  ["רפרוף עליות", "atrial flutter"],
  ["טכיקרדיה על חדרית", "supraventricular tachycardia svt narrow complex"],
  ["טכיקרדיה סופרה ונטריקולרית", "supraventricular tachycardia svt"],
  ["טכיקרדיה חדרית", "ventricular tachycardia vt wide complex"],
  ["טכיקרדיה רחבת קומפלקס", "ventricular tachycardia vt wide complex"],
  ["טכיקרדיה סינוסית", "sinus tachycardia"],
  ["סינוס מהיר", "sinus tachycardia"],
  ["ברדיקרדיה סינוסית", "sinus bradycardia"],
  ["סינוס איטי", "sinus bradycardia"],
  ["חסם av מדרגה ראשונה", "first degree av block long pr"],
  ["בלוק av מדרגה ראשונה", "first degree av block long pr"],
  ["חסם av מתקדם", "high grade av block second degree third degree"],
  ["חסם עלייתי חדרי מלא", "complete av block complete heart block chb"],
  ["חסם לב מלא", "complete heart block complete av block chb"],
  ["חסימת לב מלאה", "complete heart block complete av block chb"],
  ["חסימת לב", "complete heart block"],
  ["חסם לב", "complete heart block"],
  ["בלוק לב מלא", "complete heart block complete av block chb"],
  ["בלוק av מלא", "complete av block complete heart block chb"],
  ["חסם צרור שמאלי", "lbbb left bundle branch block"],
  ["חסם ענף שמאלי", "lbbb left bundle branch block"],
  ["חסם צרור ימני", "rbbb right bundle branch block"],
  ["חסם ענף ימני", "rbbb right bundle branch block"],
  ["היפרטרופיה של חדר שמאל", "lvh left ventricular hypertrophy"],
  ["היפרטרופיה חדר שמאל", "lvh left ventricular hypertrophy"],
  ["אוטם תחתון", "inferior stemi inferior mi imi inferior myocardial infarction"],
  ["סטמי תחתון", "inferior stemi imi"],
  ["אוטם קדמי", "anterior mi ami anterior myocardial infarction"],
  ["אוטם עם עליות st", "stemi st elevation myocardial infarction"],
  ["עליות st", "st elevation"],
  ["דכאון st", "st depression ischemia"],
  ["שינויי st", "st changes ischemia stt"],
  ["שינויי st-t", "stt changes ischemia"],
  ["איסכמיה", "ischemia"],
  ["היפוך גלי t", "t wave inversion ischemia"],
  ["היפרקלמיה", "hyperkalemia"],
  ["יתר אשלגן", "hyperkalemia"],
  ["אשלגן גבוה", "hyperkalemia"],
  ["גלי t מחודדים", "hyperkalemia peaked t waves"],
  ["מחודדים", "peaked"],
  ["פרפור", "fibrillation"],
  ["פיברילציה", "fibrillation"],
  ["רפרוף", "flutter"],
  ["פרוזדורים", "atrial"],
  ["עלייתי", "atrial"],
  ["עלייתית", "atrial"],
  ["עליות", "atrial"],
  ["חדרית", "ventricular"],
  ["חדרי", "ventricular"],
  ["טכיקרדיה", "tachycardia"],
  ["ברדיקרדיה", "bradycardia"],
  ["חסם", "block"],
  ["חסימה", "block"],
  ["חסימת", "block"],
  ["בלוק", "block"],
  ["מלאה", "complete"],
  ["מלא", "complete"],
  ["תקין", "normal"],
  ["סינוס", "sinus"],
  ["אוטם", "myocardial infarction"],
  ["תחתון", "inferior"],
  ["קדמי", "anterior"],
  ["מחודד", "peaked"],
  ["אשלגן", "potassium hyperkalemia"],
].map(([source, expansion]) => ({
  source: normalizeAnswer(source),
  expansion: normalizeAnswer(expansion),
})).sort((a, b) => b.source.length - a.source.length);

function expandMedicalText(text) {
  const normalized = normalizeAnswer(text);
  const expansions = [];
  for (const item of MEDICAL_TERM_EXPANSIONS) {
    if (!item.source) continue;
    const pattern = new RegExp(`(^|\\s)${escapeRegExp(item.source)}(?=\\s|$)`, "u");
    if (pattern.test(normalized)) expansions.push(item.expansion);
  }
  return normalizeAnswer([normalized, ...expansions].join(" "));
}

/* ------------------------------------------------------------------ */
/* Multi-label free-text grading                                      */
/* ------------------------------------------------------------------ */

// A diagnosis is "claimed" by the user's text if any of its (normalized) aliases
// or its label appears as a whole token sequence inside the expanded user text.
function dxClaimed(expandedAnswer, dx) {
  const targets = [dx.label, ...(dx.aliases || [])]
    .map(normalizeAnswer)
    .filter(Boolean);
  for (const target of targets) {
    if (!target) continue;
    const pattern = new RegExp(`(^|\\s)${escapeRegExp(target)}(?=\\s|$)`, "u");
    if (pattern.test(expandedAnswer)) return target;
  }
  return null;
}

function claimedDiagnoses(answer, diagnoses) {
  const expanded = expandMedicalText(answer);
  const out = [];
  for (const dx of diagnoses) {
    const hit = dxClaimed(expanded, dx);
    if (hit) out.push({ id: dx.id, label: dx.label, via: hit });
  }
  return out;
}

function gradeFreeText(answer, expectedIds, mode) {
  const expected = new Set(expectedIds);
  const all = catalog(mode);
  const claims = claimedDiagnoses(answer, all);
  const claimedIds = new Set(claims.map(c => c.id));

  const missing = [...expected].filter(id => !claimedIds.has(id));
  const extra = [...claimedIds].filter(id => !expected.has(id));
  const correct = missing.length === 0 && extra.length === 0;

  const byId = catalogById(mode);
  const expectedLabels = [...expected].map(id => byId.get(id)?.label || id);
  let reason;
  if (correct) {
    reason = `Matched: ${expectedLabels.join(", ")}`;
  } else if (missing.length && extra.length) {
    reason = `Missed: ${missing.map(id => byId.get(id)?.label || id).join(", ")}; extra: ${extra.map(id => byId.get(id)?.label || id).join(", ")}`;
  } else if (missing.length) {
    reason = `Missed: ${missing.map(id => byId.get(id)?.label || id).join(", ")}`;
  } else {
    reason = `Extra: ${extra.map(id => byId.get(id)?.label || id).join(", ")}`;
  }
  return { correct, claimedIds: [...claimedIds], reason };
}

/* ------------------------------------------------------------------ */
/* State and persistence                                              */
/* ------------------------------------------------------------------ */

function readStored(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : v;
  } catch { return fallback; }
}
function writeStored(key, v) {
  try { localStorage.setItem(key, String(v)); } catch {}
}
function readStoredJSON(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}
function writeStoredJSON(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch {}
}

function loadScores() {
  const fallback = { ptbxl: { score: 0, total: 0 }, synthetic: { score: 0, total: 0 } };
  const stored = readStoredJSON(STORAGE_KEYS.score, fallback);
  return {
    ptbxl: { score: stored.ptbxl?.score ?? 0, total: stored.ptbxl?.total ?? 0 },
    synthetic: { score: stored.synthetic?.score ?? 0, total: stored.synthetic?.total ?? 0 },
  };
}

const state = {
  mode: readStored(STORAGE_KEYS.mode, "ptbxl"),
  level: Number(readStored(STORAGE_KEYS.level, "1")) || 1,
  current: null,
  selectedIds: new Set(),
  answered: false,
  scoresByMode: loadScores(),
  classifier: null,
  classifierPromise: null,
  classifierReady: false,
  classifierFailed: false,
  transformersModule: null,
  loading: false,
};

const TRANSFORMERS_JS_URL = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm";

window.addEventListener("error", event => {
  const fb = document.getElementById("feedback");
  if (fb) { fb.className = "feedback bad"; fb.textContent = `App error: ${event.message}`; }
});
window.addEventListener("unhandledrejection", event => {
  const fb = document.getElementById("feedback");
  if (fb) { fb.className = "feedback bad"; fb.textContent = `App error: ${event.reason?.message || event.reason}`; }
});

const els = {
  dataToggle: document.getElementById("dataSourceToggle"),
  levelToggle: document.getElementById("levelToggle"),
  mode: document.getElementById("modeSelect"),
  leadMode: document.getElementById("leadModeSelect"),
  canvasGrid: document.getElementById("canvasGrid"),
  mcqArea: document.getElementById("mcqArea"),
  mcqOptions: document.getElementById("mcqOptions"),
  submitMcq: document.getElementById("submitMcqBtn"),
  freeTextArea: document.getElementById("freeTextArea"),
  freeText: document.getElementById("freeTextInput"),
  feedback: document.getElementById("feedback"),
  explanation: document.getElementById("explanation"),
  report: document.getElementById("reportArea"),
  score: document.getElementById("scoreText"),
  newBtn: document.getElementById("newBtn"),
  submitFree: document.getElementById("submitFreeBtn"),
  caseTitle: document.getElementById("caseTitle"),
  caseMeta: document.getElementById("caseMeta"),
  leadBadge: document.getElementById("leadBadge"),
};

/* ------------------------------------------------------------------ */
/* Rendering                                                          */
/* ------------------------------------------------------------------ */

function setFeedback(text, type = "neutral") {
  els.feedback.className = `feedback ${type}`;
  els.feedback.textContent = text;
}

function updateScore() {
  const s = state.scoresByMode[state.mode];
  els.score.textContent = `${s.score} / ${s.total}`;
}

function syncToggles() {
  for (const btn of els.dataToggle.querySelectorAll(".seg")) {
    btn.classList.toggle("active", btn.dataset.source === state.mode);
  }
  for (const btn of els.levelToggle.querySelectorAll(".seg")) {
    btn.classList.toggle("active", Number(btn.dataset.level) === state.level);
  }
}

function formatPatientContext(c) {
  const parts = [];
  if (c.source === "ptbxl") {
    const m = c.meta;
    if (m.age != null && m.sex) parts.push(`${m.age} yo ${m.sex}`);
    else if (m.age != null) parts.push(`${m.age} yo`);
    else if (m.sex) parts.push(m.sex);
  }
  // Level-gated hints.
  if (state.level <= 2 && c.meta.hr != null) parts.push(`${c.meta.hr} bpm`);
  if (state.level === 1 && c.source === "synthetic" && c.meta.hrText) {
    // Synthetic meta string carries regularity wording.
    return c.meta.hrText;
  }
  if (state.level === 1 && c.source === "synthetic" && !c.meta.hr) {
    return c.meta.hrText || "";
  }
  return parts.join(" · ");
}

function renderCanvases() {
  if (!state.current) {
    els.canvasGrid.innerHTML = "";
    return;
  }
  const twelve = els.leadMode.value === "twelve";
  const leads = twelve ? LEAD_NAMES : ["II"];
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
    const sig = state.current.leads[lead];
    if (sig) drawSignal(canvas, sig);
  }
}

function distractorsFor(expectedIds, mode, count) {
  const pool = catalog(mode).filter(d => !expectedIds.includes(d.id));
  // Shuffle
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.max(0, count));
}

function buildMcqOptions(c, mode) {
  const expected = c.diagnosisIds;
  // Findings + ≥2 distractors, cap at 8.
  const target = Math.min(8, Math.max(expected.length + 2, 5));
  const distractorCount = target - expected.length;
  const distractors = distractorsFor(expected, mode, distractorCount);
  const byId = catalogById(mode);
  const opts = [
    ...expected.map(id => byId.get(id)).filter(Boolean),
    ...distractors,
  ];
  // Shuffle final order
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return opts;
}

function renderMcqOptions() {
  els.mcqOptions.innerHTML = "";
  const c = state.current;
  if (!c) return;
  const options = c._options || (c._options = buildMcqOptions(c, state.mode));
  options.forEach((opt, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";
    btn.dataset.diagnosisId = opt.id;
    btn.dataset.index = String(idx);
    const key = document.createElement("span");
    key.className = "option-key";
    key.textContent = idx + 1;
    const label = document.createElement("span");
    label.className = "option-label";
    label.textContent = opt.label;
    btn.append(key, label);
    btn.onclick = () => toggleMcqOption(opt.id, btn);
    els.mcqOptions.appendChild(btn);
  });
  updateMcqSubmitAvailability();
}

function toggleMcqOption(id, btn) {
  if (state.answered) return;
  if (state.selectedIds.has(id)) {
    state.selectedIds.delete(id);
    btn.classList.remove("selected");
  } else {
    state.selectedIds.add(id);
    btn.classList.add("selected");
  }
  updateMcqSubmitAvailability();
}

function updateMcqSubmitAvailability() {
  if (state.answered) {
    els.submitMcq.disabled = true;
    return;
  }
  els.submitMcq.disabled = state.selectedIds.size === 0;
}

function renderAnswerMode() {
  const free = els.mode.value === "free";
  els.mcqArea.classList.toggle("hidden", free);
  els.freeTextArea.classList.toggle("hidden", !free);
  if (!free) {
    renderMcqOptions();
  } else {
    setTimeout(() => els.freeText.focus(), 0);
    updateFreeSubmitAvailability();
  }
}

function renderReportAndExplanation() {
  const c = state.current;
  if (!c) return;
  const byId = catalogById(state.mode);
  const lines = c.diagnosisIds.map(id => {
    const dx = byId.get(id);
    return dx ? `${dx.label}: ${dx.explanation}` : id;
  });
  els.explanation.textContent = lines.join(" · ");
  if (c.source === "ptbxl" && c.report) {
    els.report.classList.remove("hidden");
    els.report.innerHTML = "";
    const label = document.createElement("span");
    label.className = "report-label";
    label.textContent = "Original report";
    const body = document.createElement("span");
    body.textContent = c.report;
    els.report.append(label, body);
  } else {
    els.report.classList.add("hidden");
    els.report.innerHTML = "";
  }
}

/* ------------------------------------------------------------------ */
/* Case lifecycle                                                     */
/* ------------------------------------------------------------------ */

async function newCase() {
  if (state.loading) return;
  const previousId = state.current?.recordId ?? null;
  state.loading = true;
  state.answered = false;
  state.selectedIds.clear();
  els.freeText.value = "";
  els.explanation.textContent = "";
  els.report.classList.add("hidden");
  els.report.innerHTML = "";
  setFeedback("Loading…");

  let c;
  try {
    if (state.mode === "synthetic") {
      c = buildSyntheticCase(state.level);
    } else {
      c = await takePrefetchedOrBuild(state.level, previousId);
      if (!c) {
        state.loading = false;
        setFeedback(
          ptbxl.failed
            ? "Real-data mode requires running scripts/build_ptbxl_data.py. Switch to Synthetic for now."
            : "No eligible records for this level.",
          "warn"
        );
        els.caseTitle.textContent = "No case";
        els.caseMeta.textContent = "";
        els.canvasGrid.innerHTML = "";
        return;
      }
    }
  } catch (err) {
    state.loading = false;
    setFeedback(`Could not load case: ${err.message}`, "bad");
    return;
  }

  state.current = c;
  state.loading = false;
  els.caseTitle.textContent = "Interpret this ECG";
  els.caseMeta.textContent = formatPatientContext(c);
  setFeedback("Choose or enter a diagnosis.");
  renderCanvases();
  renderAnswerMode();

  if (state.mode === "ptbxl") {
    setTimeout(() => ptbxlPrefetch(state.level, c.recordId), 0);
  }
}

function finishAnswer(correct, message) {
  if (!state.answered) {
    const s = state.scoresByMode[state.mode];
    s.total += 1;
    if (correct) s.score += 1;
    state.answered = true;
    writeStoredJSON(STORAGE_KEYS.score, state.scoresByMode);
    updateScore();
  }
  setFeedback(message, correct ? "ok" : "bad");
  renderReportAndExplanation();
  updateMcqSubmitAvailability();
  els.submitFree.disabled = true;
}

function submitMcq() {
  if (state.loading || state.answered || !state.current) return;
  if (state.selectedIds.size === 0) return;
  const expected = new Set(state.current.diagnosisIds);
  const selected = state.selectedIds;
  let correct = selected.size === expected.size;
  if (correct) {
    for (const id of selected) if (!expected.has(id)) { correct = false; break; }
  }
  // Decorate buttons.
  const byId = catalogById(state.mode);
  els.mcqOptions.querySelectorAll(".option-btn").forEach(btn => {
    const id = btn.dataset.diagnosisId;
    btn.classList.remove("selected");
    if (expected.has(id)) btn.classList.add("correct");
    else if (selected.has(id)) btn.classList.add("wrong");
  });
  const expectedLabels = state.current.diagnosisIds.map(id => byId.get(id)?.label || id);
  const msg = correct
    ? "Correct."
    : `Incorrect. Answer: ${expectedLabels.join(", ")}`;
  finishAnswer(correct, msg);
}

/* ------------------------------------------------------------------ */
/* Free-text + transformer fallback                                   */
/* ------------------------------------------------------------------ */

function updateFreeSubmitAvailability() {
  els.submitFree.disabled = state.answered || (state.classifierPromise && !state.classifierReady && !state.classifierFailed);
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("Model load timed out.")), ms)),
  ]);
}

async function ensureClassifier() {
  if (state.classifierReady) return state.classifier;
  if (state.classifierFailed) return null;
  if (!navigator.onLine) { state.classifierFailed = true; return null; }
  if (!state.classifierPromise) {
    state.classifierPromise = import(TRANSFORMERS_JS_URL).then(module => {
      state.transformersModule = module;
      return module.pipeline("zero-shot-classification", "Xenova/mobilebert-uncased-mnli");
    });
  }
  updateFreeSubmitAvailability();
  try {
    state.classifier = await withTimeout(state.classifierPromise, 20000);
    state.classifierReady = true;
    return state.classifier;
  } catch (err) {
    state.classifierFailed = true;
    console.warn("Browser model failed to load:", err);
    return null;
  } finally {
    updateFreeSubmitAvailability();
  }
}

async function transformerCheckPerDx(answer, dx) {
  // Returns score (0-1) that the answer mentions this dx.
  const classifier = await ensureClassifier();
  if (!classifier) return null;
  try {
    const labels = [dx.label, "unrelated finding"];
    const result = await classifier(answer, labels);
    const idx = Array.isArray(result.labels) ? result.labels.indexOf(dx.label) : -1;
    if (idx < 0) return null;
    return Array.isArray(result.scores) ? result.scores[idx] : null;
  } catch (err) {
    return null;
  }
}

async function gradeFreeTextWithTransformerFallback(answer) {
  // First pass: deterministic claim detection.
  const expectedIds = state.current.diagnosisIds;
  const deterministic = gradeFreeText(answer, expectedIds, state.mode);
  if (deterministic.correct) return deterministic;
  // For missing findings, give a transformer-assisted second chance.
  const byId = catalogById(state.mode);
  const expected = new Set(expectedIds);
  const claimed = new Set(deterministic.claimedIds);
  const missing = [...expected].filter(id => !claimed.has(id));
  if (missing.length === 0) return deterministic;
  for (const id of missing) {
    const dx = byId.get(id);
    if (!dx) continue;
    const score = await transformerCheckPerDx(answer, dx);
    if (score != null && score >= 0.6) claimed.add(id);
  }
  const stillMissing = [...expected].filter(id => !claimed.has(id));
  const extra = [...claimed].filter(id => !expected.has(id));
  const correct = stillMissing.length === 0 && extra.length === 0;
  const labelsOf = ids => ids.map(id => byId.get(id)?.label || id);
  let reason;
  if (correct) reason = `Matched: ${labelsOf([...expected]).join(", ")}`;
  else if (stillMissing.length) reason = `Missed: ${labelsOf(stillMissing).join(", ")}`;
  else reason = `Extra: ${labelsOf(extra).join(", ")}`;
  return { correct, reason };
}

async function submitFreeTextAnswer() {
  if (state.loading || state.answered || !state.current) return;
  if (els.submitFree.disabled) return;
  const answer = els.freeText.value.trim();
  if (!answer) { setFeedback("Enter a diagnosis first.", "warn"); return; }
  els.submitFree.disabled = true;
  setFeedback("Checking answer…");
  try {
    const result = await gradeFreeTextWithTransformerFallback(answer);
    const expectedLabels = state.current.diagnosisIds.map(id => catalogById(state.mode).get(id)?.label || id);
    const msg = result.correct ? "Correct." : `Incorrect. Answer: ${expectedLabels.join(", ")}`;
    finishAnswer(result.correct, msg);
    if (result.reason) els.explanation.textContent += `  Judge: ${result.reason}.`;
  } catch (err) {
    setFeedback(`Could not grade: ${err.message}`, "bad");
  } finally {
    updateFreeSubmitAvailability();
  }
}

/* ------------------------------------------------------------------ */
/* Event wiring                                                       */
/* ------------------------------------------------------------------ */

function setMode(mode) {
  if (mode === state.mode) return;
  state.mode = mode;
  writeStored(STORAGE_KEYS.mode, mode);
  state.current = null;
  state.answered = false;
  state.selectedIds.clear();
  syncToggles();
  updateScore();
  if (mode === "ptbxl") loadPtbxlIndex();
  newCase();
}

function setLevel(level) {
  if (level === state.level) return;
  state.level = level;
  writeStored(STORAGE_KEYS.level, String(level));
  // Invalidate any prefetched record that doesn't match the new level.
  ptbxl.prefetch = null;
  syncToggles();
  newCase();
}

els.dataToggle.addEventListener("click", e => {
  const btn = e.target.closest(".seg");
  if (!btn) return;
  setMode(btn.dataset.source);
});

els.levelToggle.addEventListener("click", e => {
  const btn = e.target.closest(".seg");
  if (!btn) return;
  setLevel(Number(btn.dataset.level));
});

els.newBtn.addEventListener("click", newCase);
els.mode.addEventListener("change", renderAnswerMode);
els.leadMode.addEventListener("change", renderCanvases);
els.submitMcq.addEventListener("click", submitMcq);
els.submitFree.addEventListener("click", submitFreeTextAnswer);
window.addEventListener("resize", () => renderCanvases());

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    if (state.answered) {
      e.preventDefault();
      newCase();
      return;
    }
    if (els.mode.value === "mcq") {
      if (state.selectedIds.size > 0) {
        e.preventDefault();
        submitMcq();
      }
      return;
    }
    if (e.target === els.freeText && !e.shiftKey) {
      e.preventDefault();
      submitFreeTextAnswer();
    }
    return;
  }

  if (els.mode.value !== "mcq" || state.answered) return;
  const tag = e.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  const digit = Number(e.key);
  if (Number.isInteger(digit) && digit >= 1 && digit <= 9) {
    const options = els.mcqOptions.querySelectorAll(".option-btn");
    const idx = digit - 1;
    if (idx < options.length) {
      e.preventDefault();
      const btn = options[idx];
      toggleMcqOption(btn.dataset.diagnosisId, btn);
    }
  }
});

/* ------------------------------------------------------------------ */
/* Init                                                                */
/* ------------------------------------------------------------------ */

syncToggles();
updateScore();
if (state.mode === "ptbxl") loadPtbxlIndex();
ensureClassifier();
newCase();
