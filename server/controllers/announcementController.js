const Announcement = require('../models/Announcement');
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const { isTeacherAssignedToBatch } = require('../utils/security');
const { notifyUsers } = require('../utils/notify');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// @desc  Get all announcements (filtered by role/batch and expiry)
// @route GET /api/announcements
exports.getAnnouncements = async (req, res) => {
  try {
    const now = new Date();
    const andConditions = [
      { isActive: true },
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
    ];

    if (req.user.role === 'student') {
      const enrollments = await Enrollment.find({
        student: req.user._id,
        status: 'active',
      }).select('batch');
      const batchIds = enrollments.map((e) => e.batch);

      andConditions.push({
        $or: [{ targetRole: 'all' }, { targetRole: 'student' }],
      });
      andConditions.push({
        $or: [{ batch: null }, { batch: { $in: batchIds } }],
      });
    } else if (req.user.role === 'teacher') {
      andConditions.push({
        $or: [
          { targetRole: 'all' },
          { targetRole: 'teacher' },
          { createdBy: req.user._id },
        ],
      });
    }

    const announcements = await Announcement.find({ $and: andConditions })
      .populate('createdBy', 'name role')
      .populate('batch', 'name')
      .sort('-createdAt');

    return successResponse(res, announcements, 'Announcements fetched');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Get single announcement
// @route GET /api/announcements/:id
exports.getAnnouncementById = async (req, res) => {
  try {
    const ann = await Announcement.findById(req.params.id)
      .populate('createdBy', 'name role')
      .populate('batch', 'name');
    if (!ann) return errorResponse(res, 'Announcement not found', 404);

    if (req.user.role === 'student' && !['all', 'student'].includes(ann.targetRole)) {
      return errorResponse(res, 'Not authorized to view this announcement', 403);
    }
    if (
      req.user.role === 'teacher' &&
      !['all', 'teacher'].includes(ann.targetRole) &&
      ann.createdBy?._id?.toString() !== req.user._id.toString()
    ) {
      return errorResponse(res, 'Not authorized to view this announcement', 403);
    }

    return successResponse(res, ann);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Create announcement
// @route POST /api/announcements
exports.createAnnouncement = async (req, res) => {
  try {
    const { title, content, targetRole, batch, priority, expiresAt } = req.body;
    if (!title || !content) {
      return errorResponse(res, 'Title and content are required', 400);
    }

    // Teachers can only announce to students or all, and if batch is specified must be assigned to it
    let finalTargetRole = targetRole || 'all';
    if (req.user.role === 'teacher') {
      if (batch) {
        const assigned = await isTeacherAssignedToBatch(req.user._id, batch);
        if (!assigned) {
          return errorResponse(res, 'You can only post announcements to your assigned batches', 403);
        }
      }
      if (!['all', 'student'].includes(finalTargetRole)) {
        finalTargetRole = 'student';
      }
    }

    const ann = await Announcement.create({
      title,
      content,
      targetRole: finalTargetRole,
      batch: batch || null,
      priority: priority || 'medium',
      expiresAt: expiresAt || null,
      createdBy: req.user._id,
    });

    // Dispatch in-app notifications asynchronously
    (async () => {
      let recipientIds = [];
      if (batch) {
        const enrollments = await Enrollment.find({ batch, status: 'active' }).select('student');
        recipientIds = enrollments.map((e) => e.student);
      } else {
        const roleFilter =
          finalTargetRole === 'all'
            ? { role: { $in: ['student', 'teacher'] }, isActive: true }
            : { role: finalTargetRole, isActive: true };
        const users = await User.find(roleFilter).select('_id');
        recipientIds = users.map((u) => u._id);
      }
      await notifyUsers(recipientIds, {
        title: `Announcement: ${title}`,
        message: content.slice(0, 140),
        type: 'announcement',
        link: finalTargetRole === 'teacher' ? '/teacher/announcements' : '/student/announcements',
      });
    })();

    return successResponse(res, ann, 'Announcement created', 201);
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Update announcement
// @route PUT /api/announcements/:id
exports.updateAnnouncement = async (req, res) => {
  try {
    const existing = await Announcement.findById(req.params.id);
    if (!existing) return errorResponse(res, 'Announcement not found', 404);

    if (req.user.role === 'teacher' && existing.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to update this announcement', 403);
    }

    const allowed = ['title', 'content', 'targetRole', 'batch', 'priority', 'isActive', 'expiresAt'];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const ann = await Announcement.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    return successResponse(res, ann, 'Announcement updated');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// @desc  Delete announcement
// @route DELETE /api/announcements/:id
exports.deleteAnnouncement = async (req, res) => {
  try {
    const existing = await Announcement.findById(req.params.id);
    if (!existing) return errorResponse(res, 'Announcement not found', 404);

    if (req.user.role === 'teacher' && existing.createdBy.toString() !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to delete this announcement', 403);
    }

    await Announcement.findByIdAndDelete(req.params.id);
    return successResponse(res, null, 'Announcement deleted');
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};
