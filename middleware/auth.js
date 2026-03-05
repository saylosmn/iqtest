const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'oyuuniq_secret_2024';

const authenticate = (req, res, next) => {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Нэвтрэх шаардлагатай. Token байхгүй байна.' });
  }
  const token = authHeader.slice(7); // Remove "Bearer "
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Session дууссан байна. Дахин нэвтэрнэ үү.' });
    }
    return res.status(401).json({ error: 'Хүчингүй token. Дахин нэвтэрнэ үү.' });
  }
};

const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin эрх шаардлагатай.' });
  }
  next();
};

module.exports = { authenticate, adminOnly };