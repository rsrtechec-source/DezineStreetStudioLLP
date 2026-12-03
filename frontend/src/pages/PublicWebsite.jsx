import React, { useState, useEffect } from 'react';
import {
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
  Award,
  Layers,
  Quote
} from 'lucide-react';
import DezineLogo from '../components/DezineLogo';
import { AuthLandingPage, CustomerLoginPage, AdminLoginPage } from '../components/AuthPages';

const GALLERY_PROJECTS = [
  {
    id: 1,
    title: 'Palm Meadows Courtyard Villa',
    category: 'Residential',
    tag: 'Villa Interiors',
    style: 'Luxury Contemporary',
    area: '2,950 sq.ft',
    budget: '₹34.2L',
    image: '/images/villa-interior.jpg',
    summary: 'Double-height Botticino marble living atrium, fluted Burma teak paneling, and sculptural timber staircase.'
  },
  {
    id: 2,
    title: 'Prestige Habitat Sage Kitchen',
    category: 'Modular Kitchens',
    tag: 'Modular Kitchen',
    style: 'Modern Minimalist',
    area: '1,120 sq.ft',
    budget: '₹11.3L',
    image: '/images/modular-kitchen.jpg',
    summary: 'Matte sage and warm oak island kitchen with Carrara quartz waterfall countertop and Hafele hardware.'
  },
  {
    id: 3,
    title: 'Indiranagar Master Suite & Closet',
    category: 'Bedrooms',
    tag: 'Bedroom & Wardrobe',
    style: 'Warm Luxury',
    area: '1,480 sq.ft',
    budget: '₹15.8L',
    image: '/images/luxury-bedroom.jpg',
    summary: 'Fluted walnut headboard wall, recessed warm cove ceiling lighting, and smoked-glass walk-in wardrobe.'
  },
  {
    id: 4,
    title: 'Atelier Executive FinTech Studio',
    category: 'Commercial',
    tag: 'Commercial Interiors',
    style: 'Contemporary Studio',
    area: '2,400 sq.ft',
    budget: '₹26.5L',
    image: '/images/commercial-studio.jpg',
    summary: 'Charcoal acoustic wood-slat paneling, monolithic travertine reception desk, and linear architectural lighting.'
  }
];

const ROUTE_TO_SECTION = {
  '/': 'home',
  '/gallery': 'gallery',
  '/packages': 'packages',
  '/about': 'about',
  '/contact': 'contact',
  '/auth': 'auth-landing',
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

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');

  const [enquiry, setEnquiry] = useState({ name: '', email: '', phone: '', city: 'Bengaluru', propertyType: 'Apartment', areaSqft: 1400, budget: 1250000, notes: '' });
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
        body: JSON.stringify({ email: resetEmail, resetToken, newPassword })
      });
      const json = await res.json();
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
      if (!res.ok) throw new Error(json.message);
      setEnquiryResult(json.message);
      setEnquiry({ name: '', email: '', phone: '', city: 'Bengaluru', propertyType: 'Apartment', areaSqft: 1400, budget: 1250000, notes: '' });
    } catch (err) {
      setEnquiryResult('Error: ' + err.message);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ivory)', color: 'var(--charcoal)' }}>
      {/* Sticky Official DEZINE STREET Navigation */}
      <header className="public-nav">
        <div className="public-container" style={{ minHeight: 74, paddingTop: 10, paddingBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ cursor: 'pointer', minWidth: 0 }} onClick={() => go('home', '/')}>
            <DezineLogo size={40} showTagline />
          </div>

          <nav className="public-nav-links">
            {[
              { id: 'home', label: 'Home', path: '/' },
              { id: 'gallery', label: 'Portfolio', path: '/gallery' },
              { id: 'packages', label: 'Packages', path: '/packages' },
              { id: 'about', label: 'Craft & Process', path: '/about' },
              { id: 'contact', label: 'Consultation', path: '/contact' }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => go(item.id, item.path)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13.5,
                  fontWeight: section === item.id ? 700 : 500,
                  color: section === item.id ? '#F36B32' : 'var(--text-muted)',
                  padding: '6px 0',
                  borderBottom: section === item.id ? '2px solid #F36B32' : '2px solid transparent'
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="public-nav-actions">
            <button className="btn btn-secondary btn-sm" onClick={() => go('auth-landing', '/auth')}>
              Portal Gateway
            </button>
            <button className="btn btn-gradient btn-sm" onClick={() => openPortalAuth('customer', 'login')}>
              Customer Login
            </button>
            <button className="btn btn-primary btn-sm" style={{ background: '#111111' }} onClick={() => openPortalAuth('admin')}>
              Studio Console
            </button>
          </div>

          <button className="btn-icon public-mobile-toggle" onClick={() => setMobileNavOpen(!mobileNavOpen)} aria-label="Toggle Menu">
            {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {mobileNavOpen && (
          <div style={{ padding: '12px 16px 18px', borderTop: '1px solid var(--border)', background: 'var(--white)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { id: 'home', label: 'Home', path: '/' },
              { id: 'gallery', label: 'Portfolio', path: '/gallery' },
              { id: 'packages', label: 'Packages', path: '/packages' },
              { id: 'about', label: 'Craft & Process', path: '/about' },
              { id: 'contact', label: 'Consultation', path: '/contact' }
            ].map((item) => (
              <button key={item.id} className="btn btn-secondary btn-sm" style={{ justifyContent: 'flex-start' }} onClick={() => go(item.id, item.path)}>
                {item.label}
              </button>
            ))}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
              <button className="btn btn-gradient btn-sm" onClick={() => openPortalAuth('customer', 'login')}>Customer Login</button>
              <button className="btn btn-primary btn-sm" style={{ background: '#111111' }} onClick={() => openPortalAuth('admin')}>Admin Login</button>
            </div>
          </div>
        )}
      </header>

      {/* ROUTE VIEWS */}
      {section === 'auth-landing' && (
        <AuthLandingPage
          onOpenPortal={(p) => openPortalAuth(p, 'login')}
          onBackHome={() => go('home', '/')}
          onForgot={() => go('forgot-password', '/forgot-password')}
        />
      )}

      {section === 'customer-auth' && (
        <CustomerLoginPage
          authMode={authMode}
          setAuthMode={setAuthMode}
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          rememberMe={rememberMe}
          setRememberMe={setRememberMe}
          name={name}
          setName={setName}
          phone={phone}
          setPhone={setPhone}
          city={city}
          setCity={setCity}
          authError={authError}
          busy={busy}
          onSubmit={submitAuth}
          onForgot={() => go('forgot-password', '/forgot-password')}
          onBackHome={() => go('home', '/')}
          onOpenContact={() => go('contact', '/contact')}
        />
      )}

      {section === 'admin-auth' && (
        <AdminLoginPage
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          rememberMe={rememberMe}
          setRememberMe={setRememberMe}
          authError={authError}
          busy={busy}
          onSubmit={submitAuth}
          onForgot={() => go('forgot-password', '/forgot-password')}
          onBackHome={() => go('home', '/')}
        />
      )}

      {section === 'forgot-password' && (
        <section className="public-container ds-fade-in" style={{ padding: '64px 20px', maxWidth: 500 }}>
          <div className="card" style={{ padding: 32 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <KeyRound size={20} color="#F36B32" />
              <h2 className="serif-title" style={{ fontSize: 28 }}>Reset Password</h2>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--text-subtle)', marginBottom: 18 }}>
              Request a password reset token for your DEZINE STREET customer or studio account.
            </p>
            {resetMsg && <div style={{ padding: 12, background: 'var(--ivory)', borderRadius: 8, fontSize: 13, marginBottom: 14 }}>{resetMsg}</div>}
            <form onSubmit={requestReset} style={{ marginBottom: 20 }}>
              <div className="form-group"><label className="form-label">Registered Email</label><input type="email" className="form-input" required value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} /></div>
              <button type="submit" className="btn btn-secondary" style={{ width: '100%' }}>Request Reset Token</button>
            </form>
            <form onSubmit={confirmReset} style={{ paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <div className="form-group"><label className="form-label">Reset Token</label><input className="form-input" required value={resetToken} onChange={(e) => setResetToken(e.target.value)} /></div>
              <div className="form-group"><label className="form-label">New Password (min 8 chars)</label><input type="password" className="form-input" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
              <button type="submit" className="btn btn-gradient" style={{ width: '100%' }}>Update Password</button>
            </form>
            <div style={{ marginTop: 16, textAlign: 'center' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => go('auth-landing', '/auth')}>Back to Portal Login</button>
            </div>
          </div>
        </section>
      )}

      {/* HOME LANDING PAGE */}
      {section === 'home' && (
        <div className="ds-fade-in">
          {/* Full-Bleed Architectural Hero */}
          <section style={{ position: 'relative', minHeight: 580, display: 'flex', alignItems: 'center', overflow: 'hidden', background: '#111111' }}>
            <img
              src="/images/hero-living.jpg"
              alt="DEZINE STREET Luxury Contemporary Living Room"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(17,17,17,0.92) 0%, rgba(17,17,17,0.72) 52%, rgba(17,17,17,0.28) 100%)' }} />

            <div className="public-container" style={{ position: 'relative', zIndex: 2, padding: '72px 32px', width: '100%' }}>
              <div style={{ maxWidth: 660, color: '#FFFFFF' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 99, background: 'rgba(243, 107, 50, 0.2)', border: '1px solid rgba(255, 157, 37, 0.45)', color: '#FFD23F', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 18 }}>
                  <Sparkles size={13} /> Design. Visualize. Estimate. Execute.
                </div>

                <h1 className="serif-title" style={{ fontSize: 'clamp(36px, 5vw, 60px)', lineHeight: 1.07, marginBottom: 18 }}>
                  Spaces That Inspire. <br />
                  <span className="ds-gradient-text">Designs That Deliver.</span>
                </h1>

                <p style={{ fontSize: 16.5, color: '#E2DFD7', lineHeight: 1.65, marginBottom: 28 }}>
                  From architectural concepts and immersive 3D visualization to detailed estimation and turnkey execution, DEZINE STREET brings your entire interior journey together.
                </p>

                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 34 }}>
                  <button className="btn btn-gradient" style={{ padding: '13px 24px', fontSize: 14.5 }} onClick={() => go('gallery', '/gallery')}>
                    Explore Our Projects <ArrowRight size={16} />
                  </button>
                  <button
                    className="btn"
                    style={{ padding: '13px 24px', fontSize: 14.5, background: 'rgba(255,255,255,0.1)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.28)', backdropFilter: 'blur(6px)' }}
                    onClick={() => go('contact', '/contact')}
                  >
                    Book a Consultation
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 36, flexWrap: 'wrap', paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.16)' }}>
                  <div><div className="num ds-gradient-text" style={{ fontSize: 24, fontWeight: 800 }}>45 Days</div><div style={{ fontSize: 12, color: '#C8C4BC' }}>Factory Modular Delivery</div></div>
                  <div><div className="num ds-gradient-text" style={{ fontSize: 24, fontWeight: 800 }}>100%</div><div style={{ fontSize: 12, color: '#C8C4BC' }}>Audited BOQ & BOM</div></div>
                  <div><div className="num ds-gradient-text" style={{ fontSize: 24, fontWeight: 800 }}>10 Yrs</div><div style={{ fontSize: 12, color: '#C8C4BC' }}>Structural BWP Warranty</div></div>
                </div>
              </div>
            </div>
          </section>

          {/* Featured Architectural Spaces */}
          <section className="public-container" style={{ padding: '68px 32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 28 }}>
              <div>
                <div className="ds-accent-bar" style={{ marginBottom: 10 }} />
                <h2 className="serif-title" style={{ fontSize: 34 }}>Signature Architectural Spaces</h2>
                <p style={{ fontSize: 14.5, color: 'var(--text-subtle)' }}>Residential Villas · Modular Kitchens · Luxury Bedrooms · Commercial Studios</p>
              </div>
              <button className="btn btn-secondary" onClick={() => go('gallery', '/gallery')}>View Full Portfolio →</button>
            </div>

            <div className="grid-12">
              {GALLERY_PROJECTS.map((item) => (
                <div key={item.id} className="col-6 card ds-card-hover ds-img-zoom" style={{ padding: 0, overflow: 'hidden' }}>
                  <div style={{ position: 'relative', height: 240, overflow: 'hidden', background: '#242321' }}>
                    <img src={item.image} alt={item.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(17,17,17,0.82) 100%)' }} />
                    <div style={{ position: 'absolute', bottom: 14, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFFFFF' }}>
                      <span className="badge" style={{ background: 'rgba(243, 107, 50, 0.9)', color: '#111111', fontWeight: 700 }}>{item.tag}</span>
                      <span className="num" style={{ fontWeight: 700, fontSize: 13 }}>{item.area} · {item.budget}</span>
                    </div>
                  </div>
                  <div style={{ padding: 20 }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 18, fontWeight: 700, marginBottom: 6 }}>{item.title}</h3>
                    <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>{item.summary}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2D Planning & 3D Visualization + Why Choose DEZINE STREET */}
          <section style={{ background: '#111111', color: '#FFFFFF', padding: '68px 0' }}>
            <div className="public-container">
              <div className="grid-12" style={{ alignItems: 'center' }}>
                <div className="col-6">
                  <div className="ds-accent-bar" style={{ marginBottom: 12 }} />
                  <h2 className="serif-title" style={{ fontSize: 36, marginBottom: 12 }}>
                    2D Spatial Precision Meets <span className="ds-gradient-text">Live 3D Walkthroughs</span>
                  </h2>
                  <p style={{ fontSize: 14.5, color: '#C8C4BC', lineHeight: 1.65, marginBottom: 22 }}>
                    Every room layout drawn in our 2D Architectural Studio renders immediately in interactive WebGL 3D and computes itemized BOQ & BOM quantities automatically.
                  </p>
                  <div className="grid-12">
                    {[
                      { icon: Compass, title: '2D Floor Planner', text: 'Feet-accurate furniture zoning & snap-to-grid layouts.' },
                      { icon: Box, title: '3D Visualization', text: 'Walk through lighting, veneers & marble finishes live.' },
                      { icon: Calculator, title: 'BOQ / BOM Engine', text: 'Transparent material, labour & CGST/SGST schedules.' },
                      { icon: Bot, title: 'AI Design Concierge', text: 'Instant material guidance & room layout suggestions.' }
                    ].map((f) => {
                      const Icon = f.icon;
                      return (
                        <div key={f.title} className="col-6" style={{ padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
                          <Icon size={18} color="#FF9D25" style={{ marginBottom: 8 }} />
                          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 3 }}>{f.title}</div>
                          <div style={{ fontSize: 12, color: '#A8A59E' }}>{f.text}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="col-6">
                  <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(255, 157, 37, 0.3)', boxShadow: 'var(--shadow-lg)' }}>
                    <img src="/images/commercial-studio.jpg" alt="DEZINE STREET Architecture Studio" loading="lazy" style={{ width: '100%', height: 380, objectFit: 'cover', display: 'block' }} />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Testimonials & Dual Portal CTA */}
          <section className="public-container" style={{ padding: '68px 32px' }}>
            <div style={{ textAlign: 'center', marginBottom: 32 }}>
              <h2 className="serif-title" style={{ fontSize: 32 }}>Trusted by Discerning Homeowners & Founders</h2>
            </div>
            <div className="grid-12" style={{ marginBottom: 40 }}>
              {[
                { quote: 'Seeing our Palm Meadows living room in 3D alongside a line-by-line BOQ gave us complete peace of mind before signing.', author: 'Priya Sharma', meta: 'Courtyard Villa, Whitefield' },
                { quote: 'Daily site progress reports, quality check scores, and work order milestones meant zero surprises during execution.', author: 'Rahul Mehta', meta: 'Nordic Loft, Indiranagar' },
                { quote: 'DEZINE STREET delivered our 2,400 sq.ft fintech studio on schedule with acoustic wood-slat craftsmanship.', author: 'Arjun Kapoor', meta: 'Executive Office, Mumbai' }
              ].map((t) => (
                <div key={t.author} className="col-4 card" style={{ padding: 24 }}>
                  <Quote size={20} color="#F36B32" style={{ marginBottom: 10 }} />
                  <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginBottom: 14, lineHeight: 1.6 }}>"{t.quote}"</p>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{t.author}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>{t.meta}</div>
                </div>
              ))}
            </div>

            <div className="card" style={{ background: '#111111', color: '#FFFFFF', padding: 36, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 20 }}>
              <div>
                <h3 className="serif-title" style={{ fontSize: 28, marginBottom: 6 }}>Ready to Access Your DEZINE STREET Workspace?</h3>
                <p style={{ fontSize: 14, color: '#C8C4BC' }}>Sign in as a Client Homeowner or Launch the Studio Command Center.</p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-gradient" onClick={() => openPortalAuth('customer', 'login')}>Customer Login</button>
                <button className="btn" style={{ background: '#242321', color: '#FFD23F', border: '1px solid rgba(255,157,37,0.45)' }} onClick={() => openPortalAuth('admin')}>Admin / Studio Console</button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* PORTFOLIO PAGE */}
      {section === 'gallery' && (
        <section className="public-container ds-fade-in" style={{ padding: '48px 32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
            <div>
              <div className="ds-accent-bar" style={{ marginBottom: 10 }} />
              <h2 className="serif-title" style={{ fontSize: 36 }}>Curated Portfolio</h2>
              <p style={{ color: 'var(--text-subtle)' }}>Residential Villas, Modular Kitchens, Bedrooms & Commercial Interiors by DEZINE STREET</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['All', 'Residential', 'Modular Kitchens', 'Bedrooms', 'Commercial'].map((cat) => (
                <button key={cat} className={`btn btn-sm ${galleryFilter === cat ? 'btn-gradient' : 'btn-secondary'}`} onClick={() => setGalleryFilter(cat)}>
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-12">
            {GALLERY_PROJECTS.filter((g) => galleryFilter === 'All' || g.category === galleryFilter).map((item) => (
              <div key={item.id} className="col-6 card ds-card-hover ds-img-zoom" style={{ padding: 0, overflow: 'hidden' }}>
                <img src={item.image} alt={item.title} loading="lazy" style={{ width: '100%', height: 260, objectFit: 'cover', display: 'block' }} />
                <div style={{ padding: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span className="badge badge-bronze">{item.tag} · {item.style}</span>
                    <span className="num" style={{ fontWeight: 700 }}>{item.area} · {item.budget}</span>
                  </div>
                  <h3 className="serif-title" style={{ fontSize: 24, marginBottom: 6 }}>{item.title}</h3>
                  <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginBottom: 14 }}>{item.summary}</p>
                  <button className="btn btn-secondary btn-sm" onClick={() => go('contact', '/contact')}>Request Similar Estimate →</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* PACKAGES PAGE */}
      {section === 'packages' && (
        <section className="public-container ds-fade-in" style={{ padding: '48px 32px' }}>
          <div style={{ textAlign: 'center', maxWidth: 640, margin: '0 auto 36px' }}>
            <h2 className="serif-title" style={{ fontSize: 38, marginBottom: 8 }}>Transparent Turnkey Packages</h2>
            <p style={{ color: 'var(--text-subtle)' }}>Every tier includes 2D floor planning, interactive 3D walkthrough, and formula-audited BOQ/BOM.</p>
          </div>
          <div className="grid-12">
            {[
              { tier: 'Economy', rate: '₹1,150 / sq.ft', spec: 'Commercial Ply + Matte Laminate', items: ['2D & 3D Conceptual Views', 'Essential Modular Kitchen', 'Hinges & Channel Hardware', '5-Year Structural Warranty'] },
              { tier: 'Standard', rate: '₹1,450 / sq.ft', spec: 'BWP 710 Ply + Merino Laminate', items: ['Full 2D/3D Walkthroughs', 'Quartz Kitchen Countertop', 'Gypsum False Ceiling + COBs', '10-Year BWP Warranty'], featured: true },
              { tier: 'Premium', rate: '₹1,950 / sq.ft', spec: 'BWP + Veneer + Hafele Soft-Close', items: ['Custom Fluted Wood Panelling', 'Rehau Acrylic Kitchen Shutters', 'Profile LED & Smart Switches', 'Dedicated Site Supervisor'] },
              { tier: 'Luxury', rate: '₹2,650 / sq.ft', spec: 'Italian Marble + PU + Automation', items: ['Botticino Marble & Oak Floors', 'Duco / Italian PU Lacquer', 'Smart Home Automation', 'Priority 45-Day Factory Delivery'] }
            ].map((pkg) => (
              <div key={pkg.tier} className="col-3 card ds-card-hover" style={{ borderColor: pkg.featured ? '#F36B32' : 'var(--border)', background: pkg.featured ? '#111111' : 'var(--white)', color: pkg.featured ? '#FFFFFF' : 'var(--charcoal)' }}>
                <span className="badge badge-bronze" style={{ marginBottom: 10 }}>{pkg.tier}</span>
                <div className="num" style={{ fontSize: 26, fontWeight: 800, marginBottom: 4 }}>{pkg.rate}</div>
                <div style={{ fontSize: 12.5, color: pkg.featured ? '#C8C4BC' : 'var(--text-subtle)', marginBottom: 16 }}>{pkg.spec}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
                  {pkg.items.map((it) => (
                    <div key={it} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <CheckCircle2 size={14} color="#FF9D25" /> {it}
                    </div>
                  ))}
                </div>
                <button className={`btn ${pkg.featured ? 'btn-gradient' : 'btn-primary'}`} style={{ width: '100%' }} onClick={() => go('contact', '/contact')}>
                  Get Quote
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CRAFT & PROCESS PAGE */}
      {section === 'about' && (
        <section className="public-container ds-fade-in" style={{ padding: '48px 32px' }}>
          <div className="card" style={{ padding: 36 }}>
            <div className="ds-accent-bar" style={{ marginBottom: 12 }} />
            <h2 className="serif-title" style={{ fontSize: 34, marginBottom: 10 }}>Our Turnkey Design & Execution Lifecycle</h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: 780, marginBottom: 24 }}>
              DEZINE STREET integrates CRM, laser site surveys, 2D/3D studio visualization, automated BOQ/BOM estimation, GST quotations, work orders, procurement, and site quality assurance into one accountable workflow.
            </p>
            <div className="grid-12">
              {[
                { step: '01', title: 'Consultation & Site Survey', desc: 'Capture property measurements, lifestyle needs & target budget.' },
                { step: '02', title: '2D Planning & 3D Walkthrough', desc: 'Interactive spatial zoning, furniture placement & realistic lighting.' },
                { step: '03', title: 'BOQ / BOM & GST Quotation', desc: 'Formula-audited quantities, transparent rates & digital customer approval.' },
                { step: '04', title: 'Work Order, Execution & Handover', desc: 'Factory production, daily site reports, quality snagging & 10-year warranty.' }
              ].map((s) => (
                <div key={s.step} className="col-3" style={{ padding: 18, background: 'var(--ivory)', borderRadius: 12, border: '1px solid var(--border)' }}>
                  <div className="num ds-gradient-text" style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>{s.step}</div>
                  <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{s.title}</div>
                  <p style={{ fontSize: 13, color: 'var(--text-subtle)' }}>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CONSULTATION PAGE */}
      {section === 'contact' && (
        <section className="public-container ds-fade-in" style={{ padding: '48px 32px' }}>
          <div className="grid-12">
            <div className="col-5">
              <div className="ds-accent-bar" style={{ marginBottom: 12 }} />
              <h2 className="serif-title" style={{ fontSize: 34, marginBottom: 10 }}>Book Your Private Design Consultation</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
                Submit your property details. Our architectural advisory team receives your enquiry directly in DEZINE STREET CRM.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><MapPin size={16} color="#F36B32" /> Level 4, 100 Feet Road, Indiranagar, Bengaluru 560038</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Phone size={16} color="#F36B32" /> +91 80 4123 8900</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Mail size={16} color="#F36B32" /> concierge@dezinestreet.in</div>
              </div>
            </div>
            <div className="col-7 card" style={{ padding: 28 }}>
              {enquiryResult && (
                <div style={{ padding: 12, background: 'var(--success-bg)', color: 'var(--success)', borderRadius: 10, marginBottom: 16, fontSize: 13.5, fontWeight: 600 }}>
                  {enquiryResult}
                </div>
              )}
              <form onSubmit={submitEnquiry}>
                <div className="grid-12">
                  <div className="col-6 form-group"><label className="form-label">Full Name</label><input className="form-input" required value={enquiry.name} onChange={(e) => setEnquiry({ ...enquiry, name: e.target.value })} /></div>
                  <div className="col-6 form-group"><label className="form-label">Email Address</label><input type="email" className="form-input" required value={enquiry.email} onChange={(e) => setEnquiry({ ...enquiry, email: e.target.value })} /></div>
                  <div className="col-6 form-group"><label className="form-label">Phone</label><input className="form-input" value={enquiry.phone} onChange={(e) => setEnquiry({ ...enquiry, phone: e.target.value })} /></div>
                  <div className="col-6 form-group"><label className="form-label">City</label><input className="form-input" value={enquiry.city} onChange={(e) => setEnquiry({ ...enquiry, city: e.target.value })} /></div>
                  <div className="col-4 form-group"><label className="form-label">Property Type</label><select className="form-select" value={enquiry.propertyType} onChange={(e) => setEnquiry({ ...enquiry, propertyType: e.target.value })}><option>Apartment</option><option>Villa</option><option>Penthouse</option><option>Commercial</option></select></div>
                  <div className="col-4 form-group"><label className="form-label">Carpet Area (Sqft)</label><input type="number" className="form-input" value={enquiry.areaSqft} onChange={(e) => setEnquiry({ ...enquiry, areaSqft: Number(e.target.value) })} /></div>
                  <div className="col-4 form-group"><label className="form-label">Target Budget (₹)</label><input type="number" className="form-input" value={enquiry.budget} onChange={(e) => setEnquiry({ ...enquiry, budget: Number(e.target.value) })} /></div>
                  <div className="col-12 form-group"><label className="form-label">Vision & Requirements</label><textarea className="form-textarea" rows={3} value={enquiry.notes} onChange={(e) => setEnquiry({ ...enquiry, notes: e.target.value })} /></div>
                </div>
                <button type="submit" className="btn btn-gradient">Submit Consultation Request →</button>
              </form>
            </div>
          </div>
        </section>
      )}

      {/* Official DEZINE STREET Footer */}
      <footer style={{ background: '#111111', color: '#C8C4BC', padding: '40px 0', marginTop: 40, borderTop: '1px solid rgba(255, 157, 37, 0.2)' }}>
        <div className="public-container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 18 }}>
          <DezineLogo size={38} dark showTagline />
          <div style={{ fontSize: 12.5, color: '#9A9890' }}>
            Architecture · Interior Design · 3D Visualization · Modular Interiors · Turnkey Execution
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-sm" style={{ background: '#242321', color: '#FFFFFF' }} onClick={() => openPortalAuth('customer', 'login')}>Customer Login</button>
            <button className="btn btn-sm" style={{ background: '#242321', color: '#FFD23F' }} onClick={() => openPortalAuth('admin')}>Admin Login</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
