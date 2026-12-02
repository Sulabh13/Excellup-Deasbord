const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const Enrollment = require('../models/Enrollment');
const StudentProfile = require('../models/StudentProfile');
const OnlineCourse = require('../models/OnlineCourse');
const FeePayment = require('../models/FeePayment');
const StudentFee = require('../models/StudentFee');
const MCQTest = require('../models/MCQTest');
const Question = require('../models/Question');
const TestAttempt = require('../models/TestAttempt');
const Announcement = require('../models/Announcement');

const lmsCourseController = require('../controllers/lmsCourseController');
const financeFeeController = require('../controllers/financeFeeController');
const testAttemptController = require('../controllers/testAttemptController');
const questionController = require('../controllers/questionController');
const announcementController = require('../controllers/announcementController');

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe('Controller Authorization, Business Logic & Regression Tests', () => {
  const stubs = [];
  const stub = (obj, method, fn) => {
    const orig = obj[method];
    stubs.push({ obj, method, orig });
    obj[method] = fn;
  };

  afterEach(() => {
    while (stubs.length > 0) {
      const { obj, method, orig } = stubs.pop();
      obj[method] = orig;
    }
  });

  it('LMS: student cannot self-enroll in a Paid course (403)', async () => {
    stub(OnlineCourse, 'findById', async () => ({
      _id: 'course1',
      status: 'published',
      courseType: 'Paid',
      price: 5000,
      teacher: 'teacher1',
    }));

    const req = {
      params: { id: 'course1' },
      body: { studentId: 'otherStudent' },
      user: { _id: 'student1', role: 'student' },
    };
    const res = createMockRes();
    await lmsCourseController.enrollStudent(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 403);
    assert.match(res.body.message, /Paid courses require admin enrollment/i);
  });

  it('LMS: student self-enrolling in Free course always enrolls req.user._id', async () => {
    let updatedArgs = null;
    stub(OnlineCourse, 'findById', async () => ({
      _id: 'courseFree',
      status: 'published',
      courseType: 'Free',
      price: 0,
      teacher: 'teacher1',
    }));
    stub(OnlineCourse, 'findByIdAndUpdate', async (id, update) => {
      updatedArgs = { id, update };
      return {};
    });

    const req = {
      params: { id: 'courseFree' },
      body: { studentId: 'spoofedOtherUser' },
      user: { _id: 'studentSelf', role: 'student' },
    };
    const res = createMockRes();
    await lmsCourseController.enrollStudent(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 200);
    assert.equal(updatedArgs.update.$addToSet.enrolledStudents, 'studentSelf');
  });

  it('Finance: student cannot view another student payment receipt (IDOR 403)', async () => {
    stub(FeePayment, 'findById', () => ({
      populate() { return this; },
      then(resolve) {
        return resolve({
          _id: 'pay1',
          receiptNumber: 'EXC-REC-2026-0001',
          student: { _id: 'studentOwner', name: 'Aarav' },
        });
      },
    }));

    const req = {
      params: { receiptId: 'pay1' },
      user: { _id: 'otherStudent', role: 'student' },
    };
    const res = createMockRes();
    await financeFeeController.getPaymentReceipt(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 403);
  });

  it('Finance: collectPayment rejects overpayment beyond remainingBalance (400)', async () => {
    stub(StudentFee, 'findOne', async () => ({
      _id: 'fee1',
      student: 'stu1',
      course: 'course1',
      finalPayable: 10000,
      amountPaid: 7000,
      remainingBalance: 3000,
    }));

    const req = {
      body: { studentId: 'stu1', courseId: 'course1', amount: 4000 },
      user: { _id: 'admin1', role: 'admin' },
    };
    const res = createMockRes();
    await financeFeeController.collectPayment(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /exceeds remaining balance/i);
  });

  it('Finance: assignStudentFee rejects discount greater than totalCourseFees (400)', async () => {
    const req = {
      body: { studentId: 'stu1', courseId: 'course1', totalCourseFees: 5000, discount: 6000 },
      user: { _id: 'admin1', role: 'admin' },
    };
    const res = createMockRes();
    await financeFeeController.assignStudentFee(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /Discount cannot exceed total/i);
  });

  it('TestAttempt: computeAttemptDeadlineMs handles null endTime safely without epoch 0 bug', () => {
    const start = new Date('2026-12-02T10:00:00Z');
    const deadlineNoEnd = testAttemptController._internals.computeAttemptDeadlineMs(
      { startTime: start },
      { duration: 45, endTime: null }
    );
    assert.equal(deadlineNoEnd, start.getTime() + 45 * 60000);

    const earlyEnd = new Date('2026-12-02T10:20:00Z');
    const deadlineWithEnd = testAttemptController._internals.computeAttemptDeadlineMs(
      { startTime: start },
      { duration: 45, endTime: earlyEnd }
    );
    assert.equal(deadlineWithEnd, earlyEnd.getTime());
  });

  it('TestAttempt: student cannot start attempt for a batch they are not enrolled in (403)', async () => {
    stub(MCQTest, 'findById', async () => ({
      _id: 'test1',
      batch: 'batch1',
      status: 'active',
      duration: 30,
      startTime: null,
      endTime: null,
    }));
    stub(Enrollment, 'findOne', () => ({
      select: async () => null,
    }));
    stub(StudentProfile, 'findOne', () => ({
      select: async () => null,
    }));

    const req = {
      params: { testId: 'test1' },
      user: { _id: 'outsiderStudent', role: 'student' },
    };
    const res = createMockRes();
    await testAttemptController.startAttempt(req, res);

    assert.equal(res.statusCode, 403);
    assert.match(res.body.message, /not enrolled/i);
  });

  it('TestAttempt: getAttemptResult strips per-question correctness when result is unpublished', async () => {
    const fakeAttempt = {
      _id: 'att1',
      student: { _id: 'stu1', name: 'Student' },
      test: { _id: 'test1', isResultPublished: false, createdBy: 'teacher1' },
      answers: [{ question: 'q1', selectedOption: 2, isCorrect: true, marksAwarded: 4 }],
      toObject() {
        return { ...this, answers: this.answers.map((a) => ({ ...a })) };
      },
    };

    stub(TestAttempt, 'findById', () => ({
      populate() { return this; },
      then(resolve) { return resolve(fakeAttempt); },
    }));

    const req = {
      params: { id: 'att1' },
      user: { _id: 'stu1', role: 'student' },
    };
    const res = createMockRes();
    await testAttemptController.getAttemptResult(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.questions, null);
    assert.equal(res.body.data.attempt.answers[0].isCorrect, undefined);
    assert.equal(res.body.data.attempt.answers[0].marksAwarded, undefined);
    assert.equal(res.body.data.attempt.answers[0].selectedOption, 2);
  });

  it('Question CSV import parses quoted fields containing commas properly via PapaParse', async () => {
    let inserted = [];
    stub(MCQTest, 'findById', async () => ({
      _id: 'test1',
      createdBy: 'teacher1',
      save: async () => {},
    }));
    stub(Question, 'insertMany', async (docs) => {
      inserted = docs;
      return docs;
    });
    stub(Question, 'find', async () => inserted);

    const csvData = [
      'questionText,option1,option2,option3,option4,correctOption,marks,explanation',
      '"In JS, what does [1, 2, 3].length return?",1,2,3,4,3,2,"Arrays have 3 items, indexed 0..2"',
    ].join('\n');

    const req = {
      body: { testId: 'test1', csvData },
      user: { _id: 'teacher1', role: 'teacher' },
    };
    const res = createMockRes();
    await questionController.importQuestionsCSV(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 200);
    assert.equal(inserted.length, 1);
    assert.equal(inserted[0].questionText, 'In JS, what does [1, 2, 3].length return?');
    assert.equal(inserted[0].options[2].isCorrect, true);
    assert.equal(inserted[0].explanation, 'Arrays have 3 items, indexed 0..2');
    assert.equal(inserted[0].marks, 2);
  });

  it('Announcements: student query combines role filter and expiry filter with $and without overwriting $or', async () => {
    let capturedQuery = null;
    stub(Enrollment, 'find', () => ({
      select: async () => [{ batch: 'batch1' }],
    }));
    stub(Announcement, 'find', (query) => {
      capturedQuery = query;
      return {
        populate() { return this; },
        sort: async () => [],
      };
    });

    const req = { user: { _id: 'stu1', role: 'student' } };
    const res = createMockRes();
    await announcementController.getAnnouncements(req, res);

    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(capturedQuery.$and), 'Query must use $and so $or clauses do not overwrite each other');
    const roleClause = capturedQuery.$and.find(
      (c) => Array.isArray(c.$or) && c.$or.some((o) => o.targetRole === 'student')
    );
    const expiryClause = capturedQuery.$and.find(
      (c) => Array.isArray(c.$or) && c.$or.some((o) => o.expiresAt === null)
    );
    assert.ok(roleClause, 'Role filter must be preserved');
    assert.ok(expiryClause, 'Expiry filter must be preserved');
  });
});
