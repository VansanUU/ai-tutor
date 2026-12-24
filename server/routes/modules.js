import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const catalogPath = path.join(__dirname, "..", "..", "client", "js", "data.js");

// Каталог хранится в client/js/data.js; извлекаем MODULES без исполнения браузерного кода.
// Для серверного использования данные дублируются минимально: id, title, desc, упражнения.
function loadCatalog() {
  try {
    const src = fs.readFileSync(catalogPath, "utf-8");
    const match = src.match(/export const MODULES = (\[[\s\S]*?\n\]);/);
    if (match) {
      // data.js пишется в ESM — используем динамический импорт через data: URL
      const moduleData = `export default ${match[1]};`;
      const url = "data:text/javascript;base64," + Buffer.from(moduleData, "utf-8").toString("base64");
      return import(url);
    }
  } catch (e) {
    console.error("Catalog load failed:", e);
  }
  return Promise.resolve({ default: [] });
}

const router = Router();

router.get("/catalog", async (req, res) => {
  const mod = await loadCatalog();
  const catalog = (mod.default || []).map(({ id, icon, title, desc }) => ({
    id,
    icon,
    title,
    desc,
  }));
  res.json({ catalog });
});

export default router;
