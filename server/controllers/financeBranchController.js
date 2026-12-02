const BranchProject = require('../models/BranchProject');
const { FINANCE_BRANCHES } = require('../models/BranchProject');
const IncomeTransaction = require('../models/IncomeTransaction');
const Expense = require('../models/Expense');
const FeePayment = require('../models/FeePayment');
const { escapeRegex } = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');

const BRANCH_TO_SOURCE = {
  Coaching: 'Student Course Fees',
  'Online Learning': 'Online Course Sales',
  'Guest Lecture': 'Guest Lecture',
  'Client Project': 'Client Project',
  'Video Media': 'Video Media',
  Others: 'Other Income',
};

// @desc    Get branch projects / deals
// @route   GET /api/finance/branches/projects
// @access  Private (Admin)
exports.getBranchProjects = async (req, res, next) => {
  try {
    const { branch, status, search } = req.query;
    const filter = {};
    if (branch && FINANCE_BRANCHES.includes(branch)) filter.branch = branch;
    if (status) filter.status = status;
    if (search && String(search).trim()) {
      const safe = escapeRegex(String(search).trim());
      filter.$or = [
        { title: { $regex: safe, $options: 'i' } },
        { partyName: { $regex: safe, $options: 'i' } },
      ];
    }

    const projects = await BranchProject.find(filter)
      .populate('createdBy', 'name email')
      .sort({ projectDate: -1, createdAt: -1 });

    return successResponse(res, projects);
  } catch (err) {
    next(err);
  }
};

// @desc    Create a branch project / engagement
// @route   POST /api/finance/branches/projects
// @access  Private (Admin)
exports.createBranchProject = async (req, res, next) => {
  try {
    const {
      branch, title, partyName, contactInfo, agreedAmount,
      receivedAmount = 0, projectDate, dueDate, paymentMode = 'Bank Transfer', notes,
    } = req.body;

    if (!branch || !FINANCE_BRANCHES.includes(branch)) {
      return errorResponse(res, 'Valid business branch is required', 400);
    }
    if (!title || agreedAmount === undefined || Number(agreedAmount) < 0) {
      return errorResponse(res, 'Title and valid agreedAmount are required', 400);
    }

    const agreed = Number(agreedAmount);
    const received = Math.max(0, Number(receivedAmount || 0));
    if (received > agreed) {
      return errorResponse(res, 'Initial receivedAmount cannot exceed agreedAmount', 400);
    }

    const pending = Math.max(0, agreed - received);
    const status = pending === 0 && agreed > 0 ? 'Paid' : received > 0 ? 'Partially Paid' : 'Pending';

    const project = await BranchProject.create({
      branch,
      title: String(title).trim(),
      partyName: partyName || '',
      contactInfo: contactInfo || '',
      agreedAmount: agreed,
      receivedAmount: received,
      pendingAmount: pending,
      projectDate: projectDate ? new Date(projectDate) : new Date(),
      dueDate: dueDate ? new Date(dueDate) : null,
      status,
      notes: notes || '',
      createdBy: req.user._id,
    });

    if (received > 0) {
      await IncomeTransaction.create({
        transactionId: `BR-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        source: BRANCH_TO_SOURCE[branch] || 'Other Income',
        branch,
        partyName: partyName || '',
        amount: received,
        date: project.projectDate,
        paymentMode,
        referenceId: project._id,
        description: `${branch}: ${title}${partyName ? ` (${partyName})` : ''}`,
        recordedBy: req.user._id,
      });
    }

    return successResponse(res, project, 'Branch project created successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Record a payment received for a branch project
// @route   POST /api/finance/branches/projects/:id/pay
// @access  Private (Admin)
exports.recordBranchPayment = async (req, res, next) => {
  try {
    const { amount, paymentMode = 'Bank Transfer', paymentDate, notes } = req.body;
    const payAmount = Number(amount);

    if (!payAmount || payAmount <= 0) {
      return errorResponse(res, 'Valid payment amount is required', 400);
    }

    const project = await BranchProject.findById(req.params.id);
    if (!project) return errorResponse(res, 'Project not found', 404);

    if (payAmount > project.pendingAmount) {
      return errorResponse(
        res,
        `Payment (₹${payAmount}) exceeds pending balance (₹${project.pendingAmount})`,
        400
      );
    }

    project.receivedAmount += payAmount;
    project.pendingAmount = Math.max(0, project.agreedAmount - project.receivedAmount);
    project.status = project.pendingAmount === 0 ? 'Paid' : 'Partially Paid';
    await project.save();

    const income = await IncomeTransaction.create({
      transactionId: `BR-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      source: BRANCH_TO_SOURCE[project.branch] || 'Other Income',
      branch: project.branch,
      partyName: project.partyName || '',
      amount: payAmount,
      date: paymentDate ? new Date(paymentDate) : new Date(),
      paymentMode,
      referenceId: project._id,
      description: `${project.branch} Payment: ${project.title}${notes ? ` — ${notes}` : ''}`,
      recordedBy: req.user._id,
    });

    return successResponse(res, { project, income }, 'Payment recorded into passbook ledger');
  } catch (err) {
    next(err);
  }
};

// @desc    Delete a branch project
// @route   DELETE /api/finance/branches/projects/:id
// @access  Private (Admin)
exports.deleteBranchProject = async (req, res, next) => {
  try {
    const project = await BranchProject.findByIdAndDelete(req.params.id);
    if (!project) return errorResponse(res, 'Project not found', 404);
    return successResponse(res, null, 'Project deleted successfully');
  } catch (err) {
    next(err);
  }
};

// Helper to build chronological passbook entries with running balance
const buildPassbookEntries = ({ incomes, feePayments, expenses }) => {
  // Use IncomeTransaction for non-duplicate coaching fees; include FeePayment if not mirrored in IncomeTransaction
  const mirroredReceiptIds = new Set(
    incomes.filter((i) => i.referenceId).map((i) => i.referenceId.toString())
  );

  const rawEntries = [];

  incomes.forEach((inc) => {
    rawEntries.push({
      _id: `INC-${inc._id}`,
      date: inc.date || inc.createdAt,
      type: 'CREDIT',
      branch: inc.branch || (inc.source === 'Online Course Sales' ? 'Online Learning' : inc.source === 'Student Course Fees' ? 'Coaching' : 'Others'),
      particulars: inc.description || inc.source,
      party: inc.partyName || inc.student?.name || '',
      reference: inc.transactionId,
      paymentMode: inc.paymentMode || 'Cash',
      credit: inc.amount,
      debit: 0,
    });
  });

  // Backfill any FeePayment that was never mirrored in IncomeTransaction
  feePayments.forEach((fp) => {
    if (mirroredReceiptIds.has(fp._id.toString())) return;
    rawEntries.push({
      _id: `FP-${fp._id}`,
      date: fp.paymentDate || fp.createdAt,
      type: 'CREDIT',
      branch: 'Coaching',
      particulars: `Student Fee Payment (${fp.course?.name || 'Course'})`,
      party: fp.student?.name || '',
      reference: fp.receiptNumber,
      paymentMode: fp.paymentMode || 'Cash',
      credit: fp.amountPaid,
      debit: 0,
    });
  });

  expenses.forEach((exp) => {
    rawEntries.push({
      _id: `EXP-${exp._id}`,
      date: exp.expenseDate || exp.createdAt,
      type: 'DEBIT',
      branch: exp.branch || 'Others',
      particulars: `${exp.title} (${exp.category})`,
      party: exp.paidTo || '',
      reference: `EXP-${String(exp._id).slice(-6).toUpperCase()}`,
      paymentMode: exp.paymentMode || 'Cash',
      credit: 0,
      debit: exp.amount,
    });
  });

  // Sort oldest -> newest to compute exact bank-style running balance
  rawEntries.sort((a, b) => new Date(a.date) - new Date(b.date));

  let runningBalance = 0;
  let totalCredit = 0;
  let totalDebit = 0;

  const entries = rawEntries.map((entry) => {
    runningBalance += entry.credit - entry.debit;
    totalCredit += entry.credit;
    totalDebit += entry.debit;
    return {
      ...entry,
      runningBalance,
    };
  });

  // Return newest first for UI convenience while preserving runningBalance
  return {
    entries: entries.reverse(),
    summary: {
      totalCredit,
      totalDebit,
      closingBalance: runningBalance,
      count: entries.length,
    },
  };
};

// @desc    Get bank-style Passbook Ledger across all or filtered branches
// @route   GET /api/finance/ledger
// @access  Private (Admin)
exports.getPassbookLedger = async (req, res, next) => {
  try {
    const { branch, type, startDate, endDate, search } = req.query;

    const dateFilter = (field) => {
      if (!startDate && !endDate) return {};
      const range = {};
      if (startDate) range.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        range.$lte = end;
      }
      return { [field]: range };
    };

    const [incomes, feePayments, expenses] = await Promise.all([
      IncomeTransaction.find(dateFilter('date')).populate('student', 'name studentId'),
      FeePayment.find(dateFilter('paymentDate')).populate('student', 'name studentId').populate('course', 'name'),
      Expense.find(dateFilter('expenseDate')),
    ]);

    const { entries, summary } = buildPassbookEntries({ incomes, feePayments, expenses });

    const filtered = entries.filter((e) => {
      if (branch && branch !== 'All' && e.branch !== branch) return false;
      if (type && type !== 'All' && e.type !== type) return false;
      if (search && String(search).trim()) {
        const q = String(search).trim().toLowerCase();
        const hay = `${e.particulars} ${e.party} ${e.reference} ${e.branch} ${e.paymentMode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const filteredCredit = filtered.reduce((s, e) => s + e.credit, 0);
    const filteredDebit = filtered.reduce((s, e) => s + e.debit, 0);

    return successResponse(res, {
      entries: filtered,
      summary: {
        ...summary,
        filteredCredit,
        filteredDebit,
        filteredNet: filteredCredit - filteredDebit,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports._internals = { buildPassbookEntries };
