import {Link, useNavigate} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';

export default function Navbar() {
  const {user, signOut} = useAuth();
  const navigate = useNavigate();

  function logout() {
    signOut();
    navigate('/login');
  }

  return <header className="topbar">
    <Link className="brand" to="/">
      <span className="brand-mark">C</span>
      <span>CourseCraft<small>Learning workspace</small></span>
    </Link>
    <nav className="topbar-actions" aria-label="Main navigation">
      {user ? <>
        <span className="topbar-user"><strong>{user.name}</strong><small>{user.role}</small></span>
        <button className="button button-quiet" onClick={logout}>Sign out</button>
      </> : <>
        <Link className="text-link" to="/login">Sign in</Link>
        <Link className="button button-primary button-small" to="/register">Create account</Link>
      </>}
    </nav>
  </header>;
}
