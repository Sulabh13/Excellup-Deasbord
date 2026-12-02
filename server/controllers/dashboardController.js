const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const TeacherProfile = require('../models/TeacherProfile');
const Batch = require('../models/Batch');
const Course = require('../models/Course');
const Attendance = require('../models/Attendance');
const MCQTest = require('../models/MCQTest');
const TestAttempt = require('../models/TestAttempt');
const Enrollment = require('../models/Enrollment');
const Announcement = require('../models/Announcement');
const StudyMaterial = require('../models/StudyMaterial');
const OnlineCourse = require('../models/OnlineCourse');
const VideoLecture = require('../models/VideoLecture');
const LectureProgress = require('../models/LectureProgress');
const { getStudentBatchIds } = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// ─── ADMIN DASHBOARD ────────────────────────────────────────────────
exports.getAdminDashboard = async (req, res) => {
  try {
    const [totalStudents, totalTeachers, totalBatches, totalCourses] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'teacher', isActive: true }),
      Batch.countDocuments({ isActive: true }),
      Course.countDocuments({ isActive: true }),
    ]);

    // Today's attendance
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
    const todayAttendance = await Attendance.countDocuments({
      date: { $gte: todayStart, $lte: todayEnd }, status: 'present',
    });

    const now = new Date();
    const activeTests = await MCQTest.countDocuments({
      startTime: { $lte: now }, endTime: { $gte: now }, status: { $ne: 'draft' },
    });
    const upcomingTests = await MCQTest.countDocuments({
      startTime: { $gt: now }, status: { $ne: 'draft' },
    });

    // Monthly enrollment chart (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1); sixMonthsAgo.setHours(0, 0, 0, 0);

    const enrollmentData = await Enrollment.aggregate([
      { $match: { enrollmentDate: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { year: { $year: '$enrollmentDate' }, month: { $month: '$enrollmentDate' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    // Batch-wise student count
    const batchDistribution = await Enrollment.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$batch', count: { $sum: 1 } } },
      { $lookup: { from: 'batches', localField: '_id', foreignField: '_id', as: 'batchInfo' } },
      { $unwind: '$batchInfo' },
      { $project: { name: '$batchInfo.name', count: 1 } },
      { $limit: 10 },
    ]);

    // Recent tests
    const recentTests = await MCQTest.find()
      .populate('subject', 'name').populate('batch', 'name')
      .sort('-createdAt').limit(5).select('title status startTime endTime');

    // Recent activity — recent users
    const recentStudents = await User.find({ role: 'student' })
      .sort('-createdAt').limit(5).select('name email createdAt');

    successResponse(res, {
      totalStudents, totalTeachers, totalBatches, totalCourses,
      todayAttendance, activeTests, upcomingTests,
      enrollmentChart: enrollmentData,
      batchDistribution,
      recentTests,
      recentStudents,
    }, 'Admin dashboard data');
  } catch (err) {
    errorResponse(res, err.message, 500);
  }
};

// ─── TEACHER DASHBOARD ───────────────────────────────────────────────
exports.getTeacherDashboard = async (req, res) => {
  try {
    const teacher = await TeacherProfile.findOne({ user: req.user._id });
    const assignedBatches = await Batch.find({ teacher: req.user._id, isActive: true })
      .populate('course', 'name').populate('subject', 'name');

    const batchIds = assignedBatches.map(b => b._id);

    const totalStudents = await Enrollment.countDocuments({ batch: { $in: batchIds }, status: 'active' });

    const now = new Date();
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);

    // Attendance marked today per batch
    const attendanceToday = await Attendance.aggregate([
      { $match: { batch: { $in: batchIds }, date: { $gte: todayStart, $lte: todayEnd } } },
      { $group: { _id: '$batch', count: { $sum: 1 } } },
    ]);

    const upcomingTests = await MCQTest.find({
      batch: { $in: batchIds }, startTime: { $gt: now }, status: { $ne: 'draft' },
    }).populate('subject', 'name').sort('startTime').limit(5);

    const recentMaterials = await StudyMaterial.find({ uploadedBy: req.user._id })
      .populate('subject', 'name').populate('batch', 'name')
      .sort('-createdAt').limit(5);

    successResponse(res, {
      assignedBatches,
      totalStudents,
      attendanceToday,
      upcomingTests,
      recentMaterials,
    }, 'Teacher dashboard data');
  } catch (err) {
    errorResponse(res, err.message, 500);
  }
};

    // ─── STUDENT DASHBOARD ───────────────────────────────────────────────
exports.getStudentDashboard = async (req, res) => {
  try {
    const enrollment = await Enrollment.findOne({ student: req.user._id, status: 'active' })
      .populate({
        path: 'batch',
        populate: [
          { path: 'teacher', select: 'name email' },
          { path: 'course', select: 'name code duration deliveryMode' },
        ],
      });

    const profile = await StudentProfile.findOne({ user: req.user._id })
      .populate('course', 'name code duration deliveryMode')
      .populate('batch', 'name batchCode schedule startDate endDate');

    // Attendance summary
    const totalAttendance = await Attendance.countDocuments({ student: req.user._id });
    const presentCount = await Attendance.countDocuments({ student: req.user._id, status: 'present' });
    const lateCount = await Attendance.countDocuments({ student: req.user._id, status: 'late' });
    const attendancePercentage = totalAttendance > 0
      ? Math.round(((presentCount + lateCount) / totalAttendance) * 100) : 0;

    // Batch / LMS progression calculation
    const activeBatch = enrollment?.batch || profile?.batch;
    const batchId = activeBatch?._id;
    const now = new Date();

    let batchProgressPercent = 0;
    let daysRemaining = null;
    if (activeBatch?.startDate && activeBatch?.endDate) {
      const startMs = new Date(activeBatch.startDate).getTime();
      const endMs = new Date(activeBatch.endDate).getTime();
      if (endMs > startMs) {
        const elapsed = Math.max(0, Math.min(endMs - startMs, now.getTime() - startMs));
        batchProgressPercent = Math.round((elapsed / (endMs - startMs)) * 100);
        daysRemaining = Math.max(0, Math.ceil((endMs - now.getTime()) / (1000 * 60 * 60 * 24)));
      }
    }

    // LMS progress summary for student
    const enrolledOnline = await OnlineCourse.find({
      status: 'published',
      $or: [
        { enrolledStudents: req.user._id },
        ...(batchId ? [{ assignedBatches: batchId }] : []),
      ],
    }).select('_id title duration level');

    const onlineIds = enrolledOnline.map((c) => c._id);
    const [totalLectures, completedLectures] = await Promise.all([
      onlineIds.length > 0 ? VideoLecture.countDocuments({ course: { $in: onlineIds }, isPublished: true }) : 0,
      onlineIds.length > 0 ? LectureProgress.countDocuments({ student: req.user._id, course: { $in: onlineIds }, isCompleted: true }) : 0,
    ]);
    const lmsProgressPercent = totalLectures > 0 ? Math.round((completedLectures / totalLectures) * 100) : 0;

    const batchProgress = {
      batchName: activeBatch?.name || null,
      batchCode: activeBatch?.batchCode || null,
      courseName: activeBatch?.course?.name || profile?.course?.name || null,
      duration: activeBatch?.course?.duration || profile?.course?.duration || '6 Months',
      schedule: activeBatch?.schedule || null,
      startDate: activeBatch?.startDate || null,
      endDate: activeBatch?.endDate || null,
      daysRemaining,
      progressPercent:
        profile?.learningMode === 'online'
          ? lmsProgressPercent
          : batchProgressPercent || lmsProgressPercent || attendancePercentage,
      lmsProgressPercent,
      completedLectures,
      totalLectures,
      enrolledOnlineCount: enrolledOnline.length,
    };

    // Upcoming & Active tests across ALL student batches (Enrollment + StudentProfile.batch)
    const allStudentBatchIds = await getStudentBatchIds(req.user._id);
    const batchQuery = allStudentBatchIds.length > 0
      ? { $or: [{ batch: { $in: allStudentBatchIds } }, { batches: { $in: allStudentBatchIds } }] }
      : null;

    let upcomingTests = [];
    let activeTests = [];
    if (batchQuery) {
      const candidateTests = await MCQTest.find({
        ...batchQuery,
        status: { $in: ['active', 'scheduled'] },
      })
        .populate('subject', 'name')
        .sort('startTime');

      const studentAttempts = await TestAttempt.find({
        student: req.user._id,
        test: { $in: candidateTests.map((t) => t._id) },
      }).select('test status');
      const attemptByTest = new Map(studentAttempts.map((a) => [a.test.toString(), a]));

      candidateTests.forEach((t) => {
        const start = t.startTime ? new Date(t.startTime) : null;
        const end = t.endTime ? new Date(t.endTime) : null;
        if (start && start > now) {
          upcomingTests.push(t);
        } else if ((!start || start <= now) && (!end || end >= now)) {
          const obj = t.toObject();
          const att = attemptByTest.get(t._id.toString());
          obj.myAttemptStatus = att?.status || null;
          obj.myAttemptId = att?._id || null;
          activeTests.push(obj);
        }
      });
      upcomingTests = upcomingTests.slice(0, 6);
    }

    // Recent materials
    const recentMaterials = allStudentBatchIds.length > 0
      ? await StudyMaterial.find({ batch: { $in: allStudentBatchIds }, isActive: true })
          .populate('subject', 'name').sort('-createdAt').limit(6)
      : [];

    // Latest result (redact marks/percentage until teacher/admin publishes)
    const latestAttemptDoc = await TestAttempt.findOne({
      student: req.user._id, status: { $in: ['submitted', 'auto-submitted'] },
    }).populate('test', 'title totalMarks isResultPublished').sort('-submitTime');

    let latestAttempt = null;
    if (latestAttemptDoc) {
      const obj = latestAttemptDoc.toObject();
      if (!obj.test?.isResultPublished) {
        obj.obtainedMarks = null;
        obj.percentage = null;
        obj.isPassed = null;
        obj.totalMarks = null;
        obj.answers = [];
      }
      latestAttempt = obj;
    }

    // Announcements
    const announcements = await Announcement.find({
      isActive: true,
      $and: [
        { $or: [{ targetRole: 'all' }, { targetRole: 'student' }] },
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
        { $or: [{ batch: null }, ...(batchId ? [{ batch: batchId }] : [])] },
      ],
    }).sort('-createdAt').limit(5);

    // Course slideshow combining active Offline Courses & published Online Courses
    const [offlineCourses, onlineCoursesCatalog] = await Promise.all([
      Course.find({ isActive: true }).select('name code duration fees deliveryMode').sort({ createdAt: -1 }).limit(8),
      OnlineCourse.find({ status: 'published' }).select('title duration level courseType price thumbnail categoryName').sort({ createdAt: -1 }).limit(8),
    ]);

    const slideshowCourses = [
      ...offlineCourses.map((c) => ({
        _id: c._id,
        kind: c.deliveryMode === 'online' ? 'Online' : 'Offline',
        title: c.name,
        subtitle: c.code,
        duration: c.duration || '6 Months',
        meta: c.fees ? `₹${c.fees.toLocaleString('en-IN')}` : 'Institute Program',
        link: '/student/batch',
      })),
      ...onlineCoursesCatalog.map((c) => ({
        _id: c._id,
        kind: 'Online',
        title: c.title,
        subtitle: c.categoryName || 'LMS Course',
        duration: c.duration || 'Self-Paced',
        meta: c.courseType === 'Free' || !c.price ? 'Free' : `₹${c.price.toLocaleString('en-IN')}`,
        thumbnail: c.thumbnail,
        link: `/student/learning/${c._id}`,
      })),
    ];

    successResponse(res, {
      profile,
      enrollment,
      batchProgress,
      slideshowCourses,
      attendance: { total: totalAttendance, present: presentCount, late: lateCount, percentage: attendancePercentage },
      upcomingTests,
      activeTests,
      recentMaterials,
      latestAttempt,
      announcements,
    }, 'Student dashboard data');
  } catch (err) {
    errorResponse(res, err.message, 500);
  }
};

