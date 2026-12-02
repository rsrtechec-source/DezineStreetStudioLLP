import React, { useState, useEffect } from 'react';
import {
  Building2,
  Compass,
  Box,
  Calculator,
  Bot,
  ArrowRight,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Menu,
  X,
  KeyRound,
  Sparkles,
  Lock
} from 'lucide-react';

const GALLERY_PROJECTS = [
  { id: 1, title: 'Palm Meadows Courtyard Villa', category: 'Villa', style: 'Luxury Contemporary', area: '2,950 sq.ft', budget: '₹34.2L', summary: 'Double-height Botticino marble living atrium, fluted Burma teak paneling, and warm cove lighting.' },
  { id: 2, title: 'Prestige Habitat Residence', category: 'Apartment', style: 'Modern Minimalist', area: '1,120 sq.ft', budget: '₹11.3L', summary: 'Parallel Carrara quartz modular kitchen, matte ivory sliding wardrobes, and warm oak study.' },
  { id: 3, title: 'Indiranagar Nordic Studio Loft', category: 'Apartment', style: 'Scandinavian', area: '740 sq.ft', budget: '₹6.8L', summary: 'Open-plan space-saving carpentry, birch laminate storage walls, and acoustic glazing.' },
  { id: 4, title: 'Atelier Executive FinTech Hub', category: 'Commercial', style: 'Contemporary', area: '2,400 sq.ft', budget: '₹26.5L', summary: 'Bronze reception desk, acoustic wood-slat conference pods, and linear architectural lighting.' }
];

const ROUTE_TO_SECTION = {
  '/': 'home',
  '/gallery': 'gallery',
  '/packages': 'packages',
  '/about': 'about',
  '/contact': 'contact',
  '/login': 'customer-auth',
  '/register': 'customer-auth',
  '/forgot-password': 'forgot-password',
  '/admin/login': 'admin-auth'
};

export default function PublicWebsite({ API, onAuthSuccess, initialPath = '/', onNavigatePath }) {
  const getInitialSection = (path) => ROUTE_TO_SECTION[path] || 'home';
  const [section, setSection] = useState(getInitialSection(initialPath));
  const [authMode, setAuthMode] = useState(initialPath === '/register' ? 'register' : 'login');
  const [galleryFilter, setGalleryFilter] = useState('All');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Clean empty fields — never expose demo credentials or pre-filled passwords
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  // Forgot / Reset Password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');

  // Public Enquiry state
  const [enquiry, setEnquiry] = useState({ name: '', email: '', phone: '', city: 'Bengaluru', propertyType: 'Apartment', areaSqft: 1200, budget: 950000, notes: '' });
  const [enquiryResult, setEnquiryResult] = useState('');

  useEffect(() => {
    const mapped = getInitialSection(initialPath);
    setSection(mapped);
    if (initialPath === '/register') setAuthMode('register');
    else if (initialPath === '/login') setAuthMode('login');
  }, [initialPath]);

  const go = (sec, path) => {
    setSection(sec);
    setAuthError('');
    setMobileNavOpen(false);
    if (onNavigatePath && path) onNavigatePath(path);
  };

  const openPortalAuth = (portal, mode = 'login') => {
    setAuthError('');
    setEmail('');
    setPassword('');
    if (portal === 'admin') {
      setAuthMode('login');
      go('admin-auth', '/admin/login');
    } else {
      setAuthMode(mode);
      go('customer-auth', mode === 'register' ? '/register' : '/login');
    }
  };

  const submitAuth = async (e, portalOverride) => {
    if (e) e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const portal = portalOverride || (section === 'admin-auth' ? 'admin' : 'customer');
      const endpoint = authMode === 'register' && section === 'customer-auth' ? '/api/auth/register' : '/api/auth/login';
      const body = endpoint.includes('register')
        ? { name, email, password, phone, city }
        : { email, password, portal, rememberMe };

      const res = await fetch(API + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const json = await res.json();
      if (!res.ok || !json.token) throw new Error(json.message || 'Authentication failed');
      onAuthSuccess(json.token, json.user);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requestReset = async (e) => {
    e.preventDefault();
    setResetMsg('');
    try {
      const res = await fetch(API + '/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail })
      });
      const json = await res.json();
      setResetMsg(json.message);
    } catch (err) {
      setResetMsg('Error: ' + err.message);
    }
  };

  const confirmReset = async (e) => {
    e.preventDefault();
    setResetMsg('');
    try {
      const res = await fetch(API + '/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail, token: resetToken, newPassword })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setResetMsg(json.message);
    } catch (err) {
      setResetMsg('Error: ' + err.message);
    }
  };

  const submitEnquiry = async (e) => {
    e.preventDefault();
    setEnquiryResult('');
    try {
      const res = await fetch(API + '/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enquiry)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Submission failed');
      setEnquiryResult(json.message);
      setEnquiry({ name: '', email: '', phone: '', city: 'Bengaluru', propertyType: 'Apartment', areaSqft: 1200, budget: 950000, notes: '' });
    } catch (err) {
      setEnquiryResult('Error: ' + err.message);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ivory)', color: 'var(--charcoal)' }}>
      {/* Top Marketing Navbar */}
      <nav className="public-nav">
        <div className="public-container" style={{ height: 74, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, cursor: 'pointer', minWidth: 0 }} onClick={() => go('home', '/')}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--charcoal)', color: 'var(--bronze)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px rgba(37,37,34,0.18)' }}>
              <Building2 size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: 16, letterSpacing: '0.08em' }}>AURA INTERIORS</div>
              <div className="hide-sm" style={{ fontSize: 10, color: 'var(--text-subtle)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Design · Visualize · Execute</div>
            </div>
          </div>

          <div className="public-nav-links">
            {[
              ['home', '/', 'Home'],
              ['gallery', '/gallery', 'Portfolio'],
              ['packages', '/packages', 'Packages'],
              ['about', '/about', 'Craft & Process'],
              ['contact', '/contact', 'Consultation']
            ].map(([id, path, label]) => (
              <button
                key={id}
                onClick={() => go(id, path)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: 13.5,
                  fontWeight: section === id ? 700 : 500,
                  color: section === id ? 'var(--bronze-dark)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="public-nav-actions">
            <button className="btn btn-secondary btn-sm" onClick={() => openPortalAuth('customer')}>
              Client Login
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => openPortalAuth('admin')}>
              Studio Console
            </button>
          </div>

          <button className="btn-icon public-mobile-toggle" onClick={() => setMobileNavOpen(!mobileNavOpen)} aria-label="Toggle public menu">
            {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {mobileNavOpen && (
          <div style={{ padding: '12px 16px 18px', borderTop: '1px solid var(--border)', background: 'var(--white)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              ['home', '/', 'Home'],
              ['gallery', '/gallery', 'Portfolio'],
              ['packages', '/packages', 'Packages'],
              ['about', '/about', 'Craft & Process'],
              ['contact', '/contact', 'Consultation']
            ].map(([id, path, label]) => (
              <button
                key={id}
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: 'flex-start', fontWeight: section === id ? 700 : 500 }}
                onClick={() => go(id, path)}
              >
                {label}
              </button>
            ))}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => openPortalAuth('customer')}>Client Login</button>
              <button className="btn btn-primary btn-sm" onClick={() => openPortalAuth('admin')}>Studio Console</button>
            </div>
          </div>
        )}
      </nav>

      {/* SEPARATE CUSTOMER PORTAL AUTHENTICATION (/login & /register) */}
      {section === 'customer-auth' && (
        <div
          style={{
            minHeight: 'calc(100vh - 74px)',
            background: 'linear-gradient(125deg, #F7F5F0 0%, #EFEAE0 55%, #E6DFD1 100%)',
            padding: '44px 16px',
            display: 'grid',
            placeItems: 'center'
          }}
        >
          <div className="public-container" style={{ maxWidth: 980, padding: 0 }}>
            <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', boxShadow: 'var(--shadow-lg)' }}>
              {/* Left Atmospheric Studio Panel */}
              <div style={{ background: 'linear-gradient(155deg, #252522 0%, #37342D 100%)', color: '#F7F5F0', padding: '40px 34px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <span className="badge badge-bronze" style={{ marginBottom: 18 }}>Client Concierge Portal</span>
                  <h2 className="serif-title" style={{ fontSize: 34, lineHeight: 1.15, marginBottom: 14 }}>
                    Curated Living, Designed With Precision.
                  </h2>
                  <p style={{ fontSize: 13.5, color: '#D2CEC4', lineHeight: 1.6 }}>
                    Step into your residence workspace to co-design rooms in 2D & 3D, review audited BOQ schedules, approve turnkey proposals, and track craftsmanship milestones.
                  </p>
                </div>

                <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 20, marginTop: 28, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5, color: '#D2CEC4' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={15} color="#A88A63" /> Real-time 2D Floor Plan & 3D Walkthroughs</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={15} color="#A88A63" /> Transparent Material & Labour BOQ</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={15} color="#A88A63" /> Verified Milestone Escrow & Invoices</div>
                </div>
              </div>

              {/* Right Sign In / Register Form */}
              <div style={{ padding: '40px 34px', background: 'var(--white)' }}>
                <h1 className="serif-title" style={{ fontSize: 28, marginBottom: 6 }}>
                  {authMode === 'register' ? 'Create Client Account' : 'Client Sign In'}
                </h1>
                <p style={{ fontSize: 13.5, color: 'var(--text-subtle)', marginBottom: 22 }}>
                  {authMode === 'register' ? 'Register to begin your interior design project.' : 'Enter your registered credentials to access your residence.'}
                </p>

                {authError && (
                  <div style={{ background: 'var(--danger-bg)', color: 'var(--danger)', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
                    {authError}
                  </div>
                )}

                <form onSubmit={(e) => submitAuth(e, 'customer')}>
                  {authMode === 'register' && (
                    <>
                      <div className="form-group">
                        <label className="form-label">Full Name</label>
                        <input className="form-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aarav Mehta" />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label">Phone</label>
                          <input className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." />
                        </div>
                        <div className="form-group">
                          <label className="form-label">City</label>
                          <input className="form-input" value={city} onChange={(e) => setCity(e.target.value)} />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input className="form-input" type="email" required autoComplete="email" placeholder="you@domain.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Password</label>
                    <input className="form-input" type="password" required minLength={8} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, fontSize: 12.5 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                      <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} /> Remember me
                    </label>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => go('forgot-password', '/forgot-password')}>
                      Forgot password?
                    </button>
                  </div>

                  <button type="submit" className="btn btn-bronze" style={{ width: '100%', height: 42 }} disabled={busy}>
                    {busy ? 'Authenticating...' : authMode === 'register' ? 'Create Account & Continue' : 'Sign In'}
                  </button>
                </form>

                <div style={{ marginTop: 18, textAlign: 'center', paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                  {authMode === 'login' ? (
                    <button className="btn btn-ghost btn-sm" onClick={() => openPortalAuth('customer', 'register')}>
                      New to Aura Interiors? Create a Client Account →
                    </button>
                  ) : (
                    <button className="btn btn-ghost btn-sm" onClick={() => openPortalAuth('customer', 'login')}>
                      Already have an account? Sign in
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FORGOT / RESET PASSWORD (/forgot-password) */}
      {section === 'forgot-password' && (
        <div className="public-container" style={{ paddingTop: 56, paddingBottom: 80, display: 'grid', placeItems: 'center' }}>
          <div className="card" style={{ width: 'min(480px, 100%)', padding: 36 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <KeyRound size={20} color="var(--bronze)" />
              <span className="badge badge-neutral">Account Recovery</span>
            </div>
            <h1 className="serif-title" style={{ fontSize: 28, marginBottom: 6 }}>Reset Your Password</h1>
            <p style={{ fontSize: 13.5, color: 'var(--text-subtle)', marginBottom: 18 }}>
              Enter your registered email to request a verification code and set a new password.
            </p>
            {resetMsg && (
              <div style={{ padding: 12, borderRadius: 8, background: resetMsg.startsWith('Error') ? 'var(--danger-bg)' : 'var(--success-bg)', color: resetMsg.startsWith('Error') ? 'var(--danger)' : 'var(--success)', fontSize: 13, marginBottom: 14 }}>
                {resetMsg}
              </div>
            )}
            <form onSubmit={requestReset} style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
              <input type="email" className="form-input" required value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder="Account email" />
              <button type="submit" className="btn btn-secondary">Request Code</button>
            </form>
            <form onSubmit={confirmReset}>
              <div className="form-group"><label className="form-label">Verification Code</label><input className="form-input" required value={resetToken} onChange={(e) => setResetToken(e.target.value)} placeholder="Enter verification code" /></div>
              <div className="form-group"><label className="form-label">New Password (min 8 chars)</label><input type="password" className="form-input" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Enter new password" /></div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Update Password</button>
            </form>
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => openPortalAuth('customer')}>← Back to Client Login</button>
          </div>
        </div>
      )}

      {/* COMPLETELY SEPARATE ADMIN ENTERPRISE LOGIN (/admin/login) */}
      {section === 'admin-auth' && (
        <div
          style={{
            minHeight: 'calc(100vh - 74px)',
            background: 'radial-gradient(circle at top right, #2F2D27 0%, #191917 65%)',
            padding: '48px 16px',
            display: 'grid',
            placeItems: 'center'
          }}
        >
          <div className="card" style={{ width: 'min(460px, 100%)', padding: 38, background: '#1F1F1C', color: '#F7F5F0', border: '1px solid #3A3832', boxShadow: '0 24px 60px rgba(0,0,0,0.45)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <ShieldCheck size={22} color="#A88A63" />
              <span className="badge badge-bronze">AURA INTERIORS · Studio Console</span>
            </div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: 24, fontWeight: 800, marginBottom: 6 }}>
              Enterprise Staff Sign In
            </h1>
            <p style={{ fontSize: 13, color: '#B8A995', marginBottom: 24 }}>
              Authorized personnel only — Directors, Designers, Estimators, Project Managers, Procurement & Finance.
            </p>

            {authError && (
              <div style={{ background: '#471C1C', color: '#FCA5A5', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
                {authError}
              </div>
            )}

            <form onSubmit={(e) => submitAuth(e, 'admin')}>
              <div className="form-group">
                <label className="form-label" style={{ color: '#E8E5DE' }}>Work Email</label>
                <input
                  className="form-input"
                  style={{ background: '#2A2A26', color: '#FFF', borderColor: '#45433C' }}
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="name@aurainteriors.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ color: '#E8E5DE' }}>Password</label>
                <input
                  className="form-input"
                  style={{ background: '#2A2A26', color: '#FFF', borderColor: '#45433C' }}
                  type="password"
                  required
                  minLength={8}
                  autoComplete="current-password"
                  placeholder="Enter staff password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, fontSize: 12.5, color: '#B8A995' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} /> Trusted workstation (7d)
                </label>
                <button type="button" className="btn btn-ghost btn-sm" style={{ color: '#A88A63' }} onClick={() => go('forgot-password', '/forgot-password')}>
                  Reset password
                </button>
              </div>

              <button type="submit" className="btn btn-bronze" style={{ width: '100%', height: 42 }} disabled={busy}>
                <Lock size={15} /> {busy ? 'Verifying Credentials...' : 'Sign In to Studio Console'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* HOME PAGE */}
      {section === 'home' && (
        <>
          <section className="public-container" style={{ paddingTop: 52, paddingBottom: 64 }}>
            <div className="grid-12" style={{ alignItems: 'center', gap: 28 }}>
              <div className="col-6">
                <span className="badge badge-bronze" style={{ marginBottom: 16 }}>
                  <Sparkles size={12} /> Architecture · 3D Visualization · Turnkey Execution
                </span>
                <h1 className="serif-title" style={{ fontSize: 'clamp(34px, 4.6vw, 54px)', lineHeight: 1.07, marginBottom: 18 }}>
                  Bespoke Architectural Interiors, Engineered end-to-end.
                </h1>
                <p style={{ fontSize: 15.5, color: 'var(--text-muted)', marginBottom: 26, maxWidth: 530 }}>
                  Aura Interiors unites homeowners, interior designers, and turnkey execution teams on one seamless platform — interactive 2D floor planning, live Three.js 3D walkthroughs, and formula-audited BOM & BOQ transparency.
                </p>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" style={{ height: 46, padding: '0 24px' }} onClick={() => go('contact', '/contact')}>
                    Book Private Consultation <ArrowRight size={16} />
                  </button>
                  <button className="btn btn-secondary" style={{ height: 46, padding: '0 24px' }} onClick={() => go('gallery', '/gallery')}>
                    View Portfolio
                  </button>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, marginTop: 36, paddingTop: 24, borderTop: '1px solid var(--border)' }}>
                  <div><div className="num" style={{ fontSize: 22, fontWeight: 800 }}>45 Days</div><div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>Factory Modular Delivery</div></div>
                  <div><div className="num" style={{ fontSize: 22, fontWeight: 800 }}>100%</div><div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>Audited BOQ & BOM</div></div>
                  <div><div className="num" style={{ fontSize: 22, fontWeight: 800 }}>10 Yrs</div><div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>Structural BWP Warranty</div></div>
                </div>
              </div>

              <div className="col-6">
                <div className="card" style={{ padding: 26, background: 'linear-gradient(150deg, #252522 0%, #34322C 100%)', color: '#F7F5F0', borderRadius: 20, boxShadow: 'var(--shadow-lg)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                    <span className="badge badge-bronze">Aura Interiors Platform</span>
                    <span style={{ fontSize: 12, color: 'var(--taupe)' }}>Interactive Spatial Studio</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
                    {[
                      { icon: Compass, title: '2D Spatial Planner', desc: 'Draw rooms, place bespoke cabinetry, snap-to-grid & version history' },
                      { icon: Box, title: 'Live 3D Walkthrough', desc: 'True WebGL 3D geometry generated directly from 2D layouts' },
                      { icon: Calculator, title: 'Precision BOQ & BOM', desc: 'Material & labour separation with wastage & GST auditability' },
                      { icon: Bot, title: 'AI Design Concierge', desc: 'Contextual guidance for layouts, materials, and package budgets' }
                    ].map((f) => {
                      const Icon = f.icon;
                      return (
                        <div key={f.title} style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: 16, border: '1px solid rgba(255,255,255,0.09)' }}>
                          <Icon size={20} color="#A88A63" style={{ marginBottom: 10 }} />
                          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{f.title}</div>
                          <div style={{ fontSize: 12, color: '#D2CEC4', lineHeight: 1.45 }}>{f.desc}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section style={{ background: 'var(--white)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', padding: '64px 0' }}>
            <div className="public-container">
              <div style={{ textAlign: 'center', maxWidth: 640, margin: '0 auto 42px' }}>
                <span className="badge badge-sage" style={{ marginBottom: 10 }}>Our Design Process</span>
                <h2 className="serif-title" style={{ fontSize: 34, marginBottom: 8 }}>From Bare Shell to Handover</h2>
                <p style={{ color: 'var(--text-subtle)', fontSize: 14.5 }}>
                  Four structured phases uniting architectural craft with precision factory fabrication and tracked site execution.
                </p>
              </div>
              <div className="stats-grid">
                {[
                  { step: '01', title: 'Property & Brief', desc: 'Register your residence, upload floor plans, and capture room-by-room requirements.' },
                  { step: '02', title: '2D & 3D Co-Design', desc: 'Arrange furniture in 2D, select curated materials, and inspect live 3D lighting.' },
                  { step: '03', title: 'Audited BOQ', desc: 'Review transparent material & labour quantities across Economy, Standard, Premium or Luxury tiers.' },
                  { step: '04', title: 'Tracked Execution', desc: 'Approve proposals digitally, settle verified milestones, and monitor site progress.' }
                ].map((s) => (
                  <div key={s.step} className="card" style={{ background: 'var(--ivory)' }}>
                    <div style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--bronze)', marginBottom: 10 }}>{s.step}</div>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 16, fontWeight: 700, marginBottom: 6 }}>{s.title}</h3>
                    <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* PROJECT GALLERY */}
      {section === 'gallery' && (
        <section className="public-container" style={{ padding: '48px 32px 72px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
            <div>
              <h1 className="serif-title" style={{ fontSize: 36 }}>Curated Portfolio</h1>
              <p style={{ color: 'var(--text-subtle)' }}>Executed residences and commercial studios crafted by Aura Interiors.</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {['All', 'Apartment', 'Villa', 'Commercial'].map((cat) => (
                <button key={cat} className={`btn btn-sm ${galleryFilter === cat ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setGalleryFilter(cat)}>
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div className="grid-12">
            {GALLERY_PROJECTS.filter((g) => galleryFilter === 'All' || g.category === galleryFilter).map((g) => (
              <div key={g.id} className="col-6 card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ height: 185, background: 'linear-gradient(135deg, #252522, #46433B)', padding: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', color: '#F7F5F0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="badge badge-bronze">{g.category}</span>
                    <span className="num" style={{ fontSize: 13, fontWeight: 700 }}>{g.budget}</span>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--taupe)' }}>{g.style} · {g.area}</div>
                    <h3 className="serif-title" style={{ fontSize: 24 }}>{g.title}</h3>
                  </div>
                </div>
                <div style={{ padding: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                  <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>{g.summary}</p>
                  <button className="btn btn-secondary btn-sm" onClick={() => go('contact', '/contact')}>Inquire</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* PACKAGES & PRICING */}
      {section === 'packages' && (
        <section className="public-container" style={{ padding: '48px 32px 72px' }}>
          <h1 className="serif-title" style={{ fontSize: 36, marginBottom: 8 }}>Turnkey Specification Tiers</h1>
          <p style={{ color: 'var(--text-subtle)', marginBottom: 28 }}>Indicative per-sq.ft tiers powered by our configurable estimation engine.</p>
          <div className="stats-grid">
            {[
              { tier: 'Economy', rate: '₹1,150 / sqft', spec: 'Commercial MR/BWR Ply, Merino 0.8mm Laminate, Essential Hardware' },
              { tier: 'Standard', rate: '₹1,450 / sqft', spec: 'Century BWP 710 Kitchen, HDHMR Wardrobes, Royale Luxury Emulsion', featured: true },
              { tier: 'Premium', rate: '₹1,950 / sqft', spec: 'Fluted Teak Veneers, Rehau Acrylic Shutters, KalingaStone Quartz' },
              { tier: 'Luxury', rate: '₹2,650 / sqft', spec: 'Italian Botticino Marble, PU Lacquer Finishes, Hafele Matrix Boxes' }
            ].map((p) => (
              <div key={p.tier} className="card" style={{ borderColor: p.featured ? 'var(--bronze)' : 'var(--border)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
                <div>
                  <span className={`badge ${p.featured ? 'badge-bronze' : 'badge-neutral'}`}>{p.tier}</span>
                  <div className="num" style={{ fontSize: 24, fontWeight: 800, margin: '14px 0 8px' }}>{p.rate}</div>
                  <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>{p.spec}</p>
                </div>
                <button className={`btn ${p.featured ? 'btn-bronze' : 'btn-secondary'}`} onClick={() => go('contact', '/contact')}>Request Estimate</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ABOUT & FAQ */}
      {section === 'about' && (
        <section className="public-container" style={{ padding: '48px 32px 72px' }}>
          <div className="grid-12">
            <div className="col-6 card">
              <h1 className="serif-title" style={{ fontSize: 32, marginBottom: 12 }}>About Aura Interiors</h1>
              <p style={{ fontSize: 14.5, color: 'var(--text-muted)', marginBottom: 14 }}>
                Every dimension drawn in our 2D planner flows directly into interactive 3D walkthroughs and auditable BOQ/BOM schedules—eliminating hidden costs and site surprises.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {['IS:710 Marine Plywood & Zero-VOC Finishes', 'Dedicated Project Manager & Daily Site Progress Logs', 'Escrow-style Milestone Billing with GST Tax Invoices'].map((pt) => (
                  <div key={pt} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 500 }}>
                    <CheckCircle2 size={16} color="var(--success)" /> {pt}
                  </div>
                ))}
              </div>
            </div>
            <div className="col-6 card">
              <h2 className="serif-title" style={{ fontSize: 26, marginBottom: 12 }}>Frequently Asked Questions</h2>
              {[
                ['How accurate is the automated BOQ?', 'Quantities are computed directly from your room length, width, ceiling height, and placed 2D layout items with explicit wastage rules.'],
                ['Can I review and revise my quotation?', 'Yes. Approved proposals remain immutable; any revision creates a clear versioned quote for your review.'],
                ['How are milestone payments structured?', 'Payments follow verified milestones (10% Booking, 40% Factory Release, 30% Site Installation, 20% Handover) with GST invoices.']
              ].map(([q, a]) => (
                <div key={q} style={{ padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>{q}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-subtle)' }}>{a}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CONTACT / BOOK CONSULTATION */}
      {section === 'contact' && (
        <section className="public-container" style={{ padding: '48px 32px 72px' }}>
          <div className="grid-12">
            <div className="col-6 card">
              <h1 className="serif-title" style={{ fontSize: 32, marginBottom: 8 }}>Book a Private Consultation</h1>
              <p style={{ fontSize: 13.5, color: 'var(--text-subtle)', marginBottom: 20 }}>
                Share your property details and a senior design architect will reach out within 24 hours.
              </p>
              {enquiryResult && (
                <div style={{ padding: '12px 14px', borderRadius: 10, background: enquiryResult.startsWith('Error') ? 'var(--danger-bg)' : 'var(--success-bg)', color: enquiryResult.startsWith('Error') ? 'var(--danger)' : 'var(--success)', marginBottom: 16, fontSize: 13.5, fontWeight: 600 }}>
                  {enquiryResult}
                </div>
              )}
              <form onSubmit={submitEnquiry}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group"><label className="form-label">Your Name</label><input className="form-input" required value={enquiry.name} onChange={(e) => setEnquiry({ ...enquiry, name: e.target.value })} /></div>
                  <div className="form-group"><label className="form-label">Email</label><input type="email" className="form-input" required value={enquiry.email} onChange={(e) => setEnquiry({ ...enquiry, email: e.target.value })} /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group"><label className="form-label">Phone</label><input className="form-input" value={enquiry.phone} onChange={(e) => setEnquiry({ ...enquiry, phone: e.target.value })} /></div>
                  <div className="form-group"><label className="form-label">Property Type</label><select className="form-select" value={enquiry.propertyType} onChange={(e) => setEnquiry({ ...enquiry, propertyType: e.target.value })}><option>Apartment</option><option>Villa</option><option>Independent House</option><option>Commercial</option></select></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group"><label className="form-label">Carpet Area (sq.ft)</label><input type="number" className="form-input" value={enquiry.areaSqft} onChange={(e) => setEnquiry({ ...enquiry, areaSqft: e.target.value })} /></div>
                  <div className="form-group"><label className="form-label">Target Budget (₹)</label><input type="number" className="form-input" value={enquiry.budget} onChange={(e) => setEnquiry({ ...enquiry, budget: e.target.value })} /></div>
                </div>
                <div className="form-group"><label className="form-label">Project Notes</label><textarea className="form-textarea" rows={3} value={enquiry.notes} onChange={(e) => setEnquiry({ ...enquiry, notes: e.target.value })} /></div>
                <button type="submit" className="btn btn-bronze">Request Consultation</button>
              </form>
            </div>
            <div className="col-6 card" style={{ background: 'var(--charcoal)', color: 'var(--ivory)' }}>
              <h2 className="serif-title" style={{ fontSize: 28, marginBottom: 14 }}>Bengaluru Experience Studio</h2>
              <p style={{ color: '#D2CEC4', fontSize: 14, marginBottom: 24 }}>
                Visit our material library to inspect BWP marine ply samples, natural veneers, Carrara quartz slabs, and smart lighting demos.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><MapPin size={17} color="#A88A63" /> Level 4, 100 Feet Road, Indiranagar, Bengaluru</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Phone size={17} color="#A88A63" /> +91 80 4123 8900</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Mail size={17} color="#A88A63" /> concierge@aurainteriors.in</div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
