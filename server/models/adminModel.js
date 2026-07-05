const { pool } = require('../config/db');

const adminModel = {
  async create({ name, email, passwordHash }) {
    const [result] = await pool.query(
      'INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, passwordHash]
    );
    return { id: result.insertId, name, email };
  },

  async findByEmail(email) {
    const [rows] = await pool.query('SELECT * FROM admins WHERE email = ? LIMIT 1', [email]);
    return rows[0] || null;
  },

  async findById(id) {
    const [rows] = await pool.query(
      'SELECT id, name, email, created_at FROM admins WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  },

  async count() {
    const [rows] = await pool.query('SELECT COUNT(*) AS total FROM admins');
    return rows[0].total;
  },

  async incrementFailedAttempts(adminId) {
    await pool.query(
      'UPDATE admins SET failed_login_attempts = failed_login_attempts + 1 WHERE id = ?',
      [adminId]
    );
  },

  async resetFailedAttempts(adminId) {
    await pool.query(
      'UPDATE admins SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?',
      [adminId]
    );
  },

  async lockAccount(adminId, lockUntilDate) {
    await pool.query('UPDATE admins SET locked_until = ? WHERE id = ?', [lockUntilDate, adminId]);
  }
};

module.exports = adminModel;
