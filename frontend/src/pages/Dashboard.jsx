import {useEffect, useMemo, useState} from 'react';
import api from '../services/api';
import {useAuth} from '../context/AuthContext';

const navigation = {
  admin: [
    ['overview', 'Overview'],
    ['users', 'Manage users'],
    ['courses', 'Manage courses'],
    ['documents', 'All documents'],
    ['permissions', 'Sharing permissions'],
    ['activity', 'Activity logs'],
    ['profile', 'Profile and settings']
  ],
  instructor: [
    ['overview', 'Overview'],
    ['courses', 'My courses'],
    ['create-course', 'Create course'],
    ['upload', 'Upload materials'],
    ['documents', 'My documents'],
    ['permissions', 'Manage sharing'],
    ['students', 'Student access'],
    ['activity', 'Activity history'],
    ['profile', 'Profile']
  ],
  student: [
    ['overview', 'Overview'],
    ['browse', 'Browse courses'],
    ['my-courses', 'My courses'],
    ['materials', 'Study materials'],
    ['search', 'Search documents'],
    ['downloads', 'Downloads'],
    ['activity', 'Recent activity'],
    ['profile', 'Profile']
  ]
};

const roleNames = {admin: 'Administrator', instructor: 'Instructor', student: 'Student'};
const emptyCourse = (department = '') => ({title: '', subject: '', description: '', department, academicYear: '', semester: '', instructor: ''});
const emptyUpload = {title: '', category: 'Notes', unit: '', course: '', tags: '', visibility: 'course', file: null, selectedUsers: []};

function messageFor(error, fallback) {
  return error.response?.data?.message || fallback;
}

function Stat({label, value, detail}) {
  return <article className="stat-card">
    <span className="stat-label">{label}</span>
    <strong>{value ?? 0}</strong>
    <small>{detail}</small>
  </article>;
}

function EmptyState({title, detail, action}) {
  return <div className="empty-state"><span className="empty-icon">+</span><strong>{title}</strong><p>{detail}</p>{action}</div>;
}

function formatDate(date) {
  return date ? new Date(date).toLocaleDateString() : 'Just now';
}

function coursePlacement(course) {
  const year = Number(course.academicYear);
  const semester = Number(String(course.semester || '').replace(/^Semester\s*/i, ''));
  if (!Number.isInteger(year) || year < 1 || year > 4 || !Number.isInteger(semester) || semester < 1 || semester > 8) {
    return 'Placement needs update';
  }
  return `Year ${year} · Semester ${semester}`;
}

function courseContext(course) {
  return `${course?.department || 'Department not set'} · ${coursePlacement(course || {})}`;
}

function courseOptionLabel(course) {
  return `${course.title} — ${courseContext(course)}`;
}

export default function Dashboard() {
  const {user, updateUser} = useAuth();
  const role = user.role;
  const userId = user.id || user._id;
  const [page, setPage] = useState('overview');
  const [stats, setStats] = useState({});
  const [courses, setCourses] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [users, setUsers] = useState([]);
  const [activity, setActivity] = useState([]);
  const [courseStudents, setCourseStudents] = useState([]);
  const [permissionDocument, setPermissionDocument] = useState(null);
  const [permissionSelection, setPermissionSelection] = useState([]);
  const [viewingDocument, setViewingDocument] = useState(null);
  const [editingDocument, setEditingDocument] = useState(null);
  const [editDocumentForm, setEditDocumentForm] = useState({
    title: '',
    description: '',
    course: '',
    unit: '',
    category: 'Notes',
    tags: '',
    visibility: 'course',
    file: null
  });
  const [search, setSearch] = useState('');
  const [courseForm, setCourseForm] = useState(() => emptyCourse(user.department || ''));
  const [editingCourseId, setEditingCourseId] = useState('');
  const [userForm, setUserForm] = useState({name: '', email: '', password: '', role: 'student', department: '', academicYear: ''});
  const [uploadForm, setUploadForm] = useState(emptyUpload);
  const [profileForm, setProfileForm] = useState({name: user.name || '', department: user.department || '', academicYear: user.academicYear || '', currentPassword: '', newPassword: ''});
  const [browseYear, setBrowseYear] = useState(String(user.academicYear || 'all'));
  const [courseDepartmentFilter, setCourseDepartmentFilter] = useState('all');
  const [materialCategory, setMaterialCategory] = useState('all');
  const [materialType, setMaterialType] = useState('all');
  const [materialUnit, setMaterialUnit] = useState('all');
  const [materialCourse, setMaterialCourse] = useState('all');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [detailCourse, setDetailCourse] = useState(null);
  const [detailDocuments, setDetailDocuments] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const ownedDocuments = documents.filter((document) => (
    role === 'admin' || String(document.uploader?._id || document.uploader) === String(userId)
  ));
  const departments = [...new Set(courses.map((course) => course.department).filter(Boolean))].sort();
  async function loadData() {
    const requests = [
      api.get('/dashboard'),
      api.get('/courses'),
      api.get(role === 'instructor' ? '/documents?scope=mine' : '/documents'),
      api.get('/activity')
    ];
    if (role === 'admin') requests.push(api.get('/users'));
    const results = await Promise.all(requests);
    setStats(results[0].data.stats || {});
    setCourses(results[1].data.courses || []);
    setDocuments(results[2].data.documents || []);
    setActivity(results[3].data.activity || results[0].data.recentActivity || []);
    if (role === 'admin') setUsers(results[4].data.users || []);
  }

  useEffect(() => {
    loadData().catch((requestError) => setError(messageFor(requestError, 'Could not load dashboard data.')));
  }, [role, user.department]);

  useEffect(() => {
    setBrowseYear(String(user.academicYear || 'all'));
  }, [user.academicYear]);

  useEffect(() => {
    if (!editingCourseId) {
      setCourseForm((current) => ({...current, department: user.department || ''}));
    }
  }, [user.department, editingCourseId]);

  useEffect(() => () => {
    if (viewingDocument?.url) URL.revokeObjectURL(viewingDocument.url);
  }, [viewingDocument]);

  useEffect(() => {
    if (!permissionDocument && !viewingDocument && !editingDocument) return undefined;
    const previousOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setPermissionDocument(null);
        setViewingDocument(null);
        setEditingDocument(null);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [permissionDocument, viewingDocument, editingDocument]);

  useEffect(() => {
    if (!selectedCourse || !['students', 'upload'].includes(page)) {
      setCourseStudents([]);
      return;
    }
    api.get(`/courses/${selectedCourse}/students`)
      .then(({data}) => setCourseStudents(data.students || []))
      .catch((requestError) => setError(messageFor(requestError, 'Could not load course students.')));
  }, [selectedCourse, page]);

  const pageTitle = useMemo(() => page === 'course-detail' && detailCourse
    ? 'Course details'
    : navigation[role].find(([key]) => key === page)?.[1] || 'Overview', [role, page, detailCourse]);

  async function perform(action, successMessage) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      await loadData();
      setNotice(successMessage);
    } catch (requestError) {
      setError(messageFor(requestError, 'The request could not be completed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function searchDocuments(event) {
    event?.preventDefault();
    setError('');
    try {
      const {data} = await api.get('/documents', {
        params: {q: search, ...(role === 'instructor' ? {scope: 'mine'} : {})}
      });
      setDocuments(data.documents || []);
    } catch (requestError) {
      setError(messageFor(requestError, 'Could not search study materials.'));
    }
  }

  async function downloadDocument(document) {
    setError('');
    try {
      const response = await api.get(`/documents/${document._id}/download`, {responseType: 'blob'});
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = document.originalName || document.title;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      await loadData();
      setNotice('Download started.');
    } catch (requestError) {
      let detail = requestError.response?.data;
      if (detail instanceof Blob) {
        try {
          detail = JSON.parse(await detail.text());
        } catch {
          detail = null;
        }
      }
      setError(detail?.message || 'Could not download this material.');
    }
  }

  async function viewDocument(document) {
    setError('');
    try {
      const response = await api.get(`/documents/${document._id}/view`, {responseType: 'blob'});
      if (response.data.type.startsWith('text/html')) {
        setViewingDocument({document, html: await response.data.text()});
      } else {
        setViewingDocument({document, url: URL.createObjectURL(response.data)});
      }
      await loadData();
    } catch (requestError) {
      let detail = requestError.response?.data;
      if (detail instanceof Blob) {
        try {
          detail = JSON.parse(await detail.text());
        } catch {
          detail = null;
        }
      }
      setError(detail?.message || 'Could not open this material.');
    }
  }

  function openEditDocument(document) {
    setEditDocumentForm({
      title: document.title || '',
      description: document.description || '',
      course: document.course?._id || document.course || '',
      unit: document.unit || '',
      category: document.category || 'Notes',
      tags: Array.isArray(document.tags) ? document.tags.join(', ') : '',
      visibility: document.visibility || 'course',
      file: null
    });
    setEditingDocument(document);
  }

  function saveDocumentEdit(event) {
    event.preventDefault();
    if (!editingDocument) return;
    const data = new FormData();
    ['title', 'description', 'course', 'unit', 'category', 'tags', 'visibility'].forEach((field) => data.append(field, editDocumentForm[field]));
    if (editDocumentForm.file) data.append('file', editDocumentForm.file);
    perform(() => api.patch(`/documents/${editingDocument._id}`, data), 'Document details updated.');
    setEditingDocument(null);
  }

  async function changeVisibility(document, visibility) {
    if (visibility === 'selected') {
      try {
        const courseId = document.course?._id;
        const {data} = await api.get(`/courses/${courseId}/students`);
        setCourseStudents(data.students || []);
        setPermissionDocument(document);
        setPermissionSelection((document.selectedUsers || []).map((student) => student._id || student));
      } catch (requestError) {
        setError(messageFor(requestError, 'Could not load students for this course.'));
      }
      return;
    }
    await perform(() => api.patch(`/documents/${document._id}`, {visibility}), 'Sharing permission updated.');
  }

  async function saveSelectedPermission(event) {
    event.preventDefault();
    if (!permissionDocument) return;
    await perform(async () => {
      await api.patch(`/documents/${permissionDocument._id}`, {
        visibility: 'selected',
        selectedUsers: permissionSelection.join(',')
      });
      setPermissionDocument(null);
    }, 'Sharing permission updated.');
  }

  async function openCourseDetails(course) {
    setError('');
    try {
      const {data} = await api.get('/documents', {params: {course: course._id}});
      setDetailCourse(course);
      setDetailDocuments(data.documents || []);
      setPage('course-detail');
    } catch (requestError) {
      setError(messageFor(requestError, 'Could not load course materials.'));
    }
  }

  function editCourse(course) {
    setCourseForm({
      title: course.title || '',
      subject: course.subject || '',
      description: course.description || '',
      department: course.department || user.department || '',
      academicYear: course.academicYear ? String(course.academicYear) : '',
      semester: course.semester ? String(course.semester).replace(/^Semester\s*/i, '') : '',
      instructor: course.instructor?._id || course.instructor || ''
    });
    setEditingCourseId(course._id);
    setPage('create-course');
  }

  function courseCards({enrolledOnly = false, canEnroll = false, canManage = false, filterByYear = false} = {}) {
    const visibleCourses = courses.filter((course) => {
      if (enrolledOnly && !course.enrolled) return false;
      if (filterByYear && browseYear !== 'all' && String(course.academicYear) !== browseYear) return false;
      if (courseDepartmentFilter !== 'all' && course.department !== courseDepartmentFilter) return false;
      return true;
    });
    if (!visibleCourses.length) return <EmptyState
      title={enrolledOnly ? 'No courses yet' : 'No courses found'}
      detail={enrolledOnly ? 'Browse available courses and join one to get started.' : filterByYear && browseYear !== 'all' ? `There are no courses shown for Year ${browseYear}. Try another year or see all years.` : 'Courses will appear here when they are created.'}
    action={enrolledOnly ? <button className="text-button" onClick={() => setPage('browse')}>Browse courses</button> : filterByYear && browseYear !== 'all' ? <button className="text-button" onClick={() => setBrowseYear('all')}>Show courses from all years</button> : null}
    />;
    return <div className="card-grid">{visibleCourses.map((course) => <article className="content-card course-card" key={course._id}>
      <div className="card-topline"><span className="course-mark">{(course.subject || course.title || 'C').slice(0, 1).toUpperCase()}</span><span className="pill">{coursePlacement(course)}</span></div>
      <h3>{course.title}</h3>
      <p>{course.description || 'Study materials and class resources for this course.'}</p>
      <div className="card-meta"><span>{course.department || 'Department not set'} · {coursePlacement(course)} · {course.subject || 'General subject'}</span><span>{course.instructor?.name || 'CourseCraft instructor'}</span></div>
      <div className="course-counts"><span>{course.documentCount || 0} materials</span>{role !== 'student' && <span>{course.enrolledCount || 0} students</span>}{course.isDemo && <span className="demo-badge">Demo data</span>}</div>
      <div className="card-actions">
        <button className="text-button" onClick={() => openCourseDetails(course)}>Course details</button>
        {canEnroll && !course.enrolled && <button className="button button-primary button-small" disabled={busy || coursePlacement(course) === 'Placement needs update'} onClick={() => perform(() => api.post(`/courses/${course._id}/enroll`), 'You joined the course. It is now listed in My Courses.')}>Join course</button>}
        {course.enrolled && <span className="status-label">Enrolled</span>}
        {canEnroll && !course.enrolled && coursePlacement(course) === 'Placement needs update' && <small className="field-hint">Course setup needs correction before enrollment. Contact an instructor or admin.</small>}
        {canManage && <><button className="text-button" onClick={() => editCourse(course)}>Edit</button><button className="text-button danger-text" disabled={busy} onClick={() => perform(() => api.delete(`/courses/${course._id}`), 'Course archived.')}>Archive</button></>}
      </div>
    </article>)}</div>;
  }

  function groupedMyCourses() {
    const enrolledCourses = courses.filter((course) => course.enrolled)
      .sort((left, right) => left.academicYear - right.academicYear || left.semester - right.semester || left.title.localeCompare(right.title));
    if (!enrolledCourses.length) return <EmptyState title="No courses yet" detail="Browse courses and join one. Joined courses will appear here by academic year and semester."/>;
    const years = [...new Set(enrolledCourses.map((course) => course.academicYear || 'not-set'))].sort((left, right) => (Number(left) || 0) - (Number(right) || 0));
    return years.map((year) => <section key={year}>
      <div className="section-heading"><div><span className="eyebrow">MY COURSE PLAN</span><h3>{year === 'not-set' ? 'Academic details need confirmation' : `Year ${year}`}</h3></div></div>
      {[...new Set(enrolledCourses.filter((course) => String(course.academicYear || 'not-set') === String(year)).map((course) => course.semester || 'not-set'))].sort((a, b) => (Number(a) || 0) - (Number(b) || 0)).map((semester) => <div key={semester}>
        <div className="course-group-heading"><h4>{semester === 'not-set' ? 'Semester needs setup' : `Semester ${semester}`}</h4><span>{enrolledCourses.filter((course) => String(course.academicYear || 'not-set') === String(year) && String(course.semester || 'not-set') === String(semester)).length} courses</span></div>
        <div className="card-grid">{enrolledCourses.filter((course) => String(course.academicYear || 'not-set') === String(year) && String(course.semester || 'not-set') === String(semester)).map((course) => <article className="content-card course-card" key={course._id}>
          <div className="card-topline"><span className="course-mark">{(course.subject || course.title || 'C').slice(0, 1).toUpperCase()}</span><span className="pill">{coursePlacement(course)}</span></div>
          <h3>{course.title}</h3><p>{course.description || 'Study materials and class resources for this course.'}</p>
          <div className="card-meta"><span>{course.department || 'Department not set'} · {coursePlacement(course)} · {course.subject || 'General subject'}</span><span>{course.instructor?.name || 'Instructor'}</span></div>
          <div className="course-counts"><span>{course.documentCount || 0} accessible materials</span>{course.isDemo && <span className="demo-badge">Demo data</span>}</div>
          <div className="card-actions"><button className="text-button" onClick={() => openCourseDetails(course)}>Open course details</button></div>
        </article>)}</div>
      </div>)}
    </section>);
  }

  function renderCourseDetails() {
    if (!detailCourse) return <EmptyState title="Course not selected" detail="Choose a course card to see its details."/>;
    const groups = [...new Set(detailDocuments.map((document) => document.unit || document.category || 'Other materials'))].sort();
    return <>
      <button className="text-button" onClick={() => setPage(role === 'student' ? 'browse' : 'courses')}>← Back to courses</button>
      <section className="content-card course-detail-card">
        <span className="eyebrow">{detailCourse.department || 'Department needs update'} · {coursePlacement(detailCourse)}</span>
        <h2>{detailCourse.title}</h2><p>{detailCourse.description || 'No course description added yet.'}</p>
        <div className="course-counts"><span>Subject: {detailCourse.subject || 'General'}</span><span>Instructor: {detailCourse.instructor?.name || 'CourseCraft instructor'}</span><span>{detailDocuments.length} materials available to you</span>{detailCourse.isDemo && <span className="demo-badge">Demo data</span>}</div>
        {!detailCourse.enrolled && role === 'student' && <div className="enrollment-help"><strong>Joining this course</strong><p>Join course saves your enrollment and adds it to My Courses. Course Only materials are available after enrollment. Private or Selected Students files still require separate permission.</p>{coursePlacement(detailCourse) === 'Placement needs update' ? <p>Course year, semester, or department needs correction. Contact the course instructor or administrator before joining.</p> : <button className="button button-primary button-small" disabled={busy} onClick={() => perform(() => api.post(`/courses/${detailCourse._id}/enroll`), 'You joined the course. It is now listed in My Courses.')}>Join course</button>}</div>}
      </section>
      <div className="section-heading"><div><span className="eyebrow">COURSE MATERIALS</span><h3>Files you can access</h3></div></div>
      {!detailDocuments.length
        ? <EmptyState title="No materials available yet" detail="The instructor has not shared course materials with your account yet."/>
        : groups.map((group) => <section key={group}><div className="course-group-heading"><h4>{group}</h4><span>{detailDocuments.filter((document) => (document.unit || document.category || 'Other materials') === group).length} materials</span></div>{documentRows({items: detailDocuments.filter((document) => (document.unit || document.category || 'Other materials') === group)})}</section>)}
    </>;
  }

  function documentRows({items = documents, canManage = false} = {}) {
    if (!items.length) return <EmptyState title="No documents yet" detail="Uploaded course documents will be listed here." />;
    return <div className="table-wrap"><table>
      <thead><tr><th>Material</th><th>Course</th><th>Unit</th><th>Category</th><th>Sharing</th><th>Added</th><th>Actions</th></tr></thead>
      <tbody>{items.map((document) => {
        const canManageDocument = canManage && (role === 'admin' || role === 'instructor');
        return <tr key={document._id}>
        <td><strong className="table-title">{document.title}</strong><small>{document.originalName}</small>{document.isDemo && <small className="demo-badge">Demo material</small>}</td>
        <td>{document.course?.title || 'Course'}<small>{courseContext(document.course)}</small></td>
        <td>{document.unit || '—'}</td>
        <td>{document.category}</td>
        <td><span className="pill">{document.visibility === 'course' ? 'Course only' : document.visibility === 'selected' ? 'Selected students' : document.visibility}</span></td>
        <td>{formatDate(document.createdAt)}</td>
        <td className="table-actions"><button className="text-button" onClick={() => viewDocument(document)}>View</button><button className="text-button" onClick={() => downloadDocument(document)}>Download</button>
          {canManage && canManageDocument && <button className="text-button" onClick={() => openEditDocument(document)}>Edit</button>}
          {canManage && canManageDocument && <button className="text-button danger-text" onClick={() => perform(() => api.delete(`/documents/${document._id}`), 'Material deleted.')}>Delete</button>}
        </td>
      </tr>;
      })}</tbody>
    </table></div>;
  }

  function sharingRows(items) {
    if (!items.length) return <EmptyState title="No sharing settings to manage" detail="Course materials that you upload will appear here." />;
    return <div className="table-wrap"><table>
      <thead><tr><th>Material</th><th>Course</th><th>Category</th><th>Who can access</th><th>Selected students</th><th>Manage</th></tr></thead>
      <tbody>{items.map((document) => <tr key={document._id}>
        <td><strong>{document.title}</strong><small>{document.originalName}</small></td>
        <td>{document.course?.title || 'Course'}{document.course && <small>{courseContext(document.course)}</small>}</td>
        <td>{document.category}</td>
        <td><select aria-label={`Sharing for ${document.title}`} value={document.visibility} onChange={(event) => changeVisibility(document, event.target.value)}>
          <option value="private">Private</option><option value="course">Course only</option><option value="selected">Selected students</option><option value="public">All signed-in users</option>
        </select></td>
        <td>{document.visibility === 'selected' ? `${document.selectedUsers?.length || 0} students` : '—'}</td>
        <td>{document.visibility === 'selected' && <button className="text-button" onClick={() => changeVisibility(document, 'selected')}>Edit students</button>}</td>
      </tr>)}</tbody>
    </table></div>;
  }

  function renderOverview() {
    const cards = role === 'admin'
      ? [['Students', stats.students, 'registered learners'], ['Instructors', stats.instructors, 'teaching accounts'], ['Courses', stats.courses, 'active courses'], ['Documents', stats.documents, 'shared materials']]
      : role === 'instructor'
        ? [['My courses', stats.courses, 'active courses'], ['Materials', stats.documents, 'uploaded documents'], ['Students', stats.students, 'course enrollments']]
        : [['My courses', stats.courses, 'courses joined'], ['Study materials', stats.documents, 'available to you'], ['Downloads', stats.downloads, 'materials downloaded']];
    return <>
      <div className="welcome-banner">
        <div><span className="eyebrow">YOUR LEARNING SPACE</span><h2>Hello, {user.name.split(' ')[0]}.</h2><p>{role === 'admin' ? 'Here is what is happening across CourseCraft.' : role === 'instructor' ? 'Your courses and class resources are ready to manage.' : 'Pick up where you left off and explore your courses.'}</p></div>
        <div className="welcome-illustration" aria-hidden="true"><span/><span/><span/></div>
      </div>
      <div className="stats-grid">{cards.map(([label, value, detail]) => <Stat key={label} label={label} value={value} detail={detail}/>)}</div>
      <div className="section-heading"><div><span className="eyebrow">LATEST UPDATES</span><h3>Recent activity</h3></div><button className="text-button" onClick={() => setPage('activity')}>View all</button></div>
      {activity.length ? <ActivityList items={activity.slice(0, 5)}/> : <EmptyState title="A fresh start" detail="Activity appears here as you use CourseCraft."/>}
      {role === 'student' && <><div className="section-heading"><div><span className="eyebrow">EXPLORE</span><h3>Courses for you</h3></div><button className="text-button" onClick={() => setPage('browse')}>Browse courses</button></div>{courseCards({canEnroll: true})}</>}
    </>;
  }

  function renderUserManagement() {
    return <>
      <div className="content-card form-card">
        <div className="section-heading"><div><span className="eyebrow">ACCOUNT MANAGEMENT</span><h3>Create a student or instructor</h3></div></div>
        <form className="form-grid" onSubmit={(event) => {
          event.preventDefault();
          perform(async () => {
            await api.post('/users', userForm);
            setUserForm({name: '', email: '', password: '', role: 'student', department: '', academicYear: ''});
          }, 'Account created.');
        }}>
          <label>Full name<input value={userForm.name} onChange={(event) => setUserForm({...userForm, name: event.target.value})} required/></label>
          <label>Email<input type="email" value={userForm.email} onChange={(event) => setUserForm({...userForm, email: event.target.value})} required/></label>
          <label>Temporary password<input type="password" minLength="8" value={userForm.password} onChange={(event) => setUserForm({...userForm, password: event.target.value})} required/></label>
          <label>Role<select value={userForm.role} onChange={(event) => setUserForm({...userForm, role: event.target.value})}><option value="student">Student</option><option value="instructor">Instructor</option></select></label>
          <label>Department<input value={userForm.department} onChange={(event) => setUserForm({...userForm, department: event.target.value})} required/></label>
          {userForm.role === 'student' && <label>Academic year<select value={userForm.academicYear} onChange={(event) => setUserForm({...userForm, academicYear: event.target.value})} required><option value="">Select year</option><option value="1">1st Year</option><option value="2">2nd Year</option><option value="3">3rd Year</option><option value="4">4th Year</option></select></label>}
          <button className="button button-primary align-end" disabled={busy}>Create account</button>
        </form>
      </div>
      <div className="section-heading"><div><span className="eyebrow">{users.length} ACCOUNTS</span><h3>Platform users</h3></div></div>
      {users.length ? <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Year</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {users.map((account) => <tr key={account._id}>
          <td><strong>{account.name}</strong>{account.isDemo && <small className="demo-badge">Demo account</small>}</td><td>{account.email}</td><td><select aria-label={`Role for ${account.name}`} value={account.role} disabled={account._id === user.id || account._id === user._id} onChange={(event) => perform(() => api.patch(`/users/${account._id}`, {role: event.target.value}), 'Account role updated.')}><option value="student">Student</option><option value="instructor">Instructor</option><option value="admin">Admin</option></select></td><td>{account.department || '-'}</td><td>{account.role === 'student' && account.academicYear ? `Year ${account.academicYear}` : '—'}</td>
          <td><span className={`status-dot ${account.status}`}>{account.status}</span></td>
          <td>{account._id === user.id || account._id === user._id ? <span className="muted">You</span> : <button className="text-button" onClick={() => perform(() => api.patch(`/users/${account._id}`, {status: account.status === 'active' ? 'inactive' : 'active'}), 'Account status updated.')}>{account.status === 'active' ? 'Deactivate' : 'Activate'}</button>}</td>
        </tr>)}
      </tbody></table></div> : <EmptyState title="No accounts found" detail="New student and instructor accounts will appear here."/>}
    </>;
  }

  function renderCreateCourse() {
    return <section className="content-card form-card">
      <span className="eyebrow">COURSE DETAILS</span><h3>{editingCourseId ? 'Edit course details' : 'Create a course'}</h3>
      <p className="muted">Set up the course first, then add materials and invite students.</p>
      <form className="form-grid" onSubmit={(event) => {
        event.preventDefault();
        perform(async () => {
          if (editingCourseId) await api.patch(`/courses/${editingCourseId}`, courseForm);
          else await api.post('/courses', courseForm);
          setCourseForm(emptyCourse(user.department || ''));
          setEditingCourseId('');
          setPage('courses');
        }, editingCourseId ? 'Course details updated.' : 'Course created.');
      }}>
        <label>Course title<input placeholder="Database Management Systems" value={courseForm.title} onChange={(event) => setCourseForm({...courseForm, title: event.target.value})} required/></label>
        <label>Subject<input placeholder="Database Systems" value={courseForm.subject} onChange={(event) => setCourseForm({...courseForm, subject: event.target.value})}/></label>
        <label>Department<input placeholder="CSE" value={courseForm.department} onChange={(event) => setCourseForm({...courseForm, department: event.target.value})} readOnly={role === 'instructor'} required/><small className="field-hint">Students use this to identify courses in their department. Instructor department comes from your profile.</small></label>
        <label>Academic year<select value={courseForm.academicYear} onChange={(event) => setCourseForm({...courseForm, academicYear: event.target.value, semester: ''})} required><option value="">Select year</option><option value="1">1st Year</option><option value="2">2nd Year</option><option value="3">3rd Year</option><option value="4">4th Year</option></select><small className="field-hint">Helps students find courses suited to their current year.</small></label>
        <label>Semester<select value={courseForm.semester} onChange={(event) => setCourseForm({...courseForm, semester: event.target.value})} required disabled={!courseForm.academicYear}><option value="">Select semester</option>{courseForm.academicYear && [Number(courseForm.academicYear) * 2 - 1, Number(courseForm.academicYear) * 2].map((semester) => <option key={semester} value={semester}>Semester {semester}</option>)}</select><small className="field-hint">Each academic year has two semesters.</small></label>
        {role === 'admin' && <label>Instructor<select value={courseForm.instructor} onChange={(event) => setCourseForm({...courseForm, instructor: event.target.value})} required><option value="">Select instructor</option>{users.filter((account) => account.role === 'instructor' && account.status === 'active').map((account) => <option key={account._id} value={account._id}>{account.name} ({account.email})</option>)}</select></label>}
        <label className="full-field">Description<textarea rows="3" placeholder="What will students learn?" value={courseForm.description} onChange={(event) => setCourseForm({...courseForm, description: event.target.value})}/></label>
        <div className="form-actions full-field"><button className="button button-primary" disabled={busy}>{editingCourseId ? 'Save course changes' : 'Create course'}</button>{editingCourseId && <button type="button" className="button button-quiet" onClick={() => {setEditingCourseId(''); setCourseForm(emptyCourse(user.department || '')); setPage('courses');}}>Cancel</button>}</div>
      </form>
    </section>;
  }

  function renderUpload() {
    return <section className="content-card form-card">
      <span className="eyebrow">ADD A RESOURCE</span><h3>Upload course material</h3>
      <p className="muted">PDF, PPT, PPTX, DOC, and DOCX files up to 20 MB are supported.</p>
      <form className="form-grid" onSubmit={(event) => {
        event.preventDefault();
        perform(async () => {
          const data = new FormData();
          Object.entries(uploadForm).forEach(([key, value]) => {
            if (key === 'selectedUsers') data.append(key, value.join(','));
            else if (value !== null) data.append(key, value);
          });
          await api.post('/documents', data);
          setUploadForm(emptyUpload);
        }, 'Material uploaded and sharing rules saved.');
      }}>
        <label>Material title<input placeholder="DBMS Unit 1 Notes" value={uploadForm.title} onChange={(event) => setUploadForm({...uploadForm, title: event.target.value})}/></label>
        <label>Course<select value={uploadForm.course} onChange={(event) => {
          setUploadForm({...uploadForm, course: event.target.value, selectedUsers: []});
          setSelectedCourse(event.target.value);
        }} required><option value="">Select a course</option>{courses.filter((course) => role === 'admin' || String(course.instructor?._id) === String(user.id || user._id)).map((course) => <option key={course._id} value={course._id}>{courseOptionLabel(course)}</option>)}</select></label>
        <label>Category<select value={uploadForm.category} onChange={(event) => setUploadForm({...uploadForm, category: event.target.value})}><option>Notes</option><option>Assignment</option><option>Presentation</option><option>Reference</option><option>Other</option></select></label>
        <label>Unit (optional)<input placeholder="Unit 1" value={uploadForm.unit} onChange={(event) => setUploadForm({...uploadForm, unit: event.target.value})}/></label>
        <label>Tags<input placeholder="normalization, fundamentals" value={uploadForm.tags} onChange={(event) => setUploadForm({...uploadForm, tags: event.target.value})}/><small className="field-hint">Add topic or exam keywords so students can find this file.</small></label>
        <label>Sharing permission<select value={uploadForm.visibility} onChange={(event) => setUploadForm({...uploadForm, visibility: event.target.value})}><option value="private">Private</option><option value="course">Course only</option><option value="selected">Selected students</option><option value="public">All signed-in users</option></select></label>
        <div className="sharing-help full-field"><strong>{uploadForm.visibility === 'private' ? 'Private' : uploadForm.visibility === 'course' ? 'Course only' : uploadForm.visibility === 'selected' ? 'Selected students' : 'All signed-in users'}</strong><p>{uploadForm.visibility === 'private' ? 'Only you and administrators can open this file.' : uploadForm.visibility === 'course' ? 'Only enrolled students in the selected course, its instructor, and administrators can open this file.' : uploadForm.visibility === 'selected' ? 'Only selected enrolled students, you, and administrators can open this file.' : 'Any authenticated CourseCraft user can open this file.'} The server checks access every time a file is viewed or downloaded.</p></div>
        {uploadForm.visibility === 'selected' && <label>Students<select multiple value={uploadForm.selectedUsers} onChange={(event) => setUploadForm({...uploadForm, selectedUsers: Array.from(event.target.selectedOptions, (option) => option.value)})}>{courseStudents.map((student) => <option key={student._id} value={student._id}>{student.name} · Year {student.academicYear || 'not set'} ({student.email})</option>)}</select><small className="field-hint">Only currently enrolled students can be selected. Use Ctrl or Command to select multiple students.</small></label>}
        <label className="full-field">Choose file<input type="file" accept=".pdf,.ppt,.pptx,.doc,.docx" onChange={(event) => setUploadForm({...uploadForm, file: event.target.files[0] || null})} required/></label>
        <button className="button button-primary align-end" disabled={busy}>Upload material</button>
      </form>
    </section>;
  }

  function renderStudentAccess() {
    return <>
      <section className="content-card inline-filter"><div><span className="eyebrow">COURSE ROSTER</span><h3>Student access</h3></div>
        <select value={selectedCourse} onChange={(event) => setSelectedCourse(event.target.value)}><option value="">Choose a course</option>{courses.map((course) => <option key={course._id} value={course._id}>{courseOptionLabel(course)}</option>)}</select>
      </section>
      {selectedCourse ? courseStudents.length ? <div className="table-wrap"><table><thead><tr><th>Student</th><th>Email</th><th>Department</th><th>Academic year</th><th>Access</th></tr></thead><tbody>{courseStudents.map((student) => <tr key={student._id}><td>{student.name}{student.isDemo && <small className="demo-badge">Demo account</small>}</td><td>{student.email}</td><td>{student.department || '-'}</td><td>{student.academicYear ? `Year ${student.academicYear}` : 'Not set'}</td><td><span className="status-dot active">Enrolled</span></td></tr>)}</tbody></table></div> : <EmptyState title="No students enrolled" detail="Students can join this course from Browse courses."/> : <EmptyState title="Choose a course" detail="Select one of your courses to see enrolled students."/>}
    </>;
  }

  function renderProfile() {
    return <section className="content-card form-card profile-card">
      <span className="eyebrow">ACCOUNT SETTINGS</span><h3>Your profile</h3>
      <p className="muted">Update your account details. Your role is managed by CourseCraft.</p>
      <form className="form-grid" onSubmit={(event) => {
        event.preventDefault();
        perform(async () => {
          const {data} = await api.patch('/users/me/profile', profileForm);
          updateUser(data.user);
          if (data.user.academicYear) setBrowseYear(String(data.user.academicYear));
          setProfileForm({...profileForm, currentPassword: '', newPassword: ''});
        }, 'Profile saved.');
      }}>
        <label>Full name<input value={profileForm.name} onChange={(event) => setProfileForm({...profileForm, name: event.target.value})} required/></label>
        <label>Email address<input value={user.email} disabled/></label>
        <label>Role<input value={roleNames[role]} disabled/></label>
        <label>Department<input value={profileForm.department} onChange={(event) => setProfileForm({...profileForm, department: event.target.value})}/></label>
        {role === 'student' && <label>Academic year<select value={profileForm.academicYear} onChange={(event) => setProfileForm({...profileForm, academicYear: event.target.value})} required><option value="">Select your year</option><option value="1">1st Year</option><option value="2">2nd Year</option><option value="3">3rd Year</option><option value="4">4th Year</option></select><small className="field-hint">Browse Courses uses this year as its default filter. You can still select any year.</small></label>}
        <label>Current password<input type="password" autoComplete="current-password" placeholder="Only needed to change password" value={profileForm.currentPassword} onChange={(event) => setProfileForm({...profileForm, currentPassword: event.target.value})}/></label>
        <label>New password<input type="password" minLength="8" autoComplete="new-password" placeholder="Leave blank to keep current" value={profileForm.newPassword} onChange={(event) => setProfileForm({...profileForm, newPassword: event.target.value})}/></label>
        <button className="button button-primary align-end" disabled={busy}>Save profile</button>
      </form>
    </section>;
  }

  function renderPage() {
    if (page === 'overview') return renderOverview();
    if (page === 'users') return renderUserManagement();
    if (page === 'create-course') return renderCreateCourse();
    if (page === 'courses') return <>
      {role !== 'student' && <section className="content-card inline-filter"><div><span className="eyebrow">COURSE CATALOG</span><h3>{role === 'admin' ? 'Manage courses' : 'My courses'}</h3></div><select aria-label="Filter courses by department" value={courseDepartmentFilter} onChange={(event) => setCourseDepartmentFilter(event.target.value)}><option value="all">All departments</option>{departments.map((department) => <option key={department}>{department}</option>)}</select>{role === 'admin' && <button className="button button-primary button-small" onClick={() => setPage('create-course')}>Create course</button>}</section>}
      {courseCards({enrolledOnly: role === 'student', canEnroll: role === 'student', canManage: role !== 'student'})}
    </>;
    if (page === 'browse') return <>
      <section className="content-card inline-filter browse-filter"><div><span className="eyebrow">COURSE CATALOG</span><h3>Find a course</h3><p className="muted">{user.department ? `${user.department} · ` : ''}Showing Year {browseYear === 'all' ? '1–4' : browseYear} courses first. Enrollment is not restricted by year.</p></div>
        <label>Academic year<select aria-label="Filter browse courses by academic year" value={browseYear} onChange={(event) => setBrowseYear(event.target.value)}><option value="all">All years</option><option value="1">1st Year</option><option value="2">2nd Year</option><option value="3">3rd Year</option><option value="4">4th Year</option></select></label>
        <label>Department<select aria-label="Filter browse courses by department" value={courseDepartmentFilter} onChange={(event) => setCourseDepartmentFilter(event.target.value)}><option value="all">All departments</option>{departments.map((department) => <option key={department}>{department}</option>)}</select></label>
      </section>
      {courseCards({canEnroll: true, filterByYear: true})}
    </>;
    if (page === 'my-courses') return groupedMyCourses();
    if (page === 'course-detail') return renderCourseDetails();
    if (page === 'upload') return renderUpload();
    if (page === 'students') return renderStudentAccess();
    if (page === 'downloads') {
      const downloads = activity.filter((item) => item.action === 'downloaded document');
      return downloads.length ? <ActivityList items={downloads}/> : <EmptyState title="Nothing downloaded yet" detail="Your downloaded study materials will appear here."/>;
    }
    if (page === 'documents') return <>
      {role === 'admin' && <p className="muted permissions-note">All platform documents. Use Manage Sharing to change access rules.</p>}
      {documentRows({items: role === 'admin' ? documents : ownedDocuments, canManage: role !== 'student'})}
    </>;
    if (page === 'permissions') return <>
      <p className="muted permissions-note">{role === 'instructor' ? 'My Documents lists the files you uploaded and lets you view, download, or delete them. Manage Sharing changes who can access those files.' : 'Review and set who can view documents. Access changes are checked by the server whenever a file is opened or downloaded.'}</p>
      <div className="sharing-help"><strong>Access options</strong><p><b>Private:</b> uploader and administrators only. <b>Course only:</b> enrolled students and course staff. <b>Selected students:</b> only named enrolled students plus uploader/admins. <b>All signed-in users:</b> any authenticated CourseCraft user.</p></div>
      {sharingRows(role === 'admin' ? documents : ownedDocuments)}
    </>;
    if (['materials', 'search'].includes(page)) {
      const categories = [...new Set(documents.map((document) => document.category).filter(Boolean))].sort();
      const units = [...new Set(documents.map((document) => document.unit).filter(Boolean))].sort();
      const visibleMaterials = documents.filter((document) => {
        const type = (document.originalName || '').split('.').pop().toLowerCase();
        return (materialCategory === 'all' || document.category === materialCategory) &&
          (materialType === 'all' || type === materialType) &&
          (materialUnit === 'all' || document.unit === materialUnit) &&
          (materialCourse === 'all' || String(document.course?._id || document.course) === materialCourse);
      });
      return <>
        <form className="search-bar" onSubmit={searchDocuments}><input aria-label="Search study materials" placeholder="Search by title, category, or tag" value={search} onChange={(event) => setSearch(event.target.value)}/><button className="button button-primary" type="submit">Search</button></form>
        <section className="content-card inline-filter material-filters"><p>Only materials you can access are listed. Course Only files require enrollment; selected-student files require an explicit grant.</p><label>Course<select value={materialCourse} onChange={(event) => setMaterialCourse(event.target.value)}><option value="all">All courses</option>{courses.map((course) => <option key={course._id} value={course._id}>{courseOptionLabel(course)}</option>)}</select></label><label>Unit<select value={materialUnit} onChange={(event) => setMaterialUnit(event.target.value)}><option value="all">All units</option>{units.map((unit) => <option key={unit}>{unit}</option>)}</select></label><label>Category<select value={materialCategory} onChange={(event) => setMaterialCategory(event.target.value)}><option value="all">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>File type<select value={materialType} onChange={(event) => setMaterialType(event.target.value)}><option value="all">All types</option>{['pdf', 'ppt', 'pptx', 'doc', 'docx'].map((type) => <option key={type}>{type}</option>)}</select></label></section>
        {documentRows({items: visibleMaterials})}
      </>;
    }
    if (page === 'activity') return activity.length ? <ActivityList items={activity}/> : <EmptyState title="No recent activity" detail="Uploads, downloads, and course changes will be listed here." />;
    if (page === 'profile') return renderProfile();
    return renderOverview();
  }

  return <main className={`dashboard dashboard-${role}`}>
    <aside className="sidebar">
      <div className="workspace-label"><span className="workspace-avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><small>{roleNames[role]}</small></div></div>
      <span className="sidebar-caption">WORKSPACE</span>
      <nav aria-label={`${roleNames[role]} dashboard`}>
        {navigation[role].map(([key, label], index) => <button key={key} className={`side-link ${page === key ? 'selected' : ''}`} onClick={() => {setPage(key); setError(''); setNotice('');}}>
          <span className="side-icon">{index === 0 ? 'O' : label.slice(0, 1)}</span>{label}
        </button>)}
      </nav>
      <div className="sidebar-help"><span className="help-mark">?</span><strong>Need a hand?</strong><small>Ask your campus administrator for help with access.</small></div>
    </aside>
    <section className="dashboard-content">
      <div className="page-heading"><div><span className="eyebrow">{roleNames[role].toUpperCase()} WORKSPACE</span><h1>{pageTitle}</h1></div><div className="page-heading-meta"><span className="role-chip">{roleNames[role]}</span><span className="date-label">{new Date().toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: 'numeric'})}</span></div></div>
      {error && <div className="form-error page-message" role="alert">{error}<button aria-label="Dismiss error" onClick={() => setError('')}>×</button></div>}
      {notice && <div className="success-message page-message" role="status">{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')}>×</button></div>}
      {role === 'student' && !user.academicYear && <div className="academic-prompt" role="status"><span>Your academic year is not set. Browse Courses will show all years until you add it to your profile.</span><button className="text-button" onClick={() => setPage('profile')}>Set academic year</button></div>}
      {page === 'documents' && role === 'instructor' && <p className="page-context-help">My Documents = materials you uploaded. Use View or Download to inspect them, or Delete to remove a file. Sharing controls are in Manage Sharing.</p>}
      {page === 'permissions' && role === 'instructor' && <p className="page-context-help">Manage Sharing = who can access your materials. This page does not delete files; use My Documents for file actions.</p>}
      {page === 'overview' && <p className="page-context-help">Dashboard counts summarize {role === 'student' ? 'your enrollments, materials available to your account, and downloads you made' : role === 'instructor' ? 'your active courses, uploaded files, and unique students enrolled in your courses' : 'active platform courses, accounts, and stored documents'}.</p>}
      {renderPage()}
      {editingDocument && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {if (event.target === event.currentTarget) setEditingDocument(null);}}>
        <section className="permission-modal edit-document-modal" role="dialog" aria-modal="true" aria-labelledby="edit-document-title">
          <button className="modal-close" aria-label="Close" onClick={() => setEditingDocument(null)}>×</button>
          <span className="eyebrow">DOCUMENT DETAILS</span>
          <h2 id="edit-document-title">Edit document</h2>
          <form onSubmit={saveDocumentEdit}>
            <div className="form-grid">
              <label>Document title<input value={editDocumentForm.title} onChange={(event) => setEditDocumentForm({...editDocumentForm, title: event.target.value})} required/></label>
              <label>Course<select value={editDocumentForm.course} onChange={(event) => setEditDocumentForm({...editDocumentForm, course: event.target.value})} required><option value="">Select a course</option>{courses.filter((course) => role === 'admin' || String(course.instructor?._id) === String(user.id || user._id)).map((course) => <option key={course._id} value={course._id}>{courseOptionLabel(course)}</option>)}</select></label>
              <label>Category<select value={editDocumentForm.category} onChange={(event) => setEditDocumentForm({...editDocumentForm, category: event.target.value})}><option>Notes</option><option>Assignment</option><option>Presentation</option><option>Reference</option><option>Other</option></select></label>
              <label>Unit (optional)<input value={editDocumentForm.unit} onChange={(event) => setEditDocumentForm({...editDocumentForm, unit: event.target.value})} placeholder="Unit 2"/></label>
              <label>Tags<input value={editDocumentForm.tags} onChange={(event) => setEditDocumentForm({...editDocumentForm, tags: event.target.value})} placeholder="normalization, exam"/></label>
              <label>Sharing permission<select value={editDocumentForm.visibility} onChange={(event) => setEditDocumentForm({...editDocumentForm, visibility: event.target.value})}><option value="private">Private</option><option value="course">Course only</option><option value="selected">Selected students</option><option value="public">All signed-in users</option></select></label>
              <label className="full-field">Description<textarea rows="3" value={editDocumentForm.description} onChange={(event) => setEditDocumentForm({...editDocumentForm, description: event.target.value})} placeholder="Optional document description"/></label>
              <label className="full-field">Replace uploaded file (optional)<input type="file" accept=".pdf,.ppt,.pptx,.doc,.docx" onChange={(event) => setEditDocumentForm({...editDocumentForm, file: event.target.files[0] || null})}/><small className="field-hint">Leave empty to keep the current file.</small></label>
            </div>
            <div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setEditingDocument(null)}>Cancel</button><button className="button button-primary" disabled={busy}>Save changes</button></div>
          </form>
        </section>
      </div>}
      {permissionDocument && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {if (event.target === event.currentTarget) setPermissionDocument(null);}}>
        <section className="permission-modal" role="dialog" aria-modal="true" aria-labelledby="permission-title">
          <button className="modal-close" aria-label="Close" onClick={() => setPermissionDocument(null)}>×</button>
          <span className="eyebrow">DOCUMENT ACCESS</span><h2 id="permission-title">Choose students</h2>
          <p className="muted">{permissionDocument.title} will only be available to the students you select.</p>
          {courseStudents.length ? <form onSubmit={saveSelectedPermission}>
            <label className="modal-select-label">Course students
              <select multiple value={permissionSelection} onChange={(event) => setPermissionSelection(Array.from(event.target.selectedOptions, (option) => option.value))}>
                {courseStudents.map((student) => <option key={student._id} value={student._id}>{student.name} ({student.email})</option>)}
              </select>
            </label>
            <div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setPermissionDocument(null)}>Cancel</button><button className="button button-primary" disabled={busy}>Save access</button></div>
          </form> : <><EmptyState title="No students enrolled" detail="Enroll students in this course before restricting access."/><button className="button button-quiet" onClick={() => setPermissionDocument(null)}>Close</button></>}
        </section>
      </div>}
      {viewingDocument && <div className="modal-backdrop viewer-backdrop" role="presentation" onMouseDown={(event) => {if (event.target === event.currentTarget) setViewingDocument(null);}}>
        <section className="document-viewer" role="dialog" aria-modal="true" aria-labelledby="document-viewer-title">
          <div className="viewer-heading"><div><span className="eyebrow">STUDY MATERIAL</span><h2 id="document-viewer-title">{viewingDocument.document.title}</h2></div>
            <div className="modal-actions"><button className="button button-quiet" onClick={() => downloadDocument(viewingDocument.document)}>Download</button><button className="modal-close viewer-close" aria-label="Close preview" onClick={() => setViewingDocument(null)}>×</button></div>
          </div>
          {viewingDocument.html
            ? <iframe className="document-frame" title={`Preview of ${viewingDocument.document.title}`} sandbox="" srcDoc={viewingDocument.html}/>
            : viewingDocument.document.mimeType === 'application/pdf'
              ? <iframe className="document-frame" title={`Preview of ${viewingDocument.document.title}`} src={viewingDocument.url}/>
            : <div className="preview-unavailable"><span className="course-mark">DOC</span><strong>Preview not available for this file type</strong><p>Download the file to open it on your device.</p></div>}
        </section>
      </div>}
    </section>
  </main>;
}

function ActivityList({items}) {
  return <div className="activity-list">{items.map((item) => <article className="activity-item" key={item._id}>
    <span className="activity-mark">{(item.action || 'A').slice(0, 1).toUpperCase()}</span>
    <div><strong>{item.user?.name || 'You'} <span>{item.action}</span></strong><small>{item.details || item.targetType} · {formatDate(item.createdAt)}</small></div>
    <span className="activity-kind">{item.targetType}</span>
  </article>)}</div>;
}
