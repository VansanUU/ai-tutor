import { Router } from "express";
import { authRequired } from "../auth.js";
import db from "../db/database.js";

const router = Router();

// Прогресс ученика по всем модулям: агрегат из submissions
router.get("/progress", authRequired, (req, res) => {
  const rows = db
    .prepare(
      `SELECT module_id,
              COUNT(*) AS done,
              SUM(CASE WHEN status = 'correct' THEN 1 ELSE 0 END) AS correct
       FROM submissions WHERE user_id = ? GROUP BY module_id`
    )
    .all(req.user.id);
  res.json({ progress: rows });
});

// Итоговая оценка и отзыв за модуль (сохранение рецензии AI или преподавателя)
router.post("/feedback", authRequired, (req, res) => {
  const { moduleId, score, review } = req.body || {};
  if (!moduleId) return res.status(400).json({ error: "Укажите moduleId." });
  db.prepare(
    `INSERT INTO module_feedback (user_id, module_id, score, review, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT (user_id, module_id)
     DO UPDATE SET score = excluded.score, review = excluded.review, updated_at = datetime('now')`
  ).run(req.user.id, moduleId, score ?? null, review ?? null);
  res.json({ ok: true });
});

router.get("/feedback/:moduleId", authRequired, (req, res) => {
  const row = db
    .prepare("SELECT score, review, updated_at FROM module_feedback WHERE user_id = ? AND module_id = ?")
    .get(req.user.id, req.params.moduleId);
  res.json({ feedback: row || null });
});

export default router;
