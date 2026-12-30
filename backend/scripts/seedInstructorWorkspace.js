require('dotenv').config();

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const Document = require('../models/Document');
const Enrollment = require('../models/Enrollment');
const Activity = require('../models/Activity');

const instructorEmail = 'kalyan@gmail.com';
const instructorPassword = '12345678';

const courses = [
  {
    title: 'Database Management Systems',
    subject: 'DBMS',
    description: 'Learn database design, SQL, normalization, transactions, and practical data modeling.',
    academicYear: 2,
    semester: 3,
    documents: [
      ['DBMS Unit 1 - Introduction.pdf', 'Notes', ['dbms', 'unit 1', 'fundamentals'], 'course'],
      ['DBMS Unit 2 - SQL and Queries.pdf', 'Notes', ['dbms', 'sql', 'unit 2'], 'course'],
      ['Normalization Techniques.pdf', 'Presentation', ['normalization', 'unit 3'], 'selected']
    ]
  },
  {
    title: 'Data Structures and Algorithms',
    subject: 'DSA',
    description: 'Master arrays, linked lists, stacks, queues, trees, graphs, sorting, and searching.',
    academicYear: 2,
    semester: 3,
    documents: [
      ['DSA Unit 1 - Linear Data Structures.pdf', 'Notes', ['dsa', 'arrays', 'linked list'], 'course'],
      ['Sorting and Searching Algorithms.pdf', 'Reference', ['dsa', 'sorting', 'searching'], 'public']
    ]
  },
  {
    title: 'Operating Systems',
    subject: 'OS',
    description: 'Explore processes, threads, CPU scheduling, memory management, and file systems.',
    academicYear: 2,
    semester: 4,
    documents: [
      ['Operating Systems Unit 1.pdf', 'Notes', ['os', 'processes', 'threads'], 'course'],
      ['CPU Scheduling Presentation.pdf', 'Presentation', ['os', 'scheduling'], 'course']
    ]
  },
  {
    title: 'Computer Networks',
    subject: 'CN',
    description: 'Understand network layers, protocols, routing, switching, and web communication.',
    academicYear: 3,
    semester: 5,
    documents: [
      ['Computer Networks Unit 1.pdf', 'Notes', ['network', 'osi', 'tcp ip'], 'course'],
      ['Routing Protocols Reference.pdf', 'Reference', ['routing', 'protocols'], 'private']
    ]
  },
  {
    title: 'Full Stack Web Development',
    subject: 'Web Development',
    description: 'Build complete MERN applications with responsive React interfaces and REST APIs.',
    academicYear: 3,
    semester: 6,
    documents: [
      ['React Foundations.pdf', 'Notes', ['react', 'components', 'hooks'], 'course'],
      ['MERN REST API Assignment.pdf', 'Assignment', ['mern', 'api', 'assignment'], 'course']
    ]
  }
];

const students = [
  ['Aarav Kumar', 'aarav.student@coursecraft.local', 2],
  ['Meera Reddy', 'meera.student@coursecraft.local', 2],
  ['Rohan Sharma', 'rohan.student@coursecraft.local', 2],
  ['Saanvi Rao', 'saanvi.student@coursecraft.local', 3],
  ['Vikram Singh', 'vikram.student@coursecraft.local', 3],
  ['Nisha Patel', 'nisha.student@coursecraft.local', 3]
];

const createSimplePdf = (title) => {
  const text = `CourseCraft Study Material\n\n${title}\n\nSample study material for demonstration.`;
  const stream = `BT\n/F1 18 Tf\n72 720 Td\n(${title.replace(/[()\\]/g, '\\$&')}) Tj\n/F1 11 Tf\n0 -36 Td\n(Prepared by Kalyan - CSE Department) Tj\n0 -24 Td\n(CourseCraft learning workspace) Tj\nET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let index = 1; index < offsets.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return { buffer: Buffer.from(pdf), size: Buffer.byteLength(pdf), text };
};

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  let instructor = await User.findOne({ email: instructorEmail });
  if (!instructor) {
    instructor = await User.create({
      name: 'Kalyan Reddy',
      email: instructorEmail,
      password: await bcrypt.hash(instructorPassword, 12),
      role: 'instructor',
      status: 'active',
      department: 'CSE'
    });
  } else {
    instructor.name = 'Kalyan Reddy';
    instructor.department = 'CSE';
    instructor.role = 'instructor';
    instructor.status = 'active';
    instructor.password = await bcrypt.hash(instructorPassword, 12);
    await instructor.save();
  }

  for (const [name, email, academicYear] of students) {
    let student = await User.findOne({ email });
    if (!student) {
      student = await User.create({
        name,
        email,
        password: await bcrypt.hash('Student@123', 12),
        role: 'student',
        status: 'active',
        department: 'CSE',
        academicYear,
        isDemo: true
      });
    } else {
      student.name = name;
      student.department = 'CSE';
      student.academicYear = academicYear;
      student.role = 'student';
      student.status = 'active';
      student.isDemo = true;
      await student.save();
    }
  }

  const studentAccounts = await User.find({
    email: { $in: students.map(([, email]) => email) }
  }).select('_id');

  const uploadDirectory = path.join(__dirname, '..', 'uploads');
  await fs.mkdir(uploadDirectory, { recursive: true });

  const desiredCourseTitles = courses.map((course) => course.title);
  await Course.updateMany(
    {
      instructor: instructor._id,
      title: { $nin: desiredCourseTitles }
    },
    { $set: { status: 'archived' } }
  );

  for (const courseSeed of courses) {
    let course = await Course.findOne({ title: courseSeed.title, instructor: instructor._id });
    if (!course) {
      course = await Course.create({
        title: courseSeed.title,
        subject: courseSeed.subject,
        description: courseSeed.description,
        department: 'CSE',
        academicYear: courseSeed.academicYear,
        semester: courseSeed.semester,
        instructor: instructor._id,
        status: 'active',
        isDemo: true
      });
    } else {
      course.subject = courseSeed.subject;
      course.description = courseSeed.description;
      course.department = 'CSE';
      course.academicYear = courseSeed.academicYear;
      course.semester = courseSeed.semester;
      course.status = 'active';
      course.isDemo = true;
      await course.save();
    }

    for (const student of studentAccounts) {
      await Enrollment.findOneAndUpdate(
        { student: student._id, course: course._id },
        { $set: { status: 'active' } },
        { upsert: true, setDefaultsOnInsert: true }
      );
    }

    for (const [documentIndex, [title, category, tags, visibility]] of courseSeed.documents.entries()) {
      let document = await Document.findOne({ title, course: course._id, uploader: instructor._id });
      const pdf = createSimplePdf(title);
      const unit = tags.find((tag) => /^unit\s*\d+$/i.test(tag)) || `Unit ${documentIndex + 1}`;
      let storedName = document?.storedName;
      if (!storedName) {
        storedName = `${crypto.randomUUID()}.pdf`;
      }
      await fs.writeFile(path.join(uploadDirectory, storedName), pdf.buffer, { flag: 'w' });

      if (!document) {
        document = await Document.create({
          title,
          description: `${category} study material for ${course.title}`,
          category,
          unit,
          tags,
          course: course._id,
          uploader: instructor._id,
          visibility,
          selectedUsers: visibility === 'selected' ? studentAccounts.slice(0, 2).map((student) => student._id) : [],
          originalName: title,
          storedName,
          mimeType: 'application/pdf',
          size: pdf.buffer.length,
          isDemo: true
        });
      } else {
        document.description = `${category} study material for ${course.title}`;
        document.category = category;
        document.unit = unit;
        document.tags = tags;
        document.visibility = visibility;
        document.selectedUsers = visibility === 'selected' ? studentAccounts.slice(0, 2).map((student) => student._id) : [];
        document.originalName = title;
        document.mimeType = 'application/pdf';
        document.size = pdf.buffer.length;
        document.isDemo = true;
        await document.save();
      }
    }
  }

  const seededCourseIds = await Course.find({ instructor: instructor._id, title: { $in: desiredCourseTitles } }).distinct('_id');
  const [seededDocumentCount, documentsWithUnits] = await Promise.all([
    Document.countDocuments({ uploader: instructor._id, course: { $in: seededCourseIds } }),
    Document.countDocuments({ uploader: instructor._id, course: { $in: seededCourseIds }, unit: { $nin: ['', null] } })
  ]);
  if (documentsWithUnits !== seededDocumentCount) {
    throw new Error(`Unit labels missing on ${seededDocumentCount - documentsWithUnits} seeded documents`);
  }

  await Activity.deleteMany({
    targetType: { $in: ['course', 'document'] },
    details: { $regex: 'CourseCraft seed|DBMS|Data Structures|Operating Systems|Computer Networks|Full Stack', $options: 'i' }
  });

  for (const course of await Course.find({ instructor: instructor._id })) {
    await Activity.create({
      user: instructor._id,
      action: 'seeded course workspace',
      targetType: 'course',
      target: course._id,
      details: `CourseCraft seed - ${course.title}`
    });
  }
  for (const document of await Document.find({ uploader: instructor._id })) {
    await Activity.create({
      user: instructor._id,
      action: 'uploaded document',
      targetType: 'document',
      target: document._id,
      details: document.title
    });
  }

  console.log(`Seeded instructor ${instructorEmail}`);
  console.log(`Seeded ${courses.length} courses, ${courses.reduce((count, course) => count + course.documents.length, 0)} documents, and ${students.length} CSE students`);
  console.log(`Assigned unit labels to all ${documentsWithUnits} seeded documents`);
};

seed()
  .catch((error) => {
    console.error('Unable to seed instructor workspace:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
