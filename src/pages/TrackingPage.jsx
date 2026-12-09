import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowLeft, LocateFixed, Play, Square, Wifi } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, getAuthToken } from '../services/api.js';

const pickupIcon = L.divIcon({ className: 'tracking-pin pickup-pin', html: 'P', iconSize: [28, 28], iconAnchor: [14, 14] });
const destinationIcon = L.divIcon({ className: 'tracking-pin destination-pin', html: 'D', iconSize: [28, 28], iconAnchor: [14, 14] });
const driverIcon = L.divIcon({ className: 'tracking-pin driver-pin', html: '●', iconSize: [32, 32], iconAnchor: [16, 16] });
const simulationSteps = 24;

function mergeLocation(current, location) {
  const locations = current.locations.filter((item) => item.timestamp !== location.timestamp);
  locations.push(location);
  locations.sort((left, right) => new Date(left.timestamp) - new Date(right.timestamp));
  return { ...current, locations };
}

function calculateBearing(start, end) {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const latitude1 = toRadians(start.latitude);
  const latitude2 = toRadians(end.latitude);
  const longitudeDelta = toRadians(end.longitude - start.longitude);
  const y = Math.sin(longitudeDelta) * Math.cos(latitude2);
  const x = Math.cos(latitude1) * Math.sin(latitude2)
    - Math.sin(latitude1) * Math.cos(latitude2) * Math.cos(longitudeDelta);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function FitRoute({ pickup, destination }) {
  const map = useMap();
  const [pickupLatitude, pickupLongitude] = pickup;
  const [destinationLatitude, destinationLongitude] = destination;

  useEffect(() => {
    const bounds = L.latLngBounds(pickup, destination);
    if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
      map.setView(pickup, 14);
    } else {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [map, pickupLatitude, pickupLongitude, destinationLatitude, destinationLongitude]);

  return null;
}

export default function TrackingPage() {
  const { bookingId } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [notice, setNotice] = useState('');
  const simulationStep = useRef(0);
  const sendingLocation = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api(`/tracking/${encodeURIComponent(bookingId)}`)
      .then((result) => active && setTracking(result.tracking))
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [bookingId]);

  useEffect(() => {
    const socket = io({ auth: { token: getAuthToken() } });
    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('tracking:join', { bookingId });
    });
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('connect_error', (socketError) => {
      setSocketConnected(false);
      setError(socketError.message);
    });
    socket.on('tracking:snapshot', (snapshot) => {
      setTracking(snapshot);
      setError('');
    });
    socket.on('tracking:location', (location) => {
      setTracking((current) => current && mergeLocation(current, location));
    });
    socket.on('tracking:status', ({ status }) => {
      setTracking((current) => current && { ...current, status });
      if (status !== 'IN_PROGRESS') {
        setSimulating(false);
      }
    });
    socket.on('tracking:error', (event) => setError(event.error));
    return () => {
      socket.emit('tracking:leave', { bookingId });
      socket.disconnect();
    };
  }, [bookingId]);

  useEffect(() => {
    if (!simulating || !isAdmin || tracking?.status !== 'IN_PROGRESS') {
      return undefined;
    }
    const timer = window.setInterval(async () => {
      if (sendingLocation.current) return;
      sendingLocation.current = true;
      const step = Math.min(simulationStep.current + 1, simulationSteps);
      const progress = step / simulationSteps;
      const { pickup, destination } = tracking;
      const location = {
        latitude: pickup.latitude + (destination.latitude - pickup.latitude) * progress,
        longitude: pickup.longitude + (destination.longitude - pickup.longitude) * progress,
        speed: 35,
        heading: calculateBearing(pickup, destination),
      };
      try {
        const result = await api(`/tracking/${encodeURIComponent(bookingId)}/location`, {
          method: 'POST',
          body: location,
        });
        simulationStep.current = step;
        setTracking((current) => current && mergeLocation(current, result.location));
        if (step === simulationSteps) {
          setSimulating(false);
          setNotice('Demo location feed reached the destination.');
        }
      } catch (requestError) {
        setError(requestError.message);
        setSimulating(false);
      } finally {
        sendingLocation.current = false;
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [bookingId, isAdmin, simulating, tracking?.status, tracking?.pickup, tracking?.destination]);

  const latestLocation = tracking?.locations.at(-1);
  const pickupPosition = useMemo(() => tracking && [tracking.pickup.latitude, tracking.pickup.longitude], [tracking]);
  const destinationPosition = useMemo(() => tracking && [tracking.destination.latitude, tracking.destination.longitude], [tracking]);
  const travelledPath = tracking && [
    pickupPosition,
    ...tracking.locations.map((location) => [location.latitude, location.longitude]),
  ];

  function startSimulation() {
    simulationStep.current = 0;
    setNotice('');
    setError('');
    setSimulating(true);
  }

  return (
    <>
      <PageHeader
        eyebrow="LIVE RIDE TRACKING"
        title={`Ride RF-${String(bookingId).padStart(5, '0')}`}
        description="Ride assignment and status remain in MySQL; location samples are streamed through MongoDB."
        action={<Link className="button button-outline" to="/rides"><ArrowLeft size={15} />Back to rides</Link>}
      />
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {loading
        ? <div className="loading-panel"><span className="spinner" />Loading the assigned ride…</div>
        : tracking && <>
          <div className="tracking-summary content-card">
            <div className="tracking-summary-main">
              <span className="tracking-driver-mark"><LocateFixed size={18} /></span>
              <div><strong>{tracking.driver.name}</strong><small>Driver · ID {tracking.driver.id}</small></div>
            </div>
            <StatusBadge status={tracking.status} />
            <div className={`tracking-connection ${socketConnected ? 'is-connected' : ''}`}><Wifi size={14} />{socketConnected ? 'LIVE UPDATES' : 'CONNECTING'}</div>
            {isAdmin && tracking.status === 'IN_PROGRESS' && <div className="tracking-simulator-actions">
              {!simulating
                ? <button className="button button-dark" onClick={startSimulation}><Play size={14} />Start demo location</button>
                : <button className="button button-outline" onClick={() => setSimulating(false)}><Square size={13} />Stop demo</button>}
            </div>}
          </div>
          {isAdmin && tracking.status === 'ASSIGNED' && <div className="tracking-simulator-note">Start the ride from Ride activity before sending simulated location updates.</div>}
          <section className="tracking-map-card content-card">
            <div className="tracking-map-heading">
              <div><strong>{latestLocation ? 'Driver location' : 'Ride route'}</strong><small>{latestLocation ? `Last update ${new Date(latestLocation.timestamp).toLocaleTimeString()}` : 'Waiting for the driver location feed'}</small></div>
              {latestLocation && <span>{latestLocation.speed} km/h · heading {Math.round(latestLocation.heading)}°</span>}
            </div>
            <MapContainer className="tracking-map" center={pickupPosition} zoom={13} scrollWheelZoom>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FitRoute pickup={pickupPosition} destination={destinationPosition} />
              <Polyline positions={ [pickupPosition, destinationPosition] } pathOptions={{ color: '#b7c8bd', dashArray: '5 7', weight: 3 }} />
              {tracking.locations.length > 0 && <Polyline positions={travelledPath} pathOptions={{ color: '#2f9d77', weight: 4 }} />}
              <Marker position={pickupPosition} icon={pickupIcon}><Popup>Pickup · {tracking.pickup.label}</Popup></Marker>
              <Marker position={destinationPosition} icon={destinationIcon}><Popup>Destination · {tracking.destination.label}</Popup></Marker>
              {latestLocation && <Marker position={[latestLocation.latitude, latestLocation.longitude]} icon={driverIcon}>
                <Popup>{tracking.driver.name} · {latestLocation.speed} km/h</Popup>
              </Marker>}
            </MapContainer>
            <div className="tracking-map-legend"><span><i className="tracking-legend-pickup" />Pickup · {tracking.pickup.label}</span><span><i className="tracking-legend-destination" />Destination · {tracking.destination.label}</span><span><i className="tracking-legend-driver" />Driver</span></div>
          </section>
          <p className="tracking-retention-note">MongoDB location samples expire after {tracking.retentionDays} days. Driver, booking, and ride-status records are never copied to MongoDB.</p>
        </>}
    </>
  );
}
