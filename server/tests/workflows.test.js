const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const Course = require('../models/Course');
const Batch = require('../models/Batch');
const BranchProject = require('../models/BranchProject');
const IncomeTransaction = require('../models/IncomeTransaction');
const DoubtQuery = require('../models/DoubtQuery');
const User = require('../models/User');
const Notification = require('../models/Notification');
const StudentProfile = require('../models/StudentProfile');
const Enrollment = require('../models/Enrollment');

const courseController = require('../controllers/courseController');
const batchController = require('../controllers/batchController');
const questionController = require('../controllers/questionController');
const financeBranchController = require('../controllers/financeBranchController');
const doubtController = require('../controllers/doubtController');
const testAttemptController = require('../controllers/testAttemptController');
const generateStudentId = require('../utils/generateStudentId');
const security = require('../utils/security');

const createMockRes = () => ({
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
});

describe('New SaaS Workflow Helpers & Controller Logic Tests', () => {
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

  it('auto-generates sequential course codes from multi-word and single-word names', async () => {
    stub(Course, 'find', () => ({
      select: async () => [{ code: 'MFS-101' }, { code: 'MFS-104' }],
    }));

    const code = await courseController._internals.generateCourseCode('MERN Full Stack');
    assert.equal(code, 'MFS-105');

    stub(Course, 'find', () => ({ select: async () => [] }));
    const firstCode = await courseController._internals.generateCourseCode('Python');
    assert.equal(firstCode, 'PYTH-101');
  });

  it('auto-generates batch codes matching <COURSE>-<MMM>-<YYYY> with collision suffix', async () => {
    stub(Batch, 'find', () => ({ select: async () => [] }));
    const code1 = await batchController._internals.generateBatchCode(
      { code: 'MERN-101', name: 'MERN Stack' },
      '2026-04-15'
    );
    assert.equal(code1, 'MERN-APR-2026');

    stub(Batch, 'find', () => ({
      select: async () => [{ batchCode: 'MERN-APR-2026' }, { batchCode: 'MERN-APR-2026-2' }],
    }));
    const code2 = await batchController._internals.generateBatchCode(
      { code: 'MERN-101', name: 'MERN Stack' },
      '2026-04-20'
    );
    assert.equal(code2, 'MERN-APR-2026-3');
  });

  it('composes clean batch schedule strings from days and time slots', () => {
    const formatted = batchController._internals.composeScheduleString({
      scheduleDays: ['Mon', 'Wed', 'Fri'],
      startTimeSlot: '10:00',
      endTimeSlot: '12:00',
    });
    assert.equal(formatted, 'Mon, Wed, Fri • 10:00 - 12:00');

    const fallback = batchController._internals.composeScheduleString({ schedule: 'Weekend Special' });
    assert.equal(fallback, 'Weekend Special');
  });

  it('parses structured CSV/Excel rows and flags incomplete rows accurately', () => {
    const { questions, errors } = questionController._internals.parseQuestionRows(
      [
        {
          questionText: 'What is JSX?',
          option1: 'JavaScript XML',
          option2: 'JSON Schema',
          option3: 'Java Syntax',
          option4: 'None',
          correctOption: 'A',
          marks: '2',
          explanation: 'JSX stands for JavaScript XML',
        },
        {
          questionText: 'Broken row without answer',
          option1: 'Yes',
          option2: 'No',
          correctOption: '',
        },
        {
          question: '2 + 2 = ?',
          a: '3',
          b: '4',
          answer: '2',
        },
      ],
      'test-123'
    );

    assert.equal(questions.length, 2);
    assert.equal(errors.length, 1);
    assert.equal(questions[0].marks, 2);
    assert.equal(questions[0].options[0].isCorrect, true);
    assert.equal(questions[1].options[1].isCorrect, true);
  });

  it('parses structured plain-text Q&A blocks (.txt) with marks and explanations', () => {
    const sampleTxt = [
      'Q: Which hook manages component state?',
      'A) useEffect',
      'B) useState',
      'C) useRef',
      'D) useMemo',
      'ANS: B',
      'MARKS: 3',
      'EXP: useState holds reactive local state.',
      '',
      'Question: Bad block missing options',
      'A) Only one',
      'ANS: A',
    ].join('\n');

    const { questions, errors } = questionController._internals.parseQuestionText(sampleTxt, 'test-456');
    assert.equal(questions.length, 1);
    assert.equal(errors.length, 1);
    assert.equal(questions[0].marks, 3);
    assert.equal(questions[0].options[1].isCorrect, true);
    assert.equal(questions[0].explanation, 'useState holds reactive local state.');
  });

  it('parses TXT blocks containing blank-line separated & indented code snippets accurately', () => {
    const pythonTxt = [
      'Q: What is the output of the following code?',
      '',
      'x = 4',
      'y = x',
      'x = 9',
      'print(y)',
      'A) 4',
      'B) 9',
      'C) 13',
      'D) Error',
      'ANS: A',
      'MARKS: 1',
      '',
      'Q: If x = 4, what is printed by the following code?',
      '',
      'if x > 5:',
      "    print('A')",
      'else:',
      '    if x > 2:',
      "        print('B')",
      '    else:',
      "        print('C')",
      'A) A',
      'B) B',
      'C) C',
      'D) Nothing',
      'ANS: B',
      'MARKS: 2',
      '',
      'Q: Evaluate fenced snippet:',
      '```javascript',
      'const arr = [1, 2];',
      'console.log(arr.length);',
      '```',
      'A) 1',
      'B) 2',
      'ANS: B',
    ].join('\n');

    const { questions, errors } = questionController._internals.parseQuestionText(pythonTxt, 'test-py');
    assert.equal(errors.length, 0);
    assert.equal(questions.length, 3);
    assert.equal(questions[0].questionText, 'What is the output of the following code?');
    assert.equal(questions[0].codeSnippet, 'x = 4\ny = x\nx = 9\nprint(y)');
    assert.equal(questions[1].codeSnippet, "if x > 5:\n    print('A')\nelse:\n    if x > 2:\n        print('B')\n    else:\n        print('C')");
    assert.equal(questions[1].marks, 2);
    assert.equal(questions[2].codeLanguage, 'javascript');
    assert.equal(questions[2].codeSnippet, 'const arr = [1, 2];\nconsole.log(arr.length);');
  });

  it('parses CSV rows with codeSnippet and codeLanguage columns', () => {
    const { questions, errors } = questionController._internals.parseQuestionRows(
      [
        {
          questionText: 'What does this Python snippet print?',
          codeSnippet: 'for i in range(2):\n    print(i)',
          codeLanguage: 'python',
          option1: '0 1',
          option2: '1 2',
          option3: '0 1 2',
          option4: 'Error',
          correctOption: 'A',
          marks: '2',
        },
      ],
      'test-csv-code'
    );
    assert.equal(errors.length, 0);
    assert.equal(questions.length, 1);
    assert.equal(questions[0].codeSnippet, 'for i in range(2):\n    print(i)');
    assert.equal(questions[0].codeLanguage, 'python');
  });

  it('extracts unfenced multi-line code from manual questionText and strips UTF-8 BOM in TXT', () => {
    const manual = questionController._internals.prepareQuestionContent({
      questionText: "What is the output of the following code?\n\nx = 4\nif x > 2:\n    print('Yes')",
    });
    assert.equal(manual.questionText, 'What is the output of the following code?');
    assert.equal(manual.codeSnippet, "x = 4\nif x > 2:\n    print('Yes')");

    const bomTxt = '\uFEFFQ: Output?\n\nx = 0\nprint(x)\nA) 0\nB) 1\nANS: A\nMARKS: 1';
    const { questions, errors } = questionController._internals.parseQuestionText(bomTxt, 'test-bom');
    assert.equal(errors.length, 0);
    assert.equal(questions.length, 1);
    assert.equal(questions[0].questionText, 'Output?');
    assert.equal(questions[0].codeSnippet, 'x = 0\nprint(x)');

    const csvZero = questionController._internals.parseQuestionRows(
      [{ questionText: 'What is bool(0)?', option1: 0, option2: 1, correctOption: 'A' }],
      'test-zero'
    );
    assert.equal(csvZero.errors.length, 0);
    assert.equal(csvZero.questions[0].options[0].text, '0');
  });

  it('builds chronological passbook ledger entries without duplicating mirrored FeePayments', () => {
    const { entries, summary } = financeBranchController._internals.buildPassbookEntries({
      incomes: [
        {
          _id: 'inc1',
          date: '2026-04-01T10:00:00Z',
          source: 'Student Course Fees',
          branch: 'Coaching',
          amount: 10000,
          transactionId: 'RCPT-1',
          referenceId: 'fp1',
          paymentMode: 'UPI',
          description: 'Coaching Fee',
        },
        {
          _id: 'inc2',
          date: '2026-04-05T10:00:00Z',
          source: 'Client Project',
          branch: 'Client Project',
          amount: 25000,
          transactionId: 'BR-2',
          partyName: 'Acme Corp',
          paymentMode: 'Bank Transfer',
          description: 'Web Portal Milestone 1',
        },
      ],
      feePayments: [
        { _id: 'fp1', paymentDate: '2026-04-01T10:00:00Z', amountPaid: 10000, receiptNumber: 'RCPT-1' },
        { _id: 'fp2', paymentDate: '2026-04-02T10:00:00Z', amountPaid: 5000, receiptNumber: 'RCPT-2', course: { name: 'MERN' } },
      ],
      expenses: [
        {
          _id: 'exp1',
          expenseDate: '2026-04-03T10:00:00Z',
          branch: 'Coaching',
          title: 'Electricity Bill',
          category: 'Electricity',
          amount: 3000,
          paymentMode: 'Cash',
        },
      ],
    });

    // Chronological credits: +10000 (Apr 1) +5000 (Apr 2) -3000 (Apr 3) +25000 (Apr 5) => 37000
    assert.equal(summary.count, 4);
    assert.equal(summary.totalCredit, 40000);
    assert.equal(summary.totalDebit, 3000);
    assert.equal(summary.closingBalance, 37000);
    // Returned newest-first; newest entry carries closingBalance 37000, oldest carries 10000
    assert.equal(entries[0].runningBalance, 37000);
    assert.equal(entries[entries.length - 1].runningBalance, 10000);
  });

  it('rejects branch overpayment and updates pending/status when recording valid branch payment', async () => {
    const projectDoc = {
      _id: 'proj-1',
      branch: 'Client Project',
      title: 'School ERP Setup',
      partyName: 'Sunrise School',
      agreedAmount: 50000,
      receivedAmount: 20000,
      pendingAmount: 30000,
      status: 'Partially Paid',
      saved: false,
      async save() {
        this.saved = true;
      },
    };
    stub(BranchProject, 'findById', async () => projectDoc);

    const overRes = createMockRes();
    await financeBranchController.recordBranchPayment(
      { params: { id: 'proj-1' }, body: { amount: 35000 }, user: { _id: 'admin-1' } },
      overRes,
      (e) => { throw e; }
    );
    assert.equal(overRes.statusCode, 400);
    assert.equal(projectDoc.saved, false);

    let createdIncome = null;
    stub(IncomeTransaction, 'create', async (payload) => {
      createdIncome = payload;
      return { _id: 'inc-new', ...payload };
    });

    const okRes = createMockRes();
    await financeBranchController.recordBranchPayment(
      { params: { id: 'proj-1' }, body: { amount: 30000, paymentMode: 'Bank Transfer' }, user: { _id: 'admin-1' } },
      okRes,
      (e) => { throw e; }
    );
    assert.equal(okRes.statusCode, 200);
    assert.equal(projectDoc.receivedAmount, 50000);
    assert.equal(projectDoc.pendingAmount, 0);
    assert.equal(projectDoc.status, 'Paid');
    assert.equal(createdIncome.branch, 'Client Project');
    assert.equal(createdIncome.amount, 30000);
  });

  it('creates student doubt and enforces teacher ownership when replying', async () => {
    const storedDoubt = {
      _id: 'doubt-1',
      student: { toString: () => 'student-1' },
      teacher: { toString: () => 'teacher-1' },
      subject: 'React Hooks',
      message: 'Why does useEffect run twice in StrictMode?',
      status: 'open',
      async save() {
        return this;
      },
      populate() {
        return this;
      },
    };
    stub(User, 'findOne', async () => ({ _id: 'teacher-1', role: 'teacher', name: 'Prof. Sharma', isActive: true }));
    stub(Notification, 'insertMany', async () => []);
    stub(DoubtQuery, 'create', async (payload) => ({ _id: 'doubt-1', ...payload }));
    stub(DoubtQuery, 'findById', (id) => (id === 'doubt-1' ? storedDoubt : null));

    const createRes = createMockRes();
    await doubtController.createDoubt(
      {
        body: {
          teacherId: 'teacher-1',
          subject: 'React Hooks',
          message: 'Why does useEffect run twice in StrictMode?',
        },
        user: { _id: 'student-1', name: 'Aarav' },
      },
      createRes,
      (e) => { throw e; }
    );
    assert.equal(createRes.statusCode, 201);

    const wrongTeacherRes = createMockRes();
    await doubtController.replyDoubt(
      {
        params: { id: 'doubt-1' },
        body: { reply: 'Because StrictMode double-invokes in dev.' },
        user: { _id: 'teacher-OTHER', role: 'teacher' },
      },
      wrongTeacherRes,
      (e) => { throw e; }
    );
    assert.equal(wrongTeacherRes.statusCode, 403);

    const okReplyRes = createMockRes();
    await doubtController.replyDoubt(
      {
        params: { id: 'doubt-1' },
        body: { reply: 'StrictMode intentionally re-runs effects in development.', status: 'replied' },
        user: { _id: 'teacher-1', role: 'teacher' },
      },
      okReplyRes,
      (e) => { throw e; }
    );
    assert.equal(okReplyRes.statusCode, 200);
    assert.equal(okReplyRes.body.data.status, 'replied');
  });

  it('generates per-course Student IDs (EX25MERN0001 -> EX26MERN0003 across batches, EX26PYTH0001 for Python)', async () => {
    stub(Course, 'findById', (id) => ({
      select: async () =>
        id === 'course-mern'
          ? { code: 'MERN-201', name: 'MERN Stack Development' }
          : { code: 'PYTH-101', name: 'Python Programming' },
    }));

    // Existing MERN students from batch 1 (even prior year 25) continue sequence in 26
    stub(StudentProfile, 'find', (q) => ({
      select: async () =>
        String(q.studentId?.$regex).includes('MERN')
          ? [{ studentId: 'EX25MERN0001' }, { studentId: 'EX26MERN0002' }]
          : [],
    }));
    stub(User, 'find', () => ({ select: async () => [] }));

    const nextMern = await generateStudentId({ courseId: 'course-mern', year: 2026 });
    assert.equal(nextMern, 'EX26MERN0003');

    const firstPython = await generateStudentId({ courseId: 'course-pyth', year: 2026 });
    assert.equal(firstPython, 'EX26PYTH0001');
  });

  it('redacts marks, percentage, pass/fail, and correctness for unpublished student test results', () => {
    const rawAttempt = {
      _id: 'att-1',
      totalMarks: 50,
      obtainedMarks: 42,
      percentage: 84,
      isPassed: true,
      answers: [{ question: 'q1', selectedOption: 1, isCorrect: true, marksAwarded: 5 }],
    };

    const hidden = testAttemptController._internals.sanitizeAttemptForStudent(rawAttempt, false);
    assert.equal(hidden.obtainedMarks, null);
    assert.equal(hidden.percentage, null);
    assert.equal(hidden.isPassed, null);
    assert.equal(hidden.totalMarks, null);
    assert.equal(hidden.answers[0].selectedOption, 1);
    assert.equal(hidden.answers[0].isCorrect, undefined);
    assert.equal(hidden.answers[0].marksAwarded, undefined);

    const published = testAttemptController._internals.sanitizeAttemptForStudent(rawAttempt, true);
    assert.equal(published.obtainedMarks, 42);
    assert.equal(published.percentage, 84);
    assert.equal(published.isPassed, true);
    assert.equal(published.answers[0].isCorrect, true);
  });

  it('merges Enrollment batches and StudentProfile.batch cleanly in getStudentBatchIds', async () => {
    stub(Enrollment, 'find', () => ({
      select: async () => [{ batch: 'batch-a' }, { batch: 'batch-b' }],
    }));
    stub(StudentProfile, 'findOne', () => ({
      select: async () => ({ batch: 'batch-c' }),
    }));

    const batchIds = await security.getStudentBatchIds('stu-1');
    assert.deepEqual(batchIds, ['batch-a', 'batch-b', 'batch-c']);
  });
});
