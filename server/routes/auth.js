import { Router } from "express";
import { registerUser, findByEmail, verifyPassword, issueToken, authRequired } from "../auth.js";
import { z } from "zod";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(4),
});

router.post("/register", (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Заполните имя, email и пароль (минимум 4 символа)." });
  }
  const { name, email, password } = parsed.data;
  if (findByEmail(email)) {
    return res.status(409).json({ error: "Пользователь с таким email уже существует." });
  }
  const user = registerUser(name, email, password);
  res.status(201).json({ user, token: issueToken(user) });
});

router.post("/login", (req, res) => {
  const { email, password } = req.body || {};
  const user = findByEmail(email || "");
  if (!user || !verifyPassword(user, password || "")) {
    return res.status(401).json({ error: "Неверный email или пароль." });
  }
  res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    token: issueToken(user),
  });
});

router.get("/me", authRequired, (req, res) => {
  res.json({ user: req.user });
});

export default router;
