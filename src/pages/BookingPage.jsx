import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Check, Clock3, MapPin, Navigation, ShieldCheck, Sparkles } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { api } from '../services/api.js';
import { estimateDistanceKm } from '../../shared/route.js';

const locations = [
  { label: 'Indiranagar', address: '100 Feet Road, Indiranagar, Bengaluru', latitude: 12.9784, longitude: 77.6408 },
  { label: 'MG Road', address: 'Mahatma Gandhi Road, Bengaluru', latitude: 12.9756, longitude: 77.6066 },
  { label: 'Bengaluru Airport', address: 'Kempegowda International Airport, Devanahalli', latitude: 13.1986, longitude: 77.7066 },
  { label: 'Koramangala', address: '80 Feet Road, Koramangala, Bengaluru', latitude: 12.9352, longitude: 77.6245 },
  { label: 'Cubbon Park', address: 'Kasturba Road, Bengaluru', latitude: 12.9763, longitude: 77.5929 },
  { label: 'Whitefield', address: 'ITPL Main Road, Whitefield, Bengaluru', latitude: 12.9698, longitude: 77.75 },
  { label: 'Jayanagar', address: '4th Block, Jayanagar, Bengaluru', latitude: 12.925, longitude: 77.5838 },
  { label: 'Bengaluru City Station', address: 'Seshadri Road, Bengaluru', latitude: 12.9767, longitude: 77.5713 },
  { label: 'Malleshwaram', address: 'Sampige Road, Malleshwaram, Bengaluru', latitude: 13.0035, longitude: 77.5709 },
  { label: 'HSR Layout', address: '27th Main Road, HSR Layout, Bengaluru', latitude: 12.9116, longitude: 77.6389 },
  { label: 'Electronic City', address: 'Hosur Road, Electronic City, Bengaluru', latitude: 12.8452, longitude: 77.6602 },
  { label: 'Lalbagh', address: 'Lalbagh Botanical Garden, Bengaluru', latitude: 12.9507, longitude: 77.5848 },
];

const presets = {
  pickup: [locations[0], locations[4], locations[7]],
  dropoff: [locations[1], locations[2], locations[5], locations[10]],
};

const money = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(amount || 0));

export default function BookingPage() {
  const [types, setTypes] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [vehicleTypeId, setVehicleTypeId] = useState('');
  const [pickup, setPickup] = useState(locations[0]);
  const [dropoff, setDropoff] = useState(locations[1]);
  const distanceKm = useMemo(() => estimateDistanceKm(pickup, dropoff), [pickup, dropoff]);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [estimate, setEstimate] = useState(null);
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/vehicle-types'), api('/vehicles/available')])
      .then(([typeResult, vehicleResult]) => {
        setTypes(typeResult.vehicleTypes);
        setVehicleTypeId(String(typeResult.vehicleTypes[0]?.id || ''));
        setVehicles(vehicleResult.vehicles);
      })
      .catch((requestError) => setError(requestError.message));
  }, []);

  const selectedType = useMemo(() => types.find((type) => String(type.id) === String(vehicleTypeId)), [types, vehicleTypeId]);

  useEffect(() => {
    if (!vehicleTypeId || distanceKm <= 0) {
      setEstimate(null);
      return;
    }
    let active = true;
    setEstimate(null);
    const params = new URLSearchParams({
      vehicleTypeId,
      pickupLatitude: String(pickup.latitude),
      pickupLongitude: String(pickup.longitude),
      dropoffLatitude: String(dropoff.latitude),
      dropoffLongitude: String(dropoff.longitude),
    });
    api(`/estimate?${params}`)
      .then((result) => active && setEstimate(result.estimate))
      .catch((requestError) => active && setError(requestError.message));
    return () => { active = false; };
  }, [vehicleTypeId, pickup, dropoff, distanceKm]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBooking(null);
    if (pickup.label === dropoff.label) {
      setError('Choose two different pickup and destination locations.');
      return;
    }
    setLoading(true);
    try {
      const result = await api('/bookings', {
        method: 'POST',
        body: { vehicleTypeId: Number(vehicleTypeId), pickup, dropoff, paymentMethod },
      });
      setBooking(result.booking);
      const available = await api('/vehicles/available');
      setVehicles(available.vehicles);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  const availableCount = vehicles.filter((vehicle) => vehicle.type === selectedType?.name).length;
  const availableVehicles = vehicles.filter((vehicle) => vehicle.type === selectedType?.name);

  return (
    <>
      <PageHeader eyebrow="A GOOD RIDE STARTS HERE" title="Plan your ride." description="Choose a pickup, pick your ride, and leave the rest to us." />
      {booking && <div className="booking-success">
        <span className="success-check"><Check size={19} /></span>
        <div className="success-copy"><strong>Your ride is confirmed.</strong><span>Booking RF-{String(booking.bookingId).padStart(5, '0')} · {booking.driverName} · {booking.vehicle}</span></div>
        <div className="success-fare">{money(booking.fare)}<small>estimated fare</small></div>
        <StatusBadge status={booking.status} />
      </div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="booking-layout">
        <form className="booking-form content-card" onSubmit={submit}>
          <div className="booking-step"><span>01</span><div><h3>Where are we going?</h3><p>Pick your start and end points.</p></div></div>
          <div className="location-fields">
            <LocationSelect label="PICKUP" value={pickup} options={presets.pickup} onChange={setPickup} icon={<span className="location-dot pickup-dot" />} />
            <div className="location-connector"><span /></div>
            <LocationSelect label="DESTINATION" value={dropoff} options={presets.dropoff} onChange={setDropoff} icon={<MapPin size={16} />} />
          </div>
          <div className="distance-row">
            <label htmlFor="distance">Approx. direct distance</label>
            <div className="distance-input"><input id="distance" type="text" value={distanceKm.toFixed(1)} readOnly /><span>km</span></div>
          </div>
          <p className="distance-note">Calculated from the selected locations; actual road distance may vary.</p>
          <div className="booking-divider" />
          <div className="booking-step"><span>02</span><div><h3>Choose your ride</h3><p>Every option has a driver ready to go.</p></div></div>
          <div className="vehicle-options">
            {types.map((type) => {
              const count = vehicles.filter((vehicle) => vehicle.type === type.name).length;
              return (
                <button type="button" className={`vehicle-option ${String(vehicleTypeId) === String(type.id) ? 'selected' : ''}`} key={type.id} onClick={() => setVehicleTypeId(String(type.id))}>
                  <span className={`vehicle-illustration vehicle-${type.name.toLowerCase()}`}>{type.name === 'XL' ? 'XL' : 'R'}</span>
                  <span className="vehicle-copy"><strong>{type.name}</strong><small>{type.seats} seats · {count} cars available</small></span>
                  <span className="vehicle-price">{money(Number(type.baseFare) + Number(type.perKmRate) * distanceKm)}</span>
                  <span className="radio-indicator">{String(vehicleTypeId) === String(type.id) && <Check size={12} />}</span>
                </button>
              );
            })}
          </div>
          <label className="payment-select-label">PAYMENT METHOD
            <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
              <option value="CASH">Cash · pay your driver</option>
              <option value="CARD">Card · simulated</option>
              <option value="WALLET">Wallet · simulated</option>
            </select>
          </label>
          <button className="button button-dark book-submit" disabled={loading || !types.length || availableCount === 0}>
            {loading ? 'Finding your driver…' : `Confirm ${selectedType?.name || 'ride'}`}<ArrowRight size={17} />
          </button>
          {availableCount === 0 && selectedType && <p className="availability-note">No {selectedType.name} cars are currently available. Try another category.</p>}
          <p className="secure-note"><ShieldCheck size={14} /> Fare estimate is calculated using the current database rate.</p>
        </form>

        <aside className="booking-aside">
          <div className="route-preview content-card">
            <div className="route-preview-top"><span className="route-preview-icon"><Navigation size={17} /></span><span className="eyebrow">YOUR ROUTE</span><Sparkles size={16} className="sparkle" /></div>
            <div className="route-visual">
              <div className="route-station"><span className="station-dot start-dot" /><span><small>PICKUP</small><strong>{pickup.label}</strong></span></div>
              <div className="route-dash" />
              <div className="route-station"><span className="station-dot end-dot" /><span><small>DROP-OFF</small><strong>{dropoff.label}</strong></span></div>
            </div>
            <div className="route-distance"><span><Clock3 size={15} /> About {Math.max(8, Math.round(distanceKm * 3.2))} min</span><strong>{distanceKm.toFixed(1)} km</strong></div>
          </div>
          <div className="fare-card content-card">
            <span className="eyebrow">FARE SUMMARY</span>
            <div className="fare-main"><div><strong>{estimate ? money(estimate.fare) : 'Calculating…'}</strong><small>Estimated total</small></div><span className="fare-check"><Check size={16} /></span></div>
            <div className="fare-line"><span>{selectedType?.name || 'Ride'} base fare</span><span>{money(selectedType?.baseFare)}</span></div>
            <div className="fare-line"><span>{distanceKm.toFixed(1)} km × rate</span><span>{money(Number(selectedType?.perKmRate || 0) * distanceKm)}</span></div>
            <div className="fare-note"><ShieldCheck size={14} /> No surge pricing; estimate uses direct distance.</div>
          </div>
          <div className="available-taxis-card content-card">
            <div className="section-heading"><div><h3>Available {selectedType?.name || 'cars'}</h3><p>Live fleet availability from MySQL.</p></div><span className="availability-count">{availableCount} ready</span></div>
            {availableVehicles.length ? availableVehicles.slice(0, 3).map((vehicle) => <div className="available-taxi-row" key={vehicle.id}>
              <span className="fleet-car-icon"><span>{vehicle.type === 'XL' ? 'XL' : 'R'}</span></span>
              <span><strong>{vehicle.vehicle}</strong><small>{vehicle.registrationNumber} · {vehicle.seats} seats</small></span>
              <span className="available-taxi-driver"><span className="online-dot" />{vehicle.driverName}</span>
            </div>) : <div className="available-taxis-empty">No cars in this category are ready right now.</div>}
          </div>
          <div className="booking-tip"><span><ArrowDown size={16} /></span><p><strong>Good to know</strong>Your driver and car are assigned together in one database transaction.</p></div>
        </aside>
      </div>
    </>
  );
}

function LocationSelect({ label, value, options, onChange, icon }) {
  return (
    <label className="location-control">
      <span className="location-control-icon">{icon}</span>
      <span className="location-control-copy"><small>{label}</small>
        <select value={value.label} onChange={(event) => onChange(locations.find((location) => location.label === event.target.value))}>
          {[...new Map([...options, ...locations].map((location) => [location.label, location])).values()].map((location) => <option key={location.label} value={location.label}>{location.label}</option>)}
        </select>
      </span>
      <span className="location-select-caret">⌄</span>
    </label>
  );
}
