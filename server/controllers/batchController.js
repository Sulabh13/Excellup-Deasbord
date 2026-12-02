const mongoose = require('mongoose');
const Batch = require('../models/Batch');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const TeacherProfile = require('../models/TeacherProfile');
const Subject = require('../models/Subject');
const OnlineCourse = require('../models/OnlineCourse');
const CourseModule = require('../models/CourseModule');
const VideoLecture = require('../models/VideoLecture');
const LectureProgress = require('../models/LectureProgress');
const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const {
  escapeRegex,
  isTeacherAssignedToBatch,
  isStudentEnrolledInBatch,
  getStudentBatchIds,
} = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const generateBatchCode = async (courseDoc, startDate) => {
  const coursePrefix = String(courseDoc?.code || courseDoc?.name || 'BATCH')
    .split('-')[0]
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8) || 'BATCH';
  const refDate = startDate ? new Date(startDate) : new Date();
  const validDate = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const mon = MONTHS_SHORT[validDate.getMonth()];
  const year = validDate.getFullYear();
  const baseCode = `${coursePrefix}-${mon}-${year}`;

  const existing = await Batch.find({ batchCode: { $regex: `^${escapeRegex(baseCode)}` } }).select('batchCode');
  if (existing.length === 0) return baseCode;
  const existingSet = new Set(existing.map((b) => b.batchCode));
  if (!existingSet.has(baseCode)) return baseCode;

  let seq = 2;
  while (existingSet.has(`${baseCode}-${seq}`)) seq++;
  return `${baseCode}-${seq}`;
};

const composeScheduleString = ({ schedule, scheduleDays, startTimeSlot, endTimeSlot }) => {
  if (Array.isArray(scheduleDays) && scheduleDays.length > 0) {
    const daysLabel = scheduleDays.join(', ');
    if (startTimeSlot && endTimeSlot) {
      return `${daysLabel} • ${startTimeSlot} - ${endTimeSlot}`;
    }
    return daysLabel;
  }
  return schedule || null;
};

// @desc    Create a batch
// @route   POST /api/batches
// @access  Private (admin)
exports.createBatch = async (req, res, next) => {
  try {
    const {
      name, batchCode, course, courseId, subject, subjectId,
      teacher, teacherId, schedule, scheduleDays, startTimeSlot, endTimeSlot,
      startDate, endDate, maxStudents, description,
    } = req.body;

    const targetCourse = course || courseId;
    const targetSubject = subject || subjectId || null;
    const targetTeacher = teacher || teacherId || null;

    if (!name || !targetCourse) {
      return errorResponse(res, 'Name and course are required', 400);
    }

    const courseDoc = await Course.findById(targetCourse).select('name code');
    if (!courseDoc) return errorResponse(res, 'Course not found', 404);

    const finalCode = batchCode && String(batchCode).trim()
      ? String(batchCode).trim().toUpperCase()
      : await generateBatchCode(courseDoc, startDate);

    const existing = await Batch.findOne({ batchCode: finalCode });
    if (existing) return errorResponse(res, `Batch code '${finalCode}' already exists`, 400);

    const finalSchedule = composeScheduleString({ schedule, scheduleDays, startTimeSlot, endTimeSlot });

    const batch = await Batch.create({
      name,
      batchCode: finalCode,
      course: targetCourse,
      subject: targetSubject,
      teacher: targetTeacher,
      schedule: finalSchedule,
      scheduleDays: Array.isArray(scheduleDays) ? scheduleDays : [],
      startTimeSlot: startTimeSlot || null,
      endTimeSlot: endTimeSlot || null,
      startDate: startDate || null,
      endDate: endDate || null,
      maxStudents: maxStudents || 50,
      description: description || null,
    });

    if (targetTeacher) {
      await TeacherProfile.findOneAndUpdate(
        { user: targetTeacher },
        { $addToSet: { assignedBatches: batch._id } }
      );
    }

    return successResponse(res, batch, 'Batch created successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get all batches (with enrolledCount)
// @route   GET /api/batches
// @access  Private
exports.getAllBatches = async (req, res, next) => {
  try {
    const { course, isActive, search } = req.query;
    const filter = {};

    if (req.user.role === 'teacher') {
      filter.teacher = req.user._id;
    } else if (req.user.role === 'student') {
      const batchIds = await getStudentBatchIds(req.user._id);
      filter._id = { $in: batchIds };
    }

    if (course) filter.course = course;
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (search && String(search).trim()) {
      filter.name = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
    }

    const [batches, enrollmentAgg] = await Promise.all([
      Batch.find(filter)
        .populate('course', 'name code duration')
        .populate('subject', 'name code')
        .populate('teacher', 'name email')
        .sort({ createdAt: -1 }),
      Enrollment.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: '$batch', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(enrollmentAgg.map((e) => [e._id?.toString(), e.count]));
    const enriched = batches.map((b) => ({
      ...b.toObject(),
      enrolledCount: countMap.get(b._id.toString()) || 0,
    }));

    return successResponse(res, enriched);
  } catch (err) {
    next(err);
  }
};

// @desc    Get single batch
// @route   GET /api/batches/:id
// @access  Private
exports.getBatchById = async (req, res, next) => {
  try {
    const batch = await Batch.findById(req.params.id)
      .populate('course', 'name code fees duration')
      .populate('subject', 'name code')
      .populate('teacher', 'name email avatar');

    if (!batch) return errorResponse(res, 'Batch not found', 404);

    if (req.user.role === 'teacher') {
      if (!batch.teacher || batch.teacher._id.toString() !== req.user._id.toString()) {
        return errorResponse(res, 'Not authorized to view this batch', 403);
      }
    } else if (req.user.role === 'student') {
      const enrolled = await isStudentEnrolledInBatch(req.user._id, batch._id);
      if (!enrolled) {
        return errorResponse(res, 'Not authorized to view this batch', 403);
      }
    }

    const enrolledCount = await Enrollment.countDocuments({ batch: batch._id, status: 'active' });
    return successResponse(res, { batch, enrolledCount });
  } catch (err) {
    next(err);
  }
};

// @desc    Update batch
// @route   PUT /api/batches/:id
// @access  Private (admin)
exports.updateBatch = async (req, res, next) => {
  try {
    const {
      name, batchCode, course, courseId, subject, subjectId,
      teacher, teacherId, schedule, scheduleDays, startTimeSlot, endTimeSlot,
      startDate, endDate, maxStudents, isActive, description,
    } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (batchCode !== undefined) updates.batchCode = String(batchCode).trim().toUpperCase();
    if (course !== undefined) updates.course = course;
    else if (courseId !== undefined) updates.course = courseId;
    if (subject !== undefined) updates.subject = subject || null;
    else if (subjectId !== undefined) updates.subject = subjectId || null;
    if (teacher !== undefined) updates.teacher = teacher || null;
    else if (teacherId !== undefined) updates.teacher = teacherId || null;

    if (scheduleDays !== undefined) updates.scheduleDays = Array.isArray(scheduleDays) ? scheduleDays : [];
    if (startTimeSlot !== undefined) updates.startTimeSlot = startTimeSlot;
    if (endTimeSlot !== undefined) updates.endTimeSlot = endTimeSlot;
    if (schedule !== undefined || scheduleDays !== undefined || startTimeSlot !== undefined || endTimeSlot !== undefined) {
      updates.schedule = composeScheduleString({ schedule, scheduleDays, startTimeSlot, endTimeSlot });
    }
    if (startDate !== undefined) updates.startDate = startDate;
    if (endDate !== undefined) updates.endDate = endDate;
    if (maxStudents !== undefined) updates.maxStudents = maxStudents;
    if (isActive !== undefined) updates.isActive = isActive;
    if (description !== undefined) updates.description = description;

    const existingBatch = await Batch.findById(req.params.id);
    if (!existingBatch) return errorResponse(res, 'Batch not found', 404);
    const previousTeacherId = existingBatch.teacher ? existingBatch.teacher.toString() : null;

    const batch = await Batch.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    })
      .populate('course', 'name code')
      .populate('subject', 'name code')
      .populate('teacher', 'name email');

    const newTeacherId = updates.teacher !== undefined
      ? (updates.teacher ? updates.teacher.toString() : null)
      : previousTeacherId;

    if (previousTeacherId && previousTeacherId !== newTeacherId) {
      await TeacherProfile.findOneAndUpdate(
        { user: previousTeacherId },
        { $pull: { assignedBatches: batch._id } }
      );
    }
    if (newTeacherId) {
      await TeacherProfile.findOneAndUpdate(
        { user: newTeacherId },
        { $addToSet: { assignedBatches: batch._id } }
      );
    }

    return successResponse(res, batch, 'Batch updated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Delete batch
// @route   DELETE /api/batches/:id
// @access  Private (admin)
exports.deleteBatch = async (req, res, next) => {
  try {
    const batch = await Batch.findByIdAndDelete(req.params.id);
    if (!batch) return errorResponse(res, 'Batch not found', 404);
    await TeacherProfile.updateMany({ assignedBatches: batch._id }, { $pull: { assignedBatches: batch._id } });
    return successResponse(res, null, 'Batch deleted successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Get students enrolled in a batch
// @route   GET /api/batches/:id/students
// @access  Private (admin, teacher, enrolled student)
exports.getBatchStudents = async (req, res, next) => {
  try {
    if (req.user.role === 'teacher') {
      const assigned = await isTeacherAssignedToBatch(req.user._id, req.params.id);
      if (!assigned) return errorResponse(res, 'Not authorized to view students of this batch', 403);
    } else if (req.user.role === 'student') {
      const enrolled = await isStudentEnrolledInBatch(req.user._id, req.params.id);
      if (!enrolled) return errorResponse(res, 'Not authorized to view students of this batch', 403);
    }

    const { status = 'active' } = req.query;
    const enrollments = await Enrollment.find({ batch: req.params.id, status })
      .populate({
        path: 'student',
        select: 'name email studentId avatar isActive',
      })
      .sort({ enrollmentDate: -1 });

    return successResponse(res, enrollments);
  } catch (err) {
    next(err);
  }
};

// @desc    Enroll a student in a batch
// @route   POST /api/batches/:id/enroll
// @access  Private (admin)
exports.enrollStudentToBatch = async (req, res, next) => {
  try {
    const { studentId } = req.body;
    if (!studentId) return errorResponse(res, 'studentId is required', 400);

    const batch = await Batch.findById(req.params.id);
    if (!batch) return errorResponse(res, 'Batch not found', 404);

    let student = null;
    const idStr = String(studentId).trim();
    if (mongoose.Types.ObjectId.isValid(idStr)) {
      student = await User.findById(idStr);
      if (!student || student.role !== 'student') {
        const profile = await StudentProfile.findById(idStr);
        if (profile) student = await User.findById(profile.user);
      }
    }
    if (!student) {
      student = await User.findOne({ studentId: idStr, role: 'student' });
    }
    if (!student || student.role !== 'student') {
      return errorResponse(res, 'Student not found', 404);
    }

    const currentCount = await Enrollment.countDocuments({ batch: batch._id, status: 'active' });
    if (currentCount >= batch.maxStudents) {
      return errorResponse(res, 'Batch is full. Max students limit reached.', 400);
    }

    const actualStudentId = student._id;
    const existing = await Enrollment.findOne({ student: actualStudentId, batch: batch._id });
    if (existing) {
      if (existing.status === 'active') {
        return errorResponse(res, 'Student is already enrolled in this batch', 400);
      }
      existing.status = 'active';
      await existing.save();
    } else {
      await Enrollment.create({ student: actualStudentId, batch: batch._id });
    }

    await StudentProfile.findOneAndUpdate({ user: actualStudentId }, { batch: batch._id });

    return successResponse(res, null, 'Student enrolled successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Remove student from batch
// @route   DELETE /api/batches/:id/students/:studentId
// @access  Private (admin)
exports.removeStudentFromBatch = async (req, res, next) => {
  try {
    const idStr = String(req.params.studentId).trim();
    let actualStudentId = idStr;

    if (mongoose.Types.ObjectId.isValid(idStr)) {
      const student = await User.findById(idStr);
      if (!student || student.role !== 'student') {
        const profile = await StudentProfile.findById(idStr);
        if (profile) actualStudentId = profile.user;
      }
    } else {
      const student = await User.findOne({ studentId: idStr, role: 'student' });
      if (student) actualStudentId = student._id;
    }

    const enrollment = await Enrollment.findOneAndUpdate(
      { batch: req.params.id, student: actualStudentId },
      { status: 'dropped' },
      { new: true }
    );

    if (!enrollment) return errorResponse(res, 'Enrollment not found', 404);
    return successResponse(res, null, 'Student removed from batch successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Get student's My Batch curriculum roadmap (modules, topics, topic-wise assignments, progress)
//          Intentionally omits teacher, schedule, start/end dates, and classmates.
// @route   GET /api/batches/my/roadmap
// @access  Private (student)
exports.getMyBatchRoadmap = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const [profile, enrollments] = await Promise.all([
      StudentProfile.findOne({ user: studentId }).populate({
        path: 'batch',
        select: 'name batchCode course',
        populate: { path: 'course', select: 'name code duration description' },
      }),
      Enrollment.find({ student: studentId, status: 'active' }).populate({
        path: 'batch',
        select: 'name batchCode course',
        populate: { path: 'course', select: 'name code duration description' },
      }),
    ]);

    const activeBatch = profile?.batch || enrollments[0]?.batch || null;
    const studentBatchIds = await getStudentBatchIds(studentId);

    const batchHeader = activeBatch
      ? {
          _id: activeBatch._id,
          name: activeBatch.name,
          batchCode: activeBatch.batchCode,
          course: activeBatch.course
            ? {
                _id: activeBatch.course._id,
                name: activeBatch.course.name,
                code: activeBatch.course.code,
                duration: activeBatch.course.duration,
              }
            : null,
        }
      : null;

    const courseSubjects = batchHeader?.course?._id
      ? await Subject.find({ course: batchHeader.course._id }).select('name code description').sort({ name: 1 })
      : [];

    const onlineCourses = await OnlineCourse.find({
      status: 'published',
      $or: [
        { enrolledStudents: studentId },
        ...(studentBatchIds.length > 0 ? [{ assignedBatches: { $in: studentBatchIds } }] : []),
      ],
    })
      .select('title description level duration categoryName')
      .sort({ createdAt: 1 });

    const onlineIds = onlineCourses.map((c) => c._id);

    const [modules, lectures, completedProgress, assignments, submissions] = onlineIds.length > 0
      ? await Promise.all([
          CourseModule.find({ course: { $in: onlineIds } }).sort({ order: 1, createdAt: 1 }),
          VideoLecture.find({ course: { $in: onlineIds }, isPublished: true })
            .select('course module title duration durationMinutes order')
            .sort({ order: 1, createdAt: 1 }),
          LectureProgress.find({ student: studentId, course: { $in: onlineIds }, isCompleted: true }).select('lecture'),
          Assignment.find({ course: { $in: onlineIds }, isActive: true })
            .select('course module title instructions maxMarks deadline')
            .sort({ deadline: 1 }),
          AssignmentSubmission.find({ student: studentId }).select('assignment status marksObtained feedback submittedAt'),
        ])
      : [[], [], [], [], []];

    const completedSet = new Set(completedProgress.map((p) => p.lecture.toString()));
    const submissionMap = new Map(submissions.map((s) => [s.assignment.toString(), s]));
    const courseTitleMap = new Map(onlineCourses.map((c) => [c._id.toString(), c.title]));

    let foundCurrent = false;
    const roadmapModules = modules.map((mod, idx) => {
      const mId = mod._id.toString();
      const modTopics = lectures
        .filter((l) => l.module && l.module.toString() === mId)
        .map((l) => ({
          _id: l._id,
          courseId: l.course,
          title: l.title,
          duration: l.duration,
          completed: completedSet.has(l._id.toString()),
        }));

      const modAssignments = assignments
        .filter((a) => a.module && a.module.toString() === mId)
        .map((a) => {
          const sub = submissionMap.get(a._id.toString()) || null;
          return {
            _id: a._id,
            title: a.title,
            instructions: a.instructions,
            maxMarks: a.maxMarks,
            deadline: a.deadline,
            mySubmission: sub,
          };
        });

      const doneTopics = modTopics.filter((t) => t.completed).length;
      const doneAssignments = modAssignments.filter((a) => Boolean(a.mySubmission)).length;
      const totalItems = modTopics.length + modAssignments.length;
      const completedItems = doneTopics + doneAssignments;
      const progressPercent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

      const isComplete = totalItems > 0 && completedItems === totalItems;
      let status = 'upcoming';
      if (isComplete) {
        status = 'completed';
      } else if (!foundCurrent) {
        status = 'current';
        foundCurrent = true;
      }

      return {
        _id: mod._id,
        level: idx + 1,
        courseId: mod.course,
        courseTitle: courseTitleMap.get(mod.course.toString()) || 'Course',
        title: mod.title,
        description: mod.description,
        topics: modTopics,
        assignments: modAssignments,
        completedTopics: doneTopics,
        totalTopics: modTopics.length,
        completedAssignments: doneAssignments,
        totalAssignments: modAssignments.length,
        progressPercent,
        status,
      };
    });

    const generalTopics = lectures
      .filter((l) => !l.module)
      .map((l) => ({
        _id: l._id,
        courseId: l.course,
        courseTitle: courseTitleMap.get(l.course.toString()) || 'Course',
        title: l.title,
        duration: l.duration,
        completed: completedSet.has(l._id.toString()),
      }));

    const generalAssignments = assignments
      .filter((a) => !a.module)
      .map((a) => ({
        _id: a._id,
        courseId: a.course,
        courseTitle: courseTitleMap.get(a.course.toString()) || 'Course',
        title: a.title,
        instructions: a.instructions,
        maxMarks: a.maxMarks,
        deadline: a.deadline,
        mySubmission: submissionMap.get(a._id.toString()) || null,
      }));

    const totalTopicsCount = lectures.length;
    const completedTopicsCount = lectures.filter((l) => completedSet.has(l._id.toString())).length;
    const totalAssignmentsCount = assignments.length;
    const submittedAssignmentsCount = assignments.filter((a) => submissionMap.has(a._id.toString())).length;
    const totalSteps = totalTopicsCount + totalAssignmentsCount;
    const doneSteps = completedTopicsCount + submittedAssignmentsCount;

    return successResponse(res, {
      batch: batchHeader,
      subjects: courseSubjects,
      courses: onlineCourses,
      modules: roadmapModules,
      generalTopics,
      generalAssignments,
      summary: {
        totalModules: roadmapModules.length,
        completedModules: roadmapModules.filter((m) => m.status === 'completed').length,
        totalTopics: totalTopicsCount,
        completedTopics: completedTopicsCount,
        totalAssignments: totalAssignmentsCount,
        submittedAssignments: submittedAssignmentsCount,
        overallPercent: totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports._internals = { generateBatchCode, composeScheduleString };
