// Утилита для просмотра базы данных SQLite из консоли.
// Использование:
//   node db.mjs users                       — все пользователи
//   node db.mjs submissions                 — все ответы
//   node db.mjs feedback                    — рецензии модулей
//   node db.mjs progress <userId>           — агрегированный прогресс ученика
//   node db.mjs sql "SELECT ..."            — произвольный SQL-запрос (только SELECT)
import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "data", "ai-tutor.db");
const db = new Database(dbPath, { readonly: true, fileMustExist: true });

const [, , cmd, ...args] = process.argv;

function table(rows) {
  if (rows.length === 0) return console.log("(пусто)");
  console.table(rows);
}

switch (cmd) {
  case "users":
    table(db.prepare("SELECT id, email, name, role, created_at FROM users ORDER BY id").all());
    break;

  case "submissions":
    table(
      db
        .prepare(
          `SELECT s.id, u.name AS student, s.module_id, s.exercise_id, s.status,
                  s.attempts, s.updated_at
           FROM submissions s LEFT JOIN users u ON u.id = s.user_id
           ORDER BY s.updated_at DESC`
        )
        .all()
    );
    break;

  case "feedback":
    table(
      db
        .prepare(
          `SELECT f.id, u.name AS student, f.module_id, f.score, f.review, f.updated_at
           FROM module_feedback f LEFT JOIN users u ON u.id = f.user_id
           ORDER BY f.updated_at DESC`
        )
        .all()
    );
    break;

  case "progress": {
    const userId = Number(args[0]);
    if (!Number.isFinite(userId)) {
      console.log("Использование: node db.mjs progress <userId>");
      break;
    }
    table(
      db
        .prepare(
          `SELECT module_id,
                  COUNT(*) AS done,
                  SUM(CASE WHEN status = 'correct' THEN 1 ELSE 0 END) AS correct
           FROM submissions WHERE user_id = ? GROUP BY module_id`
        )
        .all(userId)
    );
    break;
  }

  case "sql": {
    const q = args.join(" ");
    if (!q) {
      console.log('Использование: node db.mjs sql "SELECT * FROM users"');
      break;
    }
    if (!/^select/i.test(q.trim())) {
      console.log("Только SELECT-запросы (утилита открыта в readonly-режиме).");
      break;
    }
    table(db.prepare(q).all());
    break;
  }

  default:
    console.log(
      [
        "AI Tutor DB — просмотр data/ai-tutor.db (readonly)",
        "",
        "  node db.mjs users            все пользователи",
        "  node db.mjs submissions      все ответы на задания",
        "  node db.mjs feedback         рецензии модулей",
        "  node db.mjs progress <id>    прогресс ученика по модулям",
        "  node db.mjs sql \"SELECT ...\" произвольный SELECT-запрос",
      ].join("\n")
    );
}

db.close();
