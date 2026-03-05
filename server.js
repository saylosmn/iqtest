require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// ── CORS ── allow all origins in dev, restrict in prod via FRONTEND_URL
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    return callback(null, true); // Allow everything; tighten in production
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Test DB connection on startup ──
const pool = require('./db');
pool.getConnection()
  .then(conn => {
    console.log('✅ MySQL холболт амжилттай');
    conn.release();
  })
  .catch(err => {
    console.error('❌ MySQL холболт амжилтгүй:', err.message);
    console.error('   .env файлдаа DB_HOST, DB_USER, DB_PASSWORD, DB_NAME зөв оруулсан эсэхийг шалгана уу');
  });

// ── Routes ──
app.use('/api/auth',        require('./routes/auth'));
app.use('/api/test',        require('./routes/test'));
app.use('/api/admin',       require('./routes/admin'));
app.use('/api/leaderboard', require('./routes/leaderboard'));

// ── Health check ──
app.get('/api/health', async (req, res) => {
  try {
    await pool.execute('SELECT 1');
    res.json({ status: 'OK', database: 'connected', time: new Date() });
  } catch (err) {
    res.status(500).json({ status: 'ERROR', database: 'disconnected', error: err.message });
  }
});

// ── 404 handler ──
app.use((req, res) => {
  res.status(404).json({ error: 'Route олдсонгүй' });
});

// ── Global error handler ──
app.use((err, req, res, next) => {
  console.error('Серверийн алдаа:', err);
  res.status(500).json({ error: 'Серверийн алдаа' });
});

app.listen(PORT, () => {
  console.log(`🧠 OyuunIQ Server:  http://localhost:${PORT}`);
  console.log(`   Health check:    http://localhost:${PORT}/api/health`);
});