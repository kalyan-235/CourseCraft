const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin', 'instructor', 'student'], default: 'student' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  department: { type: String, trim: true, default: '' },
  academicYear: { type: Number, enum: [1, 2, 3, 4], default: undefined },
  isDemo: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
