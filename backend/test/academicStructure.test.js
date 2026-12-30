const assert = require('node:assert/strict');
const test = require('node:test');
const { parseAcademicYear, parseCoursePlacement, parseSemester } = require('../services/academicStructure');

test('academic year and semester values are normalized and range checked', () => {
  assert.equal(parseAcademicYear('4'), 4);
  assert.equal(parseAcademicYear('0'), null);
  assert.equal(parseSemester('Semester 3'), 3);
  assert.equal(parseSemester('9'), null);
});

test('course placement only allows two semesters in its matching academic year', () => {
  assert.deepEqual(parseCoursePlacement('2', 'Semester 3'), {academicYear: 2, semester: 3});
  assert.equal(parseCoursePlacement(1, 3), null);
  assert.equal(parseCoursePlacement(5, 9), null);
});
