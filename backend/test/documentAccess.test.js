const assert = require('node:assert/strict');
const test = require('node:test');
const Enrollment = require('../models/Enrollment');
const { canAccessDocument, canManageCourse } = require('../services/documentAccess');

const courseDocument = (visibility, extra = {}) => ({
  uploader: 'uploader-1',
  course: { _id: 'course-1', instructor: 'instructor-1' },
  visibility,
  selectedUsers: [],
  ...extra
});

test('admins, uploaders, and the course instructor can access course documents', async () => {
  assert.equal(await canAccessDocument({ _id: 'admin-1', role: 'admin' }, courseDocument('private')), true);
  assert.equal(await canAccessDocument({ _id: 'uploader-1', role: 'student' }, courseDocument('private')), true);
  assert.equal(await canAccessDocument({ _id: 'instructor-1', role: 'instructor' }, courseDocument('private')), true);
  assert.equal(canManageCourse({ _id: 'instructor-1', role: 'instructor' }, { instructor: 'instructor-1' }), true);
});

test('document visibility is enforced for students and other instructors', async (t) => {
  const originalExists = Enrollment.exists;
  t.after(() => { Enrollment.exists = originalExists; });

  Enrollment.exists = async () => null;
  const student = { _id: 'student-1', role: 'student' };
  assert.equal(await canAccessDocument(student, courseDocument('private')), false);
  assert.equal(await canAccessDocument(student, courseDocument('selected', { selectedUsers: ['student-1'] })), true);
  assert.equal(await canAccessDocument({ _id: 'student-2', role: 'student' }, courseDocument('selected', { selectedUsers: ['student-1'] })), false);
  assert.equal(await canAccessDocument(student, courseDocument('public')), true);

  Enrollment.exists = async () => ({ _id: 'enrollment-1' });
  assert.equal(await canAccessDocument(student, courseDocument('course')), true);
  Enrollment.exists = async () => null;
  assert.equal(await canAccessDocument(student, courseDocument('course')), false);
  Enrollment.exists = async () => ({ _id: 'enrollment-1' });
  assert.equal(await canAccessDocument({ _id: 'instructor-2', role: 'instructor' }, courseDocument('course')), false);
});
