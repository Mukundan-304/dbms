import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CarFront, Check, Clock3, CreditCard, MapPin, Star } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { Link } from 'react-router-dom';

const money = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(amount || 0));
const dateTime = (value) => value ? new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

export default function RidesPage() {
  const { user } = useAuth();
  const admin = user?.role === 'ADMIN';
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadRides = useCallback(async () => {
    try {
      const result = await api('/bookings');
      setRides(result.bookings);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadRides(); }, [loadRides]);

  async function cancel(bookingId) {
    try {
      await api(`/bookings/${bookingId}/cancel`, { method: 'POST' });
      await loadRides();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changeStatus(bookingId, status) {
    try {
      await api(`/admin/bookings/${bookingId}/status`, { method: 'PATCH', body: { status } });
      await loadRides();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changePaymentMethod(bookingId, paymentMethod) {
    setError('');
    setSuccess('');
    try {
      const path = admin
        ? `/admin/payments/${bookingId}`
        : `/bookings/${bookingId}/payment-method`;
      const result = await api(path, { method: 'PATCH', body: { paymentMethod } });
      setSuccess(result.message);
      await loadRides();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (loading) return <div className="loading-panel"><span className="spinner" />Loading rides from MySQL…</div>;

  return (
    <>
      <PageHeader eyebrow={admin ? 'NETWORK ACTIVITY' : 'YOUR JOURNEY LOG'} title={admin ? 'Ride activity.' : 'Every ride, accounted for.'} description={admin ? 'Review trip status and payment records across your network.' : 'Your complete ride history, connected to its driver, route and payment.'} />
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}
      {!rides.length ? <div className="content-card"><EmptyRides /></div> : (
        <div className="ride-card-list">
          {rides.map((ride) => (
            <article className="journey-card content-card" key={ride.bookingId}>
              <div className="journey-card-head">
                <div className="journey-id-block"><span className="journey-car"><CarFront size={19} /></span><span><strong>Ride RF-{String(ride.bookingId).padStart(5, '0')}</strong><small>{dateTime(ride.requestedAt)}</small></span></div>
                <div className="journey-status"><StatusBadge status={ride.status} /><strong>{money(ride.fare)}</strong></div>
              </div>
              <div className="journey-route">
                <div className="journey-place"><span className="journey-place-dot pickup-dot" /><div><small>PICKUP</small><strong>{ride.pickup || 'Pickup'}</strong></div></div>
                <div className="journey-route-dots" />
                <div className="journey-place"><span className="journey-place-dot destination-dot" /><div><small>DESTINATION</small><strong>{ride.dropoff || 'Destination'}</strong></div></div>
              </div>
              <div className="journey-details">
                {admin && <span><MapPin size={15} />{ride.customer}</span>}
                <span><CarFront size={15} />{ride.vehicleType || ride.vehicle || 'RideFlow car'}{ride.registrationNumber ? ` · ${ride.registrationNumber}` : ''}</span>
                {ride.driverName && <span><Star size={15} />{ride.driverName}</span>}
                <span><CreditCard size={15} />{ride.paymentMethod || 'CASH'} · {ride.paymentStatus || 'PENDING'}</span>
              </div>
              <div className="journey-card-foot">
                <span><Clock3 size={14} />{Number(ride.distanceKm || 0).toFixed(1)} km · fare from MySQL</span>
                <div className="journey-actions">
                  {admin && ['ASSIGNED', 'IN_PROGRESS'].includes(ride.status) && <>
                    {ride.status === 'ASSIGNED' && <button className="text-button" onClick={() => changeStatus(ride.bookingId, 'IN_PROGRESS')}>Start ride</button>}
                    <button className="text-button text-button-green" onClick={() => changeStatus(ride.bookingId, 'COMPLETED')}><Check size={14} /> Complete</button>
                    <button className="text-button text-button-red" onClick={() => changeStatus(ride.bookingId, 'CANCELLED')}>Cancel</button>
                  </>}
                  {ride.status === 'IN_PROGRESS' && <Link className="text-button text-button-green" to={`/tracking/${ride.bookingId}`}><MapPin size={14} />Track driver</Link>}
                  {!admin && ['ASSIGNED', 'IN_PROGRESS'].includes(ride.status) && <button className="text-button text-button-red" onClick={() => cancel(ride.bookingId)}>Cancel ride</button>}
                  {!admin && ride.status === 'COMPLETED' && !ride.reviewId && <ReviewButton bookingId={ride.bookingId} onDone={loadRides} onError={setError} />}
                  {ride.paymentStatus === 'PENDING' && ['ASSIGNED', 'IN_PROGRESS'].includes(ride.status) && <label className="payment-method-control">PAYMENT
                    <select aria-label={`Payment method for booking ${ride.bookingId}`} value={ride.paymentMethod || 'CASH'} onChange={(event) => changePaymentMethod(ride.bookingId, event.target.value)}>
                      <option value="CASH">Cash</option><option value="CARD">Card</option><option value="WALLET">Wallet</option>
                    </select>
                  </label>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function ReviewButton({ bookingId, onDone, onError }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api(`/bookings/${bookingId}/review`, { method: 'POST', body: { rating, comment } });
      setOpen(false);
      await onDone();
    } catch (error) {
      onError(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (!open) return <button className="text-button" onClick={() => setOpen(true)}><Star size={14} /> Leave a review</button>;
  return (
    <form className="review-form" onSubmit={submit}>
      <select value={rating} onChange={(event) => setRating(Number(event.target.value))} aria-label="Ride rating">
        {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5 stars</option>)}
      </select>
      <input maxLength={500} placeholder="A short note (optional)" value={comment} onChange={(event) => setComment(event.target.value)} />
      <button className="text-button" disabled={saving}>{saving ? 'Saving…' : 'Submit'}</button>
    </form>
  );
}

function EmptyRides() {
  return <div className="empty-state"><span className="empty-icon"><CarFront size={22} /></span><strong>No rides just yet.</strong><p>Your next trip is only a few taps away.</p><Link className="text-link" to="/book">Book a ride <ArrowRight size={15} /></Link></div>;
}
