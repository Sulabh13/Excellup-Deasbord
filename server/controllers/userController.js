const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const TeacherProfile = require('../models/TeacherProfile');
const cloudinary = require('../config/cloudinary');
const { escapeRegex } = require('../utils/security');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// @desc    Get all users (admin only) with pagination, search, role filter
// @route   GET /api/users
// @access  Private (admin)
exports.getAllUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;
    const { search, role, isActive } = req.query;

    const filter = {};
    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (search && String(search).trim()) {
      const safe = escapeRegex(String(search).trim());
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { email: { $regex: safe, $options: 'i' } },
        { studentId: { $regex: safe, $options: 'i' } },
      ];
    }

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select('-password -resetPasswordToken -resetPasswordExpire')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return successResponse(res, {
      users,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single user by ID
// @route   GET /api/users/:id
// @access  Private (admin)
exports.getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      '-password -resetPasswordToken -resetPasswordExpire'
    );
    if (!user) return errorResponse(res, 'User not found', 404);
    return successResponse(res, user);
  } catch (err) {
    next(err);
  }
};

// @desc    Update user (admin)
// @route   PUT /api/users/:id
// @access  Private (admin)
exports.updateUser = async (req, res, next) => {
  try {
    const allowedFields = ['name', 'email', 'role', 'isActive'];
    const updates = {};
    allowedFields.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });
    if (updates.email) updates.email = String(updates.email).toLowerCase().trim();

    if (req.params.id === req.user._id.toString() && updates.isActive === false) {
      return errorResponse(res, 'You cannot deactivate your own admin account', 400);
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).select('-password -resetPasswordToken -resetPasswordExpire');

    if (!user) return errorResponse(res, 'User not found', 404);
    return successResponse(res, user, 'User updated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Soft delete user (deactivate)
// @route   DELETE /api/users/:id
// @access  Private (admin)
exports.deleteUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return errorResponse(res, 'You cannot deactivate your own admin account', 400);
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    ).select('-password');

    if (!user) return errorResponse(res, 'User not found', 404);
    return successResponse(res, null, 'User deactivated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Update current logged-in user's own profile
// @route   PUT /api/users/profile
// @access  Private
exports.updateMyProfile = async (req, res, next) => {
  try {
    const { name, phone, address, guardianName, guardianPhone, qualification, experience } = req.body;
    const user = await User.findById(req.user._id).select('-password -resetPasswordToken -resetPasswordExpire');
    if (!user) return errorResponse(res, 'User not found', 404);

    if (name !== undefined && String(name).trim()) {
      user.name = String(name).trim();
      await user.save();
    }

    let profile = null;
    if (user.role === 'student') {
      const profileUpdates = {};
      if (phone !== undefined) profileUpdates.phone = phone;
      if (address !== undefined) profileUpdates.address = address;
      if (guardianName !== undefined) profileUpdates.guardianName = guardianName;
      if (guardianPhone !== undefined) profileUpdates.guardianPhone = guardianPhone;

      profile = await StudentProfile.findOneAndUpdate(
        { user: user._id },
        { $set: profileUpdates },
        { new: true, runValidators: true }
      )
        .populate('course', 'name code')
        .populate('batch', 'name batchCode schedule');
    } else if (user.role === 'teacher') {
      const profileUpdates = {};
      if (phone !== undefined) profileUpdates.phone = phone;
      if (address !== undefined) profileUpdates.address = address;
      if (qualification !== undefined) profileUpdates.qualification = qualification;
      if (experience !== undefined) profileUpdates.experience = Math.max(0, Number(experience) || 0);

      profile = await TeacherProfile.findOneAndUpdate(
        { user: user._id },
        { $set: profileUpdates },
        { new: true, runValidators: true }
      )
        .populate('subjects', 'name code')
        .populate('assignedBatches', 'name batchCode schedule');
    }

    return successResponse(res, { user, profile }, 'Profile updated successfully');
  } catch (err) {
    next(err);
  }
};

// @desc    Update user avatar
// @route   PUT /api/users/avatar
// @access  Private
exports.updateAvatar = async (req, res, next) => {
  try {
    if (!req.file) return errorResponse(res, 'Please upload an image file', 400);

    const user = await User.findById(req.user._id);
    if (!user) return errorResponse(res, 'User not found', 404);

    if (user.avatar && user.avatar.includes('cloudinary')) {
      try {
        const publicId = user.avatar.split('/').slice(-2).join('/').replace(/\.[^.]+$/, '');
        await cloudinary.uploader.destroy(publicId);
      } catch (_) {}
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    user.avatar = req.file.path && req.file.path.startsWith('http')
      ? req.file.path
      : `${baseUrl}/uploads/${req.file.filename}`;
    await user.save();

    return successResponse(res, { avatar: user.avatar }, 'Avatar updated successfully');
  } catch (err) {
    next(err);
  }
};
