import {Navigate, Route, Routes} from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import {useAuth} from './context/AuthContext';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Register from './pages/Register';

function HomeRoute() {
  const {user} = useAuth();
  return <Navigate to={user ? '/dashboard' : '/login'} replace/>;
}

export default function App() {
  const {loading, error, retrySession} = useAuth();
  if (loading) return <div className="app-loading"><span className="loading-mark">C</span><p>Preparing your workspace...</p></div>;
  if (error) return <main className="app-error"><h1>CourseCraft is offline</h1><p>{error}</p><button onClick={retrySession}>Retry connection</button></main>;

  return <>
    <Navbar/>
    <Routes>
      <Route path="/" element={<HomeRoute/>}/>
      <Route path="/login" element={<Login/>}/>
      <Route path="/register" element={<Register/>}/>
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard/></ProtectedRoute>}/>
      <Route path="*" element={<HomeRoute/>}/>
    </Routes>
  </>;
}
