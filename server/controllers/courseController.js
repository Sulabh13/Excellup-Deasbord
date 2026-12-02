const Course = require('../models/Course');
const Batch = require('../models/Batch');
const Enrollment = require('../models/Enrollment');
const StudentProfile = require('../models/StudentProfile');
const FeePayment = require('../models/FeePayment');
const { escapeRegex } = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');

const generateCourseCode = async (name) => {
  const words = String(name || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let prefix = words.length >= 2
    ? words.slice(0, 4).map((w) => w[0]).join('').toUpperCase()
    : (words[0] || 'CRS').slice(0, 4).toUpperCase();
  if (prefix.length < 2) prefix = (prefix + 'CRS').slice(0, 3);

  const existing = await Course.find({ code: { $regex: `^${prefix}-\\d+$` } }).select('code');
  let maxSeq = 100;
  existing.forEach((c) => {
    const num = parseInt(String(c.code).split('-').pop(), 10);
    if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
  });
  return `${prefix}-${maxSeq + 1}`;
};

// @desc    Create a course
// @route   POST /api/courses
// @access  Private (admin)
exports.createCourse = async (req, res, next) => {
  try {
    const { name, code, description, duration, fees, deliveryMode, isActive } = req.body;
    if (!name) return errorResponse(res, 'Course name is required', 400);

    const finalCode = code && String(code).trim()
      ? String(code).trim().toUpperCase()
      : await generateCourseCode(name);

    const existing = await Course.findOne({ code: finalCode });
    if (existing) return errorResponse(res, `Course code '${finalCode}' already exists`, 400);

    const course = await Course.create({
      name: String(name).trim(),
      code: finalCode,
      description: description || null,
      duration: duration || '6 Months',
      fees: Number(fees || 0),
      deliveryMode: deliveryMode || 'offline',
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });
    return successResponse(res, course, 'Course created successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get all courses with batch count, student count, and course revenue
// @route   GET /api/courses
// @access  Private
exports.getAllCourses = async (req, res, next) => {
  try {
    const { isActive, search, deliveryMode } = req.query;
    const filter = {};
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (deliveryMode) filter.deliveryMode = deliveryMode;
    if (search && String(search).trim()) {
      filter.name = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
    }

    const [courses, batches, feeAgg, profileAgg] = await Promise.all([
      Course.find(filter).sort({ name: 1 }),
      Batch.find().select('_id course'),
      FeePayment.aggregate([
        { $group: { _id: '$course', totalIncome: { $sum: '$amountPaid' } } },
      ]),
      StudentProfile.aggregate([
        { $match: { course: { $ne: null } } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
    ]);

    const batchIdsByCourse = new Map();
    const batchToCourse = new Map();
    batches.forEach((b) => {
      if (!b.course) return;
      const cid = b.course.toString();
      if (!batchIdsByCourse.has(cid)) batchIdsByCourse.set(cid, []);
      batchIdsByCourse.get(cid).push(b._id);
      batchToCourse.set(b._id.toString(), cid);
    });

    const enrollments = await Enrollment.find({ status: 'active' }).select('batch student');
    const studentSetsByCourse = new Map();
    enrollments.forEach((e) => {
      const cid = batchToCourse.get(e.batch?.toString());
      if (!cid || !e.student) return;
      if (!studentSetsByCourse.has(cid)) studentSetsByCourse.set(cid, new Set());
      studentSetsByCourse.get(cid).add(e.student.toString());
    });

    const profileCountMap = new Map(profileAgg.map((p) => [p._id.toString(), p.count]));
    const incomeMap = new Map(feeAgg.map((f) => [f._id?.toString(), f.totalIncome || 0]));

    const enriched = courses.map((c) => {
      const cid = c._id.toString();
      const batchCount = batchIdsByCourse.get(cid)?.length || 0;
      const batchStudentsCount = studentSetsByCourse.get(cid)?.size || 0;
      const totalStudents = Math.max(batchStudentsCount, profileCountMap.get(cid) || 0);
      const totalIncome = incomeMap.get(cid) || 0;
      return {
        ...c.toObject(),
        batchCount,
        totalStudents,
        totalIncome,
      };
    });

    return successResponse(res, enriched);
  } catch (err) {
    next(err);
  }
};

// @desc    Get single course
// @route   GET /api/courses/:id
// @access  Private
exports.getCourseById = async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return errorResponse(res, 'Course not found', 404);
    return successResponse(res, course);
  } catch (err) {
    next(err);
  }
};

// @desc    Update course
// @route   PUT /api/courses/:id
// @access  Private (admin)
exports.updateCourse = async (req, res, next) => {
  try {
    const { name, code, description, duration, fees, deliveryMode, isActive } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (code !== undefined) updates.code = String(code).trim().toUpperCase();
    if (description !== undefined) updates.description = description;
    if (duration !== undefined) updates.duration = duration;
    if (fees !== undefined) updates.fees = Number(fees);
    if (deliveryMode !== undefined) updates.deliveryMode = deliveryMode;
    if (isActive !== undefined) updates.isActive = isActive;

    const course = await Course.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!course) return errorResponse(res, 'Course not found', 404);
    return successResponse(res, course, 'Course updated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Delete course
// @route   DELETE /api/courses/:id
// @access  Private (admin)
exports.deleteCourse = async (req, res, next) => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) return errorResponse(res, 'Course not found', 404);
    return successResponse(res, null, 'Course deleted successfully');
  } catch (err) {
    next(err);
  }
};

module.exports._internals = { generateCourseCode };
