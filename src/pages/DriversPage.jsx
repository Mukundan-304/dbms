import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Plus, UserRound, UsersRound } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { api } from '../services/api.js';

const emptyForm = { name: '', email: '', phone: '', licenseNumber: '' };

export default function DriversPage() {
  const [drivers, setDrivers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [expandedDriver, setExpandedDriver] = useState(null);
  const [driverRides, setDriverRides] = useState([]);
  const [ridesLoading, setRidesLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api('/admin/drivers');
      setDrivers(result.drivers);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function addDriver(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api('/admin/drivers', { method: 'POST', body: form });
      setSuccess('Driver profile created.');
      setForm(emptyForm);
      setAdding(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function setAvailability(driver, status) {
    setError('');
    setSuccess('');
    try {
      await api(`/admin/drivers/${driver.id}/status`, { method: 'PATCH', body: { status } });
      setSuccess(`${driver.name} is now ${status.toLowerCase()}.`);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function toggleRides(driverId) {
    if (expandedDriver === driverId) {
      setExpandedDriver(null);
      return;
    }
    setExpandedDriver(driverId);
    setRidesLoading(true);
    try {
      const result = await api(`/admin/drivers/${driverId}/rides`);
      setDriverRides(result.rides);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRidesLoading(false);
    }
  }

  async function updateRide(bookingId, status) {
    try {
      await api(`/admin/bookings/${bookingId}/status`, { method: 'PATCH', body: { status } });
      if (expandedDriver) {
        const result = await api(`/admin/drivers/${expandedDriver}/rides`);
        setDriverRides(result.rides);
      }
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const online = drivers.filter((driver) => driver.status === 'AVAILABLE').length;
  return (
    <>
      <PageHeader eyebrow="PEOPLE & OPERATIONS" title="Drivers." description="Manage the people behind each safe arrival." action={<button className="button button-dark" onClick={() => setAdding(!adding)}><Plus size={16} /> Add driver</button>} />
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}
      <div className="driver-summary-grid">
        <div className="driver-summary-card"><span className="driver-summary-icon"><UsersRound size={18} /></span><span><small>REGISTERED DRIVERS</small><strong>{drivers.length}</strong></span></div>
        <div className="driver-summary-card"><span className="driver-summary-icon driver-icon-green"><span className="online-dot" /></span><span><small>READY FOR A RIDE</small><strong>{online}</strong></span></div>
        <div className="driver-summary-card"><span className="driver-summary-icon driver-icon-blue"><UserRound size={18} /></span><span><small>ON THE ROAD</small><strong>{drivers.filter((driver) => driver.status === 'ON_TRIP').length}</strong></span></div>
      </div>
      {adding && <form className="content-card fleet-form" onSubmit={addDriver}>
        <div className="section-heading"><div><h3>New driver profile</h3><p>Contact details and a unique driving license are required.</p></div><button type="button" className="icon-button" onClick={() => setAdding(false)} aria-label="Close form">×</button></div>
        <div className="form-grid">
          <label>Full name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Driver name" /></label>
          <label>Email<input type="email" required maxLength={190} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="driver@example.com" /></label>
          <label>Phone<input required maxLength={24} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+91 98765 43210" /></label>
          <label>License number<input required maxLength={50} value={form.licenseNumber} onChange={(event) => setForm({ ...form, licenseNumber: event.target.value })} placeholder="KA-DL-12345" /></label>
        </div>
        <button className="button button-dark"><Plus size={15} /> Create driver</button>
      </form>}
      <div className="driver-grid">
        {drivers.map((driver) => (
          <article className="driver-card content-card" key={driver.id}>
            <div className="driver-card-head"><span className="driver-avatar">{driver.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span className="driver-rating">★ {Number(driver.rating).toFixed(2)}</span></div>
            <h3>{driver.name}</h3><p>{driver.email}</p>
            <div className="driver-car-row"><span className="fleet-car-icon"><UserRound size={16} /></span><span>{driver.vehicle ? `${driver.vehicle} · ${driver.registrationNumber}` : 'No vehicle assigned'}</span></div>
            <div className="driver-card-foot"><StatusBadge status={driver.status} />
              {driver.status !== 'ON_TRIP' && <select aria-label={`Set availability for ${driver.name}`} value={driver.status} onChange={(event) => setAvailability(driver, event.target.value)}>
                <option value="AVAILABLE">Available</option><option value="OFFLINE">Offline</option>
              </select>}
            </div>
            <button className="driver-rides-toggle" onClick={() => toggleRides(driver.id)}>
              {expandedDriver === driver.id ? 'Hide assigned rides' : 'View assigned rides'} <ArrowRight size={13} />
            </button>
            {expandedDriver === driver.id && <div className="driver-rides-list">
              {ridesLoading ? <span>Loading assigned rides…</span> : driverRides.length ? driverRides.map((ride) => <div className="driver-ride-row" key={ride.bookingId}>
                <span><strong>RF-{String(ride.bookingId).padStart(5, '0')} · {ride.customer}</strong><small>{ride.pickup} → {ride.dropoff}</small></span>
                <StatusBadge status={ride.status} />
                {['ASSIGNED', 'IN_PROGRESS'].includes(ride.status) && <button className="text-button" onClick={() => updateRide(ride.bookingId, ride.status === 'ASSIGNED' ? 'IN_PROGRESS' : 'COMPLETED')}>{ride.status === 'ASSIGNED' ? 'Start' : 'Complete'}</button>}
              </div>) : <span>No assigned rides yet.</span>}
            </div>}
          </article>
        ))}
      </div>
    </>
  );
}
