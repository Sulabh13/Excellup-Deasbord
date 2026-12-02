const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { getAuditLogs } = require('../controllers/auditLogController');

router.use(protect, authorize('admin'));
router.get('/', getAuditLogs);

module.exports = router;
