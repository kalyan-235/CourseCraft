const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { parseAcademicYear } = require('../services/academicStructure');
const isEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  status: user.status,
  department: user.department,
  academicYear: user.academicYear
});

const createToken = (user) => jwt.sign(
  { id: user._id },
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);

exports.register = async (req, res) => {
  const { name, email, password, role = 'student', department = '', academicYear } = req.body;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!['student', 'instructor'].includes(role)) {
    return res.status(400).json({ message: 'Choose Student or Instructor to register' });
  }
  if (!String(name || '').trim() || !isEmail(normalizedEmail) || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ message: 'Name, valid email and 8+ character password required' });
  }
  if (!String(department || '').trim()) {
    return res.status(400).json({ message: 'Choose your department or branch' });
  }
  const normalizedYear = role === 'student' ? parseAcademicYear(academicYear) : undefined;
  if (role === 'student' && !normalizedYear) {
    return res.status(400).json({ message: 'Choose your current academic year (1 to 4)' });
  }

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) return res.status(409).json({ message: 'An account with this email already exists' });

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: await bcrypt.hash(password, 12),
    role,
    department: String(department).trim(),
    academicYear: normalizedYear
  });

  return res.status(201).json({ token: createToken(user), user: publicUser(user) });
};

exports.login = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const user = await User.findOne({ email }).select('+password');
  if (!user || !await bcrypt.compare(password, user.password)) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  if (user.role === 'user') {
    user.role = 'student';
    await user.save();
  }
  if (user.status !== 'active') {
    return res.status(403).json({ message: 'This account is inactive. Contact your administrator.' });
  }
  return res.json({ token: createToken(user), user: publicUser(user) });
};

exports.me = (req, res) => res.json({ user: publicUser(req.user) });
