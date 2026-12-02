const Attendance = require('../models/Attendance');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const { isTeacherAssignedToBatch, getTeacherBatchIds } = require('../utils/security');
const { notifyUsers } = require('../utils/notify');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// @desc    Mark attendance for a batch on a date
// @route   POST /api/attendance/mark
// @access  Private (admin, teacher)
exports.markAttendance = async (req, res, next) => {
  try {
    const { batchId, date, records } = req.body;
    // records: [{studentId, status, remark}]

    if (!batchId || !date || !Array.isArray(records) || records.length === 0) {
      return errorResponse(res, 'batchId, date, and records array are required', 400);
    }

    if (req.user.role === 'teacher') {
      const assigned = await isTeacherAssignedToBatch(req.user._id, batchId);
      if (!assigned) {
        return errorResponse(res, 'Not authorized to mark attendance for this batch', 403);
      }
    }

    const attendanceDate = new Date(date);
    attendanceDate.setUTCHours(0, 0, 0, 0);

    const results = { created: 0, updated: 0, errors: [] };
    const absentStudentIds = [];

    for (const record of records) {
      const { studentId, status, remark } = record;
      if (!studentId || !status) {
        results.errors.push({ studentId, reason: 'studentId and status are required' });
        continue;
      }
      if (!['present', 'absent', 'late'].includes(status)) {
        results.errors.push({ studentId, reason: `Invalid status: ${status}` });
        continue;
      }

      try {
        const existing = await Attendance.findOne({
          student: studentId,
          batch: batchId,
          date: attendanceDate,
        });

        if (existing) {
          existing.status = status;
          existing.markedBy = req.user._id;
          if (remark !== undefined) existing.remark = remark;
          await existing.save();
          results.updated++;
        } else {
          await Attendance.create({
            student: studentId,
            batch: batchId,
            date: attendanceDate,
            status,
            markedBy: req.user._id,
            remark: remark || null,
          });
          results.created++;
        }
        if (status === 'absent') absentStudentIds.push(studentId);
      } catch (e) {
        results.errors.push({ studentId, reason: e.message });
      }
    }

    if (absentStudentIds.length > 0) {
      notifyUsers(absentStudentIds, {
        title: 'Attendance Alert',
        message: `You were marked absent on ${attendanceDate.toISOString().slice(0, 10)}.`,
        type: 'attendance',
        link: '/student/attendance',
      });
    }

    return successResponse(res, results, 'Attendance marked successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Get attendance for a batch on a specific date
// @route   GET /api/attendance/batch
// @access  Private (admin, teacher)
exports.getAttendanceByBatchDate = async (req, res, next) => {
  try {
    const batchId = req.params.batchId || req.query.batchId;
    const date = req.params.date || req.query.date || new Date().toISOString().slice(0, 10);

    if (!batchId) {
      return errorResponse(res, 'batchId is required', 400);
    }

    if (req.user.role === 'teacher') {
      const assigned = await isTeacherAssignedToBatch(req.user._id, batchId);
      if (!assigned) {
        return errorResponse(res, 'Not authorized to view attendance for this batch', 403);
      }
    }

    const attendanceDate = new Date(date);
    attendanceDate.setUTCHours(0, 0, 0, 0);
    const nextDay = new Date(attendanceDate);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);

    const records = await Attendance.find({
      batch: batchId,
      date: { $gte: attendanceDate, $lt: nextDay },
    })
      .populate('student', 'name email studentId avatar')
      .populate('markedBy', 'name role');

    const summary = {
      total: records.length,
      present: records.filter((r) => r.status === 'present').length,
      absent: records.filter((r) => r.status === 'absent').length,
      late: records.filter((r) => r.status === 'late').length,
    };

    return successResponse(res, { records, summary });
  } catch (err) {
    next(err);
  }
};

// @desc    Update a single attendance record
// @route   PUT /api/attendance/:id
// @access  Private (admin, teacher)
exports.updateAttendance = async (req, res, next) => {
  try {
    const { status, remark } = req.body;
    if (!status || !['present', 'absent', 'late'].includes(status)) {
      return errorResponse(res, "Invalid status. Use 'present', 'absent', or 'late'", 400);
    }

    const existing = await Attendance.findById(req.params.id);
    if (!existing) return errorResponse(res, 'Attendance record not found', 404);

    if (req.user.role === 'teacher') {
      const assigned = await isTeacherAssignedToBatch(req.user._id, existing.batch);
      if (!assigned) {
        return errorResponse(res, 'Not authorized to update attendance for this batch', 403);
      }
    }

    const record = await Attendance.findByIdAndUpdate(
      req.params.id,
      { status, remark: remark || null, markedBy: req.user._id },
      { new: true, runValidators: true }
    ).populate('student', 'name email studentId');

    return successResponse(res, record, 'Attendance updated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Get student attendance (calendar data) with optional month/year filter
// @route   GET /api/attendance/student
// @access  Private (student sees own only)
exports.getStudentAttendance = async (req, res, next) => {
  try {
    const studentId = req.params.studentId || req.query.studentId || (req.user.role === 'student' ? req.user._id.toString() : null);
    const { month, year, batchId } = req.query;

    if (!studentId) {
      return errorResponse(res, 'studentId is required', 400);
    }

    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return errorResponse(res, 'Not authorized to view this attendance', 403);
    }

    const filter = { student: studentId };
    if (batchId) filter.batch = batchId;

    if (month && year) {
      const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
      const endDate = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59);
      filter.date = { $gte: startDate, $lte: endDate };
    } else if (year) {
      const startDate = new Date(parseInt(year), 0, 1);
      const endDate = new Date(parseInt(year), 11, 31, 23, 59, 59);
      filter.date = { $gte: startDate, $lte: endDate };
    }

    const records = await Attendance.find(filter)
      .populate('batch', 'name batchCode')
      .sort({ date: 1 });

    // Build calendar map
    const calendarData = records.map((r) => ({
      date: r.date,
      status: r.status,
      batch: r.batch,
      remark: r.remark,
    }));

    const total = records.length;
    const present = records.filter((r) => r.status === 'present').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const late = records.filter((r) => r.status === 'late').length;
    const percentage = total > 0 ? Math.round(((present + late) / total) * 100) : 0;

    return successResponse(res, { calendarData, summary: { total, present, absent, late, percentage } });
  } catch (err) {
    next(err);
  }
};

// @desc    Get attendance report (batch-wise or student-wise)
// @route   GET /api/attendance/report
// @access  Private (admin, teacher)
exports.getAttendanceReport = async (req, res, next) => {
  try {
    const { batchId, studentId, startDate, endDate } = req.query;

    const filter = {};
    if (req.user.role === 'teacher') {
      const teacherBatchIds = await getTeacherBatchIds(req.user._id);
      if (batchId) {
        if (!teacherBatchIds.some((id) => id.toString() === String(batchId))) {
          return errorResponse(res, 'Not authorized to view report for this batch', 403);
        }
        filter.batch = batchId;
      } else {
        filter.batch = { $in: teacherBatchIds };
      }
    } else if (batchId) {
      filter.batch = batchId;
    }
    if (studentId) filter.student = studentId;
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    const records = await Attendance.find(filter)
      .populate('student', 'name email studentId')
      .populate('batch', 'name batchCode')
      .sort({ date: 1 });

    // Aggregate per student
    const reportMap = {};
    for (const r of records) {
      if (!r.student) continue;
      const sid = r.student._id.toString();
      if (!reportMap[sid]) {
        reportMap[sid] = {
          student: r.student,
          batch: r.batch,
          total: 0,
          present: 0,
          absent: 0,
          late: 0,
        };
      }
      reportMap[sid].total++;
      reportMap[sid][r.status]++;
    }

    const report = Object.values(reportMap).map((item) => ({
      ...item,
      percentage:
        item.total > 0 ? Math.round(((item.present + item.late) / item.total) * 100) : 0,
    }));

    return successResponse(res, report);
  } catch (err) {
    next(err);
  }
};

// @desc    Export attendance as CSV
// @route   GET /api/attendance/export-csv
// @access  Private (admin, teacher)
exports.exportAttendanceCSV = async (req, res, next) => {
  try {
    const { batchId, startDate, endDate } = req.query;

    const filter = {};
    if (req.user.role === 'teacher') {
      const teacherBatchIds = await getTeacherBatchIds(req.user._id);
      if (batchId) {
        if (!teacherBatchIds.some((id) => id.toString() === String(batchId))) {
          return errorResponse(res, 'Not authorized to export attendance for this batch', 403);
        }
        filter.batch = batchId;
      } else {
        filter.batch = { $in: teacherBatchIds };
      }
    } else if (batchId) {
      filter.batch = batchId;
    }
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    const records = await Attendance.find(filter)
      .populate('student', 'name email studentId')
      .populate('batch', 'name batchCode')
      .populate('markedBy', 'name')
      .sort({ date: 1 });

    // Build CSV
    const headers = ['Student Name', 'Student ID', 'Email', 'Batch', 'Date', 'Status', 'Marked By', 'Remark'];
    const rows = records.map((r) => [
      r.student?.name || 'Unknown',
      r.student?.studentId || '',
      r.student?.email || '',
      r.batch ? r.batch.batchCode : '',
      new Date(r.date).toISOString().split('T')[0],
      r.status,
      r.markedBy ? r.markedBy.name : '',
      r.remark || '',
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance.csv"');
    return res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
};
