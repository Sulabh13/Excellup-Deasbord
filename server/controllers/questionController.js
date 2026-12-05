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

const normalizeCodeSnippet = (raw) => {
  if (raw === null || raw === undefined) return null;
  const lines = String(raw).replace(/\r\n?/g, '\n').split('\n');
  while (lines.length > 0 && lines[0].trim() === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  if (lines.length === 0) return null;

  const nonEmpty = lines.filter((l) => l.trim() !== '');
  const minIndent = nonEmpty.reduce((min, l) => {
    const match = l.match(/^[ \t]*/);
    return Math.min(min, match ? match[0].length : 0);
  }, Infinity);

  const dedented = lines.map((l) =>
    l.trim() === '' ? '' : l.slice(Number.isFinite(minIndent) ? minIndent : 0).replace(/\s+$/, '')
  );
  return dedented.join('\n');
};

const extractFencedCode = (rawText) => {
  const str = String(rawText || '').replace(/\r\n?/g, '\n');
  const match = str.match(/```([a-zA-Z0-9_+-]*)[ \t]*\n([\s\S]*?)```/);
  if (!match) return { questionText: str.trim(), codeSnippet: null, codeLanguage: null };
  const codeLanguage = match[1] ? match[1].trim() : null;
  const codeSnippet = normalizeCodeSnippet(match[2]);
  const questionText = str.replace(match[0], '').replace(/\n{3,}/g, '\n\n').trim();
  return { questionText, codeSnippet, codeLanguage };
};

const looksLikeCodeLine = (rawLine) => {
  const trimmed = String(rawLine || '').trim();
  if (!trimmed) return false;
  if (/^[ \t]{2,}/.test(rawLine)) return true;
  if (/^(def |class |for |while |if |elif |else:|try:|except|finally:|with |import |from |return\b|print\s*\(|let |const |var |function |console\.|public |private |#include|SELECT\b|CREATE\b)/i.test(trimmed)) {
    return true;
  }
  return /[={};<>]|\w+\([^)]*\)/.test(trimmed) && !trimmed.endsWith('?');
};

const firstDefined = (...vals) =>
  vals.find((v) => v !== undefined && v !== null && String(v).trim() !== '');

const splitPromptAndUnfencedCode = (rawText) => {
  const normalized = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!normalized.includes('\n')) {
    return { questionText: normalized, codeSnippet: null };
  }

  const lines = normalized.split('\n');
  const blankIdx = lines.findIndex((l, idx) => idx > 0 && l.trim() === '');
  if (blankIdx > 0) {
    const afterBlank = lines.slice(blankIdx + 1);
    const nonEmptyAfter = afterBlank.filter((l) => l.trim() !== '');
    if (
      nonEmptyAfter.length > 0 &&
      (nonEmptyAfter.some((l) => looksLikeCodeLine(l)) || !nonEmptyAfter[nonEmptyAfter.length - 1].trim().endsWith('?'))
    ) {
      return {
        questionText: lines.slice(0, blankIdx).join(' ').replace(/\s+/g, ' ').trim(),
        codeSnippet: normalizeCodeSnippet(afterBlank.join('\n')),
      };
    }
  }

  const firstCodeIdx = lines.findIndex((l, idx) => idx > 0 && looksLikeCodeLine(l));
  if (firstCodeIdx > 0) {
    return {
      questionText: lines.slice(0, firstCodeIdx).join(' ').replace(/\s+/g, ' ').trim(),
      codeSnippet: normalizeCodeSnippet(lines.slice(firstCodeIdx).join('\n')),
    };
  }

  return { questionText: normalized, codeSnippet: null };
};

const QUESTION_HEADER_RE = /^(?:Q(?:uestion)?(?:\s*#?\d+)?\s*[:.)]|(?=\d+[.)]\s+\S)\d+[.)])\s*/i;

const parseQuestionRows = (rows, testId) => {
  const questions = [];
  const errors = [];

  rows.forEach((rawRow, index) => {
    const row = {};
    Object.entries(rawRow || {}).forEach(([k, v]) => {
      row[String(k).trim().toLowerCase()] = v;
    });

    const lineNum = index + 2;
    const rawQText = firstDefined(row.questiontext, row.question, row.q);
    const rawCode = firstDefined(row.codesnippet, row.code_snippet, row.code);
    const rawLang = firstDefined(row.codelanguage, row.code_language, row.language, row.lang);
    const o1 = firstDefined(row.option1, row.a, row['option a']);
    const o2 = firstDefined(row.option2, row.b, row['option b']);
    const o3 = firstDefined(row.option3, row.c, row['option c']);
    const o4 = firstDefined(row.option4, row.d, row['option d']);
    const corr = firstDefined(row.correctoption, row.correct, row.answer, row.ans);

    if ((rawQText === undefined && rawCode === undefined) || o1 === undefined || o2 === undefined || corr === undefined) {
      errors.push({ line: lineNum, reason: 'Missing questionText, option1/option2, or correctOption' });
      return;
    }

    const rawOpts = [o1, o2, o3, o4]
      .filter((x) => x !== undefined && x !== null && String(x).trim() !== '')
      .map((x) => String(x).trim());
    const correctIdx = parseCorrectIndex(corr, rawOpts.length);
    if (rawOpts.length < 2 || correctIdx < 0) {
      errors.push({ line: lineNum, reason: 'Invalid options or correctOption (use 1-4 or A-D)' });
      return;
    }

    let questionText = String(rawQText || '').trim();
    let codeSnippet = normalizeCodeSnippet(rawCode);
    let codeLanguage = rawLang ? String(rawLang).trim() : null;

    if (!codeSnippet && questionText.includes('```')) {
      const extracted = extractFencedCode(questionText);
      questionText = extracted.questionText;
      codeSnippet = extracted.codeSnippet;
      codeLanguage = codeLanguage || extracted.codeLanguage;
    }
    if (!questionText && codeSnippet) {
      questionText = 'Evaluate the following code:';
    }

    const opts = rawOpts.map((text, idx) => ({ text, isCorrect: idx === correctIdx }));
    questions.push({
      test: testId,
      questionText,
      codeSnippet,
      codeLanguage,
      options: opts,
      marks: parseInt(row.marks, 10) || 1,
      explanation: row.explanation ? String(row.explanation).trim() : null,
      order: index + 1,
    });
  });

  return { questions, errors };
};

const splitQuestionBlocks = (text) => {
  const rawLines = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let current = [];
  let hasAns = false;
  let inFence = false;

  for (let i = 0; i < rawLines.length; i += 1) {
    const rawLine = rawLines[i];
    const trimmed = rawLine.trim();

    if (inFence) {
      current.push(rawLine);
      if (/^```/.test(trimmed)) inFence = false;
      continue;
    }
    if (/^```/.test(trimmed)) {
      inFence = true;
      current.push(rawLine);
      continue;
    }

    if (trimmed === '') {
      if (current.length === 0) continue;

      let j = i + 1;
      while (j < rawLines.length && rawLines[j].trim() === '') j += 1;
      const nextTrimmed = j < rawLines.length ? rawLines[j].trim() : '';

      const nextIsNewQ = QUESTION_HEADER_RE.test(nextTrimmed);
      const nextIsMeta = /^(MARKS?|EXP|EXPLANATION|LANG|LANGUAGE|CODE_LANG)\s*[:=]\s*/i.test(nextTrimmed);

      if (!nextTrimmed || nextIsNewQ || (hasAns && !nextIsMeta)) {
        blocks.push(current);
        current = [];
        hasAns = false;
      } else {
        current.push('');
      }
      continue;
    }

    if (current.length > 0 && hasAns && QUESTION_HEADER_RE.test(trimmed)) {
      blocks.push(current);
      current = [];
      hasAns = false;
    }

    current.push(rawLine);
    if (/^(ANS|ANSWER|CORRECT)\s*[:=]\s*/i.test(trimmed)) {
      hasAns = true;
    }
  }

  if (current.length > 0) {
    blocks.push(current);
  }
  return blocks;
};

/**
 * Parse structured plain-text format (.txt):
 * Q: Question text...
 *
 * optional multi-line / indented code snippet (or CODE: / ```python ... ```)
 * A) Option 1
 * B) Option 2
 * C) Option 3
 * D) Option 4
 * ANS: B
 * MARKS: 2
 * EXP: Optional explanation
 */
const parseQuestionText = (text, testId) => {
  const blocks = splitQuestionBlocks(text);

  const questions = [];
  const errors = [];

  blocks.forEach((rawLines, idx) => {
    const promptLines = [];
    const codeLines = [];
    let codeLanguage = null;
    let explicitCodeMode = false;
    let inFence = false;
    let afterBlankBeforeOptions = false;
    let seenOptions = false;

    const optsMap = {};
    let ans = '';
    let marks = 1;
    let explanation = null;

    rawLines.forEach((rawLine) => {
      const trimmed = rawLine.trim();

      if (inFence) {
        if (/^```/.test(trimmed)) {
          inFence = false;
        } else {
          codeLines.push(rawLine);
        }
        return;
      }

      if (!seenOptions && /^```/.test(trimmed)) {
        inFence = true;
        const fenceLang = trimmed.slice(3).trim();
        if (fenceLang && !codeLanguage) codeLanguage = fenceLang;
        return;
      }

      if (trimmed === '') {
        if (!seenOptions) {
          if (explicitCodeMode || codeLines.length > 0) {
            codeLines.push('');
          } else if (promptLines.length > 0) {
            afterBlankBeforeOptions = true;
          }
        }
        return;
      }

      const upperOptMatch =
        trimmed.match(/^([A-D])\s*[).]\s*(.*)$/) ||
        trimmed.match(/^([A-D])\s*:\s+(.*)$/) ||
        trimmed.match(/^\(([A-D])\)\s*(.*)$/i);
      const lowerOptMatch = !/^\s/.test(rawLine) ? trimmed.match(/^([a-d])\s*\)\s*(.*)$/i) : null;
      const optMatch = upperOptMatch || lowerOptMatch;

      if (QUESTION_HEADER_RE.test(trimmed) && !seenOptions && !explicitCodeMode && codeLines.length === 0 && promptLines.length === 0) {
        const body = trimmed.replace(QUESTION_HEADER_RE, '').trim();
        if (body) promptLines.push(body);
      } else if (/^CODE(?:\s*\(([^)]+)\)|\s+([a-zA-Z0-9_+-]+))?\s*[:=]\s*(.*)$/i.test(trimmed) && !seenOptions) {
        const match = trimmed.match(/^CODE(?:\s*\(([^)]+)\)|\s+([a-zA-Z0-9_+-]+))?\s*[:=]\s*(.*)$/i);
        explicitCodeMode = true;
        const lang = (match?.[1] || match?.[2] || '').trim();
        if (lang) codeLanguage = lang;
        if (match?.[3]) codeLines.push(match[3]);
      } else if (/^(CODE_LANG|LANG|LANGUAGE)\s*[:=]\s*/i.test(trimmed)) {
        codeLanguage = trimmed.replace(/^(CODE_LANG|LANG|LANGUAGE)\s*[:=]\s*/i, '').trim() || null;
      } else if (optMatch) {
        seenOptions = true;
        explicitCodeMode = false;
        const key = optMatch[1].toUpperCase();
        optsMap[key] = (optMatch[2] || '').trim();
      } else if (/^(ANS|ANSWER|CORRECT)\s*[:=]\s*/i.test(trimmed)) {
        seenOptions = true;
        explicitCodeMode = false;
        ans = trimmed.replace(/^(ANS|ANSWER|CORRECT)\s*[:=]\s*/i, '').trim();
      } else if (/^MARKS?\s*[:=]\s*/i.test(trimmed)) {
        marks = parseInt(trimmed.replace(/^MARKS?\s*[:=]\s*/i, '').trim(), 10) || 1;
      } else if (/^(EXP|EXPLANATION)\s*[:=]\s*/i.test(trimmed)) {
        explanation = trimmed.replace(/^(EXP|EXPLANATION)\s*[:=]\s*/i, '').trim();
      } else if (!seenOptions) {
        if (
          explicitCodeMode ||
          afterBlankBeforeOptions ||
          codeLines.length > 0 ||
          (promptLines.length > 0 && looksLikeCodeLine(rawLine))
        ) {
          codeLines.push(rawLine);
        } else {
          promptLines.push(trimmed);
        }
      }
    });

    let questionText = promptLines.join(' ').trim();
    let codeSnippet = normalizeCodeSnippet(codeLines.join('\n'));

    if (!codeSnippet && questionText.includes('```')) {
      const extracted = extractFencedCode(questionText);
      questionText = extracted.questionText;
      codeSnippet = extracted.codeSnippet;
      codeLanguage = codeLanguage || extracted.codeLanguage;
    }
    if (!questionText && codeSnippet) {
      questionText = 'Evaluate the following code:';
    }

    const optKeys = ['A', 'B', 'C', 'D'].filter((k) => optsMap[k]);
    const correctIdx = parseCorrectIndex(ans, optKeys.length);

    if (!questionText || optKeys.length < 2 || correctIdx < 0) {
      errors.push({ line: idx + 1, reason: `Block #${idx + 1} missing question, >=2 options, or valid ANS` });
      return;
    }

    questions.push({
      test: testId,
      questionText,
      codeSnippet,
      codeLanguage,
      options: optKeys.map((k, i) => ({ text: optsMap[k], isCorrect: i === correctIdx })),
      marks,
      explanation,
      order: idx + 1,
    });
  });

  return { questions, errors };
};

const prepareQuestionContent = ({ questionText, codeSnippet, codeLanguage }) => {
  let text = questionText !== undefined && questionText !== null ? String(questionText).replace(/^\uFEFF/, '').trim() : undefined;
  let snippet = codeSnippet !== undefined ? normalizeCodeSnippet(codeSnippet) : undefined;
  let lang = codeLanguage !== undefined ? (String(codeLanguage || '').trim() || null) : undefined;

  if (!snippet && typeof text === 'string' && text.includes('```')) {
    const extracted = extractFencedCode(text);
    text = extracted.questionText || (extracted.codeSnippet ? 'Evaluate the following code:' : text);
    snippet = extracted.codeSnippet;
    if (!lang && extracted.codeLanguage) lang = extracted.codeLanguage;
  } else if (!snippet && typeof text === 'string' && text.includes('\n')) {
    const split = splitPromptAndUnfencedCode(text);
    if (split.codeSnippet) {
      text = split.questionText || 'Evaluate the following code:';
      snippet = split.codeSnippet;
    }
  }

  return { questionText: text, codeSnippet: snippet, codeLanguage: lang };
};

// @desc    Add a question to a test
// @route   POST /api/questions/test/:testId
// @access  Private (admin, teacher)
exports.addQuestion = async (req, res, next) => {
  try {
    const test = req.params.testId || req.body.testId || req.body.test;
    const { questionText, codeSnippet, codeLanguage, questionImage, options, explanation, marks, negativeMarks, order } = req.body;

    if (!test || (!questionText && !codeSnippet) || !Array.isArray(options) || options.length < 2) {
      return errorResponse(res, 'test, questionText, and at least 2 options are required', 400);
    }

    const testDoc = await MCQTest.findById(test);
    if (!testDoc) return errorResponse(res, 'Test not found', 404);

    if (req.user.role === 'teacher' && testDoc.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to add questions to this test', 403);
    }

    const prepared = prepareQuestionContent({ questionText: questionText || 'Evaluate the following code:', codeSnippet, codeLanguage });

    const question = await Question.create({
      test,
      questionText: prepared.questionText,
      codeSnippet: prepared.codeSnippet ?? null,
      codeLanguage: prepared.codeLanguage ?? null,
      questionImage: questionImage || null,
      options,
      explanation: explanation || null,
      marks: marks ?? 1,
      negativeMarks: negativeMarks ?? 0,
      order: order ?? 0,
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

    const questionsWithTest = questions.map((q, idx) => {
      const prepared = prepareQuestionContent(q);
      return {
        ...q,
        questionText: prepared.questionText ?? q.questionText,
        codeSnippet: prepared.codeSnippet ?? null,
        codeLanguage: prepared.codeLanguage ?? null,
        test: testId,
        order: q.order !== undefined ? q.order : idx,
      };
    });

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

    const { questionText, codeSnippet, codeLanguage, questionImage, options, explanation, marks, negativeMarks, order } = req.body;
    const prepared = prepareQuestionContent({ questionText, codeSnippet, codeLanguage });
    const updates = {};
    if (prepared.questionText !== undefined) updates.questionText = prepared.questionText;
    if (prepared.codeSnippet !== undefined) updates.codeSnippet = prepared.codeSnippet;
    if (prepared.codeLanguage !== undefined) updates.codeLanguage = prepared.codeLanguage;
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
        const csvStr = req.file.buffer.toString('utf8').replace(/^\uFEFF/, '');
        const parsed = Papa.parse(csvStr.trim(), {
          header: true,
          skipEmptyLines: true,
          transformHeader: (h) => h.replace(/^\uFEFF/, '').trim(),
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
    const withCodeCount = result.questions.filter((q) => Boolean(q.codeSnippet)).length;

    return successResponse(
      res,
      { imported: result.questions.length, withCodeCount, errors: result.errors },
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
  normalizeCodeSnippet,
  prepareQuestionContent,
};
