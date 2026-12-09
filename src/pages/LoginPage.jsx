import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, CarFront, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

export default function LoginPage({ register = false }) {
  const [error, setError] = useState('');
  const [values, setValues] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [apiStatus, setApiStatus] = useState('checking');
  const { authenticate, loading, sessionError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let active = true;
    api('/health')
      .then(() => active && setApiStatus('connected'))
      .catch(() => active && setApiStatus('offline'));
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      await authenticate(register ? 'register' : 'login', values);
      navigate(location.state?.from || '/', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-brand"><span className="brand-mark"><CarFront size={21} /></span>rideflow<span className="brand-dot">.</span></div>
        <div className="auth-story-content">
          <span className="auth-kicker"><span className="online-dot" /> THE CITY, IN MOTION</span>
          <h1>Better rides.<br /><span>Clearer journeys.</span></h1>
          <p>Thoughtful city travel, from your first tap to the last turn.</p>
        </div>
        <div className="auth-story-foot"><ShieldCheck size={16} /> Your ride data stays connected and secure.</div>
        <div className="auth-decoration decor-one" /><div className="auth-decoration decor-two" />
      </section>
      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><span className="brand-mark"><CarFront size={20} /></span>rideflow<span className="brand-dot">.</span></div>
          <span className="eyebrow">{register ? 'GET STARTED' : 'WELCOME BACK'}</span>
          <h2>{register ? 'Create your account' : 'Good to see you again.'}</h2>
          <p className="auth-subtitle">{register ? 'A smoother ride is a few details away.' : 'Sign in to pick up where you left off.'}</p>
          <div className={`auth-connection auth-connection-${apiStatus}`} role="status" aria-live="polite">
            {apiStatus === 'connected' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{apiStatus === 'checking'
              ? 'Checking the app and MySQL connection…'
              : apiStatus === 'connected'
                ? 'App and database are connected'
                : 'API or MySQL is unavailable. Check your .env and database setup.'}</span>
          </div>
          <form onSubmit={submit} className="auth-form">
            {register && <label>Full name<input autoComplete="name" required maxLength={120} value={values.fullName} onChange={(event) => setValues({ ...values, fullName: event.target.value })} placeholder="Your name" /></label>}
            <label>Email address<input type="email" autoComplete="email" required maxLength={190} value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} placeholder="you@example.com" /></label>
            {register && <label>Phone number<input type="tel" autoComplete="tel" required maxLength={24} value={values.phone} onChange={(event) => setValues({ ...values, phone: event.target.value })} placeholder="+91 98765 43210" /></label>}
            <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={8} maxLength={100} value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} placeholder="At least 8 characters" /></label>
            {sessionError && <div className="inline-error" role="alert">{sessionError}</div>}
            {error && <div className="inline-error" role="alert">{error}</div>}
            <button className="button button-dark auth-submit" disabled={loading}>{loading ? 'One moment…' : register ? 'Create account' : 'Sign in'}<ArrowRight size={17} /></button>
          </form>
          <p className="auth-switch">{register ? 'Already have an account?' : 'New to RideFlow?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
          <span className="auth-legal">By continuing, you agree to RideFlow’s terms and privacy policy.</span>
        </div>
      </section>
    </main>
  );
}
