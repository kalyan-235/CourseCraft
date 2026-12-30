const User = require('../models/User');
const Course = require('../models/Course');
const Document = require('../models/Document');
const Enrollment = require('../models/Enrollment');
const Activity = require('../models/Activity');

exports.summary = async (req, res) => {
  const userId = req.user._id;
  const [courseCount, documentCount] = await Promise.all([
    Course.countDocuments(req.user.role === 'admin' ? {} : { instructor: userId, status: 'active' }),
    Document.countDocuments(req.user.role === 'admin' ? {} : { uploader: userId })
  ]);

  let stats;
  let activityFilter = { user: userId };
  if (req.user.role === 'admin') {
    const [students, instructors, activeUsers, courses, documents] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'instructor' }),
      User.countDocuments({ status: 'active' }),
      Course.countDocuments({ status: 'active' }),
      Document.countDocuments({})
    ]);
    stats = { students, instructors, activeUsers, courses, documents };
    activityFilter = {};
  } else if (req.user.role === 'instructor') {
    const courseIds = await Course.find({ instructor: userId }).distinct('_id');
    const students = (await Enrollment.find({ course: { $in: courseIds }, status: 'active' }).distinct('student')).length;
    const documentIds = await Document.find({ uploader: userId }).distinct('_id');
    stats = { courses: courseCount, documents: documentCount, students };
    activityFilter = {
      $or: [
        { user: userId },
        { targetType: { $in: ['course', 'document'] }, target: { $in: [...courseIds, ...documentIds] } }
      ]
    };
  } else {
    const courseIds = await Enrollment.find({ student: userId, status: 'active' }).distinct('course');
    stats = {
      courses: courseIds.length,
      documents: await Document.countDocuments({
        $or: [
          { visibility: 'public' },
          { course: { $in: courseIds }, visibility: 'course' },
          { uploader: userId },
          { visibility: 'selected', selectedUsers: userId }
        ]
      }),
      downloads: await Activity.countDocuments({ user: userId, action: 'downloaded document' })
    };
  }

  const recentActivity = await Activity.find(activityFilter)
    .populate('user', 'name role')
    .sort({ createdAt: -1 })
    .limit(8)
    .lean();
  return res.json({ stats, recentActivity });
};

exports.activity = async (req, res) => {
  let filter = { user: req.user._id };
  if (req.user.role === 'admin') {
    filter = {};
  } else if (req.user.role === 'instructor') {
    const courseIds = await Course.find({ instructor: req.user._id }).distinct('_id');
    const documentIds = await Document.find({ uploader: req.user._id }).distinct('_id');
    filter = {
      $or: [
        { user: req.user._id },
        { targetType: { $in: ['course', 'document'] }, target: { $in: [...courseIds, ...documentIds] } }
      ]
    };
  }
  const activity = await Activity.find(filter)
    .populate('user', 'name role')
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  return res.json({ activity });
};
