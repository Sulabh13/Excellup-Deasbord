const StudentFee = require('../models/StudentFee');
const FeePayment = require('../models/FeePayment');
const Expense = require('../models/Expense');
const IncomeTransaction = require('../models/IncomeTransaction');
const BranchProject = require('../models/BranchProject');
const { FINANCE_BRANCHES } = require('../models/BranchProject');
const Course = require('../models/Course');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// @desc    Get real-time Multi-Branch Finance Dashboard statistics & charts
// @route   GET /api/finance/reports/dashboard
// @access  Private (Admin)
exports.getFinanceDashboardStats = async (req, res, next) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // 1. Coaching Student Fee aggregation
    const feeTotals = await StudentFee.aggregate([
      {
        $group: {
          _id: null,
          totalExpected: { $sum: '$finalPayable' },
          totalCollectedFromFeeRecords: { $sum: '$amountPaid' },
          totalPending: { $sum: '$remainingBalance' },
        },
      },
    ]);

    const totalExpected = feeTotals[0]?.totalExpected || 0;
    const totalPendingCoaching = feeTotals[0]?.totalPending || 0;

    // 2. Collected coaching fees
    const allPayments = await FeePayment.aggregate([
      { $group: { _id: null, total: { $sum: '$amountPaid' } } },
    ]);
    const totalFeesCollected = allPayments[0]?.total || 0;

    const todayPayments = await FeePayment.aggregate([
      { $match: { paymentDate: { $gte: startOfToday } } },
      { $group: { _id: null, total: { $sum: '$amountPaid' } } },
    ]);
    const todayCollection = todayPayments[0]?.total || 0;

    const monthPayments = await FeePayment.aggregate([
      { $match: { paymentDate: { $gte: startOfMonth } } },
      { $group: { _id: null, total: { $sum: '$amountPaid' } } },
    ]);
    const monthCollection = monthPayments[0]?.total || 0;

    // 3. Branch projects pending amounts
    const branchProjectsPendingAgg = await BranchProject.aggregate([
      { $match: { status: { $ne: 'Cancelled' } } },
      { $group: { _id: '$branch', pending: { $sum: '$pendingAmount' }, agreed: { $sum: '$agreedAmount' }, received: { $sum: '$receivedAmount' } } },
    ]);
    const branchPendingMap = {};
    let totalBranchPending = 0;
    branchProjectsPendingAgg.forEach((b) => {
      branchPendingMap[b._id] = b.pending || 0;
      totalBranchPending += b.pending || 0;
    });

    // 4. Other Income Transactions grouped by branch (excluding Student Course Fees to avoid double counting FeePayment)
    const otherIncomeByBranchAgg = await IncomeTransaction.aggregate([
      { $match: { source: { $ne: 'Student Course Fees' } } },
      { $group: { _id: '$branch', total: { $sum: '$amount' } } },
    ]);

    const branchRevenue = {};
    FINANCE_BRANCHES.forEach((b) => { branchRevenue[b] = 0; });
    branchRevenue.Coaching = totalFeesCollected;

    let totalOtherIncome = 0;
    otherIncomeByBranchAgg.forEach((row) => {
      const b = FINANCE_BRANCHES.includes(row._id) ? row._id : 'Others';
      branchRevenue[b] = (branchRevenue[b] || 0) + (row.total || 0);
      totalOtherIncome += row.total || 0;
    });

    const totalRevenue = totalFeesCollected + totalOtherIncome;
    const totalPendingAmount = totalPendingCoaching + totalBranchPending;

    // 5. Expenses total & by branch
    const [allExpensesAgg, monthExpensesAgg, expenseByBranchAgg] = await Promise.all([
      Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
      Expense.aggregate([{ $match: { expenseDate: { $gte: startOfMonth } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Expense.aggregate([{ $group: { _id: '$branch', total: { $sum: '$amount' } } }]),
    ]);

    const totalExpenses = allExpensesAgg[0]?.total || 0;
    const monthExpenseTotal = monthExpensesAgg[0]?.total || 0;

    const branchExpenses = {};
    FINANCE_BRANCHES.forEach((b) => { branchExpenses[b] = 0; });
    expenseByBranchAgg.forEach((row) => {
      const b = FINANCE_BRANCHES.includes(row._id) ? row._id : 'Others';
      branchExpenses[b] = (branchExpenses[b] || 0) + (row.total || 0);
    });

    const inFundAmount = totalRevenue - totalExpenses;

    const branchBreakdown = FINANCE_BRANCHES.map((branch) => ({
      branch,
      revenue: branchRevenue[branch] || 0,
      expense: branchExpenses[branch] || 0,
      pending: branch === 'Coaching' ? totalPendingCoaching : (branchPendingMap[branch] || 0),
      net: (branchRevenue[branch] || 0) - (branchExpenses[branch] || 0),
    }));

    // 6. Monthly breakdown for past 6 months (combined revenue vs expenses)
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextD = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const monthLabel = d.toLocaleString('default', { month: 'short' });

      const [mCollection, mOtherIncome, mExpense] = await Promise.all([
        FeePayment.aggregate([
          { $match: { paymentDate: { $gte: d, $lt: nextD } } },
          { $group: { _id: null, total: { $sum: '$amountPaid' } } },
        ]),
        IncomeTransaction.aggregate([
          { $match: { source: { $ne: 'Student Course Fees' }, date: { $gte: d, $lt: nextD } } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        Expense.aggregate([
          { $match: { expenseDate: { $gte: d, $lt: nextD } } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
      ]);

      const incomeVal = (mCollection[0]?.total || 0) + (mOtherIncome[0]?.total || 0);
      const expenseVal = mExpense[0]?.total || 0;

      monthlyTrend.push({
        month: monthLabel,
        income: incomeVal,
        expense: expenseVal,
        profit: incomeVal - expenseVal,
      });
    }

    // 7. Course-wise collection
    const courseWise = await StudentFee.aggregate([
      {
        $group: {
          _id: '$course',
          collected: { $sum: '$amountPaid' },
          pending: { $sum: '$remainingBalance' },
          studentsCount: { $sum: 1 },
        },
      },
    ]);

    const populatedCourseWise = await Promise.all(
      courseWise.map(async (cw) => {
        const c = await Course.findById(cw._id).select('name code');
        return {
          courseName: c?.name || 'Unknown',
          collected: cw.collected,
          pending: cw.pending,
          studentsCount: cw.studentsCount,
        };
      })
    );

    return successResponse(res, {
      cards: {
        totalRevenue,
        totalExpenses,
        totalPendingAmount,
        inFundAmount,
        totalFeesExpected: totalExpected,
        totalFeesCollected,
        totalPendingFees: totalPendingCoaching,
        todayCollection,
        thisMonthCollection: monthCollection,
        thisMonthExpense: monthExpenseTotal,
        netIncome: totalRevenue,
        netProfit: inFundAmount,
      },
      branchRevenue,
      branchExpenses,
      branchBreakdown,
      monthlyTrend,
      courseWise: populatedCourseWise,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Export financial reports to CSV
// @route   GET /api/finance/reports/export/:type
// @access  Private (Admin)
exports.exportReportCSV = async (req, res, next) => {
  try {
    const { type } = req.params;
    let csvData = '';

    if (type === 'student-fees') {
      const records = await StudentFee.find()
        .populate('student', 'name studentId email')
        .populate('course', 'name')
        .populate('batch', 'name');

      csvData = 'Student Name,Student ID,Email,Course,Batch,Total Fees,Discount,Final Payable,Paid Amount,Remaining Balance,Status\n';
      records.forEach((r) => {
        csvData += `"${r.student?.name || ''}","${r.student?.studentId || ''}","${r.student?.email || ''}","${r.course?.name || ''}","${r.batch?.name || ''}",${r.totalCourseFees},${r.discount},${r.finalPayable},${r.amountPaid},${r.remainingBalance},"${r.paymentStatus}"\n`;
      });
    } else if (type === 'payments') {
      const payments = await FeePayment.find()
        .populate('student', 'name studentId')
        .populate('course', 'name')
        .populate('collectedBy', 'name');

      csvData = 'Receipt No,Date,Student Name,Student ID,Course,Amount Paid,Payment Mode,Transaction ID,Collected By\n';
      payments.forEach((p) => {
        csvData += `"${p.receiptNumber}","${p.paymentDate ? p.paymentDate.toISOString().split('T')[0] : ''}","${p.student?.name || ''}","${p.student?.studentId || ''}","${p.course?.name || ''}",${p.amountPaid},"${p.paymentMode}","${p.transactionId || ''}","${p.collectedBy?.name || ''}"\n`;
      });
    } else if (type === 'expenses') {
      const expenses = await Expense.find().populate('addedBy', 'name');

      csvData = 'Date,Branch,Title,Category,Amount,Payment Mode,Paid To,Added By\n';
      expenses.forEach((e) => {
        csvData += `"${e.expenseDate ? e.expenseDate.toISOString().split('T')[0] : ''}","${e.branch || 'Coaching'}","${e.title}","${e.category}",${e.amount},"${e.paymentMode}","${e.paidTo || ''}","${e.addedBy?.name || ''}"\n`;
      });
    } else {
      return errorResponse(res, 'Invalid report type', 400);
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=excellup-${type}-report.csv`);
    return res.status(200).send(csvData);
  } catch (err) {
    next(err);
  }
};
