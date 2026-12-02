const ActivityLog = require('../models/ActivityLog');
const { escapeRegex } = require('../utils/security');
const { successResponse } = require('../utils/apiResponse');

// @desc    Get audit logs (admin only)
// @route   GET /api/audit-logs
// @access  Private (admin)
exports.getAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;
    const { action, search } = req.query;

    const filter = {};
    if (action) filter.action = action;
    if (search && String(search).trim()) {
      const safe = escapeRegex(String(search).trim());
      filter.$or = [
        { action: { $regex: safe, $options: 'i' } },
        { details: { $regex: safe, $options: 'i' } },
      ];
    }

    const [total, logs] = await Promise.all([
      ActivityLog.countDocuments(filter),
      ActivityLog.find(filter)
        .populate('user', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    return successResponse(res, {
      logs,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
};
