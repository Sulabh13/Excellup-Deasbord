const Batch = require('../models/Batch');
const Enrollment = require('../models/Enrollment');

/**
 * Escape special regular expression characters in user-supplied search strings
 * to prevent ReDoS and regex injection.
 */
const escapeRegex = (str = '') => {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Recursively strip dangerous MongoDB operator keys ($-prefixed or containing dots)
 * from untrusted request objects to prevent NoSQL injection.
 */
const sanitizeObject = (obj) => {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key.startsWith('$') || key.includes('.')) continue;
    clean[key] = sanitizeObject(value);
  }
  return clean;
};

/**
 * Verify if a teacher is assigned to a specific batch.
 */
const isTeacherAssignedToBatch = async (teacherId, batchId) => {
  if (!teacherId || !batchId) return false;
  const batch = await Batch.findOne({ _id: batchId, teacher: teacherId }).select('_id');
  return Boolean(batch);
};

/**
 * Get all active batch IDs assigned to a teacher.
 */
const getTeacherBatchIds = async (teacherId) => {
  if (!teacherId) return [];
  const batches = await Batch.find({ teacher: teacherId }).select('_id');
  return batches.map((b) => b._id);
};

/**
 * Verify if a student is actively enrolled in a specific batch.
 */
const isStudentEnrolledInBatch = async (studentId, batchId) => {
  if (!studentId || !batchId) return false;
  const enrollment = await Enrollment.findOne({
    student: studentId,
    batch: batchId,
    status: 'active',
  }).select('_id');
  return Boolean(enrollment);
};

/**
 * Get all active batch IDs a student is enrolled in.
 */
const getStudentBatchIds = async (studentId) => {
  if (!studentId) return [];
  const enrollments = await Enrollment.find({
    student: studentId,
    status: 'active',
  }).select('batch');
  return enrollments.map((e) => e.batch);
};

/**
 * Check if a user has access to an OnlineCourse (admin, course teacher, directly enrolled, or via assigned batch).
 */
const hasCourseAccess = async (user, courseDoc) => {
  if (!user || !courseDoc) return false;
  if (user.role === 'admin') return true;
  const teacherId = courseDoc.teacher?._id || courseDoc.teacher;
  if (teacherId && teacherId.toString() === user._id.toString()) return true;
  if (user.role === 'teacher') return false;

  const isDirectlyEnrolled = (courseDoc.enrolledStudents || []).some(
    (s) => (s._id || s).toString() === user._id.toString()
  );
  if (isDirectlyEnrolled) return true;

  const assignedBatches = (courseDoc.assignedBatches || []).map((b) => (b._id || b).toString());
  if (assignedBatches.length > 0) {
    const studentBatches = await getStudentBatchIds(user._id);
    return studentBatches.some((bId) => assignedBatches.includes(bId.toString()));
  }
  return false;
};

module.exports = {
  escapeRegex,
  sanitizeObject,
  isTeacherAssignedToBatch,
  getTeacherBatchIds,
  isStudentEnrolledInBatch,
  getStudentBatchIds,
  hasCourseAccess,
};
