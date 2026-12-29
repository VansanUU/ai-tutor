// Простой RAG: keyword-поиск по базе знаний + сборка контекста для промпта.
// Этап 1 (без векторной БД): нормализация + TF-подсчёт совпадений ключевых слов.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const kbPath = path.join(__dirname, "knowledge-base.json");
const kb = JSON.parse(fs.readFileSync(kbPath, "utf-8"));

// Плоский индекс: каждый фрагмент знаний — { id, section, topic, keywords, text }
const index = [];

for (const p of kb.principles) {
  index.push({ id: p.id, section: "principles", topic: p.title, keywords: [...p.title.toLowerCase().split(/\s+/), "принцип", "методика"], text: `${p.title}: ${p.text}` });
}
for (const g of kb.grammar) {
  index.push({ id: g.id, section: "grammar", topic: g.topic, keywords: g.keywords, text: `${g.topic}.\nПравило: ${g.rule}\nПримеры: ${g.examples.join(" | ")}` });
}
for (const e of kb.essay) {
  index.push({ id: e.id, section: "essay", topic: e.topic, keywords: e.keywords, text: `${e.topic}.\n${e.rule}${e.tip ? `\n${e.tip}` : ""}` });
}
for (const c of kb.exam.criteria) {
  index.push({ id: c.id, section: "exam", topic: c.name, keywords: ["критерий", "егэ", "экзамен", "баллы", "проверка", c.id], text: `${c.name}: ${c.brief}` });
}
index.push({ id: "expert-note", section: "exam", topic: "Экспертный взгляд", keywords: ["эксперт", "проверка", "егэ", "изнутри"], text: kb.exam.expert_note });
index.push({ id: "owner-facts", section: "owner", topic: "О преподавателе", keywords: ["олеся", "чернявская", "преподаватель", "опыт", "кто ты", "образование", "квалификация", "mgimo", "кфу"], text: `Олеся Чернявская: ${kb.owner_facts.credentials}. ${kb.owner_facts.experience}. Образование: ${kb.owner_facts.education.join("; ")}.` });

function normalize(s) {
  return String(s).toLowerCase().replace(/[ё]/g, "е").replace(/[^\wа-я\s]/g, " ").split(/\s+/).filter((w) => w.length > 2);
}

// Оценка релевантности фрагмента запросу: пересечение слов запроса с keywords + text
function score(entry, queryWords) {
  let s = 0;
  const kw = entry.keywords.map((k) => normalize(k)).flat();
  for (const q of queryWords) {
    if (kw.some((k) => k === q)) s += 3;                    // точное ключевое слово
    else if (kw.some((k) => k.length > 3 && (k.startsWith(q) || q.startsWith(k)))) s += 1.5;
    if (entry.text.toLowerCase().includes(q)) s += 0.5;     // вхождение в текст
  }
  return s;
}

// Главная функция: вернуть top-N фрагментов + уровень уверенности
export function retrieve(question, topN = 3) {
  const words = normalize(question);
  if (words.length === 0) return { fragments: [], confidence: 0 };
  const scored = index
    .map((e) => ({ ...e, _score: score(e, words) }))
    .filter((e) => e._score > 1.5)
    .sort((a, b) => b._score - a._score)
    .slice(0, topN);
  const confidence = scored.length ? Math.min(1, scored[0]._score / (words.length * 3)) : 0;
  return { fragments: scored, confidence };
}

// Сборка system-контекста для LLM из релевантных фрагментов
export function buildContext(question) {
  const { fragments, confidence } = retrieve(question);
  if (fragments.length === 0) {
    return { context: "", confidence, used: [], fragments: [] };
  }
  const parts = fragments.map((f) => `- [${f.section}/${f.id}] ${f.text}`);
  return {
    context: parts.join("\n"),
    confidence,
    used: fragments.map((f) => `${f.section}/${f.id}`),
    fragments: fragments.map(({ section, id, topic, text }) => ({ section, id, topic, text })),
  };
}

export { kb };
