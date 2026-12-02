const mongoose = require('mongoose');

const DoubtQuerySchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      default: null,
    },
    subject: {
      type: String,
      required: [true, 'Topic or subject is required'],
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: [true, 'Doubt message is required'],
      trim: true,
      maxlength: 2000,
    },
    reply: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['open', 'replied', 'resolved'],
      default: 'open',
    },
    repliedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

DoubtQuerySchema.index({ student: 1, createdAt: -1 });
DoubtQuerySchema.index({ teacher: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('DoubtQuery', DoubtQuerySchema);
