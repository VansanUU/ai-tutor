// ===== Отрисовка экранов =====
import { MODULES } from "./data.js";
import { renderExercise } from "./exercises.js";
import { aiReview } from "./ai.js";
import {
  getState,
  moduleProgress,
  totalProgress,
  setResult,
  resetModule,
  setEssayDraft,
  moduleResult,
} from "./store.js";

const view = document.getElementById("view");
export function renderRoute(route, navigate) {
  view.innerHTML = "";
  view.scrollTop = 0;
  if (route.name === "home") renderHome(navigate);
  else if (route.name === "module") renderModule(route.id, navigate);
  else if (route.name === "profile") renderProfile(navigate);
  else if (route.name === "about") renderAbout(navigate);
}

function heroBlock(navigate) {
  const tp = totalProgress();
  const hero = document.createElement("section");
  hero.className = "hero";
  hero.innerHTML = `
    <h1>Olesya.English<br>AI-тренажёр ЕГЭ</h1>
    <p>Интерактивные модули по темам экзамена, мгновенная проверка и разбор ошибок. Курс построен на методике Олеси Чернявской, кандидата филологических наук.</p>
    <div class="hero__actions">
      <button class="btn btn--primary" data-nav="module-health">Начать бесплатно</button>
      <button class="btn btn--ghost" data-nav="profile" style="color:#c7d2fe;border-color:rgba(199,210,254,.35)">Мой прогресс</button>
    </div>
    <div class="hero__stats">
      <div class="hero__stat"><b>${MODULES.length}</b><span>учебных модулей</span></div>
      <div class="hero__stat"><b>${tp.total}</b><span>заданий</span></div>
      <div class="hero__stat"><b>${tp.done}</b><span>выполнено</span></div>
    </div>
  `;
  hero.querySelectorAll("[data-nav]").forEach((b) =>
    b.addEventListener("click", () => navigate({ name: b.dataset.nav.startsWith("module-") ? "module" : b.dataset.nav, id: b.dataset.nav.replace("module-", "") }))
  );
  return hero;
}

function renderHome(navigate) {
  view.appendChild(heroBlock(navigate));

  const title = document.createElement("h2");
  title.className = "section-title";
  title.textContent = "Доступные учебные модули";
  view.appendChild(title);

  const grid = document.createElement("div");
  grid.className = "grid-modules";

  MODULES.forEach((mod) => {
    const p = moduleProgress(mod.id);
    const card = document.createElement("button");
    card.className = "module-card";
    card.innerHTML = `
      <div class="module-card__top">
        <div class="module-card__icon">${mod.icon}</div>
        <div class="module-card__title">${mod.title}</div>
      </div>
      <div class="module-card__desc">${mod.desc}</div>
      <div class="module-card__progress"><i style="width:${p.pct}%"></i></div>
      <div class="module-card__meta">
        <span>${p.done} / ${p.total} заданий</span>
        <span>${p.pct}%</span>
      </div>
    `;
    card.addEventListener("click", () => navigate({ name: "module", id: mod.id }));
    grid.appendChild(card);
  });

  view.appendChild(grid);
}

function renderModule(moduleId, navigate) {
  const mod = MODULES.find((m) => m.id === moduleId);
  if (!mod) return renderHome(navigate);

  const layout = document.createElement("div");
  layout.className = "module-layout";

  const colMain = document.createElement("div");

  const back = document.createElement("button");
  back.className = "back-link";
  back.textContent = "← На главную";
  back.addEventListener("click", () => navigate({ name: "home" }));
  colMain.appendChild(back);

  const head = document.createElement("div");
  head.className = "module-head";
  head.innerHTML = `
    <h2>${mod.icon} ${mod.title}</h2>
    <p>${mod.desc}</p>
  `;
  colMain.appendChild(head);

  const progress = moduleProgress(moduleId);
  const res = moduleResult(moduleId);

  mod.exercises.forEach((ex, i) => {
    const node = renderExercise(ex, i, {
      result: res[ex.id],
      onChecked: (outcome) => {
        if (outcome.status === "reset") {
          refreshProgress();
          return;
        }
        if (outcome.status === "correct" || outcome.status === "completed") {
          setResult(moduleId, ex.id, outcome.status, outcome.answer ?? null);
          if (outcome.answer && typeof outcome.answer === "string" && ex.type === "essay") {
            setEssayDraft(ex.id, outcome.answer);
          }
        } else if (outcome.answer != null) {
          setResult(moduleId, ex.id, "wrong", outcome.answer);
        }
        refreshProgress();
      },
    });
    colMain.appendChild(node);
  });

  // Кнопка AI-разбора модуля
  const reviewBox = document.createElement("div");
  reviewBox.className = "exercise";
  reviewBox.innerHTML = `<h3 class="exercise__title">Итоговый разбор AI-репетитора</h3><p class="exercise__task">Получите персональный анализ результатов модуля и рекомендацию, что повторить.</p>`;
  const reviewBtn = document.createElement("button");
  reviewBtn.className = "btn btn--soft";
  reviewBtn.textContent = "Сгенерировать разбор";
  const reviewOut = document.createElement("div");
  reviewOut.className = "ai-review";
  reviewOut.hidden = true;
  reviewBtn.addEventListener("click", async () => {
    reviewBtn.disabled = true;
    reviewBtn.textContent = "Анализирую…";
    const p = moduleProgress(moduleId);
    const text = aiReview(p, { module: mod.title });
    reviewOut.textContent = text;
    reviewOut.hidden = false;
    reviewBtn.disabled = false;
    reviewBtn.textContent = "Обновить разбор";
  });
  reviewBox.appendChild(reviewBtn);
  reviewBox.appendChild(reviewOut);
  colMain.appendChild(reviewBox);

  // Сброс модуля
  const resetWrap = document.createElement("div");
  resetWrap.className = "exercise";
  resetWrap.innerHTML = `<h3 class="exercise__title">Начать модуль заново</h3>`;
  const resetBtn = document.createElement("button");
  resetBtn.className = "btn btn--danger";
  resetBtn.textContent = "Сбросить ответы модуля";
  resetBtn.addEventListener("click", () => {
    resetModule(moduleId);
    renderModule(moduleId, navigate);
  });
  resetWrap.appendChild(resetBtn);
  colMain.appendChild(resetWrap);

  // Боковая панель
  const colSide = document.createElement("aside");
  colSide.className = "side-panel";
  colSide.appendChild(buildProgressCard(mod, progress));
  colSide.appendChild(buildTocCard(mod));

  layout.appendChild(colMain);
  layout.appendChild(colSide);
  view.appendChild(layout);

  function refreshProgress() {
    const p = moduleProgress(moduleId);
    const pctEl = colSide.querySelector(".progress-ring__label");
    const cntEl = colSide.querySelector(".progress-card__sub");
    const barEl = colSide.querySelector(".progress-bar-fill");
    const C = 2 * Math.PI * 26;
    if (pctEl) pctEl.textContent = `${p.pct}%`;
    if (cntEl) cntEl.innerHTML = `<b>${p.done}</b> / ${p.total} выполнено`;
    if (barEl) barEl.style.width = `${p.pct}%`;
    const circle = colSide.querySelector(".progress-ring-fg");
    if (circle) circle.style.strokeDashoffset = String(C - (C * p.pct) / 100);
    // обновить бейджи
    colSide.querySelectorAll(".toc-card__item").forEach((item) => {
      const exId = item.dataset.ex;
      const badge = item.querySelector(".toc-card__badge");
      const st = (moduleResult(moduleId)[exId] || {}).status;
      if (badge) {
        const done = st === "correct" || st === "completed";
        badge.textContent = done ? "✓" : "—";
        badge.classList.toggle("done", done);
      }
    });
  }
}

function buildProgressCard(mod, p) {
  const C = 2 * Math.PI * 26;
  const card = document.createElement("div");
  card.className = "progress-card";
  card.innerHTML = `
    <div class="progress-card__head">
      <div class="progress-ring">
        <svg width="62" height="62" viewBox="0 0 62 62">
          <circle cx="31" cy="31" r="26" fill="none" stroke="#eef2f7" stroke-width="5"></circle>
          <circle class="progress-ring-fg" cx="31" cy="31" r="26" fill="none" stroke="#4f46e5" stroke-width="5"
            stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C - (C * p.pct) / 100}"></circle>
        </svg>
        <div class="progress-ring__label">${p.pct}%</div>
      </div>
      <div>
        <div class="progress-card__title">Прогресс модуля</div>
        <div class="progress-card__sub"><b>${p.done}</b> / ${p.total} выполнено</div>
      </div>
    </div>
    <div class="module-card__progress"><i class="progress-bar-fill" style="width:${p.pct}%"></i></div>
  `;
  return card;
}

function buildTocCard(mod) {
  const res = moduleResult(mod.id);
  const card = document.createElement("div");
  card.className = "toc-card";
  const list = mod.exercises
    .map((ex, i) => {
      const st = (res[ex.id] || {}).status;
      const done = st === "correct" || st === "completed";
      return `
        <a class="toc-card__item" href="#ex-${ex.id}" data-ex="${ex.id}">
          <span>${i + 1}. ${ex.title}</span>
          <span class="toc-card__badge ${done ? "done" : ""}">${done ? "✓" : "—"}</span>
        </a>`;
    })
    .join("");
  card.innerHTML = `
    <div class="progress-card__title">Содержание</div>
    <div class="toc-card__list">${list}</div>
  `;
  card.querySelectorAll(".toc-card__item").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const t = document.getElementById(`ex-${a.dataset.ex}`);
      if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    })
  );
  return card;
}

let lightboxEl = null;
function openLightbox(src, alt) {
  if (!lightboxEl) {
    lightboxEl = document.createElement("div");
    lightboxEl.className = "lightbox";
    lightboxEl.innerHTML = `
      <button type="button" class="lightbox__close" title="Закрыть" aria-label="Закрыть">✕</button>
      <div class="lightbox__stage" role="img"></div>
    `;
    lightboxEl.addEventListener("contextmenu", (e) => e.preventDefault());
    document.body.appendChild(lightboxEl);
    lightboxEl.querySelector(".lightbox__close").addEventListener("click", closeLightbox);
    lightboxEl.addEventListener("click", (e) => { if (e.target === lightboxEl) closeLightbox(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });
  }
  const stage = lightboxEl.querySelector(".lightbox__stage");
  stage.style.backgroundImage = `url("${src}")`;
  stage.setAttribute("aria-label", alt || "");
  lightboxEl.classList.add("is-open");
}
function closeLightbox() {
  if (lightboxEl) {
    lightboxEl.classList.remove("is-open");
    lightboxEl.querySelector(".lightbox__stage").style.backgroundImage = "";
  }
}
function renderAbout(navigate) {
  view.innerHTML = "";

  const back = document.createElement("button");
  back.className = "back-link";
  back.textContent = "← На главную";
  back.addEventListener("click", () => navigate({ name: "home" }));
  view.appendChild(back);

  const head = document.createElement("div");
  head.className = "module-head";
  head.innerHTML = `
    <h2>О преподавателе</h2>
    <p>Olesya.English — школа английского языка Олеси Чернявской</p>
  `;
  view.appendChild(head);

  const bio = document.createElement("div");
  bio.className = "about-card";
  bio.innerHTML = `
    <h3 class="about-card__title">Олеся Чернявская</h3>
    <p class="about-card__lead">Филолог, кандидат филологических наук, старший преподаватель КФУ им. В. И. Вернадского. 20+ лет преподаю английский и готовлю к экзаменам — от ОГЭ до IELTS и TOEFL.</p>
    <p class="about-card__text">Этот AI-тренажёр построен на методических принципах моей школы: каждая тема разбирается от теории к практике, ошибки анализируются сразу, а лексика закрепляется карточками и эссе.</p>
  `;
  view.appendChild(bio);

  const t2 = document.createElement("h2");
  t2.className = "section-title";
  t2.textContent = "Дипломы и сертификаты";
  view.appendChild(t2);

  const lead = document.createElement("p");
  lead.className = "certs-lead";
  lead.textContent = "Оригиналы документов покажу на пробном уроке, сканы пришлю по запросу в Telegram.";
  view.appendChild(lead);

  const certs = [
    { img: "https://static.tildacdn.com/tild3661-6631-4562-a135-616639636661/diplom.JPG", alt: "Диплом ТНУ им. Вернадского", title: "Диплом филолога", meta: "ТНУ им. В. И. Вернадского · 2003", text: "Филологический факультет. Квалификация: «филолог, преподаватель английского, немецкого языков и литературы»." },
    { img: "https://static.tildacdn.com/tild3065-6337-4561-b435-653966613534/kandidat.jpg", alt: "Диплом кандидата наук", title: "Кандидат филологических наук", meta: "Дисс. совет КФУ и СОГУ · 2026", text: "Учёная степень по теории языка. Научный руководитель — д. ф. н. Н. Н. Кислицына." },
    { img: "https://static.tildacdn.com/tild6631-6332-4335-a362-303666363838/mgimo_2017.jpg", alt: "Удостоверение МГИМО", title: "Повышение квалификации", meta: "МГИМО · 2017", text: "Программа повышения квалификации по преподаванию английского языка." },
    { img: "https://static.tildacdn.com/tild3764-3265-4430-b438-333665323330/IMG_20261020_103856.jpg", alt: "Сертификат TESOL/TEFL", title: "TESOL / TEFL", meta: "Сертификат преподавателя английского", text: "Квалификация преподавания английского как иностранного: методика и практика занятий со студентами из разных стран." },
    { img: "https://static.tildacdn.com/tild3237-6333-4034-b531-346534616633/kfu_2020.jpg", alt: "Удостоверение КФУ", title: "Удостоверение повышения квалификации", meta: "КФУ им. В. И. Вернадского", text: "Иностранная филология (германская)." },
    { img: "https://static.tildacdn.com/tild3066-3932-4630-b365-313036653732/vladikav_2023.jpg", alt: "Удостоверение ССГУ", title: "Повышение квалификации", meta: "ССГУ им. К.Л. Хетайгурова · 2023", text: "Лингвистика XXI века: направления, методы, перспективы развития." },
    { img: "https://static.tildacdn.com/tild3930-3238-4239-a264-363463626636/vladikav_2025.jpg", alt: "Удостоверение ССГУ", title: "Повышение квалификации", meta: "ССГУ им. К.Л. Хетайгурова · 2025", text: "Современные процессы в филологической науке: теоретические и прикладные аспекты." },
    { img: "https://static.tildacdn.com/tild6439-3431-4435-b366-333364373733/rostov_2025.jpg", alt: "Удостоверение АПКиПП", title: "Повышение квалификации", meta: "АПКиПП · 2025", text: "Подготовка экспертов по проверке работ ЕГЭ по английскому языку." },
  ];

  const grid = document.createElement("div");
  grid.className = "certs-grid";
  certs.forEach((c) => {
    const card = document.createElement("article");
    card.className = "cert-card";
    card.innerHTML = `
      <div class="cert-card__scan" style="background-image:url('${c.img}')" role="img" aria-label="${c.alt}"><button type="button" class="cert-card__zoom" data-full="${c.img}" title="Увеличить" aria-label="Увеличить ${c.alt}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4.5-4.5"></path><path d="M11 8v6M8 11h6"></path></svg></button></div>
      <div class="cert-card__body">
        <h3 class="cert-card__title">${c.title}</h3>
        <p class="cert-card__meta">${c.meta}</p>
        <p class="cert-card__text">${c.text}</p>
      </div>
    `;
    const scan = card.querySelector(".cert-card__scan");
    const zoomBtn = card.querySelector(".cert-card__zoom");
    zoomBtn.addEventListener("click", () => openLightbox(zoomBtn.dataset.full, c.alt));
    scan.addEventListener("contextmenu", (e) => e.preventDefault());
    zoomBtn.addEventListener("contextmenu", (e) => e.preventDefault());grid.appendChild(card);
  });
  view.appendChild(grid);

  const t3 = document.createElement("h2");
  t3.className = "section-title";
  t3.textContent = "Принципы школы Olesya.English";
  view.appendChild(t3);

  const principles = document.createElement("div");
  principles.className = "profile-grid";
  const items = [
    { icon: "📚", t: "От теории к практике", s: "Каждая тема начинается с правила и сразу закрепляется заданиями в формате экзамена." },
    { icon: "🔍", t: "Разбор каждой ошибки", s: "AI-репетитор объясняет, почему ответ неверный, и даёт правильную логику рассуждения." },
    { icon: "🔁", t: "Лексика на повторе", s: "Карточки, сопоставления и эссе — слова возвращаются до полного закрепления." },
    { icon: "🎯", t: "Формат ЕГЭ", s: "Задания повторяют структуру экзамена: тесты, пропуски, эссе с linking words." },
  ];
  items.forEach((c) => {
    const el = document.createElement("div");
    el.className = "stat-card";
    el.innerHTML = `<div style="font-size:26px;margin-bottom:6px">${c.icon}</div><b style="font-size:15px">${c.t}</b><span>${c.s}</span>`;
    principles.appendChild(el);
  });
  view.appendChild(principles);
}
function renderProfile(navigate) {
  const st = getState();
  const tp = totalProgress();
  const pct = tp.total ? Math.round((tp.done / tp.total) * 100) : 0;

  const head = document.createElement("div");
  head.className = "module-head";
  head.innerHTML = `
    <h2>Мой прогресс</h2>
    <p>${st.user ? `Ученик: <b>${st.user.name}</b> (${st.user.email})` : "Гость — войдите, чтобы сохранять результаты на сервере (пока всё хранится локально)."}</p>
  `;
  view.appendChild(head);

  const grid = document.createElement("div");
  grid.className = "profile-grid";
  const stats = [
    { b: `${tp.done}/${tp.total}`, s: "заданий выполнено" },
    { b: `${pct}%`, s: "общий прогресс" },
    { b: `${tp.correct}`, s: "верно с первой попытки" },
    { b: `${MODULES.length - MODULES.filter((m) => moduleProgress(m.id).done === 0).length}`, s: "модулей начато" },
  ];
  stats.forEach((s) => {
    const c = document.createElement("div");
    c.className = "stat-card";
    c.innerHTML = `<b>${s.b}</b><span>${s.s}</span>`;
    grid.appendChild(c);
  });
  view.appendChild(grid);

  const title = document.createElement("h2");
  title.className = "section-title";
  title.textContent = "Успеваемость по модулям";
  view.appendChild(title);

  const table = document.createElement("div");
  table.className = "grid-modules";
  MODULES.forEach((m) => {
    const p = moduleProgress(m.id);
    const c = document.createElement("div");
    c.className = "stat-card";
    c.innerHTML = `<b>${p.pct}%</b><span>${m.icon} ${m.title} — ${p.done}/${p.total}</span>`;
    c.style.cursor = "pointer";
    c.addEventListener("click", () => navigate({ name: "module", id: m.id }));
    table.appendChild(c);
  });
  view.appendChild(table);
}
