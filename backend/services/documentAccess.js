const Enrollment = require('../models/Enrollment');

exports.canAccessDocument = async (user, document) => {
  const uploaderId = document.uploader && (document.uploader._id || document.uploader);
  if (user.role === 'admin' || String(uploaderId) === String(user._id)) {
    return true;
  }
  const instructor = document.course && document.course.instructor;
  const instructorId = instructor && (instructor._id || instructor);
  if (user.role === 'instructor' && String(instructorId) === String(user._id)) return true;
  if (document.visibility === 'private') return false;
  if (document.visibility === 'public') return true;
  if (document.visibility === 'selected') {
    if (user.role !== 'student') return false;
    return document.selectedUsers.some((id) => String(id._id || id) === String(user._id));
  }
  if (user.role !== 'student') return false;
  return Boolean(await Enrollment.exists({
    student: user._id,
    course: document.course._id || document.course,
    status: 'active'
  }));
};

exports.canManageCourse = (user, course) => (
  user.role === 'admin' || (
    user.role === 'instructor' &&
    String(course.instructor && (course.instructor._id || course.instructor)) === String(user._id)
  )
);
