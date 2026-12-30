const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');
const mammoth = require('mammoth');
const sanitizeHtml = require('sanitize-html');
const Course = require('../models/Course');
const Document = require('../models/Document');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { canAccessDocument, canManageCourse } = require('../services/documentAccess');

const uploadDirectory = path.join(__dirname, '..', 'uploads');
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const populateDocument = (query) => query
  .populate({ path: 'course', select: 'title subject department academicYear semester instructor', populate: { path: 'instructor', select: 'name' } })
  .populate('uploader', 'name email')
  .populate('selectedUsers', 'name email');

const validateSelectedUsers = async (userIds, courseId) => {
  if (!Array.isArray(userIds) || userIds.length === 0) return false;
  const validIds = userIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
  if (validIds.length !== userIds.length) return false;
  const eligible = await Enrollment.countDocuments({
    student: { $in: validIds },
    course: courseId,
    status: 'active'
  });
  const activeStudents = await User.countDocuments({
    _id: { $in: validIds },
    role: 'student',
    status: 'active'
  });
  const uniqueUsers = new Set(validIds.map(String)).size;
  return eligible === uniqueUsers && activeStudents === uniqueUsers;
};

exports.list = async (req, res) => {
  const query = {};
  if (req.query.scope === 'mine') query.uploader = req.user._id;
  if (req.query.course) {
    if (!mongoose.Types.ObjectId.isValid(req.query.course)) return res.status(400).json({ message: 'Invalid course' });
    query.course = req.query.course;
  }
  const search = escapeRegex(String(req.query.q || '').trim());
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { category: { $regex: search, $options: 'i' } },
      { tags: { $regex: search, $options: 'i' } }
    ];
  }
  const documents = await populateDocument(Document.find(query).sort({ createdAt: -1 }).limit(500));
  const accessible = [];
  for (const document of documents) {
    if (await canAccessDocument(req.user, document)) accessible.push(document);
  }
  return res.json({ documents: accessible });
};

exports.create = async (req, res) => {
  const { title, description = '', category = 'Notes', unit = '', course: courseId, visibility = 'course' } = req.body;
  if (!req.file) return res.status(400).json({ message: 'Choose a study material to upload' });
  if (!mongoose.Types.ObjectId.isValid(courseId)) return res.status(400).json({ message: 'Choose a valid course' });
  if (!['private', 'course', 'selected', 'public'].includes(visibility)) {
    return res.status(400).json({ message: 'Invalid sharing permission' });
  }
  const course = await Course.findById(courseId);
  if (!course || !canManageCourse(req.user, course)) {
    return res.status(403).json({ message: 'You can only upload materials to courses you manage' });
  }
  const selectedUsers = visibility === 'selected'
    ? String(req.body.selectedUsers || '').split(',').map((id) => id.trim()).filter(Boolean)
    : [];
  if (visibility === 'selected' && !await validateSelectedUsers(selectedUsers, course._id)) {
    return res.status(400).json({ message: 'Selected users must be enrolled students in this course' });
  }
  await fs.mkdir(uploadDirectory, { recursive: true });
  const extension = path.extname(req.file.originalname).toLowerCase();
  const storedName = `${crypto.randomUUID()}${extension}`;
  const filePath = path.join(uploadDirectory, storedName);
  await fs.writeFile(filePath, req.file.buffer, { flag: 'wx' });
  let document;
  try {
    document = await Document.create({
      title: String(title || req.file.originalname).trim(),
      description: String(description).trim(),
      category: String(category).trim() || 'Notes',
      unit: String(unit).trim(),
      tags: String(req.body.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean),
      course: course._id,
      uploader: req.user._id,
      visibility,
      selectedUsers,
      originalName: path.basename(req.file.originalname),
      storedName,
      mimeType: req.file.mimetype,
      size: req.file.size
    });
  } catch (error) {
    await fs.unlink(filePath);
    throw error;
  }
  await Activity.create({ user: req.user._id, action: 'uploaded document', targetType: 'document', target: document._id, details: document.title });
  return res.status(201).json({ document });
};

exports.update = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid document' });
  const document = await Document.findById(req.params.id);
  if (!document) return res.status(404).json({ message: 'Document not found' });
  if (req.user.role !== 'admin' && String(document.uploader) !== String(req.user._id)) {
    return res.status(403).json({ message: 'You can only manage documents you uploaded' });
  }
  for (const field of ['title', 'description', 'category', 'unit']) {
    if (req.body[field] !== undefined) document[field] = String(req.body[field]).trim();
  }
  if (req.body.tags !== undefined) {
    document.tags = String(req.body.tags).split(',').map((tag) => tag.trim()).filter(Boolean);
  }
  if (req.body.course !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(req.body.course)) {
      return res.status(400).json({ message: 'Choose a valid course' });
    }
    const course = await Course.findById(req.body.course);
    if (!course || !canManageCourse(req.user, course)) {
      return res.status(403).json({ message: 'You can only assign documents to courses you manage' });
    }
    document.course = course._id;
  }
  if (req.body.visibility !== undefined) {
    if (!['private', 'course', 'selected', 'public'].includes(req.body.visibility)) {
      return res.status(400).json({ message: 'Invalid sharing permission' });
    }
    document.visibility = req.body.visibility;
  }
  if (document.visibility === 'selected') {
    const selectedUsers = req.body.selectedUsers === undefined
      ? document.selectedUsers.map((id) => String(id))
      : String(req.body.selectedUsers).split(',').map((id) => id.trim()).filter(Boolean);
    if (!await validateSelectedUsers(selectedUsers, document.course)) {
      return res.status(400).json({ message: 'Selected users must be enrolled students in this course' });
    }
    document.selectedUsers = selectedUsers;
  }
  let replacementPath = null;
  let previousStoredName = document.storedName;
  if (req.file) {
    const extension = path.extname(req.file.originalname).toLowerCase();
    if (!['.pdf', '.ppt', '.pptx', '.doc', '.docx'].includes(extension)) {
      return res.status(400).json({ message: 'Replacement file must be PDF, PPT, PPTX, DOC, or DOCX' });
    }
    await fs.mkdir(uploadDirectory, { recursive: true });
    const storedName = `${crypto.randomUUID()}${extension}`;
    replacementPath = path.join(uploadDirectory, storedName);
    await fs.writeFile(replacementPath, req.file.buffer, { flag: 'wx' });
    document.originalName = path.basename(req.file.originalname);
    document.storedName = storedName;
    document.mimeType = req.file.mimetype;
    document.size = req.file.size;
  }
  try {
    await document.save();
  } catch (error) {
    if (replacementPath) await fs.unlink(replacementPath).catch(() => {});
    throw error;
  }
  if (replacementPath) {
    await fs.unlink(path.join(uploadDirectory, previousStoredName)).catch(() => {});
  }
  await Activity.create({ user: req.user._id, action: 'updated document', targetType: 'document', target: document._id, details: document.title });
  return res.json({ document });
};

exports.remove = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid document' });
  const document = await Document.findById(req.params.id);
  if (!document) return res.status(404).json({ message: 'Document not found' });
  if (req.user.role !== 'admin' && String(document.uploader) !== String(req.user._id)) {
    return res.status(403).json({ message: 'You can only manage documents you uploaded' });
  }
  await Activity.create({ user: req.user._id, action: 'deleted document', targetType: 'document', target: document._id, details: document.title });
  await Document.deleteOne({ _id: document._id });
  await fs.unlink(path.join(uploadDirectory, document.storedName)).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  return res.json({ message: 'Document deleted' });
};

exports.download = async (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid document' });
  const document = await populateDocument(Document.findById(req.params.id));
  if (!document) return res.status(404).json({ message: 'Document not found' });
  if (!await canAccessDocument(req.user, document)) {
    return res.status(403).json({ message: 'You do not have access to this document' });
  }
  const filePath = path.join(uploadDirectory, document.storedName);
  try {
    await fs.access(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).json({ message: 'The stored file is missing' });
    return next(error);
  }
  await Activity.create({ user: req.user._id, action: 'downloaded document', targetType: 'document', target: document._id, details: document.title });
  return res.download(filePath, document.originalName);
};

exports.view = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid document' });
  const document = await populateDocument(Document.findById(req.params.id));
  if (!document) return res.status(404).json({ message: 'Document not found' });
  if (!await canAccessDocument(req.user, document)) {
    return res.status(403).json({ message: 'You do not have access to this document' });
  }
  const filePath = path.join(uploadDirectory, document.storedName);
  await Activity.create({ user: req.user._id, action: 'viewed document', targetType: 'document', target: document._id, details: document.title });
  if (path.extname(document.originalName).toLowerCase() === '.docx') {
    const file = await fs.readFile(filePath);
    const { value } = await mammoth.convertToHtml({ buffer: file });
    const content = sanitizeHtml(value, {
      allowedTags: sanitizeHtml.defaults.allowedTags.concat([
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td'
      ]),
      allowedAttributes: {
        a: ['href', 'title'],
        img: ['src', 'alt'],
        th: ['colspan', 'rowspan'],
        td: ['colspan', 'rowspan']
      },
      allowedSchemes: ['http', 'https', 'mailto', 'data']
    });
    res.type('html');
    return res.send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:16px/1.6 Arial,sans-serif;color:#253247;max-width:850px;margin:32px auto;padding:0 28px}img{max-width:100%;height:auto}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #cbd2dc;padding:6px 10px}pre{overflow:auto;white-space:pre-wrap}</style></head><body>${content}</body></html>`);
  }
  res.type(document.mimeType);
  return res.sendFile(filePath);
};
