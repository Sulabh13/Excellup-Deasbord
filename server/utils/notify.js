const Notification = require('../models/Notification');

/**
 * Create in-app notifications for one or more users without failing the main request.
 */
const notifyUsers = async (userIds, { title, message, type = 'info', link = '' }) => {
  try {
    if (!Array.isArray(userIds) || userIds.length === 0) return;
    const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => id.toString()))];
    if (uniqueIds.length === 0) return;

    const docs = uniqueIds.map((userId) => ({
      user: userId,
      title,
      message,
      type,
      link,
    }));

    await Notification.insertMany(docs);
  } catch (_) {
    // Non-blocking notification delivery
  }
};

module.exports = { notifyUsers };
