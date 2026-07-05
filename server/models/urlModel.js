const { pool } = require('../config/db');

// Whitelisted sortable columns to prevent SQL injection via sort params
const SORTABLE_COLUMNS = {
  created: 'created_at',
  clicks: 'click_count',
  lastAccessed: 'last_accessed_at',
  expires: 'expires_at'
};

const urlModel = {
  async create({ adminId, originalUrl, shortCode, customAlias, qrCodePath, expiresAt }) {
    const [result] = await pool.query(
      `INSERT INTO urls (admin_id, original_url, short_code, custom_alias, qr_code_path, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [adminId || null, originalUrl, shortCode, customAlias || null, qrCodePath || null, expiresAt || null]
    );
    return this.findById(result.insertId);
  },

  async findByShortCode(shortCode) {
    const [rows] = await pool.query('SELECT * FROM urls WHERE short_code = ? LIMIT 1', [shortCode]);
    return rows[0] || null;
  },

  /**
   * Duplicate detection is now global (no user accounts): if the same
   * long URL was already shortened by anyone and is still active, that
   * existing short link is reused instead of creating a new one.
   */
  async findByOriginalUrl(originalUrl) {
    const [rows] = await pool.query(
      'SELECT * FROM urls WHERE original_url = ? AND is_active = TRUE LIMIT 1',
      [originalUrl]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const [rows] = await pool.query('SELECT * FROM urls WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  },

  /**
   * Admin listing: every URL in the system, with optional search,
   * sorting, and inclusion of soft-deleted links.
   */
  async findAllForAdmin({ search = '', sortBy = 'created', sortDir = 'desc', includeDeleted = false } = {}) {
    const conditions = [];
    const params = [];

    if (!includeDeleted) {
      conditions.push('is_active = TRUE');
    }

    if (search) {
      conditions.push('(original_url LIKE ? OR short_code LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const column = SORTABLE_COLUMNS[sortBy] || SORTABLE_COLUMNS.created;
    const direction = sortDir.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const [rows] = await pool.query(
      `SELECT * FROM urls ${whereClause} ORDER BY ${column} ${direction}`,
      params
    );
    return rows;
  },

  async incrementClick(id) {
    await pool.query(
      'UPDATE urls SET click_count = click_count + 1, last_accessed_at = NOW() WHERE id = ?',
      [id]
    );
  },

  async softDelete(id) {
    const [result] = await pool.query('UPDATE urls SET is_active = FALSE WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },

  async aliasExists(alias) {
    const [rows] = await pool.query('SELECT id FROM urls WHERE short_code = ? LIMIT 1', [alias]);
    return rows.length > 0;
  }
};

module.exports = urlModel;
