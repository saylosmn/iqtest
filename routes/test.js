const express = require('express');
const db      = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// ── GET /api/test/questions  (5 per category = 20 total, random) ──
router.get('/questions', authenticate, async (req, res) => {
  try {
    const categories = ['logic', 'pattern', 'math', 'memory'];
    let questions = [];

    for (const cat of categories) {
      const [rows] = await db.execute(
        `SELECT id, category, question_text, option_a, option_b, option_c, option_d
         FROM questions
         WHERE category = ?
         ORDER BY RAND()
         LIMIT 5`,
        [cat]
      );
      questions = questions.concat(rows);
    }

    // Fisher-Yates shuffle
    for (let i = questions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [questions[i], questions[j]] = [questions[j], questions[i]];
    }

    res.json({ questions, total: questions.length });
  } catch (err) {
    console.error('[questions]', err);
    res.status(500).json({ error: 'Асуулт ачааллах үед алдаа гарлаа.' });
  }
});

// ── POST /api/test/submit ──────────────────────────────────────
router.post('/submit', authenticate, async (req, res) => {
  const conn = await db.getConnection();
  try {
    const { answers, time_taken } = req.body;

    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ error: 'Хариултууд шаардлагатай.' });
    }

    // Fetch correct answers from DB
    const ids = answers.map(a => a.question_id).filter(Boolean);
    if (ids.length === 0) return res.status(400).json({ error: 'Хүчинтэй question_id байхгүй.' });

    const placeholders = ids.map(() => '?').join(',');
    const [qRows] = await conn.execute(
      `SELECT id, correct_answer FROM questions WHERE id IN (${placeholders})`,
      ids
    );

    const correctMap = {};
    qRows.forEach(q => { correctMap[q.id] = q.correct_answer; });

    let correctCount = 0;
    const detailedAnswers = answers.map(a => {
      const isCorrect = a.answer && correctMap[a.question_id] === a.answer.toUpperCase();
      if (isCorrect) correctCount++;
      return {
        question_id: a.question_id,
        user_answer: a.answer ? a.answer.toUpperCase() : null,
        is_correct:  isCorrect ? 1 : 0
      };
    });

    const total    = answers.length;
    const score    = correctCount * 5;           // 1 correct = 5 points, max 100
    const pct      = correctCount / total;        // 0..1
    const iqScore  = Math.round(90 + pct * 50);  // 90..140

    // Determine level
    let level;
    if      (iqScore >= 130) level = 'Суут';
    else if (iqScore >= 115) level = 'Бурхан';
    else if (iqScore >= 100) level = 'Дундаж';
    else                      level = 'Хөгжих боломжтой';

    await conn.beginTransaction();

    const [resultRow] = await conn.execute(
      'INSERT INTO test_results (user_id, score, iq_score, correct_answers, total_questions, time_taken) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, score, iqScore, correctCount, total, time_taken || 0]
    );
    const resultId = resultRow.insertId;

    for (const a of detailedAnswers) {
      await conn.execute(
        'INSERT INTO test_answers (result_id, question_id, user_answer, is_correct) VALUES (?, ?, ?, ?)',
        [resultId, a.question_id, a.user_answer, a.is_correct]
      );
    }

    await conn.commit();

    res.json({
      result_id:       resultId,
      score,
      iq_score:        iqScore,
      correct_answers: correctCount,
      total_questions: total,
      percentage:      Math.round(pct * 100),
      level
    });
  } catch (err) {
    await conn.rollback();
    console.error('[submit]', err);
    res.status(500).json({ error: 'Тест хадгалах үед алдаа гарлаа.' });
  } finally {
    conn.release();
  }
});

// ── GET /api/test/history ──────────────────────────────────────
router.get('/history', authenticate, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM test_results WHERE user_id = ? ORDER BY completed_at DESC LIMIT 20',
      [req.user.id]
    );
    res.json({ results: rows });
  } catch (err) {
    console.error('[history]', err);
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

module.exports = router;
