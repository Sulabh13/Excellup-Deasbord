const DoubtQuery = require('../models/DoubtQuery');
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const Batch = require('../models/Batch');
const OnlineCourse = require('../models/OnlineCourse');
const { notifyUsers } = require('../utils/notify');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// @desc    Get teachers available for a student to ask doubts
// @route   GET /api/doubts/teachers
// @access  Private (student, admin)
exports.getAvailableTeachers = async (req, res, next) => {
  try {
    const teachers = await User.find({ role: 'teacher', isActive: true })
      .select('name email avatar')
      .sort({ name: 1 });

    if (req.user.role !== 'student') {
      return successResponse(res, teachers);
    }

    // Prioritize teachers assigned to student's batch or online courses
    const enrollments = await Enrollment.find({ student: req.user._id, status: 'active' }).select('batch');
    const batchIds = enrollments.map((e) => e.batch);
    const [batches, onlineCourses] = await Promise.all([
      Batch.find({ _id: { $in: batchIds } }).select('teacher'),
      OnlineCourse.find({ enrolledStudents: req.user._id }).select('teacher'),
    ]);

    const preferredIds = new Set([
      ...batches.map((b) => b.teacher?.toString()).filter(Boolean),
      ...onlineCourses.map((c) => c.teacher?.toString()).filter(Boolean),
    ]);

    const enriched = teachers.map((t) => ({
      ...t.toObject(),
      isMyTeacher: preferredIds.has(t._id.toString()),
    }));

    enriched.sort((a, b) => Number(b.isMyTeacher) - Number(a.isMyTeacher));
    return successResponse(res, enriched);
  } catch (err) {
    next(err);
  }
};

// @desc    Get doubt queries (scoped by role)
// @route   GET /api/doubts
// @access  Private
exports.getDoubts = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'student') filter.student = req.user._id;
    else if (req.user.role === 'teacher') filter.teacher = req.user._id;

    if (req.query.status) filter.status = req.query.status;

    const doubts = await DoubtQuery.find(filter)
      .populate('student', 'name email studentId')
      .populate('teacher', 'name email')
      .populate('batch', 'name batchCode')
      .sort({ createdAt: -1 });

    return successResponse(res, doubts);
  } catch (err) {
    next(err);
  }
};

// @desc    Create a doubt/query from student to teacher
// @route   POST /api/doubts
// @access  Private (student)
exports.createDoubt = async (req, res, next) => {
  try {
    const { teacherId, subject, message, batchId } = req.body;
    if (!teacherId || !subject || !message) {
      return errorResponse(res, 'Teacher, subject/topic, and message are required', 400);
    }

    const teacher = await User.findOne({ _id: teacherId, role: 'teacher', isActive: true });
    if (!teacher) return errorResponse(res, 'Selected teacher not found', 404);

    const doubt = await DoubtQuery.create({
      student: req.user._id,
      teacher: teacher._id,
      batch: batchId || null,
      subject: String(subject).trim(),
      message: String(message).trim(),
      status: 'open',
    });

    notifyUsers([teacher._id], {
      title: `New Doubt from ${req.user.name}`,
      message: `${subject}: ${String(message).slice(0, 120)}`,
      type: 'info',
      link: '/teacher/doubts',
    });

    const populated = await DoubtQuery.findById(doubt._id)
      .populate('student', 'name email studentId')
      .populate('teacher', 'name email');

    return successResponse(res, populated, 'Doubt sent to teacher!', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Teacher/Admin replies to a student doubt
// @route   PUT /api/doubts/:id/reply
// @access  Private (teacher, admin)
exports.replyDoubt = async (req, res, next) => {
  try {
    const { reply, status } = req.body;
    if (!reply || !String(reply).trim()) {
      return errorResponse(res, 'Reply text is required', 400);
    }

    const doubt = await DoubtQuery.findById(req.params.id);
    if (!doubt) return errorResponse(res, 'Doubt query not found', 404);

    if (req.user.role === 'teacher' && doubt.teacher.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to reply to this query', 403);
    }

    doubt.reply = String(reply).trim();
    doubt.status = status === 'resolved' ? 'resolved' : 'replied';
    doubt.repliedAt = new Date();
    await doubt.save();

    notifyUsers([doubt.student], {
      title: `Teacher Replied: ${doubt.subject}`,
      message: doubt.reply.slice(0, 120),
      type: 'success',
      link: '/student',
    });

    const populated = await DoubtQuery.findById(doubt._id)
      .populate('student', 'name email studentId')
      .populate('teacher', 'name email');

    return successResponse(res, populated, 'Reply sent to student');
  } catch (err) {
    next(err);
  }
};

// @desc    Mark doubt as resolved
// @route   PATCH /api/doubts/:id/resolve
// @access  Private
exports.resolveDoubt = async (req, res, next) => {
  try {
    const doubt = await DoubtQuery.findById(req.params.id);
    if (!doubt) return errorResponse(res, 'Doubt query not found', 404);

    const uid = req.user._id.toString();
    if (
      req.user.role !== 'admin' &&
      doubt.student.toString() !== uid &&
      doubt.teacher.toString() !== uid
    ) {
      return errorResponse(res, 'Not authorized', 403);
    }

    doubt.status = 'resolved';
    await doubt.save();
    return successResponse(res, doubt, 'Doubt marked as resolved');
  } catch (err) {
    next(err);
  }
};
