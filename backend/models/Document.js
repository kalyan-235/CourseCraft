const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  category: { type: String, trim: true, default: 'Notes' },
  unit: { type: String, trim: true, default: '' },
  tags: [{ type: String, trim: true }],
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  visibility: { type: String, enum: ['private', 'course', 'selected', 'public'], default: 'course' },
  selectedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  originalName: { type: String, required: true },
  storedName: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  isDemo: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.models.Document || mongoose.model('Document', documentSchema);
