const academicYears = [1, 2, 3, 4];

const parseAcademicYear = (value) => {
  const year = Number(value);
  return Number.isInteger(year) && academicYears.includes(year) ? year : null;
};

const parseSemester = (value) => {
  const match = String(value ?? '').trim().match(/^(?:semester\s*)?([1-8])$/i);
  return match ? Number(match[1]) : null;
};

const parseCoursePlacement = (academicYear, semester) => {
  const year = parseAcademicYear(academicYear);
  const semesterNumber = parseSemester(semester);
  if (!year || !semesterNumber || Math.ceil(semesterNumber / 2) !== year) return null;
  return { academicYear: year, semester: semesterNumber };
};

module.exports = { parseAcademicYear, parseSemester, parseCoursePlacement };
