require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'dpg-d6kl1rili9vc73fal6t0-a.render.com',
  port:     parseInt(process.env.DB_PORT || '5432'),
  user:     process.env.DB_USER     || 'users2',
  password: process.env.DB_PASSWORD || 'F5HUON5UCt5jespr9j9TU0R6ce0dBY2k',
  database: process.env.DB_NAME     || 'iqtest1',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  charset:            'utf8mb4',
  timezone:           '+08:00',
  connectTimeout:     10000,
});

module.exports = pool;
