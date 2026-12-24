// ===== Компоненты заданий =====
import { checkGap, essayVerdict } from "./check.js";
import { addWrongWord } from "./ai.js";


const TYPE_LABELS = {
  quiz: "Тест",
  enter_gap: "Пропуск",
  match: "Сопоставление",
  flashcards: "Карточки",
  essay: "Эссе",
  theory: "Теория",
};

function el(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export function renderExercise(ex, index, { result, onChecked }) {
  const wrap = el(`
    <article class="exercise" id="ex-${ex.id}">
      <div class="exercise__head">
        <div class="exercise__num">${index + 1}</div>
        <span class="exercise__type">${TYPE_LABELS[ex.type] || "Задание"}</span>
      </div>
    </article>
  `);

  const actions = el(`<div class="exercise__actions"></div>`);
  wrap.appendChild(buildBody(ex));
  wrap.appendChild(actions);

  if (ex.type === "theory" || ex.type === "note") return wrap;

  const verdict = el(`<span class="exercise__verdict"></span>`);
  actions.appendChild(verdict);

  if (ex.type === "flashcards") {
    actions.appendChild(buildFlashcardNav(wrap));
    return wrap;
  }

  const checkBtn = el(`<button class="btn btn--primary">Проверить</button>`);
  const resetBtn = el(`<button class="btn btn--ghost">Сбросить</button>`);
  actions.appendChild(checkBtn);
  actions.appendChild(resetBtn);

  checkBtn.addEventListener("click", () => {
    const outcome = grade(ex, wrap, verdict);
    if (outcome.status === "correct") {
      wrap.classList.add("state-correct");
      wrap.classList.remove("state-wrong");
      checkBtn.disabled = true;
    } else if (outcome.status === "wrong") {
      wrap.classList.add("state-wrong");
      wrap.classList.remove("state-correct");
    }
    onChecked(outcome);
  });

  resetBtn.addEventListener("click", () => {
    wrap.classList.remove("state-correct", "state-wrong");
    verdict.textContent = "";
    verdict.className = "exercise__verdict";
    checkBtn.disabled = false;
    clearAnswers(wrap);
    onChecked({ status: "reset" });
  });

  if (result?.status === "correct") {
    wrap.classList.add("state-correct");
    checkBtn.disabled = true;
    verdict.textContent = "Задание зачтено";
    verdict.classList.add("ok");
  }
  return wrap;
}

function buildBody(ex) {
  switch (ex.type) {
    case "quiz":
      return buildQuiz(ex);
    case "enter_gap":
      return buildGap(ex);
    case "match":
      return buildMatch(ex);
    case "flashcards":
      return buildFlashcards(ex);
    case "essay":
      return buildEssay(ex);
    case "theory":
    case "note":
      return buildTheory(ex);
    default:
      return el(`<p class="empty">Тип задания «${ex.type}» пока не поддерживается.</p>`);
  }
}

function buildTheory(ex) {
  const box = el(`<div><h3 class="exercise__title">${ex.title || "Теория"}</h3><div class="theory-box">${(ex.content || ex.text || "").replace(/\n/g, "<br>")}</div></div>`);
  return box;
}

function buildQuiz(ex) {
  const body = el(`<div><h3 class="exercise__title">${ex.title}</h3><p class="exercise__task">${ex.task}</p><div class="quiz-options"></div></div>`);
  const opts = body.querySelector(".quiz-options");
  const keys = ["A", "B", "C", "D", "E"];
  ex.options.forEach((opt, i) => {
    const b = el(`
      <button type="button" class="quiz-option" data-i="${i}">
        <span class="quiz-option__key">${keys[i]}</span>
        <span>${opt}</span>
      </button>
    `);
    b.addEventListener("click", () => {
      opts.querySelectorAll(".quiz-option").forEach((o) => o.classList.remove("is-selected"));
      b.classList.add("is-selected");
      opts.dataset.selected = i;
    });
    opts.appendChild(b);
  });
  return body;
}

function buildGap(ex) {
  const body = el(`<div><h3 class="exercise__title">${ex.title}</h3><p class="gap-sentence">${ex.task.replace(/___/, '<input class="gap-input" type="text" data-gap="0" autocomplete="off" spellcheck="false" />')}</p></div>`);
  return body;
}

function buildMatch(ex) {
  const body = el(`<div><h3 class="exercise__title">${ex.title}</h3><div class="match-rows"></div></div>`);
  const rows = body.querySelector(".match-rows");
  const rights = ex.pairs.map((p) => p.right);
  ex.pairs.forEach((pair, i) => {
    const row = el(`
      <div class="match-row">
        <div class="match-pair__left">${pair.left}</div>
        <select class="match-select" data-i="${i}">
          <option value="">— выберите —</option>
          ${rights.map((r) => `<option value="${r}">${r}</option>`).join("")}
        </select>
      </div>
    `);
    rows.appendChild(row);
  });
  return body;
}

function buildFlashcards(ex) {
  const cards = ex.cards || [];
  const body = el(`
    <div>
      <h3 class="exercise__title">${ex.title}</h3>
      <p class="exercise__task">Нажмите на карточку, чтобы увидеть перевод.</p>
      <div class="flashcard">
        <div class="flashcard__inner">
          <div class="flashcard__face flashcard__face--front">
            <span class="fc-front"></span>
            <span class="flashcard__hint">нажмите, чтобы перевернуть</span>
          </div>
          <div class="flashcard__face flashcard__face--back">
            <span class="fc-back"></span>
          </div>
        </div>
      </div>
      <div class="flashcard-nav">
        <button class="btn btn--ghost fc-prev" type="button">← Назад</button>
        <span class="fc-counter" style="font-size:12px;font-weight:700;color:#94a3b8;align-self:center"></span>
        <button class="btn btn--ghost fc-next" type="button">Вперёд →</button>
      </div>
    </div>
  `);
  let idx = 0;
  const inner = body.querySelector(".flashcard__inner");
  const front = body.querySelector(".fc-front");
  const back = body.querySelector(".fc-back");
  const counter = body.querySelector(".fc-counter");
  const card = body.querySelector(".flashcard");

  function show() {
    inner.classList.remove("is-flipped");
    front.textContent = cards[idx].front;
    back.textContent = cards[idx].back;
    counter.textContent = `${idx + 1} / ${cards.length}`;
  }
  body.querySelector(".fc-prev").addEventListener("click", () => {
    idx = (idx - 1 + cards.length) % cards.length;
    show();
  });
  body.querySelector(".fc-next").addEventListener("click", () => {
    idx = (idx + 1) % cards.length;
    show();
  });
  inner.addEventListener("click", () => inner.classList.toggle("is-flipped"));
  show();
  return body;
}

function buildFlashcardNav() {
  const mark = el(`<span class="exercise__verdict" style="color:var(--accent)">Карточки не требуют проверки</span>`);
  return mark;
}

function buildEssay(ex) {
  const body = el(`
    <div>
      <h3 class="exercise__title">${ex.title}</h3>
      <p class="exercise__task">${ex.task}</p>
      <textarea class="essay-input" rows="7" placeholder="Ваше эссе… (минимум ${ex.minWords || 40} слов)"
        style="width:100%;border:1.5px solid var(--line);border-radius:12px;padding:12px 14px;font-family:inherit;font-size:13.5px;outline:none;resize:vertical"></textarea>
      <div style="font-size:12px;color:#94a3b8;font-weight:600;margin-top:4px" class="essay-count">0 слов</div>
    </div>
  `);
  const ta = body.querySelector(".essay-input");
  const counter = body.querySelector(".essay-count");
  ta.addEventListener("input", () => {
    const n = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
    counter.textContent = `${n} слов`;
  });
  return body;
}

function grade(ex, wrap, verdict) {
  switch (ex.type) {
    case "quiz": {
      const opts = wrap.querySelector(".quiz-options");
      const sel = opts.dataset.selected;
      if (sel == null) {
        verdict.textContent = "Выберите вариант ответа";
        verdict.className = "exercise__verdict err";
        return { status: "invalid" };
      }
      opts.querySelectorAll(".quiz-option").forEach((o, i) => {
        o.classList.remove("is-correct", "is-wrong");
        if (i === ex.answer) o.classList.add("is-correct");
        else if (i === Number(sel)) o.classList.add("is-wrong");
      });
      const ok = Number(sel) === ex.answer;
      if (!ok) addWrongWord(ex.options[ex.answer]);
      verdict.textContent = ok ? `Верно! ${ex.explain || ""}` : `Ошибка. ${ex.explain || ""}`;
      verdict.className = `exercise__verdict ${ok ? "ok" : "err"}`;
      return { status: ok ? "correct" : "wrong", answer: Number(sel) };
    }
    case "enter_gap": {
      const input = wrap.querySelector(".gap-input");
      const ok = checkGap(input.value, ex.answers);
      input.classList.toggle("is-correct", ok);
      input.classList.toggle("is-wrong", !ok);
      if (!ok) addWrongWord(ex.answers[0]);
      verdict.textContent = ok ? "Верно!" : `Ошибка. Правильный ответ: ${ex.answers[0]}`;
      verdict.className = `exercise__verdict ${ok ? "ok" : "err"}`;
      return { status: ok ? "correct" : "wrong", answer: input.value };
    }
    case "match": {
      const selects = [...wrap.querySelectorAll(".match-select")];
      let allOk = true;
      selects.forEach((s, i) => {
        const ok = s.value && s.value === ex.pairs[i].right;
        s.classList.toggle("is-correct", ok);
        s.classList.toggle("is-wrong", !ok);
        if (!ok) {
          allOk = false;
          if (s.value) addWrongWord(ex.pairs[i].left);
        }
      });
      verdict.textContent = allOk ? "Все пары верны!" : "Есть ошибки — исправьте выделенные пары.";
      verdict.className = `exercise__verdict ${allOk ? "ok" : "err"}`;
      return { status: allOk ? "correct" : "wrong" };
    }
    case "essay": {
      const ta = wrap.querySelector(".essay-input");
      const v = essayVerdict(ta.value, ex.minWords || 40);
      verdict.textContent = v.msg;
      verdict.className = `exercise__verdict ${v.ok ? (v.weak ? "err" : "ok") : "err"}`;
      return { status: v.ok ? "completed" : "wrong", answer: ta.value };
    }
    default:
      return { status: "invalid" };
  }
}

function clearAnswers(wrap) {
  wrap.querySelectorAll(".quiz-option").forEach((o) => {
    o.classList.remove("is-selected", "is-correct", "is-wrong");
  });
  const opts = wrap.querySelector(".quiz-options");
  if (opts) delete opts.dataset.selected;
  wrap.querySelectorAll(".gap-input").forEach((i) => {
    i.value = "";
    i.classList.remove("is-correct", "is-wrong");
  });
  wrap.querySelectorAll(".match-select").forEach((s) => {
    s.value = "";
    s.classList.remove("is-correct", "is-wrong");
  });
  const ta = wrap.querySelector(".essay-input");
  if (ta) ta.value = "";
  const cnt = wrap.querySelector(".essay-count");
  if (cnt) cnt.textContent = "0 слов";
}
