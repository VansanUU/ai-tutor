// ===== Точка входа: роутинг, авторизация, AI-чат =====
import { renderRoute } from "./views.js";
import { askAI } from "./ai.js";
import { getState, signIn, signOut, startDemo, totalProgress, syncFromServer } from "./store.js";
import { apiAuth, apiAI, setToken, getToken } from "./api.js";



const topnav = document.getElementById("topnav");
const authBtn = document.getElementById("authBtn");
const demoBadge = document.getElementById("demoBadge");
const exitDemoBtn = document.getElementById("exitDemoBtn");
const brandBtn = document.getElementById("brandBtn");

const modalBackdrop = document.getElementById("modalBackdrop");
const modal = document.getElementById("modal");
const toast = document.getElementById("toast");

const chatbot = document.getElementById("chatbot");
const chatFab = document.getElementById("chatFab");
const chatPanel = document.getElementById("chatPanel");
const chatClose = document.getElementById("chatClose");
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatChips = document.getElementById("chatChips");

let route = { name: "home" };

// ----- Роутинг -----
function navigate(r) {
  route = r;
  renderTopnav();
  renderRoute(route, navigate);
  window.scrollTo({ top: 0 });
}

function renderTopnav() {
  const items = [
    { label: "Главная", route: { name: "home" } },
    { label: "Прогресс", route: { name: "profile" } },
    { label: "О преподавателе", route: { name: "about" } },
  ];
  topnav.innerHTML = "";
  items.forEach((it) => {
    const b = document.createElement("button");
    b.className = "topnav__link" + (route.name === it.route.name ? " is-active" : "");
    b.textContent = it.label;
    b.addEventListener("click", () => navigate(it.route));
    topnav.appendChild(b);
  });
}

brandBtn.addEventListener("click", () => navigate({ name: "home" }));

// ----- Аутентификация -----
function refreshAuthUI() {
  const st = getState();
  const user = st.user;
  demoBadge.hidden = !(user && user.demo);
  exitDemoBtn.hidden = !(user && user.demo);
  authBtn.textContent = user ? "Выйти" : "Войти";
}

authBtn.addEventListener("click", () => {
  const st = getState();
  if (st.user) {
    signOut();
    setToken("");
    refreshAuthUI();
    showToast("Вы вышли из аккаунта");
    navigate({ name: "home" });
  } else {
    openAuthModal();
  }
});

exitDemoBtn.addEventListener("click", () => {
  signOut();
  refreshAuthUI();
  showToast("Демо-режим завершён");
  navigate({ name: "home" });
});

function openAuthModal() {
  modal.innerHTML = `
    <h3>Вход в личный кабинет</h3>
    <p class="sub">Без регистрации — ответы сохраняются только в вашем браузере.</p>
    <form id="authForm">
      <label for="authName">Имя</label>
      <input id="authName" type="text" placeholder="Например: Иван" required minlength="2" />
      <label for="authEmail">Email</label>
      <input id="authEmail" type="email" placeholder="student@example.com" required />
      <label for="authPass">Пароль (минимум 4 символа)</label>
      <input id="authPass" type="password" placeholder="••••" required minlength="4" />
      <div class="modal__error" id="authError"></div>
      <div class="modal__actions">
        <button type="button" class="btn btn--ghost" id="authCancel">Отмена</button>
        <button type="submit" class="btn btn--primary">Зарегистрироваться</button>
      </div>
      <div class="modal__divider">или</div>
      <button type="button" class="btn btn--soft btn--block" id="demoBtn">Попробовать бесплатно: демо-режим</button>
    </form>
  `;
  modalBackdrop.hidden = false;

  modal.querySelector("#authCancel").addEventListener("click", closeModal);
  modal.querySelector("#demoBtn").addEventListener("click", () => {
    startDemo();
    refreshAuthUI();
    closeModal();
    showToast("Демо-режим запущен — модуль Health открыт для вас");
    navigate({ name: "module", id: "health" });
  });
  modal.querySelector("#authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = modal.querySelector("#authName").value.trim();
    const email = modal.querySelector("#authEmail").value.trim().toLowerCase();
    const pass = modal.querySelector("#authPass").value;
    const err = modal.querySelector("#authError");
    const submitBtn = modal.querySelector('button[type="submit"]');
    if (name.length < 2) return (err.textContent = "Укажите имя (минимум 2 символа).");
    if (!/^\S+@\S+\.\S+$/.test(email)) return (err.textContent = "Некорректный email.");
    if (pass.length < 4) return (err.textContent = "Пароль должен состоять минимум из 4 символов.");
    submitBtn.disabled = true;
    err.textContent = "";
    try {
      const data = await apiAuth.register(name, email, pass);
      setToken(data.token);
      signIn(data.user.name, data.user.email);
      await syncFromServer();
      refreshAuthUI();
      closeModal();
      showToast(`Добро пожаловать, ${data.user.name}! Кабинет создан на сервере.`);
      navigate({ name: "home" });
    } catch (ex) {
      err.textContent = ex.message;
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function closeModal() {
  modalBackdrop.hidden = true;
  modal.innerHTML = "";
}

modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalBackdrop.hidden) closeModal();
});

// ----- Тосты -----
let toastTimer = null;
function showToast(message, type = "success") {
  toast.textContent = message;
  toast.className = "toast" + (type === "error" ? " toast--error" : "");
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3800);
}

// ----- AI-чат -----
const CHIPS = ["Объясни Present Perfect", "Как решать пропуски?", "Мой прогресс", "Дай мотивацию"];

function addMsg(text, who) {
  const div = document.createElement("div");
  div.className = `msg msg--${who}`;
  div.textContent = text;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function renderChips() {
  chatChips.innerHTML = "";
  CHIPS.forEach((c) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.type = "button";
    b.textContent = c;
    b.addEventListener("click", () => sendChat(c));
    chatChips.appendChild(b);
  });
}

async function sendChat(text) {
  const q = (text ?? chatInput.value).trim();
  if (!q) return;
  chatInput.value = "";
  addMsg(q, "user");
  const thinking = document.createElement("div");
  thinking.className = "msg msg--bot loading-dots";
  thinking.textContent = "Печатает";
  chatMessages.appendChild(thinking);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  const tp = totalProgress();
  let answer;
  try {
    // Через мидл-слой: ключ LLM хранится на сервере, не в браузере.
    const data = await apiAI.chat(q, tp);
    answer = data.answer;
  } catch (e) {
    // Сервер недоступен — локальный fallback в браузере.
    answer = await askAI(q, { progress: tp });
  }
  thinking.remove();
  addMsg(answer, "bot");
}

chatFab.addEventListener("click", () => {
  chatPanel.hidden = !chatPanel.hidden;
  if (!chatPanel.hidden) {
    chatInput.focus();
    if (chatMessages.children.length === 0) {
      addMsg("Привет! Я AI-репетитор. Спросите про грамматику, задание или свой прогресс.", "bot");
    }
  }
});
chatClose.addEventListener("click", () => (chatPanel.hidden = true));
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendChat();
});

// ----- Старт -----
renderTopnav();
renderChips();
refreshAuthUI();
renderRoute(route, navigate);

// Если есть сохранённый токен — проверяем сессию на сервере
(async () => {
  if (getToken()) {
    try {
      const { user } = await apiAuth.me();
      signIn(user.name, user.email);
      await syncFromServer();
      refreshAuthUI();
    } catch {
      setToken("");
    }
  }
})();
