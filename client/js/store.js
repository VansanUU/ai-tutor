// ===== Состояние приложения и хранилище =====
import { MODULES } from "./data.js";
import { apiSubmissions, setToken, getToken } from "./api.js";

const STORE_KEY = "ai-tutor-state-v1";

const defaultState = {
  user: null, // { name, email, demo }
  results: {}, // { [moduleId]: { [exerciseId]: { status, answer } } }
  essayDrafts: {}, // { [exerciseId]: text }
};

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...defaultState, ...parsed };
    }
  } catch (e) {
    console.error("Failed to load state:", e);
  }
  return JSON.parse(JSON.stringify(defaultState));
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Failed to save state:", e);
  }
}
export function getState() {
  return state;
}
export function signIn(name, email, demo = false) {
  state.user = { name, email, demo };
  save();
}
export function signOut() {
  state.user = null;
  save();
}
export function startDemo() {
  state.user = { name: "Демо-ученик", email: "demo@local", demo: true };
  save();
}

// moduleResult: { correct, done, total, wrong }
export function setResult(moduleId, exerciseId, status, answer = null) {
  if (!state.results[moduleId]) state.results[moduleId] = {};
  state.results[moduleId][exerciseId] = { status, answer, at: Date.now() };
  save();
  // Отправка на сервер (мидл-слой); демо и оффлайн — только локально.
  if (state.user && !state.user.demo) {
    apiSubmissions
      .send(moduleId, exerciseId, status, answer)
      .catch((e) => console.warn("Sync failed (saved locally):", e.message));
  }
}
export function resetModule(moduleId) {
  delete state.results[moduleId];
  save();
}
export function moduleProgress(moduleId) {
  const mod = MODULES.find((m) => m.id === moduleId);
  if (!mod) return { done: 0, total: 0, correct: 0, pct: 0 };
  const res = state.results[moduleId] || {};
  const total = mod.exercises.length;
  let done = 0;
  let correct = 0;
  for (const ex of mod.exercises) {
    const r = res[ex.id];
    if (r && (r.status === "correct" || r.status === "completed" || r.answer != null)) {
      done += 1;
      if (r.status === "correct") correct += 1;
    }
  }
  return { done, total, correct, pct: total ? Math.round((done / total) * 100) : 0 };
}
export function totalProgress() {
  let done = 0;
  let total = 0;
  let correct = 0;
  for (const m of MODULES) {
    const p = moduleProgress(m.id);
    done += p.done;
    total += p.total;
    correct += p.correct;
  }
  return { done, total, correct };
}
export function getEssayDraft(exerciseId) {
  return state.essayDrafts[exerciseId] || "";
}
export function setEssayDraft(exerciseId, text) {
  state.essayDrafts[exerciseId] = text;
  save();
}
export function moduleResult(moduleId) {
  return state.results[moduleId] || {};
}

// Восстановление результатов с сервера после входа
export async function syncFromServer() {
  if (!getToken()) return;
  try {
    const data = await apiSubmissions.mine();
    if (data.results) {
      state.results = { ...state.results, ...data.results };
      save();
    }
  } catch (e) {
    console.warn("Server sync failed:", e.message);
  }
}
