const express   = require('express');
const bcrypt    = require('bcryptjs');
const jwt       = require('jsonwebtoken');
const db        = require('../db');
const { authenticate } = require('../middleware/auth');

const router     = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'oyuuniq_secret_2024';
const JWT_EXPIRE = '7d';

const COLORS = ['#00f5ff', '#7c3aed', '#06d6a0', '#fb5607', '#f0abfc', '#ff006e'];
const randColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

// ── POST /api/auth/register ──────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Нэр, имэйл, нууц үг бүгдийг бөглөнө үү.' });
    }
    if (username.trim().length < 3) {
      return res.status(400).json({ error: 'Хэрэглэгчийн нэр 3+ тэмдэгт байх ёстой.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Имэйл формат буруу.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Нууц үг 6+ тэмдэгт байх ёстой.' });
    }

    const [existing] = await db.execute(
      'SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1',
      [email.toLowerCase(), username.trim()]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Имэйл эсвэл хэрэглэгчийн нэр аль хэдийн бүртгэлтэй.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const color  = randColor();

    const [result] = await db.execute(
      'INSERT INTO users (username, email, password, avatar_color) VALUES (?, ?, ?, ?)',
      [username.trim(), email.toLowerCase(), hashed, color]
    );

    const user  = { id: result.insertId, username: username.trim(), email: email.toLowerCase(), role: 'user', avatar_color: color };
    const token = jwt.sign({ id: user.id, username: user.username, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRE });

    res.status(201).json({ message: 'Амжилттай бүртгэгдлээ!', token, user });
  } catch (err) {
    console.error('[register]', err);
    res.status(500).json({ error: 'Серверийн алдаа. Дахин оролдоно уу.' });
  }
});

// ── POST /api/auth/login ─────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Имэйл болон нууц үгийг оруулна уу.' });
    }

    const [rows] = await db.execute(
      'SELECT * FROM users WHERE email = ? LIMIT 1',
      [email.toLowerCase().trim()]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Имэйл эсвэл нууц үг буруу.' });
    }

    const dbUser = rows[0];
    const valid  = await bcrypt.compare(password, dbUser.password);
    if (!valid) {
      return res.status(401).json({ error: 'Имэйл эсвэл нууц үг буруу.' });
    }

    const user  = { id: dbUser.id, username: dbUser.username, email: dbUser.email, role: dbUser.role, avatar_color: dbUser.avatar_color };
    const token = jwt.sign({ id: user.id, username: user.username, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRE });

    res.json({ message: 'Амжилттай нэвтэрлээ!', token, user });
  } catch (err) {
    console.error('[login]', err);
    res.status(500).json({ error: 'Серверийн алдаа. Дахин оролдоно уу.' });
  }
});

// ── GET /api/auth/profile ────────────────────────────────────
router.get('/profile', authenticate, async (req, res) => {
  try {
    const [users] = await db.execute(
      'SELECT id, username, email, role, avatar_color, created_at FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    if (users.length === 0) {
      return res.status(404).json({ error: 'Хэрэглэгч олдсонгүй.' });
    }

    const [recent] = await db.execute(
      'SELECT iq_score, correct_answers, time_taken, completed_at FROM test_results WHERE user_id = ? ORDER BY completed_at DESC LIMIT 10',
      [req.user.id]
    );

    const [stats]  = await db.execute(
      'SELECT MAX(iq_score) AS best_iq, ROUND(AVG(iq_score),0) AS avg_iq, COUNT(*) AS total_tests FROM test_results WHERE user_id = ?',
      [req.user.id]
    );

    res.json({ user: users[0], recent_results: recent, stats: stats[0] });
  } catch (err) {
    console.error('[profile]', err);
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

module.exports = router;