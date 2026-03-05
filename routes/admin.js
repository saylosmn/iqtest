const express = require('express');
const db      = require('../db');
const { authenticate, adminOnly } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, adminOnly);

// ── GET /api/admin/stats ──────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const [[uc]] = await db.execute("SELECT COUNT(*) AS c FROM users WHERE role='user'");
    const [[tc]] = await db.execute('SELECT COUNT(*) AS c FROM test_results');
    const [[qc]] = await db.execute('SELECT COUNT(*) AS c FROM questions');
    const [[ai]] = await db.execute('SELECT ROUND(AVG(iq_score),0) AS avg FROM test_results');
    res.json({
      total_users:     uc.c,
      total_tests:     tc.c,
      total_questions: qc.c,
      average_iq:      ai.avg || 0
    });
  } catch (err) {
    console.error('[admin/stats]', err);
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

// ── GET /api/admin/questions ──────────────────────────────────
router.get('/questions', async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM questions ORDER BY category, id');
    res.json({ questions: rows });
  } catch (err) {
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

// ── POST /api/admin/questions ─────────────────────────────────
router.post('/questions', async (req, res) => {
  try {
    const { category, question_text, option_a, option_b, option_c, option_d, correct_answer, difficulty } = req.body;
    if (!category || !question_text || !option_a || !option_b || !option_c || !option_d || !correct_answer) {
      return res.status(400).json({ error: 'Бүх талбарыг бөглөнө үү.' });
    }
    const [result] = await db.execute(
      'INSERT INTO questions (category, question_text, option_a, option_b, option_c, option_d, correct_answer, difficulty) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [category, question_text, option_a, option_b, option_c, option_d, correct_answer.toUpperCase(), difficulty || 1]
    );
    res.status(201).json({ message: 'Асуулт нэмэгдлээ.', id: result.insertId });
  } catch (err) {
    console.error('[admin/questions POST]', err);
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

// ── PUT /api/admin/questions/:id ──────────────────────────────
router.put('/questions/:id', async (req, res) => {
  try {
    const { category, question_text, option_a, option_b, option_c, option_d, correct_answer, difficulty } = req.body;
    await db.execute(
      'UPDATE questions SET category=?, question_text=?, option_a=?, option_b=?, option_c=?, option_d=?, correct_answer=?, difficulty=? WHERE id=?',
      [category, question_text, option_a, option_b, option_c, option_d, correct_answer.toUpperCase(), difficulty || 1, req.params.id]
    );
    res.json({ message: 'Асуулт шинэчлэгдлээ.' });
  } catch (err) {
    console.error('[admin/questions PUT]', err);
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

// ── DELETE /api/admin/questions/:id ──────────────────────────
router.delete('/questions/:id', async (req, res) => {
  try {
    await db.execute('DELETE FROM questions WHERE id = ?', [req.params.id]);
    res.json({ message: 'Асуулт устгагдлаа.' });
  } catch (err) {
    console.error('[admin/questions DELETE]', err);
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

// ── GET /api/admin/users ──────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT id, username, email, role, avatar_color, created_at FROM users ORDER BY created_at DESC'
    );
    res.json({ users: rows });
  } catch (err) {
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

// ── GET /api/admin/results ────────────────────────────────────
router.get('/results', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT tr.id, tr.score, tr.iq_score, tr.correct_answers,
             tr.total_questions, tr.time_taken, tr.completed_at,
             u.username, u.email
      FROM test_results tr
      JOIN users u ON tr.user_id = u.id
      ORDER BY tr.completed_at DESC
      LIMIT 100
    `);
    res.json({ results: rows });
  } catch (err) {
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

module.exports = router;