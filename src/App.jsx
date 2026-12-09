import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppShell from './components/AppShell.jsx';

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const BookingPage = lazy(() => import('./pages/BookingPage.jsx'));
const RidesPage = lazy(() => import('./pages/RidesPage.jsx'));
const FleetPage = lazy(() => import('./pages/FleetPage.jsx'));
const DriversPage = lazy(() => import('./pages/DriversPage.jsx'));
const DatabaseLabPage = lazy(() => import('./pages/DatabaseLabPage.jsx'));
const TrackingPage = lazy(() => import('./pages/TrackingPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));

function RouteLoading() {
  return <div className="loading-panel"><span className="spinner" />Loading RideFlow…</div>;
}

function PrivateRoute({ children, adminOnly = false }) {
  const { user, checkingSession } = useAuth();
  const location = useLocation();
  if (checkingSession) {
    return <RouteLoading />;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (adminOnly && user.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  const { user, checkingSession } = useAuth();

  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : checkingSession ? <RouteLoading /> : <LoginPage />} />
        <Route path="/register" element={user ? <Navigate to="/" replace /> : checkingSession ? <RouteLoading /> : <LoginPage register />} />
        <Route path="/" element={<PrivateRoute><AppShell /></PrivateRoute>}>
          <Route index element={<DashboardPage />} />
          <Route path="book" element={<BookingPage />} />
          <Route path="rides" element={<RidesPage />} />
          <Route path="tracking/:bookingId" element={<TrackingPage />} />
          <Route path="fleet" element={<PrivateRoute adminOnly><FleetPage /></PrivateRoute>} />
          <Route path="drivers" element={<PrivateRoute adminOnly><DriversPage /></PrivateRoute>} />
          <Route path="database-lab" element={<PrivateRoute adminOnly><DatabaseLabPage /></PrivateRoute>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
