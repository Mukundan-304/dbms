import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Sidebar from './Sidebar.jsx';

const titles = {
  '/': 'Overview',
  '/book': 'Book a ride',
  '/rides': 'Ride history',
  '/fleet': 'Fleet',
  '/drivers': 'Drivers',
  '/database-lab': 'Database Architecture',
};

export default function AppShell() {
  const { user } = useAuth();
  const location = useLocation();
  const date = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

  return (
    <div className="app-frame">
      <Sidebar />
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-heading">
            <span className="eyebrow">{date}</span>
            <h1>{location.pathname.startsWith('/tracking/') ? 'Live driver tracking' : titles[location.pathname] || 'RideFlow'}</h1>
          </div>
          <div className="topbar-user">
            <span className="online-dot" />
            <div className="avatar">{user?.full_name?.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div>
            <div className="topbar-user-copy">
              <strong>{user?.full_name}</strong>
              <span>{user?.role === 'ADMIN' ? 'Administrator' : 'Customer'}</span>
            </div>
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  );
}
