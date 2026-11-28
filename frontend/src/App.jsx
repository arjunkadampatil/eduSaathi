import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import { ErrorState, PageLoader } from './components/ui';
import { useAuth } from './context/AuthContext';
import Home from './pages/Home';
import NotFound from './pages/NotFound';

const auth = () => import('./pages/Auth');
const Login = lazy(() => auth().then((m) => ({ default: m.Login })));
const Register = lazy(() => auth().then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() => auth().then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => auth().then((m) => ({ default: m.ResetPassword })));
const Directory = lazy(() => import('./pages/Directory'));
const MentorProfile = lazy(() => import('./pages/MentorProfile'));
const Resources = lazy(() => import('./pages/Resources'));
const Updates = lazy(() => import('./pages/Updates'));
const Profile = lazy(() => import('./pages/Profile'));
const Messages = lazy(() => import('./pages/Messages'));
const Admin = lazy(() => import('./pages/admin/Admin'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RequireAuth({ role, children }) {
  const { status, user, error, refreshUser } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <PageLoader />;
  if (status === 'error') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <ErrorState error={error} onRetry={refreshUser} />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="guiders" element={<Directory kind="guiders" />} />
            <Route path="guiders/:id" element={<MentorProfile kind="guiders" />} />
            <Route path="tutors" element={<Directory kind="tutors" />} />
            <Route path="tutors/:id" element={<MentorProfile kind="tutors" />} />
            <Route path="resources" element={<Resources />} />
            <Route path="notifications" element={<Updates />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route path="profile" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="messages" element={<RequireAuth><Messages /></RequireAuth>} />
            <Route path="messages/:peerId" element={<RequireAuth><Messages /></RequireAuth>} />
            <Route path="admin" element={<RequireAuth role="admin"><Admin /></RequireAuth>} />
            {/* Addresses from v1 */}
            <Route path="guider-dashboard" element={<Navigate to="/messages" replace />} />
            <Route path="tutor-dashboard" element={<Navigate to="/messages" replace />} />
            <Route path="admin-dashboard" element={<Navigate to="/admin" replace />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
