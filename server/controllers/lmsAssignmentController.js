const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const OnlineCourse = require('../models/OnlineCourse');
const { getStudentBatchIds, hasCourseAccess } = require('../utils/security');
const { notifyUsers } = require('../utils/notify');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// @desc    Get assignments (scoped by role)
// @route   GET /api/lms/assignments
// @access  Protected
exports.getAllAssignments = async (req, res, next) => {
  try {
    const { courseId, batchId } = req.query;
    const filter = { isActive: true };

    if (courseId) filter.course = courseId;
    if (batchId) filter.batch = batchId;

    if (req.user.role === 'teacher') {
      const ownCourses = await OnlineCourse.find({ teacher: req.user._id }).select('_id');
      const ownCourseIds = ownCourses.map((c) => c._id);
      filter.$or = [{ teacher: req.user._id }, { course: { $in: ownCourseIds } }];
    } else if (req.user.role === 'student') {
      const studentBatchIds = await getStudentBatchIds(req.user._id);
      const enrolledCourses = await OnlineCourse.find({
        status: 'published',
        $or: [
          { enrolledStudents: req.user._id },
          ...(studentBatchIds.length > 0 ? [{ assignedBatches: { $in: studentBatchIds } }] : []),
        ],
      }).select('_id');
      const enrolledCourseIds = enrolledCourses.map((c) => c._id);

      if (courseId && !enrolledCourseIds.some((id) => id.toString() === String(courseId))) {
        return errorResponse(res, 'Not authorized to view assignments for this course', 403);
      }
      filter.course = courseId || { $in: enrolledCourseIds };
    }

    const assignments = await Assignment.find(filter)
      .populate('course', 'title thumbnail')
      .populate('batch', 'name batchCode')
      .populate('module', 'title order')
      .populate('teacher', 'name email avatar')
      .sort({ deadline: 1 });

    if (req.user?.role === 'student') {
      const submissions = await AssignmentSubmission.find({
        student: req.user._id,
      });
      const submissionMap = new Map();
      submissions.forEach((s) => submissionMap.set(s.assignment.toString(), s));

      const enriched = assignments.map((a) => ({
        ...a.toObject(),
        mySubmission: submissionMap.get(a._id.toString()) || null,
      }));
      return successResponse(res, enriched);
    }

    return successResponse(res, assignments);
  } catch (err) {
    next(err);
  }
};

// @desc    Get assignment by ID with submissions
// @route   GET /api/lms/assignments/:id
// @access  Protected
exports.getAssignmentById = async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate('course', 'title thumbnail teacher enrolledStudents assignedBatches')
      .populate('batch', 'name batchCode')
      .populate('teacher', 'name email avatar');

    if (!assignment) return errorResponse(res, 'Assignment not found', 404);

    if (req.user.role === 'teacher') {
      const isOwner =
        assignment.teacher?._id?.toString() === req.user._id.toString() ||
        assignment.course?.teacher?.toString() === req.user._id.toString();
      if (!isOwner) return errorResponse(res, 'Not authorized to view this assignment', 403);
    }

    if (req.user.role === 'student') {
      const allowed = await hasCourseAccess(req.user, assignment.course);
      if (!allowed) return errorResponse(res, 'Not authorized to view this assignment', 403);
    }

    let submissions = [];
    let mySubmission = null;

    if (req.user.role === 'student') {
      mySubmission = await AssignmentSubmission.findOne({
        assignment: assignment._id,
        student: req.user._id,
      });
    } else {
      submissions = await AssignmentSubmission.find({ assignment: assignment._id })
        .populate('student', 'name email studentId avatar')
        .sort({ submittedAt: -1 });
    }

    return successResponse(res, { assignment, mySubmission, submissions });
  } catch (err) {
    next(err);
  }
};

// @desc    Create new assignment
// @route   POST /api/lms/assignments
// @access  Private (Admin, Teacher)
exports.createAssignment = async (req, res, next) => {
  try {
    const { course, batch, module, title, instructions, maxMarks, deadline, attachments } = req.body;

    if (!course || !title || !deadline) {
      return errorResponse(res, 'Course, title, and deadline are required', 400);
    }

    const courseDoc = await OnlineCourse.findById(course);
    if (!courseDoc) return errorResponse(res, 'Course not found', 404);

    if (req.user.role === 'teacher' && courseDoc.teacher.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to create assignments for this course', 403);
    }

    const assignment = await Assignment.create({
      course,
      batch: batch || null,
      module: module || null,
      teacher: req.user._id,
      title,
      instructions: instructions || '',
      maxMarks: maxMarks ? Number(maxMarks) : 100,
      deadline: new Date(deadline),
      attachments: Array.isArray(attachments) ? attachments : [],
    });

    if (courseDoc.enrolledStudents?.length > 0) {
      notifyUsers(courseDoc.enrolledStudents, {
        title: `New Assignment: ${title}`,
        message: `Due on ${new Date(deadline).toLocaleDateString('en-IN')} (${courseDoc.title}).`,
        type: 'info',
        link: '/student/assignments',
      });
    }

    return successResponse(res, assignment, 'Assignment created successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Submit assignment (Student)
// @route   POST /api/lms/assignments/:id/submit
// @access  Private (Student)
exports.submitAssignment = async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return errorResponse(res, 'Assignment not found', 404);

    const courseDoc = await OnlineCourse.findById(assignment.course);
    const allowed = await hasCourseAccess(req.user, courseDoc);
    if (!allowed) {
      return errorResponse(res, 'You are not enrolled in this course', 403);
    }

    const { submissionText, files } = req.body;
    const now = new Date();
    const isLate = now > new Date(assignment.deadline);

    const submission = await AssignmentSubmission.findOneAndUpdate(
      { assignment: assignment._id, student: req.user._id },
      {
        $set: {
          submissionText: submissionText || '',
          files: Array.isArray(files) ? files : [],
          status: isLate ? 'Late Submission' : 'Submitted',
          submittedAt: now,
        },
      },
      { new: true, upsert: true }
    );

    return successResponse(res, submission, 'Assignment submitted successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Evaluate student submission (Teacher, Admin)
// @route   PUT /api/lms/assignments/submissions/:submissionId/evaluate
// @access  Private (Teacher, Admin)
exports.evaluateSubmission = async (req, res, next) => {
  try {
    const { marksObtained, feedback, status } = req.body;

    const submission = await AssignmentSubmission.findById(req.params.submissionId);
    if (!submission) return errorResponse(res, 'Submission not found', 404);

    const assignment = await Assignment.findById(submission.assignment);
    if (!assignment) return errorResponse(res, 'Parent assignment not found', 404);

    if (req.user.role === 'teacher' && assignment.teacher.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to evaluate submissions for this assignment', 403);
    }

    if (marksObtained !== undefined) {
      const numericMarks = Number(marksObtained);
      if (Number.isNaN(numericMarks) || numericMarks < 0 || numericMarks > assignment.maxMarks) {
        return errorResponse(res, `Marks must be between 0 and ${assignment.maxMarks}`, 400);
      }
      submission.marksObtained = numericMarks;
    }
    if (feedback !== undefined) submission.feedback = feedback;
    submission.status = status || 'Evaluated';
    submission.evaluatedBy = req.user._id;
    submission.evaluatedAt = new Date();

    await submission.save();

    notifyUsers([submission.student], {
      title: `Assignment Graded: ${assignment.title}`,
      message: `You scored ${submission.marksObtained ?? 0}/${assignment.maxMarks}.`,
      type: 'success',
      link: '/student/assignments',
    });

    return successResponse(res, submission, 'Submission evaluated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Delete assignment
// @route   DELETE /api/lms/assignments/:id
// @access  Private (Admin, Teacher)
exports.deleteAssignment = async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return errorResponse(res, 'Assignment not found', 404);

    if (req.user.role === 'teacher' && assignment.teacher.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to delete this assignment', 403);
    }

    await AssignmentSubmission.deleteMany({ assignment: assignment._id });
    await Assignment.findByIdAndDelete(req.params.id);

    return successResponse(res, null, 'Assignment deleted successfully');
  } catch (err) {
    next(err);
  }
};
