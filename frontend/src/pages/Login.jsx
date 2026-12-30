import {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import api from '../services/api';
import {useAuth} from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const {signIn} = useAuth();
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const {data} = await api.post('/auth/login', {email, password});
      signIn(data);
      navigate('/dashboard', {replace: true});
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not sign in. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page">
    <section className="auth-story">
      <span className="eyebrow">YOUR CAMPUS, ORGANIZED</span>
      <h1>Make room for<br/><em>better learning.</em></h1>
      <p>One calm place for courses, class materials, and the people learning together.</p>
      <div className="story-note"><span className="story-dot"/> Your course materials, all in one place</div>
    </section>
    <section className="auth-card">
      <span className="eyebrow">WELCOME BACK</span>
      <h2>Sign in to CourseCraft</h2>
      <p className="muted">Use your campus account to continue.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      <form onSubmit={submit}>
        <label htmlFor="login-email">Email address</label>
        <input id="login-email" type="email" autoComplete="email" placeholder="you@college.edu" value={email} onChange={(event) => setEmail(event.target.value)} required/>
        <label htmlFor="login-password">Password</label>
        <input id="login-password" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required/>
        <button className="button button-primary button-wide" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="auth-switch">New to CourseCraft? <Link to="/register">Create an account</Link></p>
      <p className="auth-footnote">Your dashboard is tailored to your account role.</p>
    </section>
  </main>;
}
