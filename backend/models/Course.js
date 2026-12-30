const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  subject: { type: String, trim: true, default: '' },
  department: { type: String, required: true, trim: true },
  academicYear: { type: Number, required: true, enum: [1, 2, 3, 4] },
  semester: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
    validate: {
      validator: (value) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 8,
      message: 'Semester must be an integer from 1 to 8'
    }
  },
  instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['active', 'archived'], default: 'active' },
  isDemo: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.models.Course || mongoose.model('Course', courseSchema);
