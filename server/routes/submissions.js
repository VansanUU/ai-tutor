import { Router } from "express";
import { authRequired } from "../auth.js";
import db from "../db/database.js";
import { z } from "zod";

const router = Router();

const submissionSchema = z.object({
  moduleId: z.string().min(1),
  exerciseId: z.string().min(1),
  status: z.enum(["correct", "wrong", "completed"]),
  answer: z.any().optional(),
});

function getUserId(req) {
  // Демо-пользователь (без токена) — общий id 0; с токеном — реальный.
  return req.user ? req.user.id : 0;
}

// Демо-режим: submission без токена сохраняется от гостя (id 0);
// с токеном authRequired кладёт req.user.
router.post("/", (req, res, next) => {
  const hdr = req.headers.authorization || "";
  const hasToken = hdr.startsWith("Bearer ") && hdr.slice(7).length > 10;
  if (hasToken) return authRequired(req, res, () => saveSubmission(req, res, next));
  saveSubmission(req, res, next);
});

function saveSubmission(req, res, next) {
  const parsed = submissionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Некорректные данные отправки." });
  }
  try {
    const { moduleId, exerciseId, status, answer } = parsed.data;
    const userId = req.user ? req.user.id : 0;
    const existing = db
      .prepare("SELECT id, attempts FROM submissions WHERE user_id = ? AND module_id = ? AND exercise_id = ?")
      .get(userId, moduleId, exerciseId);

    if (existing) {
      db.prepare(
        `UPDATE submissions SET status = ?, answer = ?, attempts = attempts + 1,
         updated_at = datetime('now') WHERE id = ?`
      ).run(status, JSON.stringify(answer ?? null), existing.id);
    } else {
      db.prepare(
        "INSERT INTO submissions (user_id, module_id, exercise_id, status, answer) VALUES (?, ?, ?, ?, ?)"
      ).run(userId, moduleId, exerciseId, status, JSON.stringify(answer ?? null));
    }
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
}

router.get("/me", authRequired, (req, res) => {
  const rows = db
    .prepare("SELECT module_id, exercise_id, status, answer, attempts, updated_at FROM submissions WHERE user_id = ?")
    .all(req.user.id);
  const results = {};
  for (const r of rows) {
    if (!results[r.module_id]) results[r.module_id] = {};
    results[r.module_id][r.exercise_id] = {
      status: r.status,
      answer: r.answer ? JSON.parse(r.answer) : null,
      attempts: r.attempts,
      updatedAt: r.updated_at,
    };
  }
  res.json({ results });
});

export default router;
