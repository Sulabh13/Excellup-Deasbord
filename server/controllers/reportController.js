const Attendance = require('../models/Attendance');
const TestAttempt = require('../models/TestAttempt');
const MCQTest = require('../models/MCQTest');
const { getTeacherBatchIds } = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const ExcelJS = require('exceljs');

const resolveBatchFilterForRole = async (req, requestedBatchId) => {
  if (req.user.role !== 'teacher') {
    return requestedBatchId ? { batch: requestedBatchId } : {};
  }
  const teacherBatchIds = await getTeacherBatchIds(req.user._id);
  if (requestedBatchId) {
    const allowed = teacherBatchIds.some((id) => id.toString() === String(requestedBatchId));
    if (!allowed) return null;
    return { batch: requestedBatchId };
  }
  return { batch: { $in: teacherBatchIds } };
};

// ── Daily Attendance Report ──────────────────────────────────────────
exports.getDailyAttendanceReport = async (req, res) => {
  try {
    const { date, batchId } = req.query;
    const batchFilter = await resolveBatchFilterForRole(req, batchId);
    if (batchFilter === null) {
      return errorResponse(res, 'Not authorized to view report for this batch', 403);
    }

    const targetDate = date ? new Date(date) : new Date();
    const start = new Date(targetDate); start.setHours(0, 0, 0, 0);
    const end = new Date(targetDate); end.setHours(23, 59, 59, 999);
    const filter = { date: { $gte: start, $lte: end }, ...batchFilter };

    const records = await Attendance.find(filter)
      .populate('student', 'name email studentId')
      .populate('batch', 'name')
      .sort('student.name');
    const present = records.filter(r => r.status === 'present').length;
    const absent = records.filter(r => r.status === 'absent').length;
    const late = records.filter(r => r.status === 'late').length;
    return successResponse(res, { records, summary: { total: records.length, present, absent, late } });
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// ── Monthly Attendance Report ────────────────────────────────────────
exports.getMonthlyAttendanceReport = async (req, res) => {
  try {
    const { month, year, batchId } = req.query;
    const batchFilter = await resolveBatchFilterForRole(req, batchId);
    if (batchFilter === null) {
      return errorResponse(res, 'Not authorized to view report for this batch', 403);
    }

    const m = parseInt(month, 10) || new Date().getMonth() + 1;
    const y = parseInt(year, 10) || new Date().getFullYear();
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0, 23, 59, 59, 999);
    const filter = { date: { $gte: start, $lte: end }, ...batchFilter };

    const records = await Attendance.find(filter)
      .populate('student', 'name email studentId')
      .populate('batch', 'name');
    const byStudent = {};
    records.forEach(r => {
      if (!r.student) return;
      const sid = r.student._id.toString();
      if (!byStudent[sid]) byStudent[sid] = { student: r.student, present: 0, absent: 0, late: 0 };
      byStudent[sid][r.status]++;
    });
    const data = Object.values(byStudent).map(d => ({
      ...d,
      total: d.present + d.absent + d.late,
      percentage: d.present + d.late + d.absent > 0
        ? Math.round(((d.present + d.late) / (d.present + d.absent + d.late)) * 100) : 0,
    }));
    return successResponse(res, data);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// ── Student Attendance Report ────────────────────────────────────────
exports.getStudentAttendanceReport = async (req, res) => {
  try {
    const { studentId } = req.query;
    if (!studentId) return errorResponse(res, 'studentId is required', 400);

    const batchFilter = await resolveBatchFilterForRole(req, null);
    const filter = { student: studentId, ...batchFilter };

    const records = await Attendance.find(filter)
      .populate('batch', 'name').sort('date');
    const present = records.filter(r => r.status === 'present').length;
    const absent = records.filter(r => r.status === 'absent').length;
    const late = records.filter(r => r.status === 'late').length;
    const percentage = records.length > 0 ? Math.round(((present + late) / records.length) * 100) : 0;
    return successResponse(res, { records, summary: { total: records.length, present, absent, late, percentage } });
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// ── Batch Attendance Report ──────────────────────────────────────────
exports.getBatchAttendanceReport = async (req, res) => {
  try {
    const { batchId, month, year } = req.query;
    const batchFilter = await resolveBatchFilterForRole(req, batchId);
    if (batchFilter === null) {
      return errorResponse(res, 'Not authorized to view report for this batch', 403);
    }

    const filter = { ...batchFilter };
    if (month && year) {
      const m = parseInt(month, 10); const y = parseInt(year, 10);
      filter.date = { $gte: new Date(y, m - 1, 1), $lte: new Date(y, m, 0, 23, 59, 59) };
    }
    const records = await Attendance.find(filter)
      .populate('student', 'name email studentId').sort('date');
    return successResponse(res, records);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// ── Test Result Report ───────────────────────────────────────────────
exports.getTestResultReport = async (req, res) => {
  try {
    const { testId } = req.query;
    const filter = { status: { $in: ['submitted', 'auto-submitted'] } };

    if (req.user.role === 'teacher') {
      const ownTests = await MCQTest.find({ createdBy: req.user._id }).select('_id');
      const ownIds = ownTests.map((t) => t._id.toString());
      if (testId) {
        if (!ownIds.includes(String(testId))) {
          return errorResponse(res, 'Not authorized to view results for this test', 403);
        }
        filter.test = testId;
      } else {
        filter.test = { $in: ownIds };
      }
    } else if (testId) {
      filter.test = testId;
    }

    const attempts = await TestAttempt.find(filter)
      .populate('student', 'name email studentId')
      .populate('test', 'title totalMarks passingPercentage isResultPublished')
      .sort('-submitTime');
    return successResponse(res, attempts);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// ── Export Attendance Excel ──────────────────────────────────────────
exports.exportAttendanceExcel = async (req, res) => {
  try {
    const { batchId, month, year } = req.query;
    const batchFilter = await resolveBatchFilterForRole(req, batchId);
    if (batchFilter === null) {
      return errorResponse(res, 'Not authorized to export attendance for this batch', 403);
    }

    const filter = { ...batchFilter };
    if (month && year) {
      const m = parseInt(month, 10); const y = parseInt(year, 10);
      filter.date = { $gte: new Date(y, m - 1, 1), $lte: new Date(y, m, 0, 23, 59, 59) };
    }
    const records = await Attendance.find(filter)
      .populate('student', 'name studentId').populate('batch', 'name').sort('date');

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Attendance');
    sheet.columns = [
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Student Name', key: 'studentName', width: 25 },
      { header: 'Student ID', key: 'studentId', width: 15 },
      { header: 'Batch', key: 'batch', width: 20 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Remark', key: 'remark', width: 20 },
    ];
    records.forEach(r => {
      sheet.addRow({
        date: r.date ? new Date(r.date).toLocaleDateString('en-IN') : '',
        studentName: r.student?.name || '',
        studentId: r.student?.studentId || '',
        batch: r.batch?.name || '',
        status: r.status,
        remark: r.remark || '',
      });
    });
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7C3AED' } };
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=attendance.xlsx');
    await workbook.xlsx.write(res);
    return res.end();
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// ── Export Results CSV ───────────────────────────────────────────────
exports.exportResultsCSV = async (req, res) => {
  try {
    const { testId } = req.query;
    const filter = { status: { $in: ['submitted', 'auto-submitted'] } };

    if (req.user.role === 'teacher') {
      const ownTests = await MCQTest.find({ createdBy: req.user._id }).select('_id');
      const ownIds = ownTests.map((t) => t._id.toString());
      if (testId) {
        if (!ownIds.includes(String(testId))) {
          return errorResponse(res, 'Not authorized to export results for this test', 403);
        }
        filter.test = testId;
      } else {
        filter.test = { $in: ownIds };
      }
    } else if (testId) {
      filter.test = testId;
    }

    const attempts = await TestAttempt.find(filter)
      .populate('student', 'name email studentId')
      .populate('test', 'title totalMarks');

    const rows = [['Student Name', 'Student ID', 'Email', 'Test', 'Obtained Marks', 'Total Marks', 'Percentage', 'Status', 'Submit Time']];
    attempts.forEach(a => {
      rows.push([
        a.student?.name || '', a.student?.studentId || '', a.student?.email || '',
        a.test?.title || '', a.obtainedMarks, a.totalMarks,
        a.percentage + '%', a.isPassed ? 'Pass' : 'Fail',
        a.submitTime ? new Date(a.submitTime).toLocaleString('en-IN') : '',
      ]);
    });

    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=results.csv');
    return res.send(csv);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};
