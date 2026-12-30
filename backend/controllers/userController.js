const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { parseAcademicYear } = require('../services/academicStructure');
const isEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

exports.list = async (req, res) => {
  const filter = {};
  if (req.query.role && ['admin', 'instructor', 'student'].includes(req.query.role)) {
    filter.role = req.query.role;
  }
  if (req.query.q) {
    const search = String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
  }
  const users = await User.find(filter).select('-password').sort({ createdAt: -1 }).limit(200);
  return res.json({ users });
};

exports.create = async (req, res) => {
  const { name, email, password, role, department = '', academicYear } = req.body;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!String(name || '').trim() || !isEmail(normalizedEmail) || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ message: 'Name, email and 8+ character password required' });
  }
  if (!['student', 'instructor'].includes(role)) {
    return res.status(400).json({ message: 'Admins can create student or instructor accounts only' });
  }
  if (!String(department || '').trim()) return res.status(400).json({ message: 'Department or branch is required' });
  const normalizedYear = role === 'student' ? parseAcademicYear(academicYear) : undefined;
  if (role === 'student' && !normalizedYear) {
    return res.status(400).json({ message: 'Choose the student academic year (1 to 4)' });
  }
  if (await User.findOne({ email: normalizedEmail })) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: await bcrypt.hash(password, 12),
    role,
    department: String(department).trim(),
    academicYear: normalizedYear
  });
  await Activity.create({
    user: req.user._id,
    action: 'created account',
    targetType: 'user',
    target: user._id,
    details: `${user.role}: ${user.email}`
  });
  return res.status(201).json({ user: { id: user._id, name: user.name, email: user.email, role: user.role, status: user.status, department: user.department, academicYear: user.academicYear } });
};

exports.update = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid user' });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (String(user._id) === String(req.user._id) && req.body.status === 'inactive') {
    return res.status(400).json({ message: 'You cannot deactivate your own account' });
  }
  if (req.body.status !== undefined) {
    if (!['active', 'inactive'].includes(req.body.status)) {
      return res.status(400).json({ message: 'Status must be active or inactive' });
    }
    if (user.role === 'admin' && user.status === 'active' && req.body.status === 'inactive') {
      const activeAdmins = await User.countDocuments({ role: 'admin', status: 'active' });
      if (activeAdmins <= 1) return res.status(400).json({ message: 'The last active admin cannot be deactivated' });
    }
    user.status = req.body.status;
  }
  if (req.body.role !== undefined) {
    if (!['admin', 'instructor', 'student'].includes(req.body.role)) {
      return res.status(400).json({ message: 'Role must be admin, instructor or student' });
    }
    if (user.role === 'admin' && user.status === 'active' && req.body.role !== 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin', status: 'active' });
      if (adminCount <= 1) return res.status(400).json({ message: 'The last active admin cannot be demoted' });
    }
    user.role = req.body.role;
  }
  if (req.body.department !== undefined) user.department = String(req.body.department).trim();
  if (req.body.academicYear !== undefined) {
    const academicYear = req.body.academicYear === '' ? undefined : parseAcademicYear(req.body.academicYear);
    if (user.role === 'student' && !academicYear) {
      return res.status(400).json({ message: 'Choose an academic year from 1 to 4' });
    }
    user.academicYear = academicYear;
  }
  await user.save();
  await Activity.create({
    user: req.user._id,
    action: 'updated account',
    targetType: 'user',
    target: user._id,
    details: `Updated ${user.email}`
  });
  return res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role, status: user.status, department: user.department, academicYear: user.academicYear } });
};

exports.updateProfile = async (req, res) => {
  const { name, department, academicYear, currentPassword, newPassword } = req.body;
  if (name !== undefined) {
    if (!String(name).trim()) return res.status(400).json({ message: 'Name cannot be empty' });
    req.user.name = String(name).trim();
  }
  if (department !== undefined) req.user.department = String(department).trim();
  if (academicYear !== undefined) {
    const normalizedYear = academicYear === '' ? undefined : parseAcademicYear(academicYear);
    if (req.user.role === 'student' && !normalizedYear) {
      return res.status(400).json({ message: 'Choose your academic year from 1 to 4' });
    }
    req.user.academicYear = normalizedYear;
  }
  if (newPassword) {
    if (typeof newPassword !== 'string' || newPassword.length < 8) return res.status(400).json({ message: 'New password must be at least 8 characters' });
    const account = await User.findById(req.user._id).select('+password');
    const passwordToCheck = typeof currentPassword === 'string' ? currentPassword : '';
    if (!await bcrypt.compare(passwordToCheck, account.password)) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    req.user.password = await bcrypt.hash(newPassword, 12);
  }
  await req.user.save();
  return res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role, status: req.user.status, department: req.user.department, academicYear: req.user.academicYear } });
};
