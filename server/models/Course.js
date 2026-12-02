const mongoose = require('mongoose');

const CourseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Course name is required'],
      trim: true,
      maxlength: [200, 'Course name cannot exceed 200 characters'],
    },
    code: {
      type: String,
      required: [true, 'Course code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: null,
    },
    duration: {
      type: String,
      trim: true,
      default: null,
    },
    fees: {
      type: Number,
      default: 0,
      min: 0,
    },
    deliveryMode: {
      type: String,
      enum: ['offline', 'online', 'hybrid'],
      default: 'offline',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Course', CourseSchema);
