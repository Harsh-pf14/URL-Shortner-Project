const { pool } = require('../config/db');

const analyticsModel = {
  async recordClick({ urlId, ipAddress, userAgent, referrer }) {
    await pool.query(
      `INSERT INTO click_history (url_id, ip_address, user_agent, referrer)
       VALUES (?, ?, ?, ?)`,
      [urlId, ipAddress || null, userAgent || null, referrer || null]
    );
  },

  async getClickHistory(urlId, limit = 100) {
    const [rows] = await pool.query(
      'SELECT * FROM click_history WHERE url_id = ? ORDER BY clicked_at DESC LIMIT ?',
      [urlId, limit]
    );
    return rows;
  },

  async getDailyTrend(urlId, days = 14) {
    const [rows] = await pool.query(
      `SELECT DATE(clicked_at) AS day, COUNT(*) AS clicks
       FROM click_history
       WHERE url_id = ? AND clicked_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(clicked_at)
       ORDER BY day ASC`,
      [urlId, days]
    );
    return rows;
  },

  /**
   * Site-wide click trend across every URL — powers the admin
   * Analytics page "Clicks Over Time" chart.
   */
  async getGlobalDailyTrend(days = 14) {
    const [rows] = await pool.query(
      `SELECT DATE(clicked_at) AS day, COUNT(*) AS clicks
       FROM click_history
       WHERE clicked_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(clicked_at)
       ORDER BY day ASC`,
      [days]
    );
    return rows;
  },

  /**
   * System-wide URL counts for the admin dashboard stat cards.
   */
  async getGlobalOverview() {
    const [rows] = await pool.query(
      `SELECT
         COUNT(*) AS total_urls,
         SUM(CASE WHEN is_active = TRUE AND (expires_at IS NULL OR expires_at >= NOW()) THEN 1 ELSE 0 END) AS active_urls,
         SUM(CASE WHEN is_active = TRUE AND expires_at IS NOT NULL AND expires_at < NOW() THEN 1 ELSE 0 END) AS expired_urls,
         SUM(CASE WHEN is_active = FALSE THEN 1 ELSE 0 END) AS deleted_urls,
         COALESCE(SUM(click_count), 0) AS total_clicks
       FROM urls`
    );
    return rows[0];
  },

  async logAuthEvent({ adminId, email, eventType, ipAddress, userAgent }) {
    await pool.query(
      `INSERT INTO auth_audit_log (admin_id, email, event_type, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?)`,
      [adminId || null, email, eventType, ipAddress || null, userAgent || null]
    );
  }
};

module.exports = analyticsModel;
