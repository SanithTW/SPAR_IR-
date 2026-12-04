import React, { useState } from 'react';
import { Eye, EyeOff, Send, PackageCheck, BellRing, MapPin, LogIn, User, Lock } from 'lucide-react';
import { authApi } from '../services/api';

const FEATURES = [
  { icon: Send, label: 'Issue to Branches' },
  { icon: PackageCheck, label: 'Track Receipt' },
  { icon: BellRing, label: 'Overdue Alerts' },
  { icon: MapPin, label: 'All IR Branches' }
];

// SPAR tree mark (same artwork as the favicon)
function SparTree({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#ffffff" />
      <circle cx="50" cy="50" r="42" fill="#00843d" />
      <circle cx="50" cy="50" r="35" fill="#ffffff" />
      <path d="M50 20 L66 48 L56 48 L70 72 L53 72 L53 82 L47 82 L47 72 L30 72 L44 48 L34 48 Z" fill="#00843d" />
    </svg>
  );
}

export default function Login({ onLoginSuccess, notice = '' }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await authApi.login(username, password);
      onLoginSuccess(res.token, res.user);
    } catch (err) {
      setError(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fieldIconStyle = { position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' };
  const inputStyle = { width: '100%', height: '48px', padding: '0 16px 0 44px', fontSize: '0.9rem' };
  const labelStyle = { display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem' };

  return (
    <div
      className="login-shell"
      style={{ minHeight: '100vh', display: 'flex', position: 'relative', overflow: 'hidden', background: '#140d0e' }}
    >
      {/* Storefront photo + dark wash, like the SaveMor homepage hero */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '-12px',
          backgroundImage: 'url(/storefront-banner.webp)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: 'blur(3px) saturate(1.1)',
          transform: 'scale(1.04)'
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(100deg, rgba(14,10,11,0.94) 0%, rgba(14,10,11,0.82) 42%, rgba(30,10,12,0.55) 70%, rgba(120,12,18,0.45) 100%)'
        }}
      />
      {/* Red corner sweep */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: '-8%',
          bottom: '-18%',
          width: '46%',
          height: '46%',
          background: 'var(--spar-gradient)',
          transform: 'rotate(-12deg)',
          borderRadius: '60px',
          opacity: 0.85
        }}
      />

      {/* Left: brand + headline */}
      <section
        className="login-hero"
        style={{
          position: 'relative',
          zIndex: 1,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '2.25rem clamp(1.5rem, 5vw, 4.5rem)',
          minHeight: '100vh',
          color: '#ffffff'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <img
            src="/spar-savemor-logo.png"
            alt="SPAR SaveMor"
            style={{ height: '40px', width: 'auto', borderRadius: '8px', boxShadow: '0 8px 20px -8px rgba(213,30,39,0.8)' }}
          />
          <span style={{ width: '1px', height: '26px', background: 'rgba(255,255,255,0.25)' }} />
          <span style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.9 }}>
            POSM Tracker
          </span>
        </div>

        <div style={{ maxWidth: '620px', padding: '2.5rem 0' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.45rem 1rem',
              borderRadius: '999px',
              border: '1px solid rgba(255,255,255,0.18)',
              background: 'rgba(255,255,255,0.08)',
              backdropFilter: 'blur(8px)',
              fontSize: '0.82rem',
              fontWeight: 700,
              marginBottom: '1.5rem'
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 0 4px rgba(34,197,94,0.2)' }} />
            SPAR SaveMor Marketing
          </div>

          <h1 className="login-hero-headline">
            Issue, Track &amp; Confirm,
            <br />
            <span style={{ color: '#ef2b35' }}>POSM with Ease</span>
          </h1>
          <svg viewBox="0 0 330 14" preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', width: 'min(100%, 360px)', height: '12px', marginTop: '0.35rem' }}>
            <path d="M3 10 C 90 2, 220 2, 327 8" stroke="#ef2b35" strokeWidth="5" fill="none" strokeLinecap="round" />
          </svg>

          <p style={{ marginTop: '1.5rem', fontSize: '1.02rem', lineHeight: 1.7, color: 'rgba(255,255,255,0.82)', maxWidth: '540px' }}>
            One place for SPAR SaveMor marketing and IR branches to send tabloids, posters and hoardings,
            confirm deliveries, report problems and share leaflets.
          </p>
        </div>

        <div className="login-hero-features" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'stretch' }}>
          <div
            style={{
              display: 'flex',
              borderRadius: '20px',
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'rgba(120, 62, 30, 0.32)',
              backdropFilter: 'blur(14px)',
              overflow: 'hidden'
            }}
          >
            {FEATURES.map(({ icon: Icon, label }, i) => (
              <div
                key={label}
                style={{
                  padding: '0.95rem 1.15rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.45rem',
                  minWidth: '104px',
                  borderLeft: i ? '1px solid rgba(255,255,255,0.12)' : 'none',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  textAlign: 'center'
                }}
              >
                <Icon size={20} strokeWidth={1.8} />
                {label}
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.85rem',
              padding: '0.8rem 1.25rem 0.8rem 0.85rem',
              borderRadius: '20px',
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'rgba(120, 62, 30, 0.32)',
              backdropFilter: 'blur(14px)'
            }}
          >
            <SparTree size={46} />
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 800 }}>Powered by SPAR</div>
              <div style={{ fontSize: '0.78rem', opacity: 0.8 }}>The global SPAR retail network</div>
            </div>
          </div>
        </div>
      </section>

      {/* Right: sign-in panel */}
      <section
        className="login-panel-wrap"
        style={{
          position: 'relative',
          zIndex: 1,
          width: '500px',
          maxWidth: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem 2.5rem 2rem 0'
        }}
      >
        <div
          className="animate-fade-in"
          style={{
            width: '100%',
            maxWidth: '420px',
            background: 'rgba(255,255,255,0.94)',
            backdropFilter: 'blur(20px)',
            borderRadius: '28px',
            border: '1px solid rgba(255,255,255,0.7)',
            boxShadow: '0 40px 80px -30px rgba(0,0,0,0.6)',
            padding: '2.5rem 2.25rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.9rem' }}>
            <span style={{ width: '28px', height: '2px', background: '#d51e27' }} />
            <span style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.16em', color: '#d51e27' }}>STAFF LOGIN</span>
          </div>
          <h2 style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.035em', lineHeight: 1.1 }}>
            Welcome back
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#64748b', marginTop: '0.4rem', marginBottom: '1.75rem' }}>
            Sign in to your POSM Tracker account
          </p>

          {notice && !error && (
            <div
              role="status"
              style={{
                marginBottom: '1.25rem',
                padding: '0.7rem 0.95rem',
                background: '#fffbeb',
                border: '1px solid #fde68a',
                borderRadius: '14px',
                color: '#92400e',
                fontSize: '0.82rem',
                lineHeight: 1.4
              }}
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              style={{
                marginBottom: '1.25rem',
                padding: '0.7rem 0.95rem',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '14px',
                color: '#b91c1c',
                fontSize: '0.82rem',
                lineHeight: 1.4
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <div>
              <label htmlFor="login-username" style={labelStyle}>Username</label>
              <div style={{ position: 'relative' }}>
                <User size={17} style={fieldIconStyle} />
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" style={labelStyle}>Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={17} style={fieldIconStyle} />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  style={{ ...inputStyle, paddingRight: '46px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    color: '#64748b',
                    padding: '4px',
                    display: 'flex'
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-spar"
              style={{ width: '100%', height: '50px', fontSize: '0.95rem', marginTop: '0.4rem' }}
            >
              <LogIn size={18} />
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            <div style={{ textAlign: 'center' }}>
              <a
                href="#forgot"
                onClick={(e) => {
                  e.preventDefault();
                  alert('Please contact SPAR Marketing System Admin (sanith@spar.lk) to reset your branch password.');
                }}
                style={{ fontSize: '0.82rem', color: '#475569', textDecoration: 'none', fontWeight: 600 }}
              >
                Forgot password?
              </a>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
