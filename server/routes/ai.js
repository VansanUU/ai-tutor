import { Router } from "express";
import { buildContext } from "../knowledge/retriever.js";

const router = Router();

// Серверный AI-прокси: ключ модели хранится в .env на сервере, браузер его не видит.
const AI_ENDPOINT = process.env.AI_ENDPOINT || "";
const AI_API_KEY = process.env.AI_API_KEY || "";
const AI_MODEL = process.env.AI_MODEL || "";

const SYSTEM_PROMPT =
  "Ты — AI-репетитор школы Olesya.English по английскому языку (подготовка к ЕГЭ, ОГЭ, IELTS/TOEFL). " +
  "Отвечай кратко, по делу, на русском, с примерами на английском. " +
  "Опирайся на приведённую базу знаний методики школы: принципы, правила грамматики, критерии ЕГЭ. " +
  "Если знаний по вопросу нет — честно скажи и предложи тему из методики.";

// Локальная rule-based логика (fallback, если LLM не настроен)
const INTRO_RE = /(привет|здравств|hello|hi|хай)/i;
const HELP_RE = /(помог|подскаж|объясн|как |что так|зачем|почему|how |what |why )/i;
const PROGRESS_RE = /(прогресс|результат|оцен|статист|балл|score)/i;
const MOTIV_RE = /(устал|сложно|трудно|не могу|бросить|мотивац)/i;

function localAnswer(question, ctx = {}) {
  const q = String(question || "").toLowerCase();
  const ragFragments = ctx.rag?.fragments || [];

  // RAG работает и в fallback-режиме: если база знаний нашла релевантный фрагмент — отвечаем им
  if (ragFragments.length > 0) {
    const f = ragFragments[0];
    if (ragFragments.length > 1) {
      return (
        `По теме «${f.topic}» в методике школы есть разбор:\n\n` +
        ragFragments.map((x) => `• ${x.text}`).join("\n\n") +
        `\n\nПолная тренировка — в модулях тренажёра.`
      );
    }
    return `${f.text}\n\nПолная тренировка этой темы — в модулях тренажёра.`;
  }

  if (INTRO_RE.test(q)) return "Привет! Я AI-репетитор школы Olesya.English. Спросите про грамматику, эссе, критерии ЕГЭ или свой прогресс.";
  if (PROGRESS_RE.test(q)) {
    const p = ctx.progress;
    if (!p || !p.total) return "Вы ещё не начали модули. Откройте любой — и начнём!";
    const pct = Math.round((p.done / p.total) * 100);
    return `Прогресс: ${p.done} из ${p.total} заданий (${pct}%).`;
  }
  if (MOTIV_RE.test(q)) return "ЕГЭ — марафон, а не спринт. 15 минут в день дают огромный результат за месяц!";
  if (HELP_RE.test(q)) {
    return "В тестах ищите слова-маркеры времени. В пропусках смотрите на контекст вокруг. В эссе держите структуру: мнение → аргументы → вывод, и не забывайте linking words.";
  }
  return "Уточните вопрос: могу объяснить правило грамматики, структуру эссе, критерии ЕГЭ или показать прогресс.";
}

router.post("/chat", async (req, res) => {
  const { question, progress } = req.body || {};
  if (!question) return res.status(400).json({ error: "Пустой вопрос." });

  // RAG: извлекаем релевантные фрагменты базы знаний методики
  const rag = buildContext(String(question));

  if (AI_ENDPOINT && AI_API_KEY) {
    try {
      const messages = [
        { role: "system", content: SYSTEM_PROMPT },
      ];
      if (rag.context) {
        messages.push({
          role: "system",
          content: `База знаний методики школы (релевантные фрагменты):\n${rag.context}`,
        });
      }
      if (progress) {
        messages.push({
          role: "system",
          content: `Прогресс ученика: ${progress.done}/${progress.total} заданий, верно с первой попытки: ${progress.correct}. Учитывай это: при высокой точности давайте задания сложнее, при ошибках — вернись к теории.`,
        });
      }
      messages.push({ role: "user", content: String(question) });

      // Ретрай: Kaspersky/AV иногда рвёт TLS-соединение — пробуем до 2 раз
      let r;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          r = await fetch(AI_ENDPOINT, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${AI_API_KEY}`,
            },
            body: JSON.stringify({ model: AI_MODEL, messages }),
            signal: AbortSignal.timeout(45000),
          });
          break;
        } catch (e) {
          console.error(`LLM fetch attempt ${attempt} failed:`, e.cause?.code || e.message);
          if (attempt === 2) throw e;
          await new Promise((res) => setTimeout(res, 800));
        }
      }
      if (r.ok) {
        const data = await r.json();
        const text =
          data.choices?.[0]?.message?.content ||
          data.content?.[0]?.text ||
          data.message?.content;
        if (text) return res.json({ answer: text, source: "llm", rag: rag.used });
      } else {
        const errBody = await r.text().catch(() => "");
        console.error(`LLM HTTP ${r.status}:`, errBody.slice(0, 200));
      }
    } catch (e) {
      console.error("LLM request failed, fallback to local:", e.message);
    }
  }
  res.json({
    answer: localAnswer(question, { progress, rag }),
    source: "local",
    rag: rag.used,
  });
});

export default router;
