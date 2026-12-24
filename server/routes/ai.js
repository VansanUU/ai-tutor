import { Router } from "express";

const router = Router();

// Серверный AI-прокси: ключ модели хранится в .env на сервере, браузер его не видит.
const AI_ENDPOINT = process.env.AI_ENDPOINT || "";
const AI_API_KEY = process.env.AI_API_KEY || "";
const AI_MODEL = process.env.AI_MODEL || "";

const SYSTEM_PROMPT =
  "Ты — дружелюбный AI-репетитор по английскому для подготовки к ЕГЭ. " +
  "Отвечай кратко, по делу, на русском, с примерами на английском.";

// Локальная rule-based логика (fallback, если LLM не настроен)
const INTRO_RE = /(привет|здравств|hello|hi|хай)/i;
const HELP_RE = /(помог|подскаж|объясн|как |что так|зачем|почему|how |what |why )/i;
const PROGRESS_RE = /(прогресс|результат|оцен|статист|балл|score)/i;
const MOTIV_RE = /(устал|сложно|трудно|не могу|бросить|мотивац)/i;
const GRAMMAR_RE = /(граммат|врем|tense|perfect|article|артикл|modal|модальн)/i;

function localAnswer(question, ctx = {}) {
  const q = String(question || "").toLowerCase();
  if (INTRO_RE.test(q)) return "Привет! Я AI-репетитор. Спросите про грамматику, задание или прогресс.";
  if (GRAMMAR_RE.test(q)) {
    return [
      "Коротко о временах:",
      "• Present Simple — факты и привычки: I study English every day.",
      "• Present Perfect — результат к сейчас: I have learned 20 words.",
      "• Past Simple — законченное действие: I watched a video lesson yesterday.",
    ].join("\n");
  }
  if (PROGRESS_RE.test(q)) {
    const p = ctx.progress;
    if (!p || !p.total) return "Вы ещё не начали модули. Откройте любой — и начнём!";
    const pct = Math.round((p.done / p.total) * 100);
    return `Прогресс: ${p.done} из ${p.total} заданий (${pct}%).`;
  }
  if (MOTIV_RE.test(q)) return "ЕГЭ — марафон, а не спринт. 15 минут в день дают огромный результат за месяц!";
  if (HELP_RE.test(q)) {
    return "В тестах ищите слова-маркеры времени. В пропусках смотрите на контекст вокруг. В эссе держите структуру: мнение → аргументы → вывод.";
  }
  return "Уточните вопрос: могу объяснить правило, подсказать по заданию или показать прогресс.";
}

router.post("/chat", async (req, res) => {
  const { question, progress } = req.body || {};
  if (!question) return res.status(400).json({ error: "Пустой вопрос." });

  if (AI_ENDPOINT && AI_API_KEY) {
    try {
      const r = await fetch(AI_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${AI_API_KEY}`,
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...(progress
              ? [
                  {
                    role: "system",
                    content: `Прогресс ученика: ${progress.done}/${progress.total} заданий, верно: ${progress.correct}.`,
                  },
                ]
              : []),
            { role: "user", content: String(question) },
          ],
        }),
      });
      if (r.ok) {
        const data = await r.json();
        const text =
          data.choices?.[0]?.message?.content ||
          data.content?.[0]?.text ||
          data.message?.content;
        if (text) return res.json({ answer: text, source: "llm" });
      }
    } catch (e) {
      console.error("LLM request failed, fallback to local:", e.message);
    }
  }
  res.json({ answer: localAnswer(question, { progress }), source: "local" });
});

export default router;
