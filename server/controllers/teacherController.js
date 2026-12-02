const User = require('../models/User');
const TeacherProfile = require('../models/TeacherProfile');
const Batch = require('../models/Batch');
const { escapeRegex } = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');

const syncTeacherBatches = async (teacherUserId, batchIds) => {
  if (!Array.isArray(batchIds)) return;
  const cleanIds = batchIds.filter(Boolean).map(String);

  // Unassign teacher from batches removed from their list
  await Batch.updateMany(
    { teacher: teacherUserId, _id: { $nin: cleanIds } },
    { $set: { teacher: null } }
  );

  // Assign teacher on selected batches
  if (cleanIds.length > 0) {
    await Batch.updateMany(
      { _id: { $in: cleanIds } },
      { $set: { teacher: teacherUserId } }
    );
  }
};

// @desc    Create a new teacher
// @route   POST /api/teachers
// @access  Private (admin)
exports.createTeacher = async (req, res, next) => {
  try {
    const {
      name, email, password, phone, address,
      qualification, experience, subjects,
      assignedBatches, salary, salaryType,
    } = req.body;

    if (!name || !email || !password) {
      return errorResponse(res, 'Name, email and password are required', 400);
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return errorResponse(res, 'Email already in use', 400);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role: 'teacher',
    });

    const batchList = Array.isArray(assignedBatches) ? assignedBatches.filter(Boolean) : [];

    const profile = await TeacherProfile.create({
      user: user._id,
      phone: phone || null,
      address: address || null,
      qualification: qualification || null,
      experience: Number(experience || 0),
      subjects: Array.isArray(subjects) ? subjects : [],
      assignedBatches: batchList,
      salary: Math.max(0, Number(salary || 0)),
      salaryType: ['monthly', 'hourly', 'per-batch'].includes(salaryType) ? salaryType : 'monthly',
    });

    if (batchList.length > 0) {
      await syncTeacherBatches(user._id, batchList);
    }

    return successResponse(
      res,
      { user: { _id: user._id, name, email: user.email, role: 'teacher' }, profile },
      'Teacher created successfully',
      201
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Get all teachers
// @route   GET /api/teachers
// @access  Private (admin)
exports.getAllTeachers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const skip = (page - 1) * limit;
    const { search, status } = req.query;

    const profileFilter = {};
    if (status) profileFilter.status = status;

    if (search && String(search).trim()) {
      const safe = escapeRegex(String(search).trim());
      const matched = await User.find({
        role: 'teacher',
        $or: [
          { name: { $regex: safe, $options: 'i' } },
          { email: { $regex: safe, $options: 'i' } },
        ],
      }).select('_id');
      profileFilter.user = { $in: matched.map((u) => u._id) };
    }

    const total = await TeacherProfile.countDocuments(profileFilter);
    const profiles = await TeacherProfile.find(profileFilter)
      .populate('user', 'name email avatar isActive')
      .populate('subjects', 'name code')
      .populate('assignedBatches', 'name batchCode schedule')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return successResponse(res, {
      teachers: profiles,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single teacher by ID
// @route   GET /api/teachers/:id
// @access  Private (admin)
exports.getTeacherById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user || user.role !== 'teacher') {
      return errorResponse(res, 'Teacher not found', 404);
    }

    const profile = await TeacherProfile.findOne({ user: user._id })
      .populate('subjects', 'name code course')
      .populate('assignedBatches', 'name batchCode schedule course startDate endDate');

    return successResponse(res, { user, profile });
  } catch (err) {
    next(err);
  }
};

// @desc    Update teacher
// @route   PUT /api/teachers/:id
// @access  Private (admin)
exports.updateTeacher = async (req, res, next) => {
  try {
    const {
      name, email, phone, address, qualification, experience,
      subjects, status, assignedBatches, salary, salaryType,
    } = req.body;

    const user = await User.findById(req.params.id);
    if (!user || user.role !== 'teacher') {
      return errorResponse(res, 'Teacher not found', 404);
    }

    if (name) user.name = name;
    if (email) user.email = email.toLowerCase();
    await user.save();

    const profileUpdates = {};
    if (phone !== undefined) profileUpdates.phone = phone;
    if (address !== undefined) profileUpdates.address = address;
    if (qualification !== undefined) profileUpdates.qualification = qualification;
    if (experience !== undefined) profileUpdates.experience = Number(experience || 0);
    if (subjects !== undefined) profileUpdates.subjects = subjects;
    if (status !== undefined) profileUpdates.status = status;
    if (salary !== undefined) profileUpdates.salary = Math.max(0, Number(salary || 0));
    if (salaryType !== undefined && ['monthly', 'hourly', 'per-batch'].includes(salaryType)) {
      profileUpdates.salaryType = salaryType;
    }
    if (Array.isArray(assignedBatches)) {
      profileUpdates.assignedBatches = assignedBatches.filter(Boolean);
    }

    const profile = await TeacherProfile.findOneAndUpdate(
      { user: user._id },
      { $set: profileUpdates },
      { new: true, upsert: true, runValidators: true }
    )
      .populate('subjects', 'name code')
      .populate('assignedBatches', 'name batchCode');

    if (Array.isArray(assignedBatches)) {
      await syncTeacherBatches(user._id, assignedBatches);
    }

    const safeUser = user.toObject();
    delete safeUser.password;

    return successResponse(res, { user: safeUser, profile }, 'Teacher updated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Delete teacher (soft delete)
// @route   DELETE /api/teachers/:id
// @access  Private (admin)
exports.deleteTeacher = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role !== 'teacher') {
      return errorResponse(res, 'Teacher not found', 404);
    }
    user.isActive = false;
    await user.save();
    await TeacherProfile.findOneAndUpdate({ user: user._id }, { status: 'inactive' });
    return successResponse(res, null, 'Teacher deactivated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Get batches assigned to a teacher
// @route   GET /api/teachers/:id/batches
// @access  Private (admin, teacher)
exports.getTeacherBatches = async (req, res, next) => {
  try {
    if (req.user.role === 'teacher' && req.params.id !== req.user._id.toString()) {
      return errorResponse(res, 'Not authorized to view another teacher batches', 403);
    }

    const batches = await Batch.find({ teacher: req.params.id, isActive: true })
      .populate('course', 'name code')
      .populate('subject', 'name code')
      .sort({ createdAt: -1 });

    return successResponse(res, batches);
  } catch (err) {
    next(err);
  }
};

// @desc    Assign a batch to a teacher
// @route   POST /api/teachers/:id/assign-batch
// @access  Private (admin)
exports.assignBatchToTeacher = async (req, res, next) => {
  try {
    const { batchId } = req.body;
    if (!batchId) return errorResponse(res, 'batchId is required', 400);

    const batch = await Batch.findById(batchId);
    if (!batch) return errorResponse(res, 'Batch not found', 404);

    const user = await User.findById(req.params.id);
    if (!user || user.role !== 'teacher') {
      return errorResponse(res, 'Teacher not found', 404);
    }

    batch.teacher = user._id;
    await batch.save();

    await TeacherProfile.findOneAndUpdate(
      { user: user._id },
      { $addToSet: { assignedBatches: batchId } }
    );

    return successResponse(res, batch, 'Batch assigned to teacher successfully');
  } catch (err) {
    next(err);
  }
};
