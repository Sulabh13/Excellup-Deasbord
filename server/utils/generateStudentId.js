const Course = require('../models/Course');
const Batch = require('../models/Batch');
const StudentProfile = require('../models/StudentProfile');
const User = require('../models/User');

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const deriveCourseTag = (courseDoc) => {
  if (!courseDoc) return 'GEN';
  if (courseDoc.code) {
    const codePart = String(courseDoc.code)
      .split('-')[0]
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, 6);
    if (codePart) return codePart;
  }
  if (courseDoc.name) {
    const words = String(courseDoc.name)
      .replace(/[^A-Za-z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const wordPart = (words[0] || 'GEN').toUpperCase().slice(0, 4);
    if (wordPart) return wordPart;
  }
  return 'GEN';
};

/**
 * Auto-generate a unique student enrollment ID in format EX<YY><COURSE><0001>.
 * E.g. EX26MERN0001, EX26PYTH0001. Sequence is per-course (continues across batches).
 *
 * @param {object} [opts]
 * @param {string|null} [opts.courseId]
 * @param {string|null} [opts.batchId]
 * @param {number} [opts.year]
 * @returns {Promise<string>}
 */
const generateStudentId = async ({ courseId = null, batchId = null, year = null } = {}) => {
  let courseDoc = null;
  if (courseId) {
    courseDoc = await Course.findById(courseId).select('code name');
  }
  if (!courseDoc && batchId) {
    const batchDoc = await Batch.findById(batchId).select('course').populate('course', 'code name');
    courseDoc = batchDoc?.course || null;
  }

  const courseTag = deriveCourseTag(courseDoc);
  const fullYear = year || new Date().getFullYear();
  const yy = String(fullYear).slice(-2);
  const prefix = `EX${yy}${courseTag}`;

  // Count admission sequence continuously across all batches/years for this course tag
  const pattern = new RegExp(`^EX\\d{2}${escapeRegex(courseTag)}(\\d+)$`);
  const regexQuery = { $regex: `^EX\\d{2}${escapeRegex(courseTag)}\\d+$` };

  const [profiles, users] = await Promise.all([
    StudentProfile.find({ studentId: regexQuery }).select('studentId'),
    User.find({ role: 'student', studentId: regexQuery }).select('studentId'),
  ]);

  let maxSeq = 0;
  [...profiles, ...users].forEach((doc) => {
    const match = pattern.exec(String(doc.studentId || ''));
    if (match) {
      const seq = parseInt(match[1], 10);
      if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  });

  const nextNumber = maxSeq + 1;
  return `${prefix}${String(nextNumber).padStart(4, '0')}`;
};

generateStudentId.deriveCourseTag = deriveCourseTag;
module.exports = generateStudentId;
