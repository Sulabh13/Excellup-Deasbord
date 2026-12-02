const Papa = require('papaparse');
const ExcelJS = require('exceljs');
const Question = require('../models/Question');
const MCQTest = require('../models/MCQTest');
const Enrollment = require('../models/Enrollment');
const { successResponse, errorResponse } = require('../utils/apiResponse');

const sanitizeForStudent = (question) => {
  const q = question.toObject ? question.toObject() : { ...question };
  if (q.options) {
    q.options = q.options.map((opt) => ({ text: opt.text }));
  }
  delete q.explanation;
  return q;
};

const syncTestTotals = async (testDoc) => {
  const allQuestions = await Question.find({ test: testDoc._id });
  testDoc.totalQuestions = allQuestions.length;
  testDoc.totalMarks = allQuestions.reduce((sum, q) => sum + (q.marks || 1), 0);
  await testDoc.save();
};

const parseCorrectIndex = (val, optsLength) => {
  const raw = String(val || '').trim().toUpperCase();
  if (['A', 'B', 'C', 'D'].includes(raw)) {
    const idx = raw.charCodeAt(0) - 65;
    return idx < optsLength ? idx : -1;
  }
  const num = parseInt(raw, 10) - 1;
  if (!Number.isNaN(num) && num >= 0 && num < optsLength) return num;
  return -1;
};

const parseQuestionRows = (rows, testId) => {
  const questions = [];
  const errors = [];

  rows.forEach((rawRow, index) => {
    const row = {};
    Object.entries(rawRow || {}).forEach(([k, v]) => {
      row[String(k).trim().toLowerCase()] = v;
    });

    const lineNum = index + 2;
    const qText = row.questiontext || row.question || row.q;
    const o1 = row.option1 || row.a || row['option a'];
    const o2 = row.option2 || row.b || row['option b'];
    const o3 = row.option3 || row.c || row['option c'];
    const o4 = row.option4 || row.d || row['option d'];
    const corr = row.correctoption || row.correct || row.answer || row.ans;

    if (!qText || !o1 || !o2 || !corr) {
      errors.push({ line: lineNum, reason: 'Missing questionText, option1/option2, or correctOption' });
      return;
    }

    const rawOpts = [o1, o2, o3, o4].map((x) => String(x || '').trim()).filter(Boolean);
    const correctIdx = parseCorrectIndex(corr, rawOpts.length);
    if (rawOpts.length < 2 || correctIdx < 0) {
      errors.push({ line: lineNum, reason: 'Invalid options or correctOption (use 1-4 or A-D)' });
      return;
    }

    const opts = rawOpts.map((text, idx) => ({ text, isCorrect: idx === correctIdx }));
    questions.push({
      test: testId,
      questionText: String(qText).trim(),
      options: opts,
      marks: parseInt(row.marks, 10) || 1,
      explanation: row.explanation ? String(row.explanation).trim() : null,
      order: index + 1,
    });
  });

  return { questions, errors };
};

/**
 * Parse structured plain-text format (.txt):
 * Q: Question text...
 * A) Option 1
 * B) Option 2
 * C) Option 3
 * D) Option 4
 * ANS: B
 * MARKS: 2
 * EXP: Optional explanation
 */
const parseQuestionText = (text, testId) => {
  const blocks = String(text || '')
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  const questions = [];
  const errors = [];

  blocks.forEach((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    let questionText = '';
    const optsMap = {};
    let ans = '';
    let marks = 1;
    let explanation = null;

    lines.forEach((line) => {
      if (/^(Q\d*|Question)\s*[:.)]\s*/i.test(line)) {
        questionText = line.replace(/^(Q\d*|Question)\s*[:.)]\s*/i, '').trim();
      } else if (/^[A-D]\s*[).:]\s*/i.test(line)) {
        const key = line[0].toUpperCase();
        optsMap[key] = line.replace(/^[A-D]\s*[).:]\s*/i, '').trim();
      } else if (/^(ANS|ANSWER|CORRECT)\s*[:=]\s*/i.test(line)) {
        ans = line.replace(/^(ANS|ANSWER|CORRECT)\s*[:=]\s*/i, '').trim();
      } else if (/^MARKS?\s*[:=]\s*/i.test(line)) {
        marks = parseInt(line.replace(/^MARKS?\s*[:=]\s*/i, '').trim(), 10) || 1;
      } else if (/^(EXP|EXPLANATION)\s*[:=]\s*/i.test(line)) {
        explanation = line.replace(/^(EXP|EXPLANATION)\s*[:=]\s*/i, '').trim();
      } else if (!questionText) {
        questionText = line;
      }
    });

    const optKeys = ['A', 'B', 'C', 'D'].filter((k) => optsMap[k]);
    const correctIdx = parseCorrectIndex(ans, optKeys.length);

    if (!questionText || optKeys.length < 2 || correctIdx < 0) {
      errors.push({ line: idx + 1, reason: `Block #${idx + 1} missing question, >=2 options, or valid ANS` });
      return;
    }

    questions.push({
      test: testId,
      questionText,
      options: optKeys.map((k, i) => ({ text: optsMap[k], isCorrect: i === correctIdx })),
      marks,
      explanation,
      order: idx + 1,
    });
  });

  return { questions, errors };
};

// @desc    Add a question to a test
// @route   POST /api/questions/test/:testId
// @access  Private (admin, teacher)
exports.addQuestion = async (req, res, next) => {
  try {
    const test = req.params.testId || req.body.testId || req.body.test;
    const { questionText, questionImage, options, explanation, marks, negativeMarks, order } = req.body;

    if (!test || !questionText || !Array.isArray(options) || options.length < 2) {
      return errorResponse(res, 'test, questionText, and at least 2 options are required', 400);
    }

    const testDoc = await MCQTest.findById(test);
    if (!testDoc) return errorResponse(res, 'Test not found', 404);

    if (req.user.role === 'teacher' && testDoc.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to add questions to this test', 403);
    }

    const question = await Question.create({
      test, questionText, questionImage: questionImage || null, options,
      explanation: explanation || null, marks: marks ?? 1,
      negativeMarks: negativeMarks ?? 0, order: order ?? 0,
    });

    await syncTestTotals(testDoc);

    return successResponse(res, question, 'Question added successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Add multiple questions in bulk
// @route   POST /api/questions/test/:testId/bulk
// @access  Private (admin, teacher)
exports.addBulkQuestions = async (req, res, next) => {
  try {
    const testId = req.params.testId || req.body.testId;
    const { questions } = req.body;
    if (!testId || !Array.isArray(questions) || questions.length === 0) {
      return errorResponse(res, 'testId and non-empty questions array are required', 400);
    }

    const testDoc = await MCQTest.findById(testId);
    if (!testDoc) return errorResponse(res, 'Test not found', 404);

    if (req.user.role === 'teacher' && testDoc.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized', 403);
    }

    const questionsWithTest = questions.map((q, idx) => ({
      ...q,
      test: testId,
      order: q.order !== undefined ? q.order : idx,
    }));

    const created = await Question.insertMany(questionsWithTest);
    await syncTestTotals(testDoc);

    return successResponse(res, { count: created.length }, `${created.length} questions added`, 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get questions for a test
// @route   GET /api/questions/test/:testId
// @access  Private
exports.getQuestions = async (req, res, next) => {
  try {
    const { testId } = req.params;
    const testDoc = await MCQTest.findById(testId);
    if (!testDoc) return errorResponse(res, 'Test not found', 404);

    if (req.user.role === 'teacher' && testDoc.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to view questions of this test', 403);
    }

    if (req.user.role === 'student') {
      const testBatchIds = [testDoc.batch, ...(testDoc.batches || [])].filter(Boolean);
      const enrolled = await Enrollment.findOne({
        student: req.user._id,
        batch: { $in: testBatchIds },
        status: 'active',
      });
      if (!enrolled) {
        return errorResponse(res, 'You are not enrolled in this test batch', 403);
      }
      if (!['active', 'completed'].includes(testDoc.status)) {
        return errorResponse(res, 'Test questions are not available yet', 403);
      }
    }

    let questions = await Question.find({ test: testId }).sort({ order: 1, createdAt: 1 });

    if (req.user.role === 'student') {
      questions = questions.map(sanitizeForStudent);
    }

    return successResponse(res, questions);
  } catch (err) {
    next(err);
  }
};

// @desc    Update a question
// @route   PUT /api/questions/:id
// @access  Private (admin, teacher)
exports.updateQuestion = async (req, res, next) => {
  try {
    const existing = await Question.findById(req.params.id);
    if (!existing) return errorResponse(res, 'Question not found', 404);

    const testDoc = await MCQTest.findById(existing.test);
    if (testDoc && req.user.role === 'teacher' && testDoc.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to update this question', 403);
    }

    const { questionText, questionImage, options, explanation, marks, negativeMarks, order } = req.body;
    const updates = {};
    if (questionText !== undefined) updates.questionText = questionText;
    if (questionImage !== undefined) updates.questionImage = questionImage;
    if (options !== undefined) updates.options = options;
    if (explanation !== undefined) updates.explanation = explanation;
    if (marks !== undefined) updates.marks = marks;
    if (negativeMarks !== undefined) updates.negativeMarks = negativeMarks;
    if (order !== undefined) updates.order = order;

    const question = await Question.findByIdAndUpdate(req.params.id, updates, {
      new: true, runValidators: true,
    });

    if (testDoc) {
      await syncTestTotals(testDoc);
    }

    return successResponse(res, question, 'Question updated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Delete a question
// @route   DELETE /api/questions/:id
// @access  Private (admin, teacher)
exports.deleteQuestion = async (req, res, next) => {
  try {
    const existing = await Question.findById(req.params.id);
    if (!existing) return errorResponse(res, 'Question not found', 404);

    const testDoc = await MCQTest.findById(existing.test);
    if (testDoc && req.user.role === 'teacher' && testDoc.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to delete this question', 403);
    }

    await Question.findByIdAndDelete(req.params.id);

    if (testDoc) {
      await syncTestTotals(testDoc);
    }

    return successResponse(res, null, 'Question deleted successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Import questions from CSV text
// @route   POST /api/questions/import-csv
// @access  Private (admin, teacher)
exports.importQuestionsCSV = async (req, res, next) => {
  try {
    const { testId, csvData } = req.body;
    if (!testId || !csvData) {
      return errorResponse(res, 'testId and csvData are required', 400);
    }

    const testDoc = await MCQTest.findById(testId);
    if (!testDoc) return errorResponse(res, 'Test not found', 404);

    if (req.user.role === 'teacher' && testDoc.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to import questions to this test', 403);
    }

    const parsed = Papa.parse(String(csvData).trim(), {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });

    if (!parsed.data || parsed.data.length === 0) {
      return errorResponse(res, 'CSV must have a header row and at least one data row', 400);
    }

    const { questions, errors } = parseQuestionRows(parsed.data, testId);

    if (questions.length > 0) {
      await Question.insertMany(questions);
      await syncTestTotals(testDoc);
    }

    return successResponse(
      res,
      { imported: questions.length, errors },
      `${questions.length} questions imported${errors.length > 0 ? ` with ${errors.length} errors` : ''}`
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Import questions from uploaded CSV, Excel (.xlsx), or structured TXT file
// @route   POST /api/questions/test/:testId/import-file
// @access  Private (admin, teacher)
exports.importQuestionsFile = async (req, res, next) => {
  try {
    const { testId } = req.params;
    const testDoc = await MCQTest.findById(testId);
    if (!testDoc) return errorResponse(res, 'Test not found', 404);

    if (req.user.role === 'teacher' && testDoc.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to import questions to this test', 403);
    }

    let result = { questions: [], errors: [] };

    if (req.body.rawText) {
      result = parseQuestionText(req.body.rawText, testId);
    } else if (req.file) {
      const name = (req.file.originalname || '').toLowerCase();
      if (name.endsWith('.csv')) {
        const csvStr = req.file.buffer.toString('utf8');
        const parsed = Papa.parse(csvStr.trim(), {
          header: true,
          skipEmptyLines: true,
          transformHeader: (h) => h.trim(),
        });
        result = parseQuestionRows(parsed.data || [], testId);
      } else if (name.endsWith('.xlsx')) {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(req.file.buffer);
        const sheet = workbook.worksheets[0];
        if (!sheet) return errorResponse(res, 'Excel workbook has no sheets', 400);
        const headers = [];
        const rows = [];
        sheet.eachRow((row, rowNumber) => {
          const vals = row.values.slice(1).map((v) => (v && typeof v === 'object' && v.text ? v.text : v));
          if (rowNumber === 1) {
            vals.forEach((h, i) => { headers[i] = String(h || '').trim(); });
          } else {
            const obj = {};
            headers.forEach((h, i) => { if (h) obj[h] = vals[i] ?? ''; });
            if (Object.values(obj).some((v) => String(v).trim() !== '')) rows.push(obj);
          }
        });
        result = parseQuestionRows(rows, testId);
      } else if (name.endsWith('.txt')) {
        result = parseQuestionText(req.file.buffer.toString('utf8'), testId);
      } else {
        return errorResponse(res, 'Unsupported file format. Please upload .csv, .xlsx, or .txt', 400);
      }
    } else {
      return errorResponse(res, 'Please upload a .csv, .xlsx, or .txt file, or paste formatted text', 400);
    }

    if (result.questions.length === 0) {
      return errorResponse(
        res,
        result.errors[0]?.reason || 'No valid questions detected in the file. Check the template format.',
        400
      );
    }

    await Question.insertMany(result.questions);
    await syncTestTotals(testDoc);

    return successResponse(
      res,
      { imported: result.questions.length, errors: result.errors },
      `${result.questions.length} questions imported successfully`
    );
  } catch (err) {
    next(err);
  }
};

exports._internals = {
  parseQuestionRows,
  parseQuestionText,
  parseCorrectIndex,
};
