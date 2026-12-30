require('dotenv').config();

const mongoose = require('mongoose');

const semesterFrom = (value) => {
  const match = String(value ?? '').trim().match(/^(?:semester\s*)?([1-8])$/i);
  return match ? Number(match[1]) : null;
};

const migrate = async () => {
  if (!process.env.MONGO_URI) throw new Error('Set MONGO_URI in backend/.env');
  await mongoose.connect(process.env.MONGO_URI);
  const courseCollection = mongoose.connection.collection('courses');
  const userCollection = mongoose.connection.collection('users');
  const courses = await courseCollection.find({}).toArray();
  let updated = 0;
  const needsDepartment = [];

  for (const course of courses) {
    const semester = semesterFrom(course.semester);
    if (!semester) {
      needsDepartment.push(`${course.title}: set a valid semester (1-8)`);
      continue;
    }
    let department = String(course.department || '').trim();
    if (!department && course.instructor) {
      const instructor = await userCollection.findOne({ _id: course.instructor }, { projection: { department: 1 } });
      department = String(instructor?.department || '').trim();
    }
    const changes = {
      academicYear: Math.ceil(semester / 2),
      semester
    };
    if (department) changes.department = department;
    else needsDepartment.push(`${course.title}: set a department`);
    await courseCollection.updateOne({ _id: course._id }, { $set: changes });
    updated += 1;
  }

  console.log(`Normalized academic year and semester for ${updated} courses.`);
  if (needsDepartment.length) {
    console.warn('These existing courses still need metadata in the admin course editor:');
    for (const item of needsDepartment) console.warn(`- ${item}`);
  }
};

migrate()
  .catch((error) => {
    console.error('Unable to migrate academic structure:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
