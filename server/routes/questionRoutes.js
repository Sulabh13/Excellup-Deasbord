const express = require('express');
const multer = require('multer');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  addQuestion, addBulkQuestions, getQuestions,
  updateQuestion, deleteQuestion, importQuestionsCSV, importQuestionsFile,
} = require('../controllers/questionController');

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.use(protect);
router.route('/test/:testId').get(getQuestions).post(authorize('admin', 'teacher'), addQuestion);
router.post('/test/:testId/bulk', authorize('admin', 'teacher'), addBulkQuestions);
router.post('/test/:testId/import-file', authorize('admin', 'teacher'), memoryUpload.single('file'), importQuestionsFile);
router.post('/import-csv', authorize('admin', 'teacher'), importQuestionsCSV);
router.route('/:id').put(authorize('admin', 'teacher'), updateQuestion).delete(authorize('admin', 'teacher'), deleteQuestion);

module.exports = router;
