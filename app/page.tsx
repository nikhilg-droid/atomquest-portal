'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const DEMO_USERS = [
  { label: '👤 Employee — Priya Nair', email: 'priya@atomquest.in', password: 'emp123' },
  { label: '👤 Employee — Arjun Sharma', email: 'arjun@atomquest.in', password: 'emp123' },
  { label: '👤 Employee — Divya Menon', email: 'divya@atomquest.in', password: 'emp123' },
  { label: '👤 Employee — Karthik Raj', email: 'karthik@atomquest.in', password: 'emp123' },
  { label: '🔶 Manager — Rajan Kumar', email: 'manager1@atomquest.in', password: 'manager123' },
  { label: '🔶 Manager — Meena Pillai', email: 'manager2@atomquest.in', password: 'manager123' },
  { label: '🔴 Admin — Sita Raman', email: 'admin@atomquest.in', password: 'admin123' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(true);

  useEffect(() => { seedDB(); }, []);

  async function seedDB() {
    try { await fetch('/api/seed', { method: 'POST' }); } catch {}
    setSeeding(false);
  }

  function fillDemo(i: number) {
    setEmail(DEMO_USERS[i].email);
    setPassword(DEMO_USERS[i].password);
    setError('');
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Login failed'); setLoading(false); return; }
      router.push(`/dashboard/${data.role}`);
    } catch { setError('Network error.'); setLoading(false); }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #0f2d5c 0%, #1a4480 55%, #0ea5e9 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 920, display: 'grid', gridTemplateColumns: '1fr 1fr', borderRadius: 20, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,0.35)' }}>
        {/* Left */}
        <div style={{ background: '#0f2d5c', padding: '44px 36px', color: 'white', display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 40, height: 40, background: 'rgba(14,165,233,0.2)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🎯</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 18 }}>AtomQuest</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: 1 }}>Hackathon 1.0</div>
            </div>
          </div>
          <div>
            <h2 style={{ fontSize: 24, fontWeight: 700, margin: '0 0 10px' }}>Goal Setting &amp; Tracking Portal</h2>
            <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: 13, lineHeight: 1.6, margin: 0 }}>Align your team, track progress, and achieve measurable outcomes.</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {['🎯 Goals with 100% weightage validation', '✅ Quarterly check-ins with auto-scoring', '📊 Role-based dashboards', '📥 CSV export & audit trail'].map(f => (
              <div key={f} style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)' }}>{f}</div>
            ))}
          </div>
          <div style={{ background: 'rgba(14,165,233,0.1)', border: '1px solid rgba(14,165,233,0.2)', borderRadius: 10, padding: 16 }}>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>Quick Demo Access</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {DEMO_USERS.map((u, i) => (
                <button key={u.email} onClick={() => fillDemo(i)} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, padding: '6px 10px', color: 'rgba(255,255,255,0.85)', fontSize: 12, cursor: 'pointer', textAlign: 'left' }}>
                  {u.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        {/* Right */}
        <div style={{ background: 'white', padding: '44px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h3 style={{ fontSize: 22, fontWeight: 700, color: '#0f2d5c', margin: '0 0 6px' }}>Sign In</h3>
          <p style={{ color: '#64748b', fontSize: 14, margin: '0 0 24px' }}>Use your credentials or click a demo account</p>
          {seeding && <div className="alert alert-info" style={{ marginBottom: 14 }}>⏳ Initialising demo data…</div>}
          {!seeding && <div className="alert alert-ok" style={{ marginBottom: 14 }}>✅ Ready — click an account on the left to auto-fill</div>}
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input className="form-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@atomquest.in" required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required />
            </div>
            {error && <div className="alert alert-error">{error}</div>}
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '11px', fontSize: 15, marginTop: 4 }}>
              {loading ? 'Signing in…' : 'Sign In →'}
            </button>
          </form>
          <div style={{ marginTop: 20, padding: 14, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12, color: '#64748b' }}>
            <strong style={{ display: 'block', marginBottom: 6 }}>Passwords:</strong>
            Employee: <code>emp123</code> &nbsp;|&nbsp; Manager: <code>manager123</code> &nbsp;|&nbsp; Admin: <code>admin123</code>
          </div>
        </div>
      </div>
    </div>
  );
}
