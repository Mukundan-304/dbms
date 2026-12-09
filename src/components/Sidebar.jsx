import { NavLink } from 'react-router-dom';
import { Activity, CarFront, ChevronRight, CircleHelp, Database, LayoutDashboard, LogOut, MapPinned, UsersRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const admin = user?.role === 'ADMIN';

  const links = [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/book', label: 'Book a ride', icon: MapPinned },
    { to: '/rides', label: 'My rides', icon: Activity },
    ...(admin ? [
      { to: '/fleet', label: 'Fleet', icon: CarFront },
      { to: '/drivers', label: 'Drivers', icon: UsersRound },
    ] : []),
    ...(admin ? [{ to: '/database-lab', label: 'Database Architecture', icon: Database, highlight: true }] : []),
  ];

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark"><CarFront size={21} strokeWidth={2.2} /></span>
        <span>rideflow<span className="brand-dot">.</span></span>
      </div>
      <div className="workspace-switcher">
        <span className="workspace-icon">R</span>
        <span><strong>RideFlow</strong><small>City workspace</small></span>
        <ChevronRight className="workspace-chevron" size={16} />
      </div>
      <span className="nav-caption">WORKSPACE</span>
      <nav className="nav-list" aria-label="Main navigation">
        {links.map(({ to, label, icon: Icon, highlight }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''} ${highlight ? 'lab-link' : ''}`}>
            <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
            {highlight && <span className="lab-pill">SQL</span>}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-spacer" />
      <div className="support-card">
        <span className="support-icon"><CircleHelp size={17} /></span>
        <div><strong>Need a hand?</strong><small>Your rides, in good hands.</small></div>
      </div>
      <button className="profile-button" onClick={logout}>
        <div className="avatar profile-avatar">{user?.full_name?.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div>
        <span className="profile-copy"><strong>{user?.full_name}</strong><small>{admin ? 'Admin account' : user?.email}</small></span>
        <LogOut size={17} />
      </button>
    </aside>
  );
}
