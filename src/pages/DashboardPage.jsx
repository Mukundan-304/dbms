import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowRight, ArrowUpRight, CarFront, CheckCircle2, Clock3, Database, MapPin, UsersRound, Wallet } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

const money = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(amount || 0));
const shortDate = (value) => value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(value)) : '—';

export default function DashboardPage() {
  const { user } = useAuth();
  const admin = user?.role === 'ADMIN';
  const [data, setData] = useState(null);
  const [rides, setRides] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const request = admin
      ? api('/admin/stats')
      : api('/bookings').then((result) => ({ bookings: result.bookings }));
    request.then((result) => {
      if (active) {
        setData(result);
        setRides(result.recentBookings || result.bookings || []);
      }
    }).catch((requestError) => active && setError(requestError.message));
    return () => { active = false; };
  }, [admin]);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return <div className="loading-panel"><span className="spinner" />Loading your live ride data…</div>;

  if (!admin) {
    const completed = rides.filter((ride) => ride.status === 'COMPLETED');
    const upcoming = rides.filter((ride) => ['ASSIGNED', 'IN_PROGRESS'].includes(ride.status));
    const spent = completed.reduce((sum, ride) => sum + Number(ride.fare || 0), 0);
    return (
      <>
        <section className="welcome-banner customer-welcome">
          <div className="welcome-copy">
            <span className="welcome-kicker"><span className="online-dot" /> YOUR CITY, MADE SIMPLE</span>
            <h2>Where to, {user?.full_name?.split(' ')[0]}?</h2>
            <p>Pick a destination. We’ll take care of the details.</p>
            <Link to="/book" className="button button-dark">Book a ride <ArrowRight size={16} /></Link>
          </div>
          <div className="welcome-art" aria-hidden="true">
            <div className="route-point point-start" /><div className="route-point point-end" />
            <div className="route-line" />
            <span className="welcome-car"><CarFront size={46} strokeWidth={1.4} /></span>
            <span className="map-ring ring-one" /><span className="map-ring ring-two" />
          </div>
        </section>
        <div className="stats-grid customer-stats">
          <StatCard label="Total rides" value={rides.length} note="Across all your journeys" icon={CarFront} tone="blue" />
          <StatCard label="Completed" value={completed.length} note="Safely there and back" icon={CheckCircle2} tone="green" />
          <StatCard label="On the way" value={upcoming.length} note="Active bookings" icon={Clock3} tone="violet" />
          <StatCard label="Ride spend" value={money(spent)} note="Completed trips to date" icon={Wallet} tone="amber" />
        </div>
        <section className="content-card ride-list-card">
          <div className="section-heading">
            <div><h3>Recent rides</h3><p>Your latest trips, all in one place.</p></div>
            <Link to="/rides" className="text-link">View all <ArrowRight size={15} /></Link>
          </div>
          <RideTable rides={rides.slice(0, 5)} />
        </section>
      </>
    );
  }

  const totals = data.totals;
  return (
    <>
      <PageHeader eyebrow="YOUR CITY, AT A GLANCE" title={`Good morning, ${user?.full_name?.split(' ')[0] || 'there'}.`} description="Here’s what’s happening across your RideFlow network today." />
      <div className="stats-grid">
        <StatCard label="Total bookings" value={totals.bookings} note="All-time trip requests" icon={CarFront} tone="blue" />
        <StatCard label="Completed rides" value={totals.completed} note="Successfully completed" icon={CheckCircle2} tone="green" />
        <StatCard label="Total revenue" value={money(totals.revenue)} note="From paid journeys" icon={Wallet} tone="amber" />
        <StatCard label="Active drivers" value={totals.activeDrivers} note={`${totals.drivers} registered drivers`} icon={UsersRound} tone="violet" />
      </div>
      <div className="dashboard-grid">
        <section className="content-card revenue-card">
          <div className="section-heading">
            <div><h3>Revenue overview</h3><p>Paid rides · last 7 days</p></div>
            <span className="trend-chip"><ArrowUpRight size={14} /> MySQL SUM</span>
          </div>
          <div className="chart-total">{money(data.revenue.reduce((sum, day) => sum + Number(day.revenue), 0))}<span> this week</span></div>
          <div className="revenue-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenue} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#38a47d" stopOpacity={0.2} /><stop offset="95%" stopColor="#38a47d" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="#edf0ef" />
                <XAxis dataKey="date" tickFormatter={shortDate} axisLine={false} tickLine={false} tick={{ fill: '#90999a', fontSize: 11 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#90999a', fontSize: 11 }} tickFormatter={(value) => `₹${value}`} />
                <Tooltip formatter={(value) => [money(value), 'Revenue']} labelFormatter={shortDate} />
                <Area type="monotone" dataKey="revenue" stroke="#38a47d" strokeWidth={2.5} fill="url(#revenueFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="content-card status-card">
          <div className="section-heading"><div><h3>Booking status</h3><p>Current ride distribution</p></div><span className="mini-icon"><MapPin size={16} /></span></div>
          <div className="status-total">{totals.bookings}<span> total rides</span></div>
          <div className="status-bars">{data.statuses.map((item) => (
            <div className="status-bar-row" key={item.status}>
              <div><span>{item.status.replace('_', ' ')}</span><strong>{item.count}</strong></div>
              <div className="bar-track"><span className={`bar-fill bar-${item.status.toLowerCase()}`} style={{ width: `${totals.bookings ? Math.max(4, item.count / totals.bookings * 100) : 0}%` }} /></div>
            </div>
          ))}</div>
          <div className="vehicle-summary"><CarFront size={17} /><span>Fleet ready to go</span><strong>{data.availability?.find((row) => row.status === 'AVAILABLE')?.count || 0}<small> / {totals.vehicles}</small></strong></div>
        </section>
      </div>
      <section className="content-card ride-list-card">
        <div className="section-heading"><div><h3>Recent bookings</h3><p>The latest activity across the network.</p></div><Link to="/rides" className="text-link">All bookings <ArrowRight size={15} /></Link></div>
        <RideTable rides={rides} admin />
      </section>
      <div className="dashboard-shortcuts">
        <Link to="/fleet" className="shortcut-card"><CarFront size={18} /><span><strong>Manage fleet</strong><small>{totals.vehicles} vehicles registered</small></span><ArrowUpRight size={16} /></Link>
        <Link to="/drivers" className="shortcut-card"><UsersRound size={18} /><span><strong>Driver directory</strong><small>{totals.drivers} people on the road</small></span><ArrowDownRight size={16} /></Link>
        <Link to="/database-lab" className="shortcut-card"><Database size={18} /><span><strong>Database Architecture</strong><small>Schema, SQL & MongoDB tracking</small></span><ArrowUpRight size={16} /></Link>
      </div>
    </>
  );
}

function RideTable({ rides, admin = false }) {
  if (!rides.length) {
    return <div className="empty-state"><span className="empty-icon"><CarFront size={21} /></span><strong>Your next ride starts here.</strong><p>Book a car and we’ll keep every detail in one place.</p><Link className="text-link" to="/book">Book your first ride <ArrowRight size={15} /></Link></div>;
  }
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>RIDE</th>{admin && <th>CUSTOMER</th>}<th>ROUTE</th><th>DATE</th><th>FARE</th><th>STATUS</th></tr></thead>
        <tbody>{rides.map((ride) => (
          <tr key={ride.bookingId}>
            <td><span className="ride-id">RF-{String(ride.bookingId).padStart(5, '0')}</span><small>{ride.driverName || 'RideFlow driver'}</small></td>
            {admin && <td>{ride.customer}</td>}
            <td><span className="table-route">{ride.pickup || 'Pickup'} <span>→</span> {ride.dropoff || 'Destination'}</span></td>
            <td>{shortDate(ride.requestedAt)}</td>
            <td className="table-money">{money(ride.fare)}</td>
            <td><StatusBadge status={ride.status} /></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
