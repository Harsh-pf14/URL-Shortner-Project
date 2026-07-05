const analyticsService = require('../services/analyticsService');

const analyticsController = {
  // Admin-only: per-URL click history + trend (used by "View details")
  async getUrlAnalytics(req, res, next) {
    try {
      const { id } = req.params;
      const data = await analyticsService.getUrlAnalytics(parseInt(id, 10));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // Admin-only: system-wide stat cards + cache performance
  async getOverview(req, res, next) {
    try {
      const data = await analyticsService.getGlobalOverview();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // Admin-only: site-wide daily click trend for the Analytics page chart
  async getTrend(req, res, next) {
    try {
      const days = parseInt(req.query.days, 10) || 14;
      const data = await analyticsService.getGlobalTrend(days);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = analyticsController;
