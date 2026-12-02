const StudentFee = require('../models/StudentFee');
const FeePayment = require('../models/FeePayment');
const FeeStructure = require('../models/FeeStructure');
const IncomeTransaction = require('../models/IncomeTransaction');
const Course = require('../models/Course');
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const { escapeRegex } = require('../utils/security');
const { notifyUsers } = require('../utils/notify');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// Collision-safe receipt generator: EXC-REC-2026-0001
const generateReceiptNumber = async () => {
  const year = new Date().getFullYear();
  const prefix = `EXC-REC-${year}-`;
  const lastPayment = await FeePayment.findOne({
    receiptNumber: { $regex: `^${prefix}` },
  })
    .sort({ receiptNumber: -1 })
    .select('receiptNumber');

  let nextNum = 1;
  if (lastPayment && lastPayment.receiptNumber) {
    const parts = lastPayment.receiptNumber.split('-');
    const parsed = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
};

// @desc    Get all course fee structures
// @route   GET /api/finance/fees/structures
// @access  Private (Admin)
exports.getFeeStructures = async (req, res, next) => {
  try {
    const structures = await FeeStructure.find({ isActive: true })
      .populate('course', 'name code fees duration')
      .sort({ createdAt: -1 });

    return successResponse(res, structures);
  } catch (err) {
    next(err);
  }
};

// @desc    Create or update course fee structure
// @route   POST /api/finance/fees/structures
// @access  Private (Admin)
exports.saveFeeStructure = async (req, res, next) => {
  try {
    const { courseId, totalFees, admissionFee, registrationFee, installmentOptions, discountPolicy, notes } = req.body;

    if (!courseId || totalFees === undefined) {
      return errorResponse(res, 'Course and totalFees are required', 400);
    }

    const courseDoc = await Course.findById(courseId);
    if (!courseDoc) return errorResponse(res, 'Course not found', 404);

    const structure = await FeeStructure.findOneAndUpdate(
      { course: courseId },
      {
        course: courseId,
        courseName: courseDoc.name,
        totalFees: Math.max(0, Number(totalFees)),
        admissionFee: Math.max(0, Number(admissionFee || 0)),
        registrationFee: Math.max(0, Number(registrationFee || 0)),
        installmentOptions: Math.max(1, Number(installmentOptions || 1)),
        discountPolicy: discountPolicy || '',
        notes: notes || '',
        isActive: true,
      },
      { new: true, upsert: true, runValidators: true }
    ).populate('course', 'name code fees');

    return successResponse(res, structure, 'Fee structure saved successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Get all student fees (Admin)
// @route   GET /api/finance/fees/students
// @access  Private (Admin)
exports.getAllStudentFees = async (req, res, next) => {
  try {
    const { course, batch, paymentStatus, search, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (course) filter.course = course;
    if (batch) filter.batch = batch;
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    if (search && search.trim()) {
      const q = escapeRegex(search.trim());
      const matchedUsers = await User.find({
        role: 'student',
        $or: [
          { name: { $regex: q, $options: 'i' } },
          { email: { $regex: q, $options: 'i' } },
          { studentId: { $regex: q, $options: 'i' } },
        ],
      }).select('_id');
      filter.student = { $in: matchedUsers.map((u) => u._id) };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;
    const total = await StudentFee.countDocuments(filter);

    const studentFees = await StudentFee.find(filter)
      .populate('student', 'name email studentId avatar')
      .populate('course', 'name code fees')
      .populate('batch', 'name batchCode')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return successResponse(res, {
      studentFees,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single student fee profile with payment history
// @route   GET /api/finance/fees/student/:studentId
// @access  Private (Admin, Student)
exports.getStudentFeeById = async (req, res, next) => {
  try {
    const studentId = req.params.studentId;

    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return errorResponse(res, 'Not authorized', 403);
    }

    const feeRecords = await StudentFee.find({ student: studentId })
      .populate('student', 'name email studentId')
      .populate('course', 'name code')
      .populate('batch', 'name batchCode')
      .sort({ createdAt: -1 });

    const paymentHistory = await FeePayment.find({ student: studentId })
      .populate('course', 'name code')
      .populate('collectedBy', 'name email')
      .sort({ paymentDate: -1 });

    return successResponse(res, {
      feeRecord: feeRecords[0] || null,
      feeRecords,
      paymentHistory,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get logged in student fee record (My Fees)
// @route   GET /api/finance/fees/my-fees
// @access  Private (Student)
exports.getMyFees = async (req, res, next) => {
  try {
    const studentId = req.user._id;

    const feeRecords = await StudentFee.find({ student: studentId })
      .populate('course', 'name code')
      .populate('batch', 'name batchCode')
      .sort({ createdAt: -1 });

    const paymentHistory = await FeePayment.find({ student: studentId })
      .populate('course', 'name code')
      .populate('collectedBy', 'name email')
      .sort({ paymentDate: -1 });

    return successResponse(res, {
      feeRecord: feeRecords[0] || null,
      feeRecords,
      paymentHistory,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Assign or update fee for student
// @route   POST /api/finance/fees/assign
// @access  Private (Admin)
exports.assignStudentFee = async (req, res, next) => {
  try {
    const { studentId, courseId, batchId, totalCourseFees, discount = 0, dueDate, installmentsCount = 1, remarks } = req.body;

    if (!studentId || !courseId || totalCourseFees === undefined) {
      return errorResponse(res, 'Student, course, and total fees are required', 400);
    }

    const total = Number(totalCourseFees);
    const disc = Number(discount || 0);
    if (Number.isNaN(total) || total < 0 || Number.isNaN(disc) || disc < 0) {
      return errorResponse(res, 'Total fees and discount must be non-negative numbers', 400);
    }
    if (disc > total) {
      return errorResponse(res, 'Discount cannot exceed total course fees', 400);
    }

    const finalPayable = Math.max(0, total - disc);
    const existing = await StudentFee.findOne({ student: studentId, course: courseId });
    const amountPaid = existing ? existing.amountPaid : 0;

    if (finalPayable < amountPaid) {
      return errorResponse(
        res,
        `Final payable (${finalPayable}) cannot be less than already paid amount (${amountPaid})`,
        400
      );
    }

    const remainingBalance = Math.max(0, finalPayable - amountPaid);

    let status = 'Pending';
    if (remainingBalance === 0) status = 'Paid';
    else if (amountPaid > 0) status = 'Partially Paid';
    else if (dueDate && new Date(dueDate) < new Date()) status = 'Overdue';

    const numInst = Math.max(1, Number(installmentsCount || 1));
    const instAmount = Math.round(finalPayable / numInst);
    const schedule = [];

    const baseDueDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    for (let i = 1; i <= numInst; i++) {
      const instDueDate = new Date(baseDueDate);
      instDueDate.setMonth(instDueDate.getMonth() + (i - 1));

      const thisInstAmount = i === numInst ? finalPayable - instAmount * (numInst - 1) : instAmount;
      const cumulativeTarget = i === numInst ? finalPayable : instAmount * i;
      const isPaid = amountPaid >= cumulativeTarget && thisInstAmount > 0 ? true : amountPaid >= cumulativeTarget;

      schedule.push({
        installmentNo: i,
        amount: thisInstAmount,
        dueDate: instDueDate,
        status: isPaid ? 'Paid' : instDueDate < new Date() ? 'Overdue' : 'Pending',
        paidDate: isPaid ? new Date() : null,
      });
    }

    const profile = await StudentProfile.findOne({ user: studentId }).select('_id');

    const updated = await StudentFee.findOneAndUpdate(
      { student: studentId, course: courseId },
      {
        student: studentId,
        studentProfile: profile?._id || null,
        course: courseId,
        batch: batchId || null,
        totalCourseFees: total,
        discount: disc,
        finalPayable,
        amountPaid,
        remainingBalance,
        dueDate: baseDueDate,
        paymentStatus: status,
        installmentSchedule: schedule,
        remarks: remarks || '',
      },
      { new: true, upsert: true, runValidators: true }
    )
      .populate('student', 'name email studentId')
      .populate('course', 'name code')
      .populate('batch', 'name batchCode');

    notifyUsers([studentId], {
      title: 'Fee Structure Assigned',
      message: `Course fee of ₹${finalPayable.toLocaleString('en-IN')} has been assigned for ${updated.course?.name || 'your course'}.`,
      type: 'info',
      link: '/student/fees',
    });

    return successResponse(res, updated, 'Student fee assigned successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Collect student fee payment
// @route   POST /api/finance/payments/collect
// @access  Private (Admin)
exports.collectPayment = async (req, res, next) => {
  try {
    const { studentId, courseId, studentFeeId, amount, paymentMode, transactionId, installmentNo, notes, paymentDate } = req.body;

    if (!studentId || !amount || Number(amount) <= 0) {
      return errorResponse(res, 'Student and valid payment amount are required', 400);
    }

    const payAmount = Number(amount);

    let studentFee = null;
    if (studentFeeId) {
      studentFee = await StudentFee.findOne({ _id: studentFeeId, student: studentId });
    } else if (courseId) {
      studentFee = await StudentFee.findOne({ student: studentId, course: courseId });
    }
    if (!studentFee && !courseId && !studentFeeId) {
      studentFee = await StudentFee.findOne({ student: studentId, remainingBalance: { $gt: 0 } })
        || await StudentFee.findOne({ student: studentId });
    }

    if (!studentFee) {
      return errorResponse(res, 'Student fee record not found. Please assign fee first.', 404);
    }

    if (studentFee.remainingBalance <= 0) {
      return errorResponse(res, 'This student fee account is already fully paid.', 400);
    }

    if (payAmount > studentFee.remainingBalance) {
      return errorResponse(
        res,
        `Payment amount (₹${payAmount}) exceeds remaining balance (₹${studentFee.remainingBalance})`,
        400
      );
    }

    const previousPaid = studentFee.amountPaid || 0;
    const newPaid = previousPaid + payAmount;
    const newBalance = Math.max(0, studentFee.finalPayable - newPaid);
    const paymentStatus = newBalance === 0 ? 'Paid' : 'Partially Paid';

    const receiptNumber = await generateReceiptNumber();

    const payment = await FeePayment.create({
      receiptNumber,
      student: studentId,
      studentFee: studentFee._id,
      course: studentFee.course,
      batch: studentFee.batch,
      amountPaid: payAmount,
      previousPaid,
      remainingBalance: newBalance,
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      paymentMode: paymentMode || 'Cash',
      transactionId: transactionId || '',
      installmentNo: installmentNo ? Number(installmentNo) : null,
      notes: notes || '',
      collectedBy: req.user._id,
    });

    studentFee.amountPaid = newPaid;
    studentFee.remainingBalance = newBalance;
    studentFee.paymentStatus = paymentStatus;

    let cumulative = 0;
    studentFee.installmentSchedule.forEach((inst) => {
      cumulative += inst.amount;
      if (newPaid >= cumulative) {
        inst.status = 'Paid';
        if (!inst.paidDate) inst.paidDate = payment.paymentDate;
        if (!inst.paymentRef) inst.paymentRef = payment._id;
      }
    });

    await studentFee.save();

    await IncomeTransaction.create({
      transactionId: receiptNumber,
      source: 'Student Course Fees',
      amount: payAmount,
      date: payment.paymentDate,
      paymentMode: payment.paymentMode,
      referenceId: payment._id,
      student: studentId,
      description: `Course fee payment from student. Receipt: ${receiptNumber}`,
      recordedBy: req.user._id,
    }).catch(() => {});

    notifyUsers([studentId], {
      title: 'Fee Payment Receipt Generated',
      message: `Payment of ₹${payAmount.toLocaleString('en-IN')} received. Receipt #${receiptNumber}.`,
      type: 'success',
      link: '/student/fees',
    });

    const populatedPayment = await FeePayment.findById(payment._id)
      .populate('student', 'name email studentId')
      .populate('course', 'name code fees')
      .populate('batch', 'name batchCode')
      .populate('collectedBy', 'name email');

    return successResponse(
      res,
      { payment: populatedPayment, studentFee },
      'Payment recorded and receipt generated successfully',
      201
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Get payment receipt details
// @route   GET /api/finance/payments/receipt/:receiptId
// @access  Protected (Admin or owning student)
exports.getPaymentReceipt = async (req, res, next) => {
  try {
    const payment = await FeePayment.findById(req.params.receiptId)
      .populate('student', 'name email studentId')
      .populate('course', 'name code fees')
      .populate('batch', 'name batchCode')
      .populate('studentFee', 'totalCourseFees discount finalPayable')
      .populate('collectedBy', 'name email');

    if (!payment) return errorResponse(res, 'Payment receipt not found', 404);

    if (
      req.user.role !== 'admin' &&
      payment.student?._id?.toString() !== req.user._id.toString()
    ) {
      return errorResponse(res, 'Not authorized to view this payment receipt', 403);
    }

    return successResponse(res, payment);
  } catch (err) {
    next(err);
  }
};

// @desc    Get pending fees list
// @route   GET /api/finance/fees/pending
// @access  Private (Admin)
exports.getPendingFees = async (req, res, next) => {
  try {
    const { course, batch, overdueOnly } = req.query;
    const filter = { remainingBalance: { $gt: 0 } };

    if (course) filter.course = course;
    if (batch) filter.batch = batch;

    if (overdueOnly === 'true') {
      filter.$or = [
        { paymentStatus: 'Overdue' },
        { dueDate: { $lt: new Date() } },
      ];
    }

    const pendingList = await StudentFee.find(filter)
      .populate('student', 'name email studentId')
      .populate('course', 'name code')
      .populate('batch', 'name batchCode')
      .sort({ remainingBalance: -1 });

    return successResponse(res, pendingList);
  } catch (err) {
    next(err);
  }
};

module.exports._internals = {
  generateReceiptNumber,
};
