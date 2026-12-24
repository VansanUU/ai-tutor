// ===== Проверка ответов заданий (нормализация как в ЕГЭ Booster) =====
export function normalize(str) {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, " ")
    .replace(/[’‘`´ʻʼ′'']/g, "'")
    .replace(/[“”«»"]/g, '"')
    .replace(/\s*'\s*/g, "'")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/[.,!?;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function checkGap(studentAnswer, accepted) {
  const variants = Array.isArray(accepted) ? accepted : [accepted];
  const norm = normalize(studentAnswer);
  return variants.some((v) => normalize(v) === norm && norm.length > 0);
}
export function countWords(text) {
  const t = String(text || "").trim();
  if (!t) return 0;
  return t.split(/\s+/).length;
}
export function essayVerdict(text, minWords) {
  const words = countWords(text);
  if (words === 0) return { ok: false, msg: "Эссе пустое — напишите ответ." };
  if (words < minWords) {
    return { ok: false, msg: `Слишком коротко: ${words} слов из ${minWords}. Добавьте аргументы и примеры.` };
  }
  const linkers = ["however", "moreover", "in my opinion", "i believe", "in conclusion", "firstly", "secondly", "for example", "on the one hand", "on the other hand"];
  const lower = String(text).toLowerCase();
  const used = linkers.filter((l) => lower.includes(l));
  if (used.length === 0) {
    return { ok: true, msg: `Объём в норме (${words} слов). Совет AI: добавьте linking words (however, moreover, in conclusion) для высшего балла.`, weak: true };
  }
  return { ok: true, msg: `Отлично: ${words} слов, использованы связки (${used.join(", ")}).`, weak: false };
}
