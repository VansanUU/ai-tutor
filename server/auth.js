import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import db from "./db/database.js";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

export function registerUser(name, email, password, role = "student") {
  const hash = bcrypt.hashSync(password, 10);
  const stmt = db.prepare(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)"
  );
  const info = stmt.run(name, email.toLowerCase(), hash, role);
  return db.prepare("SELECT id, email, name, role FROM users WHERE id = ?").get(info.lastInsertRowid);
}

export function findByEmail(email) {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(String(email).toLowerCase());
}

export function verifyPassword(user, password) {
  return bcrypt.compareSync(password, user.password_hash);
}

export function issueToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
    expiresIn: "7d",
  });
}

export function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Не авторизован" });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db
      .prepare("SELECT id, email, name, role FROM users WHERE id = ?")
      .get(payload.id);
    if (!user) return res.status(401).json({ error: "Пользователь не найден" });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: "Токен недействителен" });
  }
}
