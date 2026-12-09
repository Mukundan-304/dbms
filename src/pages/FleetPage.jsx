import { useCallback, useEffect, useState } from 'react';
import { CarFront, Plus, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { api } from '../services/api.js';

const initialForm = { vehicleTypeId: '', driverId: '', registrationNumber: '', makeModel: '', seats: '' };

export default function FleetPage() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const result = await api('/admin/vehicles');
      setData(result);
      setForm((current) => ({
        ...current,
        vehicleTypeId: current.vehicleTypeId || String(result.types[0]?.id || ''),
        driverId: current.driverId || String(result.drivers[0]?.id || ''),
        seats: current.seats || String(result.types[0]?.seats || 4),
      }));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function chooseType(value) {
    const type = data?.types.find((item) => String(item.id) === value);
    setForm({ ...form, vehicleTypeId: value, seats: String(type?.seats || 4) });
  }

  async function addVehicle(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api('/admin/vehicles', { method: 'POST', body: { ...form, vehicleTypeId: Number(form.vehicleTypeId), driverId: Number(form.driverId), seats: Number(form.seats) } });
      setSuccess('Vehicle added. Its category and driver are now linked in MySQL.');
      setAdding(false);
      setForm(initialForm);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeVehicle(id) {
    setError('');
    setSuccess('');
    try {
      await api(`/admin/vehicles/${id}`, { method: 'DELETE' });
      setSuccess('Vehicle removed from the fleet.');
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (!data && !error) return <div className="loading-panel"><span className="spinner" />Loading fleet from MySQL…</div>;

  const available = data?.vehicles.filter((vehicle) => vehicle.status === 'AVAILABLE').length || 0;
  return (
    <>
      <PageHeader eyebrow="FLEET MANAGEMENT" title="The fleet." description="Vehicles, drivers and categories — connected by relational keys." action={<button className="button button-dark" onClick={() => setAdding(!adding)}><Plus size={16} /> Add vehicle</button>} />
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}
      <div className="fleet-summary">
        <div className="fleet-summary-icon"><CarFront size={21} /></div>
        <div><strong>{data?.vehicles.length || 0} vehicles in your fleet</strong><span>{available} available now · {data?.vehicles.length - available || 0} on a ride or in maintenance</span></div>
        <div className="fleet-summary-note"><span className="online-dot" /> Live availability</div>
      </div>
      {adding && <form className="content-card fleet-form" onSubmit={addVehicle}>
        <div className="section-heading"><div><h3>Add a vehicle</h3><p>Save a vehicle and its driver association as related records.</p></div><button type="button" className="icon-button" onClick={() => setAdding(false)} aria-label="Close form">×</button></div>
        <div className="form-grid">
          <label>Vehicle category<select required value={form.vehicleTypeId} onChange={(event) => chooseType(event.target.value)}>{data?.types.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
          <label>Assigned driver<select required value={form.driverId} onChange={(event) => setForm({ ...form, driverId: event.target.value })}>{data?.drivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.name}</option>)}</select></label>
          <label>Registration number<input required maxLength={20} value={form.registrationNumber} onChange={(event) => setForm({ ...form, registrationNumber: event.target.value })} placeholder="KA-01-AB-1234" /></label>
          <label>Make & model<input required maxLength={100} value={form.makeModel} onChange={(event) => setForm({ ...form, makeModel: event.target.value })} placeholder="Toyota Camry" /></label>
          <label>Seat capacity<input required type="number" min={data?.types.find((type) => String(type.id) === form.vehicleTypeId)?.seats || 1} max="12" value={form.seats} onChange={(event) => setForm({ ...form, seats: event.target.value })} /></label>
        </div>
        <button className="button button-dark" disabled={!data?.drivers.length}>Save vehicle <Plus size={15} /></button>
        {!data?.drivers.length && <span className="form-hint">Add an available driver before adding a vehicle.</span>}
      </form>}
      <section className="content-card fleet-table-card">
        <div className="section-heading"><div><h3>Registered vehicles</h3><p>Each record references a vehicle type and an assigned driver.</p></div><span className="count-pill">{data?.vehicles.length || 0} vehicles</span></div>
        <div className="table-scroll"><table className="data-table fleet-table">
          <thead><tr><th>VEHICLE</th><th>CATEGORY</th><th>DRIVER</th><th>SEATS</th><th>STATUS</th><th></th></tr></thead>
          <tbody>{data?.vehicles.map((vehicle) => <tr key={vehicle.id}>
            <td><span className="fleet-vehicle"><span className="fleet-car-icon"><CarFront size={17} /></span><span><strong>{vehicle.vehicle}</strong><small>{vehicle.registrationNumber}</small></span></span></td>
            <td>{vehicle.type}</td><td>{vehicle.driverName || 'Unassigned'}</td><td>{vehicle.seats} seats</td><td><StatusBadge status={vehicle.status} /></td>
            <td><button className="icon-button danger-icon" aria-label={`Remove ${vehicle.registrationNumber}`} title="Remove vehicle (only if it has no ride history)" disabled={vehicle.status === 'ON_TRIP'} onClick={() => removeVehicle(vehicle.id)}><Trash2 size={16} /></button></td>
          </tr>)}</tbody>
        </table></div>
      </section>
    </>
  );
}
