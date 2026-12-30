import {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import api from '../services/api';
import {useAuth} from '../context/AuthContext';

export default function Register() {
  const [form, setForm] = useState({name: '', email: '', password: '', role: 'student', department: '', academicYear: ''});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const {signIn} = useAuth();
  const navigate = useNavigate();

  function update(field) {
    return (event) => setForm((current) => ({...current, [field]: event.target.value}));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const {data} = await api.post('/auth/register', form);
      signIn(data);
      navigate('/dashboard', {replace: true});
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not create your account. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page">
    <section className="auth-story">
      <span className="eyebrow">START SOMETHING GOOD</span>
      <h1>Learn together.<br/><em>Go further.</em></h1>
      <p>Join your campus learning space and keep every course resource close at hand.</p>
      <div className="story-note"><span className="story-dot"/> Students and instructors are welcome</div>
    </section>
    <section className="auth-card">
      <span className="eyebrow">CREATE YOUR SPACE</span>
      <h2>Create an account</h2>
      <p className="muted">Choose how you’ll use CourseCraft.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      <form onSubmit={submit}>
        <label htmlFor="register-name">Full name</label>
        <input id="register-name" autoComplete="name" placeholder="Your name" value={form.name} onChange={update('name')} required/>
        <label htmlFor="register-email">Email address</label>
        <input id="register-email" type="email" autoComplete="email" placeholder="you@college.edu" value={form.email} onChange={update('email')} required/>
        <div className="form-row">
          <div>
            <label htmlFor="register-role">I am a</label>
            <select id="register-role" value={form.role} onChange={update('role')}>
              <option value="student">Student</option>
              <option value="instructor">Instructor</option>
            </select>
          </div>
          <div>
            <label htmlFor="register-department">Department</label>
            <input id="register-department" placeholder="e.g. CSE" value={form.department} onChange={update('department')} required/>
          </div>
        </div>
        {form.role === 'student' && <label htmlFor="register-year">Current academic year
          <select id="register-year" value={form.academicYear} onChange={update('academicYear')} required>
            <option value="">Select your year</option>
            <option value="1">1st Year</option><option value="2">2nd Year</option><option value="3">3rd Year</option><option value="4">4th Year</option>
          </select>
          <small className="field-hint">This helps show your year’s courses first. You can still browse other years.</small>
        </label>}
        <label htmlFor="register-password">Password</label>
        <input id="register-password" type="password" autoComplete="new-password" minLength="8" placeholder="At least 8 characters" value={form.password} onChange={update('password')} required/>
        <button className="button button-primary button-wide" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      <p className="auth-footnote">Admin accounts are provisioned securely by your platform administrator.</p>
    </section>
  </main>;
}
