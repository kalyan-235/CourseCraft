const mongoose = require('mongoose');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Document = require('../models/Document');
const Activity = require('../models/Activity');
const { canManageCourse } = require('../services/documentAccess');
const { parseCoursePlacement } = require('../services/academicStructure');

exports.list = async (req, res) => {
  const filter = { status: 'active' };
  if (req.user.role === 'instructor') filter.instructor = req.user._id;
  if (req.user.role === 'admin') delete filter.status;
  if (req.user.role === 'student') {
    filter.$or = [
      { status: 'active' },
      { _id: { $in: await Enrollment.find({ student: req.user._id, status: 'active' }).distinct('course') } }
    ];
  }
  const courses = await Course.find(filter)
    .populate('instructor', 'name email')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  const enrolledIds = req.user.role === 'student'
    ? await Enrollment.find({ student: req.user._id, status: 'active' }).distinct('course')
    : [];
  const courseIds = courses.map((course) => course._id);
  const [documentCounts, enrollmentCounts] = await Promise.all([
    req.user.role === 'student'
      ? Document.find({ course: { $in: courseIds } })
        .populate('course', 'instructor')
        .populate('uploader', '_id')
        .populate('selectedUsers', '_id')
      : Document.aggregate([
        { $match: { course: { $in: courseIds } } },
        { $group: { _id: '$course', count: { $sum: 1 } } }
      ]),
    req.user.role === 'student'
      ? Promise.resolve([])
      : Enrollment.aggregate([
        { $match: { course: { $in: courseIds }, status: 'active' } },
        { $group: { _id: '$course', students: { $addToSet: '$student' } } },
        { $project: { count: { $size: '$students' } } }
      ])
  ]);
  const documentCountByCourse = new Map();
  if (req.user.role === 'student') {
    for (const document of documentCounts) {
      const courseId = String(document.course?._id || '');
      const uploaderId = String(document.uploader?._id || document.uploader || '');
      const explicitlySelected = document.selectedUsers?.some((selected) => String(selected._id || selected) === String(req.user._id));
      const accessible = uploaderId === String(req.user._id) ||
        document.visibility === 'public' ||
        (document.visibility === 'selected' && explicitlySelected) ||
        (document.visibility === 'course' && enrolledIds.some((id) => String(id) === courseId));
      if (accessible) {
        const key = String(document.course._id);
        documentCountByCourse.set(key, (documentCountByCourse.get(key) || 0) + 1);
      }
    }
  } else {
    for (const item of documentCounts) documentCountByCourse.set(String(item._id), item.count);
  }
  const enrollmentCountByCourse = new Map(enrollmentCounts.map((item) => [String(item._id), item.count]));
  return res.json({
    courses: courses.map((course) => ({
      ...course,
      enrolled: enrolledIds.some((id) => String(id) === String(course._id)),
      documentCount: documentCountByCourse.get(String(course._id)) || 0,
      enrolledCount: enrollmentCountByCourse.get(String(course._id)) || 0
    }))
  });
};

exports.create = async (req, res) => {
  const { title, description = '', subject = '', department = '' } = req.body;
  if (!String(title || '').trim()) return res.status(400).json({ message: 'Course title is required' });
  const placement = parseCoursePlacement(req.body.academicYear, req.body.semester);
  if (!placement) return res.status(400).json({ message: 'Choose a semester that belongs to the selected academic year' });
  let instructor = req.user._id;
  let instructorDepartment = req.user.department;
  if (req.user.role === 'admin') {
    if (!req.body.instructor) return res.status(400).json({ message: 'Choose an instructor for this course' });
    if (!mongoose.Types.ObjectId.isValid(req.body.instructor)) return res.status(400).json({ message: 'Invalid instructor' });
    const User = require('../models/User');
    const assignedInstructor = await User.findOne({ _id: req.body.instructor, role: 'instructor', status: 'active' });
    if (!assignedInstructor) return res.status(400).json({ message: 'Select an active instructor account' });
    instructor = assignedInstructor._id;
    instructorDepartment = assignedInstructor.department;
  }
  const courseDepartment = String(department || instructorDepartment || '').trim();
  if (!courseDepartment) return res.status(400).json({ message: 'Choose the course department' });
  const course = await Course.create({
    title: String(title).trim(),
    description: String(description).trim(),
    subject: String(subject).trim(),
    department: courseDepartment,
    ...placement,
    instructor,
    isDemo: false
  });
  await Activity.create({ user: req.user._id, action: 'created course', targetType: 'course', target: course._id, details: course.title });
  return res.status(201).json({ course });
};

exports.update = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid course' });
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ message: 'Course not found' });
  if (!canManageCourse(req.user, course)) return res.status(403).json({ message: 'You can only manage your own courses' });
  for (const field of ['title', 'description', 'subject', 'department']) {
    if (req.body[field] !== undefined) course[field] = String(req.body[field]).trim();
  }
  const nextAcademicYear = req.body.academicYear === undefined ? course.academicYear : req.body.academicYear;
  const nextSemester = req.body.semester === undefined ? course.semester : req.body.semester;
  if (req.body.academicYear !== undefined || req.body.semester !== undefined) {
    const placement = parseCoursePlacement(nextAcademicYear, nextSemester);
    if (!placement) return res.status(400).json({ message: 'Choose a semester that belongs to the selected academic year' });
    course.academicYear = placement.academicYear;
    course.semester = placement.semester;
  }
  if (req.body.status !== undefined) course.status = String(req.body.status).trim();
  if (!course.title) return res.status(400).json({ message: 'Course title is required' });
  if (!course.department) return res.status(400).json({ message: 'Course department is required' });
  if (course.status && !['active', 'archived'].includes(course.status)) {
    return res.status(400).json({ message: 'Course status must be active or archived' });
  }
  await course.save();
  await Activity.create({ user: req.user._id, action: 'updated course', targetType: 'course', target: course._id, details: course.title });
  return res.json({ course });
};

exports.remove = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid course' });
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ message: 'Course not found' });
  if (!canManageCourse(req.user, course)) return res.status(403).json({ message: 'You can only manage your own courses' });
  course.status = 'archived';
  await course.save();
  await Activity.create({ user: req.user._id, action: 'archived course', targetType: 'course', target: course._id, details: course.title });
  return res.json({ message: 'Course archived' });
};

exports.enroll = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid course' });
  const course = await Course.findOne({ _id: req.params.id, status: 'active' });
  if (!course) return res.status(404).json({ message: 'Active course not found' });
  if (!parseCoursePlacement(course.academicYear, course.semester) || !course.department) {
    return res.status(400).json({ message: 'This course needs department, year, and semester details before students can join. Contact the course instructor or administrator.' });
  }
  const enrollment = await Enrollment.findOneAndUpdate(
    { student: req.user._id, course: course._id },
    { $set: { status: 'active' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  await Activity.create({ user: req.user._id, action: 'enrolled in course', targetType: 'course', target: course._id, details: course.title });
  return res.status(200).json({ enrollment });
};

exports.students = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid course' });
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ message: 'Course not found' });
  if (!canManageCourse(req.user, course)) return res.status(403).json({ message: 'You can only view students in your own courses' });
  const enrollments = await Enrollment.find({ course: course._id, status: 'active' })
    .populate('student', 'name email department academicYear isDemo')
    .sort({ createdAt: -1 });
  return res.json({ students: enrollments.map((enrollment) => enrollment.student) });
};
