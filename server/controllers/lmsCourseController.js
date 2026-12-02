const OnlineCourse = require('../models/OnlineCourse');
const CourseCategory = require('../models/CourseCategory');
const CourseModule = require('../models/CourseModule');
const VideoLecture = require('../models/VideoLecture');
const LectureProgress = require('../models/LectureProgress');
const Assignment = require('../models/Assignment');
const { escapeRegex, getStudentBatchIds, hasCourseAccess } = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// @desc    Get all online courses (filters: search, category, level, status)
// @route   GET /api/lms/courses
// @access  Protected
exports.getAllCourses = async (req, res, next) => {
  try {
    const { search, category, level, status, teacher, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (req.user?.role === 'student') {
      filter.status = 'published';
    } else if (req.user?.role === 'teacher') {
      if (teacher === 'me') {
        filter.teacher = req.user._id;
      } else if (status) {
        filter.status = status;
      }
    } else if (status) {
      filter.status = status;
    }

    if (category) filter.category = category;
    if (level) filter.level = level;
    if (teacher && teacher !== 'me') filter.teacher = teacher;

    if (search && search.trim()) {
      filter.title = { $regex: escapeRegex(search.trim()), $options: 'i' };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;
    const total = await OnlineCourse.countDocuments(filter);

    const courses = await OnlineCourse.find(filter)
      .populate('teacher', 'name email avatar')
      .populate('category', 'name icon')
      .populate('assignedBatches', 'name batchCode')
      .select(req.user?.role === 'student' ? '-enrolledStudents' : undefined)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return successResponse(res, {
      courses,
      pagination: { total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get enrolled courses for logged in student (direct OR via assignedBatches)
// @route   GET /api/lms/courses/my-learning
// @access  Private (student)
exports.getMyLearning = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const studentBatchIds = await getStudentBatchIds(studentId);

    const courses = await OnlineCourse.find({
      status: 'published',
      $or: [
        { enrolledStudents: studentId },
        ...(studentBatchIds.length > 0 ? [{ assignedBatches: { $in: studentBatchIds } }] : []),
      ],
    })
      .populate('teacher', 'name email avatar')
      .populate('category', 'name icon')
      .select('-enrolledStudents');

    const enriched = await Promise.all(
      courses.map(async (course) => {
        const totalLectures = await VideoLecture.countDocuments({ course: course._id, isPublished: true });
        const completedLectures = await LectureProgress.countDocuments({
          student: studentId,
          course: course._id,
          isCompleted: true,
        });

        const progressPercent = totalLectures > 0 ? Math.round((completedLectures / totalLectures) * 100) : 0;

        const lastProgress = await LectureProgress.findOne({ student: studentId, course: course._id })
          .sort({ updatedAt: -1 })
          .populate('lecture', 'title duration videoUrl thumbnail');

        return {
          ...course.toObject(),
          totalLectures,
          completedLectures,
          progressPercent,
          lastWatchedLecture: lastProgress?.lecture || null,
        };
      })
    );

    return successResponse(res, enriched);
  } catch (err) {
    next(err);
  }
};

// @desc    Get single online course with modules and lectures
// @route   GET /api/lms/courses/:id
// @access  Protected
exports.getCourseById = async (req, res, next) => {
  try {
    const courseQuery = OnlineCourse.findById(req.params.id)
      .populate('teacher', 'name email avatar')
      .populate('category', 'name icon')
      .populate('assignedBatches', 'name batchCode');

    if (req.user.role !== 'student') {
      courseQuery.populate('enrolledStudents', 'name email studentId');
    }

    const course = await courseQuery;
    if (!course) return errorResponse(res, 'Course not found', 404);

    if (req.user.role === 'teacher' && course.teacher?._id?.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to manage this course', 403);
    }

    const isEnrolled = await hasCourseAccess(req.user, course);
    if (req.user.role === 'student' && course.status !== 'published') {
      return errorResponse(res, 'Course is not available', 403);
    }

    const modules = await CourseModule.find({ course: course._id }).sort({ order: 1 });
    // Only return full lecture URLs if user has access to the course
    const lectures = isEnrolled
      ? await VideoLecture.find({ course: course._id }).sort({ order: 1 })
      : await VideoLecture.find({ course: course._id }).select('title duration module order isPublished').sort({ order: 1 });
    const assignments = isEnrolled
      ? await Assignment.find({ course: course._id, isActive: true }).sort({ deadline: 1 })
      : [];

    let completedLectureIds = [];
    if (req.user.role === 'student' && isEnrolled) {
      const progresses = await LectureProgress.find({
        student: req.user._id,
        course: course._id,
        isCompleted: true,
      }).select('lecture');
      completedLectureIds = progresses.map((p) => p.lecture.toString());
    }

    const safeCourse = course.toObject();
    if (req.user.role === 'student') {
      safeCourse.enrolledCount = safeCourse.enrolledStudents?.length || 0;
      delete safeCourse.enrolledStudents;
    }

    return successResponse(res, {
      course: safeCourse,
      modules,
      lectures,
      assignments,
      isEnrolled,
      completedLectureIds,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create online course (Admin, Teacher)
// @route   POST /api/lms/courses
// @access  Private (Admin, Teacher)
exports.createCourse = async (req, res, next) => {
  try {
    const {
      title, description, thumbnail, category, categoryName,
      level, duration, price, status, startDate, endDate,
      assignedBatches, teacher,
    } = req.body;

    if (!title) return errorResponse(res, 'Course title is required', 400);

    const assignedTeacher = req.user.role === 'admin' && teacher ? teacher : req.user._id;
    const numericPrice = price ? Math.max(0, Number(price)) : 0;

    const course = await OnlineCourse.create({
      title,
      description: description || '',
      thumbnail: thumbnail || '',
      category: category || null,
      categoryName: categoryName || 'Programming',
      level: level || 'Beginner',
      duration: duration || '10 hours',
      price: numericPrice,
      courseType: numericPrice > 0 ? 'Paid' : 'Free',
      status: status || 'published',
      startDate: startDate || null,
      endDate: endDate || null,
      assignedBatches: Array.isArray(assignedBatches) ? assignedBatches : [],
      teacher: assignedTeacher,
    });

    return successResponse(res, course, 'Course created successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Update online course
// @route   PUT /api/lms/courses/:id
// @access  Private (Admin, Teacher)
exports.updateCourse = async (req, res, next) => {
  try {
    const course = await OnlineCourse.findById(req.params.id);
    if (!course) return errorResponse(res, 'Course not found', 404);

    if (req.user.role !== 'admin' && course.teacher.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to edit this course', 403);
    }

    const allowedFields = [
      'title', 'description', 'thumbnail', 'category', 'categoryName',
      'level', 'duration', 'price', 'courseType', 'status',
      'startDate', 'endDate', 'assignedBatches',
    ];
    if (req.user.role === 'admin') allowedFields.push('teacher');

    const updates = {};
    allowedFields.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });
    if (updates.price !== undefined) {
      updates.price = Math.max(0, Number(updates.price));
      updates.courseType = updates.price > 0 ? 'Paid' : 'Free';
    }

    const updated = await OnlineCourse.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate('teacher', 'name email')
      .populate('category', 'name icon');

    return successResponse(res, updated, 'Course updated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Delete online course
// @route   DELETE /api/lms/courses/:id
// @access  Private (Admin)
exports.deleteCourse = async (req, res, next) => {
  try {
    const course = await OnlineCourse.findById(req.params.id);
    if (!course) return errorResponse(res, 'Course not found', 404);

    await VideoLecture.deleteMany({ course: course._id });
    await CourseModule.deleteMany({ course: course._id });
    await Assignment.deleteMany({ course: course._id });
    await LectureProgress.deleteMany({ course: course._id });
    await OnlineCourse.findByIdAndDelete(req.params.id);

    return successResponse(res, null, 'Course and related content deleted successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Enroll student to online course
// @route   POST /api/lms/courses/:id/enroll
// @access  Private (Admin, Teacher owns course, Student self-enroll ONLY if Free & published)
exports.enrollStudent = async (req, res, next) => {
  try {
    const course = await OnlineCourse.findById(req.params.id);
    if (!course) return errorResponse(res, 'Course not found', 404);

    if (req.user.role === 'teacher' && course.teacher.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to enroll students into this course', 403);
    }

    let studentId = req.body.studentId;
    if (req.user.role === 'student') {
      if (course.status !== 'published') {
        return errorResponse(res, 'Course is not published for enrollment', 400);
      }
      if (course.courseType === 'Paid' || (course.price && course.price > 0)) {
        return errorResponse(res, 'Paid courses require admin enrollment after fee verification', 403);
      }
      studentId = req.user._id;
    }

    if (!studentId) return errorResponse(res, 'Student ID is required', 400);

    await OnlineCourse.findByIdAndUpdate(course._id, {
      $addToSet: { enrolledStudents: studentId },
    });

    return successResponse(res, null, 'Student enrolled successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    LMS Dashboard Statistics (Admin / Teacher)
// @route   GET /api/lms/dashboard/stats
// @access  Private (Admin, Teacher)
exports.getLmsStats = async (req, res, next) => {
  try {
    const courseFilter = req.user.role === 'teacher' ? { teacher: req.user._id } : {};
    const courses = await OnlineCourse.find(courseFilter).select('_id status enrolledStudents');
    const courseIds = courses.map((c) => c._id);

    const totalCourses = courses.length;
    const activeCourses = courses.filter((c) => c.status === 'published').length;
    const totalLectures = await VideoLecture.countDocuments({ course: { $in: courseIds } });
    const totalAssignments = await Assignment.countDocuments({ course: { $in: courseIds } });

    const studentSet = new Set();
    courses.forEach((c) => {
      c.enrolledStudents.forEach((s) => studentSet.add(s.toString()));
    });
    const totalEnrolledStudents = studentSet.size;

    const allProgress = await LectureProgress.find({ course: { $in: courseIds } });
    const totalCompleted = allProgress.filter((p) => p.isCompleted).length;
    const avgCompletion = allProgress.length > 0 ? Math.round((totalCompleted / allProgress.length) * 100) : 0;

    return successResponse(res, {
      totalCourses,
      activeCourses,
      totalLectures,
      totalAssignments,
      totalEnrolledStudents,
      avgCompletion,
    });
  } catch (err) {
    next(err);
  }
};

// MODULES
exports.createModule = async (req, res, next) => {
  try {
    const { courseId, title, description, order } = req.body;
    if (!courseId || !title) return errorResponse(res, 'courseId and title are required', 400);

    const course = await OnlineCourse.findById(courseId);
    if (!course) return errorResponse(res, 'Course not found', 404);
    if (req.user.role === 'teacher' && course.teacher.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to add modules to this course', 403);
    }

    const moduleDoc = await CourseModule.create({
      course: courseId,
      title,
      description: description || '',
      order: order || 0,
    });
    return successResponse(res, moduleDoc, 'Module created successfully', 201);
  } catch (err) {
    next(err);
  }
};

exports.deleteModule = async (req, res, next) => {
  try {
    const moduleDoc = await CourseModule.findById(req.params.id);
    if (!moduleDoc) return errorResponse(res, 'Module not found', 404);

    const course = await OnlineCourse.findById(moduleDoc.course);
    if (course && req.user.role === 'teacher' && course.teacher.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to delete this module', 403);
    }

    await CourseModule.findByIdAndDelete(req.params.id);
    await VideoLecture.updateMany({ module: req.params.id }, { $set: { module: null } });
    return successResponse(res, null, 'Module deleted successfully');
  } catch (err) {
    next(err);
  }
};

// CATEGORIES
exports.getCategories = async (req, res, next) => {
  try {
    const categories = await CourseCategory.find({ isActive: true }).sort({ name: 1 });
    return successResponse(res, categories);
  } catch (err) {
    next(err);
  }
};

exports.createCategory = async (req, res, next) => {
  try {
    const { name, description, icon } = req.body;
    if (!name) return errorResponse(res, 'Category name is required', 400);

    const cat = await CourseCategory.create({ name, description, icon });
    return successResponse(res, cat, 'Category created', 201);
  } catch (err) {
    next(err);
  }
};
