const Enrollment = require('../models/Enrollment');
const MCQTest = require('../models/MCQTest');
const Question = require('../models/Question');
const TestAttempt = require('../models/TestAttempt');
const { isStudentEnrolledInBatch, getStudentBatchIds } = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');

const sanitizeAttemptForStudent = (attemptDoc, isResultPublished = false) => {
  const obj = typeof attemptDoc?.toObject === 'function' ? attemptDoc.toObject() : { ...attemptDoc };
  if (isResultPublished) return obj;
  return {
    ...obj,
    totalMarks: null,
    obtainedMarks: null,
    percentage: null,
    isPassed: null,
    answers: Array.isArray(obj.answers)
      ? obj.answers.map((a) => ({
          question: a.question,
          selectedOption: a.selectedOption,
        }))
      : [],
  };
};

const computeAttemptDeadlineMs = (attempt, test) => {
  const durationDeadline = new Date(attempt.startTime).getTime() + (test.duration || 30) * 60000;
  if (test.endTime) {
    return Math.min(durationDeadline, new Date(test.endTime).getTime());
  }
  return durationDeadline;
};

const mergeIncomingAnswers = (attempt, incomingAnswers, validQuestionIdSet) => {
  if (!Array.isArray(incomingAnswers)) return;
  incomingAnswers.forEach(({ question, selectedOption }) => {
    if (!question) return;
    const qIdStr = String(question);
    if (validQuestionIdSet && !validQuestionIdSet.has(qIdStr)) return;

    const normalizedOption =
      selectedOption === null || selectedOption === undefined
        ? null
        : Number.isInteger(Number(selectedOption))
          ? Number(selectedOption)
          : null;

    const idx = attempt.answers.findIndex((a) => a.question?.toString() === qIdStr);
    if (idx > -1) {
      attempt.answers[idx].selectedOption = normalizedOption;
    } else {
      attempt.answers.push({ question: qIdStr, selectedOption: normalizedOption });
    }
  });
};

// Internal submission logic
const submitAttemptInternal = async (attempt, test, res, status = 'submitted') => {
  const questions = await Question.find({ test: test._id });
  const questionMap = {};
  questions.forEach((q) => {
    questionMap[q._id.toString()] = q;
  });

  let obtained = 0;
  attempt.answers = attempt.answers.map((ans) => {
    const q = questionMap[ans.question?.toString()];
    if (!q) return ans;
    const correctOption = q.options.findIndex((o) => o.isCorrect);
    const hasSelection =
      ans.selectedOption !== undefined &&
      ans.selectedOption !== null &&
      ans.selectedOption >= 0 &&
      ans.selectedOption < q.options.length;
    const isCorrect = hasSelection && ans.selectedOption === correctOption;

    let marks = 0;
    if (isCorrect) {
      marks = q.marks || 1;
    } else if (hasSelection && test.negativeMarking) {
      marks = -(test.negativeMarkValue || q.negativeMarks || 0);
    }
    obtained += marks;
    const base = typeof ans.toObject === 'function' ? ans.toObject() : { ...ans };
    return { ...base, isCorrect, marksAwarded: marks };
  });

  const totalMarks = questions.reduce((s, q) => s + (q.marks || 1), 0);
  obtained = Math.max(0, Math.round(obtained * 100) / 100);
  const percentage = totalMarks > 0 ? (obtained / totalMarks) * 100 : 0;

  attempt.submitTime = new Date();
  attempt.status = status;
  attempt.totalMarks = totalMarks;
  attempt.obtainedMarks = obtained;
  attempt.percentage = Math.round(percentage * 100) / 100;
  attempt.isPassed = percentage >= (test.passingPercentage || 40);

  await attempt.save();
  const safeAttempt = sanitizeAttemptForStudent(attempt, Boolean(test.isResultPublished));
  return res.status(200).json({
    success: true,
    message: test.isResultPublished
      ? 'Test submitted'
      : 'Test submitted successfully. Results will be visible once published by your teacher.',
    data: { attempt: safeAttempt, resultPublished: Boolean(test.isResultPublished) },
  });
};

// @desc  Start a test attempt
// @route POST /api/test-attempts/start/:testId
// @access Student
exports.startAttempt = async (req, res) => {
  try {
    const test = await MCQTest.findById(req.params.testId);
    if (!test) return errorResponse(res, 'Test not found', 404);

    // Verify batch enrollment (supports single batch, multiple batches, Enrollment OR StudentProfile.batch)
    const testBatchIds = [test.batch, ...(test.batches || [])].filter(Boolean).map((b) => b.toString());
    let enrolled = false;
    if (testBatchIds.length <= 1) {
      enrolled = await isStudentEnrolledInBatch(req.user._id, test.batch);
    } else {
      const studentBatches = await getStudentBatchIds(req.user._id);
      const studentBatchSet = new Set(studentBatches.map((id) => id.toString()));
      enrolled = testBatchIds.some((id) => studentBatchSet.has(id));
    }
    if (!enrolled) {
      return errorResponse(res, 'You are not enrolled in this test batch', 403);
    }

    if (test.status === 'draft') return errorResponse(res, 'Test is not published', 400);
    if (test.status === 'completed') return errorResponse(res, 'Test has already closed', 400);

    const now = new Date();
    if (test.startTime && now < new Date(test.startTime)) {
      return errorResponse(res, 'Test has not started yet', 400);
    }
    if (test.endTime && now > new Date(test.endTime)) {
      return errorResponse(res, 'Test has ended', 400);
    }

    // Check for existing in-progress attempt
    const existing = await TestAttempt.findOne({
      test: test._id,
      student: req.user._id,
      status: 'in-progress',
    });
    if (existing) {
      const deadlineMs = computeAttemptDeadlineMs(existing, test);
      if (Date.now() > deadlineMs) {
        return submitAttemptInternal(existing, test, res, 'auto-submitted');
      }
      const questions = await Question.find({ test: test._id })
        .select('-options.isCorrect -explanation')
        .sort('order');
      return successResponse(res, { attempt: existing, questions, test }, 'Resuming attempt');
    }

    // Check multiple attempts
    if (!test.allowMultipleAttempts) {
      const submitted = await TestAttempt.findOne({
        test: test._id,
        student: req.user._id,
        status: { $in: ['submitted', 'auto-submitted'] },
      });
      if (submitted) return errorResponse(res, 'You have already attempted this test', 400);
    }

    const attemptCount = await TestAttempt.countDocuments({ test: test._id, student: req.user._id });

    const attempt = await TestAttempt.create({
      test: test._id,
      student: req.user._id,
      startTime: now,
      status: 'in-progress',
      attemptNumber: attemptCount + 1,
      answers: [],
    });

    const questionsQuery = Question.find({ test: test._id }).select('-options.isCorrect -explanation');
    if (test.shuffleQuestions) {
      const qs = await questionsQuery;
      for (let i = qs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [qs[i], qs[j]] = [qs[j], qs[i]];
      }
      return successResponse(res, { attempt, questions: qs, test }, 'Test started');
    }

    const questions = await questionsQuery.sort('order');
    return successResponse(res, { attempt, questions, test }, 'Test started');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Auto-save answers
// @route PATCH /api/test-attempts/:id/save
// @access Student
exports.saveAnswers = async (req, res) => {
  try {
    const attempt = await TestAttempt.findOne({ _id: req.params.id, student: req.user._id });
    if (!attempt) return errorResponse(res, 'Attempt not found', 404);
    if (attempt.status !== 'in-progress') return errorResponse(res, 'Attempt already submitted', 400);

    const test = await MCQTest.findById(attempt.test);
    if (!test) return errorResponse(res, 'Associated test not found', 404);

    const deadlineMs = computeAttemptDeadlineMs(attempt, test);
    if (Date.now() > deadlineMs + 5000) {
      return submitAttemptInternal(attempt, test, res, 'auto-submitted');
    }

    const questions = await Question.find({ test: test._id }).select('_id');
    const validIds = new Set(questions.map((q) => q._id.toString()));
    mergeIncomingAnswers(attempt, req.body.answers, validIds);

    await attempt.save();
    return successResponse(res, { saved: true }, 'Answers saved');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Submit test
// @route POST /api/test-attempts/:id/submit
// @access Student
exports.submitAttempt = async (req, res) => {
  try {
    const attempt = await TestAttempt.findOne({ _id: req.params.id, student: req.user._id });
    if (!attempt) return errorResponse(res, 'Attempt not found', 404);
    if (attempt.status !== 'in-progress') return errorResponse(res, 'Already submitted', 400);

    const test = await MCQTest.findById(attempt.test);
    if (!test) return errorResponse(res, 'Associated test not found', 404);

    const deadlineMs = computeAttemptDeadlineMs(attempt, test);
    const isExpired = Date.now() > deadlineMs + 15000; // 15s network grace window

    const questions = await Question.find({ test: test._id }).select('_id');
    const validIds = new Set(questions.map((q) => q._id.toString()));
    mergeIncomingAnswers(attempt, req.body?.answers, validIds);

    return submitAttemptInternal(attempt, test, res, isExpired ? 'auto-submitted' : 'submitted');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Get attempt result
// @route GET /api/test-attempts/:id/result
// @access Student (own), Admin/Teacher
exports.getAttemptResult = async (req, res) => {
  try {
    const attempt = await TestAttempt.findById(req.params.id)
      .populate('test', 'title duration passingPercentage isResultPublished createdBy')
      .populate('student', 'name email studentId');
    if (!attempt) return errorResponse(res, 'Attempt not found', 404);

    if (req.user.role === 'student' && attempt.student?._id?.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Unauthorized', 403);
    }
    if (
      req.user.role === 'teacher' &&
      attempt.test?.createdBy?.toString() !== req.user._id.toString()
    ) {
      return errorResponse(res, 'Unauthorized to view results for this test', 403);
    }

    let questions = null;
    const isPublished = Boolean(attempt.test?.isResultPublished);
    const canSeeAnswers = isPublished || ['admin', 'teacher'].includes(req.user.role);

    if (canSeeAnswers) {
      questions = await Question.find({ test: attempt.test._id }).sort('order');
    }
    const safeAttempt = sanitizeAttemptForStudent(attempt, canSeeAnswers);

    return successResponse(res, { attempt: safeAttempt, questions }, 'Result fetched');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Get student's own attempts
// @route GET /api/test-attempts/my
// @access Student
exports.getMyAttempts = async (req, res) => {
  try {
    const attempts = await TestAttempt.find({ student: req.user._id })
      .populate('test', 'title subject batch totalMarks passingPercentage isResultPublished')
      .sort('-createdAt');
    const safeAttempts = attempts.map((a) =>
      sanitizeAttemptForStudent(a, Boolean(a.test?.isResultPublished))
    );
    return successResponse(res, safeAttempts, 'Attempts fetched');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Get all attempts for a test (admin/teacher)
// @route GET /api/test-attempts/test/:testId
// @access Admin, Teacher
exports.getAllAttempts = async (req, res) => {
  try {
    const test = await MCQTest.findById(req.params.testId);
    if (!test) return errorResponse(res, 'Test not found', 404);

    if (req.user.role === 'teacher' && test.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to view attempts for this test', 403);
    }

    const attempts = await TestAttempt.find({ test: req.params.testId, status: { $ne: 'in-progress' } })
      .populate('student', 'name email studentId')
      .sort('-createdAt');
    return successResponse(res, attempts, 'Attempts fetched');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

module.exports._internals = {
  computeAttemptDeadlineMs,
  mergeIncomingAnswers,
  sanitizeAttemptForStudent,
};
