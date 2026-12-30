require('dotenv').config();

const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const Document = require('../models/Document');

const unitFrom = (document, fallbackUnit) => {
  const candidates = [...(document.tags || []), document.title || ''];
  for (const candidate of candidates) {
    const match = String(candidate).match(/\bunit\s*(\d+)\b/i);
    if (match && Number(match[1]) >= 1 && Number(match[1]) <= 8) return `Unit ${Number(match[1])}`;
  }
  return `Unit ${fallbackUnit}`;
};

const populateUnits = async () => {
  if (!process.env.MONGO_URI) throw new Error('Set MONGO_URI in backend/.env');
  await mongoose.connect(process.env.MONGO_URI);
  const instructor = await User.findOne({ email: 'kalyan@gmail.com', role: 'instructor' }).select('_id');
  if (!instructor) throw new Error('The configured instructor account was not found');

  const courses = await Course.find({ instructor: instructor._id }).select('_id title');
  const courseIds = courses.map((course) => course._id);
  const documents = await Document.find({
    uploader: instructor._id,
    course: { $in: courseIds },
    $or: [{ unit: '' }, { unit: { $exists: false } }, { unit: null }]
  }).sort({ course: 1, createdAt: 1, _id: 1 });

  const coursePositions = new Map();
  for (const document of documents) {
    const courseId = String(document.course);
    const position = (coursePositions.get(courseId) || 0) + 1;
    coursePositions.set(courseId, position);
    document.unit = unitFrom(document, Math.min(position, 8));
    await document.save();
  }

  const remaining = await Document.countDocuments({
    uploader: instructor._id,
    course: { $in: courseIds },
    $or: [{ unit: '' }, { unit: { $exists: false } }, { unit: null }]
  });
  if (remaining) throw new Error(`${remaining} instructor materials still have no unit`);
  console.log(`Assigned unit labels to ${documents.length} existing instructor materials.`);
};

populateUnits()
  .catch((error) => {
    console.error('Unable to populate existing document units:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
