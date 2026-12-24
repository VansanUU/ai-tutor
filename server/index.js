import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import authRoutes from "./routes/auth.js";
import moduleRoutes from "./routes/modules.js";
import submissionRoutes from "./routes/submissions.js";
import studentRoutes from "./routes/students.js";
import aiRoutes from "./routes/ai.js";
import db from "./db/database.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.join(__dirname, "..", "client");
const distDir = path.join(clientDir, "dist");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// ── API (мидл-слой) ───────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/modules", moduleRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/ai", aiRoutes);

app.get("/api/health", (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

// ── Статика фронтенда (клиентский слой) ───────────────────────
if (fs.existsSync(distDir)) {
  // продакшен: собранный Vite
  app.use(express.static(distDir));
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
  console.log("Serving production build from client/dist");
} else {
  // разработка: сырые файлы client/ (Vite dev-server на 5173 проксирует API сюда)
  app.use(express.static(clientDir));
  console.log("Serving raw client files (dev mode)");
}

// ── Обработка ошибок ──────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, req, res, next) => {
  console.error("[API error]", req.method, req.path, err.message);
  if (err && err.stack) console.error(err.stack.split("\n").slice(0, 4).join("\n"));
  res.status(500).json({ error: "Внутренняя ошибка сервера" });
});

app.listen(PORT, () => {
  const dbPath = path.join(__dirname, "..", "data", "ai-tutor.db");
  console.log(`AI Tutor API + static: http://localhost:${PORT}`);
  console.log(`SQLite database: ${dbPath}`);
});
