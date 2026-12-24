// ===== Клиент API (мидл-слой) =====
const TOKEN_KEY = "ai-tutor-token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Ошибка запроса (${res.status})`);
  }
  return data;
}

export const apiAuth = {
  register: (name, email, password) =>
    api("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) }),
  login: (email, password) =>
    api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  me: () => api("/auth/me"),
};

export const apiSubmissions = {
  send: (moduleId, exerciseId, status, answer = null) =>
    api("/submissions", {
      method: "POST",
      body: JSON.stringify({ moduleId, exerciseId, status, answer }),
    }),
  mine: () => api("/submissions/me"),
};

export const apiStudents = {
  progress: () => api("/students/progress"),
  saveFeedback: (moduleId, score, review) =>
    api("/students/feedback", {
      method: "POST",
      body: JSON.stringify({ moduleId, score, review }),
    }),
  feedback: (moduleId) => api(`/students/feedback/${moduleId}`),
};

export const apiAI = {
  chat: (question, progress) =>
    api("/ai/chat", { method: "POST", body: JSON.stringify({ question, progress }) }),
};
