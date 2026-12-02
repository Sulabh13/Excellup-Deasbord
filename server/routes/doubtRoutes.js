const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getAvailableTeachers,
  getDoubts,
  createDoubt,
  replyDoubt,
  resolveDoubt,
} = require('../controllers/doubtController');

router.use(protect);
router.get('/teachers', getAvailableTeachers);
router.get('/', getDoubts);
router.post('/', authorize('student'), createDoubt);
router.put('/:id/reply', authorize('teacher', 'admin'), replyDoubt);
router.patch('/:id/resolve', resolveDoubt);

module.exports = router;
