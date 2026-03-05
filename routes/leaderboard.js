const express = require('express');
const db      = require('../db');

const router = express.Router();

// ── GET /api/leaderboard ──────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        u.username,
        u.avatar_color,
        MAX(tr.iq_score)    AS best_iq,
        COUNT(tr.id)        AS total_tests,
        MAX(tr.completed_at) AS last_test
      FROM test_results tr
      JOIN users u ON tr.user_id = u.id
      WHERE u.role = 'user'
      GROUP BY u.id, u.username, u.avatar_color
      ORDER BY best_iq DESC
      LIMIT 20
    `);
    res.json({ leaderboard: rows });
  } catch (err) {
    console.error('[leaderboard]', err);
    res.status(500).json({ error: 'Серверийн алдаа.' });
  }
});

module.exports = router;