const assert = require('node:assert/strict');
const test = require('node:test');
const { register } = require('../controllers/authController');

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

test('public registration cannot create an administrator account', async () => {
  const res = response();
  await register({
    body: {
      name: 'Unexpected Admin',
      email: 'admin@example.edu',
      password: 'long-enough-password',
      role: 'admin'
    }
  }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /Student or Instructor/);
});

test('registration rejects malformed email and non-string passwords', async () => {
  const invalidEmail = response();
  await register({
    body: {name: 'Student', email: 'not-an-email', password: 'long-enough-password'}
  }, invalidEmail);
  assert.equal(invalidEmail.statusCode, 400);

  const invalidPassword = response();
  await register({
    body: {name: 'Student', email: 'student@example.edu', password: 12345678}
  }, invalidPassword);
  assert.equal(invalidPassword.statusCode, 400);
});

test('student registration requires department and a valid academic year', async () => {
  const missingDepartment = response();
  await register({
    body: {name: 'Student', email: 'student@example.edu', password: 'long-enough-password', academicYear: 2}
  }, missingDepartment);
  assert.equal(missingDepartment.statusCode, 400);
  assert.match(missingDepartment.body.message, /department/i);

  const invalidYear = response();
  await register({
    body: {name: 'Student', email: 'student@example.edu', password: 'long-enough-password', department: 'CSE', academicYear: 5}
  }, invalidYear);
  assert.equal(invalidYear.statusCode, 400);
  assert.match(invalidYear.body.message, /academic year/i);
});
