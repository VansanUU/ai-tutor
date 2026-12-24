// ===== AI-движок репетитора =====
// Локальная rule-based логика + адаптер под внешний LLM API (заполняется в config ниже).
export const AI_CONFIG = {
  // Для подключения реального LLM: указать endpoint и ключ (не коммитить ключи в репозиторий!).
  endpoint: "",
  apiKey: "",
  model: "",
};
const aiState = {
  lastQuizAnswer: null,
  lastWrongWords: [],
  module: null,
  exercise: null,
};

export function setContext({ module, exercise, correct }) {
  if (module) aiState.module = module;
  if (exercise) aiState.exercise = exercise;
  aiState.lastQuizAnswer = correct;
}

export function addWrongWord(word) {
  if (word && !aiState.lastWrongWords.includes(word)) aiState.lastWrongWords.push(word);
}
function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

const INTRO_RE = /(привет|здравств|hello|hi|хай)/i;
const HELP_RE = /(помог|подскаж|объясн|как |что так|зачем|почему|how |what |why )/i;
const PROGRESS_RE = /(прогресс|результат|оцен|статист|балл|score)/i;
const MOTIV_RE = /(устал|сложно|трудно|не могу|бросить|мотивац)/i;
const GRAMMAR_RE = /(граммат|врем|tense|perfect|article|артикл|modal|модальн)/i;
const MISTAKE_RE = /(ошиб|mistake|не прав|неверн|сложн слов)/i;

function grammarAnswer() {
  return [
    "Коротко о временах:",
    "• Present Simple — факты и привычки: I study English every day.",
    "• Present Perfect — результат к сейчас: I have learned 20 words.",
    "• Past Simple — законченное действие: I watched a video lesson yesterday.",
    "",
    "Хотите разбор конкретного правила? Напишите, например: «объясни Present Perfect».",
  ].join("\n");
}

function progressAnswer(progress) {
  if (!progress || progress.total === 0) {
    return "Вы ещё не начали модули. Откройте любой модуль из каталога — и я подскажу с первым заданием!";
  }
  const pct = Math.round((progress.done / progress.total) * 100);
  let tip;
  if (pct === 100) tip = "Великолепно! Все задания решены. Можно закрепить материал карточками.";
  else if (pct >= 60) tip = "Отличный темп! Дорешайте оставшиеся задания — и модуль ваш.";
  else tip = "Хороший старт. Рекомендую начать с теории в модуле, затем квиз и пропуски.";
  return `Прогресс: ${progress.done} из ${progress.total} заданий (${pct}%).\n${tip}`;
}

function exerciseHint() {
  const ex = aiState.exercise;
  if (!ex) return "Откройте задание в модуле, и я подскажу стратегию решения.";
  switch (ex.type) {
    case "quiz":
      return "В тесте ищите слова-маркеры времени: they подсказывают нужную форму глагола. Например, «this week» — сигнал Present Perfect.";
    case "enter_gap":
      return "В пропусках смотрите на слова вокруг: что стоит до и после пропуска? Часть речи и смысл сузят выбор.";
    case "match":
      return "В сопоставлении начинайте с тех пар, которые знаете точно — оставшиеся варианты сузятся сами.";
    case "flashcards":
      return "Карточки лучше проходить так: сначала попытайтесь вспомнить перевод, потом переворачивайте. Повторите сложные через 10 минут.";
    case "essay":
      return "Структура эссе: 1) введение с мнением, 2) два аргумента с примерами, 3) вывод. Не забудьте linking words: however, moreover, in conclusion.";
    default:
      return "Читайте задание внимательно — половина ошибок из-за невнимательности!";
  }
}

function mistakeAnswer() {
  if (aiState.lastWrongWords.length === 0) {
    return "Пока ошибок в этой сессии не вижу. Если ошибётесь в задании — я запомню слово и повторим его!";
  }
  const w = aiState.lastWrongWords.slice(-3).join(", ");
  return `Недавние сложные слова: ${w}. Совет: составьте с каждым по одному своему предложению — так лексика запомнится быстрее.`;
}

function motivationAnswer() {
  return pick([
    "ЕГЭ — это марафон, а не спринт. Даже 15 минут в день дают огромный результат за месяц!",
    "Ошибки — это данные для тренировки, а не провал. Разберём и пойдём дальше.",
    "Представьте свой балл на руках через полгода. Каждое задание сейчас — шаг к нему.",
  ]);
}
export function localAnswer(question, ctx = {}) {
  const q = String(question || "").toLowerCase();

  if (INTRO_RE.test(q)) {
    return pick([
      "Привет! Я ваш AI-репетитор. Спросите про грамматику, прогресс или подсказку к заданию.",
      "Здравствуйте! Готов помочь: объясню правило, дам подсказку или составлю план подготовки.",
    ]);
  }
  if (PROGRESS_RE.test(q)) return progressAnswer(ctx.progress);
  if (GRAMMAR_RE.test(q)) return grammarAnswer();
  if (MISTAKE_RE.test(q)) return mistakeAnswer();
  if (MOTIV_RE.test(q)) return motivationAnswer();
  if (HELP_RE.test(q)) return exerciseHint();

  return pick([
    "Уточните вопрос: могу объяснить правило, подсказать по текущему заданию или показать прогресс.",
    "Пока не уверен, что понял. Попробуйте: «объясни Present Perfect» или «как решать пропуски?»",
  ]);
}
export async function askAI(question, ctx = {}) {
  // Адаптер: если задан внешний endpoint — используем его, иначе локальную логику.
  if (AI_CONFIG.endpoint && AI_CONFIG.apiKey) {
    try {
      const res = await fetch(AI_CONFIG.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${AI_CONFIG.apiKey}`,
        },
        body: JSON.stringify({
          model: AI_CONFIG.model,
          messages: [
            {
              role: "system",
              content:
                "Ты — дружелюбный AI-репетитор по английскому для подготовки к ЕГЭ. Отвечай кратко, по делу, на русском, с примерами на английском.",
            },
            { role: "user", content: question },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text =
          data.choices?.[0]?.message?.content ||
          data.content?.[0]?.text ||
          data.message?.content;
        if (text) return text;
      }
    } catch (e) {
      console.error("AI endpoint failed, falling back to local logic:", e);
    }
  }
  await new Promise((r) => setTimeout(r, 350));
  return localAnswer(question, ctx);
}
export function aiReview(progress, ctx = {}) {
  const total = progress.total || 0;
  const done = progress.done || 0;
  const correct = progress.correct || 0;
  const wrongWords = aiState.lastWrongWords;

  if (total === 0) {
    return "Задания пока не начаты. Откройте модуль — и я составлю персональный разбор после первой попытки.";
  }
  const pct = total ? Math.round((correct / total) * 100) : 0;
  let verdict;
  if (pct >= 90) verdict = "Прогресс великолепный, задания решены почти безупречно!";
  else if (pct >= 60) verdict = "Достойная работа! Основное усвоено, осталось закрепить детали.";
  else if (pct > 0) verdict = "Начало положено. Разберём ошибки — и пойдём выше.";
  else verdict = "Пока трудно оценить: попробуйте выполнить задания и проверить себя.";

  const lines = [
    `Разбор AI-репетитора`,
    `${verdict}`,
    `Выполнено: ${done}/${total}, верно с первой попытки: ${correct}.`,
  ];
  if (wrongWords.length) {
    lines.push(`Слова для повторения: ${[...new Set(wrongWords)].join(", ")}.`);
    lines.push("Рекомендация: пройдите карточки по этим словам и составьте с каждым своё предложение.");
  } else {
    lines.push("Ошибок в лексике не зафиксировано — держим уровень!");
  }
  if (ctx.module) {
    lines.push(`Следующий шаг: повторите теорию модуля «${ctx.module}» и закрепите её тестом.`);
  }
  return lines.join("\n");
}
