'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getStatusLabel } from '@/lib/scoring';

interface Goal {
  id: number; title: string; description: string; thrust_area: string;
  uom_type: string; target_value: number | null; target_date: string | null;
  weightage: number; status: string; cycle_id: number;
}
interface CheckIn {
  id: number; goal_id: number; quarter: string; actual_value: number | null;
  actual_date: string | null; status: string; score: number | null; manager_comment: string | null;
  goal_title?: string; weightage?: number; uom_type?: string;
}

const THRUST_AREAS = ['Product Delivery', 'Quality', 'Learning & Development', 'Reliability', 'Innovation', 'Team Collaboration', 'Customer Success', 'Cost Optimisation', 'Architecture', 'Compliance'];
const QUARTERS = ['q1', 'q2', 'q3', 'q4'];
const ACTIVE_QUARTER = 'q1';

export default function EmployeeDashboard() {
  const router = useRouter();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [checkins, setCheckins] = useState<CheckIn[]>([]);
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [view, setView] = useState<'dashboard' | 'goals' | 'checkins'>('dashboard');
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [showCheckinForm, setShowCheckinForm] = useState<Goal | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [gf, setGf] = useState({ title: '', description: '', thrust_area: THRUST_AREAS[0], uom_type: 'min', target_value: '', target_date: '', weightage: '' });
  const [cf, setCf] = useState({ actual_value: '', actual_date: '', status: 'on_track' });

  const fetchGoals = useCallback(async () => {
    const res = await fetch('/api/goals?cycleId=1');
    if (res.status === 401) { router.push('/'); return; }
    setGoals(await res.json());
  }, [router]);

  const fetchCheckins = useCallback(async () => {
    const res = await fetch('/api/checkins?userId=me');
    if (res.ok) setCheckins(await res.json());
  }, []);

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/auth/me').catch(() => null);
      if (res?.ok) setUser(await res.json());
    })();
    fetchGoals();
    fetchCheckins();
  }, [fetchGoals, fetchCheckins]);

  const totalWeightage = goals.reduce((s, g) => s + g.weightage, 0);
  const lockedGoals = goals.filter(g => g.status === 'locked');
  const avgScore = checkins.length ? (checkins.reduce((s, c) => s + (c.score || 0), 0) / checkins.length * 100).toFixed(1) : '—';

  async function submitGoals() {
    setSaving(true);
    for (const g of goals.filter(g => g.status === 'draft')) {
      await fetch('/api/goals', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: g.id, status: 'submitted' }) });
    }
    setMsg('Goals submitted for manager approval!');
    await fetchGoals();
    setSaving(false);
  }

  async function createGoal(e: React.FormEvent) {
    e.preventDefault();
    if (Number(gf.weightage) < 10) { setMsg('Minimum weightage is 10%'); return; }
    if (totalWeightage + Number(gf.weightage) > 100) { setMsg('Total weightage cannot exceed 100%'); return; }
    setSaving(true);
    const res = await fetch('/api/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...gf, target_value: gf.target_value ? Number(gf.target_value) : null, weightage: Number(gf.weightage), cycle_id: 1 }) });
    if (res.ok) { setShowGoalForm(false); setGf({ title: '', description: '', thrust_area: THRUST_AREAS[0], uom_type: 'min', target_value: '', target_date: '', weightage: '' }); await fetchGoals(); setMsg('Goal added!'); }
    else { const d = await res.json(); setMsg(d.error); }
    setSaving(false);
  }

  async function deleteGoal(id: number) {
    if (!confirm('Delete this goal?')) return;
    await fetch(`/api/goals?id=${id}`, { method: 'DELETE' });
    await fetchGoals();
  }

  async function saveCheckin(e: React.FormEvent) {
    e.preventDefault();
    if (!showCheckinForm) return;
    setSaving(true);
    const res = await fetch('/api/checkins', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal_id: showCheckinForm.id, quarter: ACTIVE_QUARTER, actual_value: cf.actual_value ? Number(cf.actual_value) : null, actual_date: cf.actual_date || null, status: cf.status }) });
    if (res.ok) { const d = await res.json(); setMsg(`Saved! Score: ${(d.score * 100).toFixed(0)}%`); setShowCheckinForm(null); await fetchCheckins(); }
    setSaving(false);
  }

  async function logout() {
    await fetch('/api/auth', { method: 'DELETE' });
    router.push('/');
  }

  function getCheckinForGoal(goalId: number, q: string) {
    return checkins.find(c => c.goal_id === goalId && c.quarter === q);
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'goals', label: 'My Goals', icon: '🎯' },
    { id: 'checkins', label: 'Check-ins', icon: '✅' },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>AtomQuest</h1>
          <span>Employee Portal</span>
        </div>
        <nav className="sidebar-nav">
          {navItems.map(n => (
            <button key={n.id} onClick={() => setView(n.id as typeof view)} className={view === n.id ? 'active' : ''}>
              <span>{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <strong>{user?.name || 'Employee'}</strong>
          <span>FY 2025-26 · Q1 Active</span>
          <button onClick={logout} style={{ marginTop: 10, background: 'rgba(255,255,255,0.08)', border: 'none', color: 'rgba(255,255,255,0.6)', borderRadius: 6, padding: '6px 12px', cursor: 'pointer', fontSize: 12, width: '100%' }}>Sign Out</button>
        </div>
      </aside>

      <main className="main-content">
        <div className="topbar">
          <span className="topbar-title">{navItems.find(n => n.id === view)?.label}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '4px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600 }}>Q1 Check-in Open</span>
          </div>
        </div>

        <div className="page-body">
          {msg && (
            <div className="alert alert-ok mb-4" style={{ cursor: 'pointer' }} onClick={() => setMsg('')}>
              {msg} <span style={{ marginLeft: 'auto', opacity: 0.6 }}>✕</span>
            </div>
          )}

          {/* DASHBOARD */}
          {view === 'dashboard' && (
            <>
              <div className="grid-4 mb-6">
                <div className="stat-card">
                  <div className="stat-value">{goals.length}</div>
                  <div className="stat-label">Total Goals</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value" style={{ color: '#7c3aed' }}>{lockedGoals.length}</div>
                  <div className="stat-label">Locked / Approved</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">{totalWeightage}%</div>
                  <div className="stat-label" style={{ color: totalWeightage === 100 ? '#16a34a' : '#dc2626' }}>Total Weightage {totalWeightage === 100 ? '✓' : '— needs 100%'}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">{avgScore}{typeof avgScore === 'string' && avgScore !== '—' ? '%' : ''}</div>
                  <div className="stat-label">Avg Q1 Score</div>
                </div>
              </div>

              <div className="card mb-4">
                <div className="section-title">Goal Status Overview</div>
                {goals.length === 0 ? (
                  <div style={{ color: '#64748b', fontSize: 14, textAlign: 'center', padding: '24px 0' }}>
                    No goals yet. <button onClick={() => setView('goals')} className="btn btn-primary btn-sm" style={{ marginLeft: 8 }}>Add your first goal</button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {goals.map(g => {
                      const ci = getCheckinForGoal(g.id, ACTIVE_QUARTER);
                      const score = ci?.score ?? 0;
                      return (
                        <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: '#f8fafc', borderRadius: 8 }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>{g.title}</div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>{g.thrust_area} · {g.weightage}% weight</div>
                          </div>
                          <div style={{ width: 120, flexShrink: 0 }}>
                            <div className="progress-wrap">
                              <div className="progress-bar" style={{ width: `${score * 100}%`, background: score >= 0.8 ? '#16a34a' : score >= 0.5 ? '#d97706' : '#e2e8f0' }} />
                            </div>
                            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2, textAlign: 'right' }}>{(score * 100).toFixed(0)}%</div>
                          </div>
                          <span className={`badge badge-${g.status}`}>{getStatusLabel(g.status)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {goals.filter(g => g.status === 'draft').length > 0 && (
                <div className="alert alert-warn">
                  ⚠️ You have {goals.filter(g => g.status === 'draft').length} draft goal(s). {totalWeightage === 100 ? (
                    <button className="btn btn-primary btn-sm" style={{ marginLeft: 8 }} onClick={submitGoals} disabled={saving}>
                      Submit all for approval
                    </button>
                  ) : `Total weightage is ${totalWeightage}% — must be exactly 100%.`}
                </div>
              )}
            </>
          )}

          {/* GOALS */}
          {view === 'goals' && (
            <>
              <div className="flex justify-between items-center mb-4">
                <div>
                  <span style={{ fontSize: 14, color: '#64748b' }}>Weightage used: </span>
                  <strong style={{ color: totalWeightage === 100 ? '#16a34a' : totalWeightage > 100 ? '#dc2626' : '#d97706' }}>{totalWeightage}% / 100%</strong>
                  <span style={{ fontSize: 13, color: '#64748b', marginLeft: 8 }}>({goals.length}/8 goals)</span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {goals.filter(g => g.status === 'draft').length > 0 && totalWeightage === 100 && (
                    <button className="btn btn-success" onClick={submitGoals} disabled={saving}>Submit for Approval</button>
                  )}
                  <button className="btn btn-primary" onClick={() => setShowGoalForm(true)} disabled={goals.length >= 8}>+ Add Goal</button>
                </div>
              </div>

              {goals.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: 40 }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🎯</div>
                  <div style={{ fontWeight: 600, color: '#0f2d5c', marginBottom: 6 }}>No goals yet</div>
                  <div style={{ color: '#64748b', fontSize: 14, marginBottom: 16 }}>Add up to 8 goals with weightages totalling 100%</div>
                  <button className="btn btn-primary" onClick={() => setShowGoalForm(true)}>Add Your First Goal</button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {goals.map(g => (
                    <div key={g.id} className="card-sm" style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <span style={{ fontWeight: 600, fontSize: 15 }}>{g.title}</span>
                          <span className={`badge badge-${g.status}`}>{getStatusLabel(g.status)}</span>
                        </div>
                        <div style={{ fontSize: 13, color: '#64748b', marginBottom: 6 }}>{g.description}</div>
                        <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#64748b' }}>
                          <span>🏷 {g.thrust_area}</span>
                          <span>📐 {g.uom_type.toUpperCase()}</span>
                          {g.target_value && <span>🎯 Target: {g.target_value}</span>}
                          {g.target_date && <span>📅 By: {g.target_date}</span>}
                          <span style={{ fontWeight: 600, color: '#1a4480' }}>⚖ {g.weightage}%</span>
                        </div>
                      </div>
                      {g.status === 'draft' && (
                        <button className="btn btn-danger btn-sm" onClick={() => deleteGoal(g.id)}>Delete</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* CHECK-INS */}
          {view === 'checkins' && (
            <>
              <div className="alert alert-info mb-4">
                📅 Q1 Check-in window is currently open. Log your achievements for each goal.
              </div>
              {lockedGoals.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: 40 }}>
                  <div style={{ fontSize: 14, color: '#64748b' }}>No approved/locked goals yet. Checkins unlock after manager approval.</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {lockedGoals.map(g => {
                    const ci = getCheckinForGoal(g.id, ACTIVE_QUARTER);
                    return (
                      <div key={g.id} className="card-sm" style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <span style={{ fontWeight: 600 }}>{g.title}</span>
                            <span style={{ fontSize: 12, color: '#64748b' }}>({g.weightage}% weight)</span>
                          </div>
                          <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#64748b', marginBottom: ci ? 10 : 0 }}>
                            <span>UoM: {g.uom_type.toUpperCase()}</span>
                            {g.target_value && <span>Target: {g.target_value}</span>}
                            {g.target_date && <span>Deadline: {g.target_date}</span>}
                          </div>
                          {ci && (
                            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '10px 14px' }}>
                              <div style={{ display: 'flex', gap: 16, fontSize: 13 }}>
                                <span>Actual: <strong>{ci.actual_value ?? '—'}</strong></span>
                                <span className={`badge badge-${ci.status}`}>{getStatusLabel(ci.status)}</span>
                                <span>Score: <strong style={{ color: (ci.score || 0) >= 0.8 ? '#16a34a' : '#d97706' }}>{((ci.score || 0) * 100).toFixed(0)}%</strong></span>
                              </div>
                              {ci.manager_comment && (
                                <div style={{ marginTop: 8, fontSize: 12, color: '#1e40af', background: '#eff6ff', padding: '6px 10px', borderRadius: 6 }}>
                                  💬 Manager: {ci.manager_comment}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        <button className="btn btn-outline btn-sm" onClick={() => { setShowCheckinForm(g); setCf({ actual_value: String(ci?.actual_value || ''), actual_date: ci?.actual_date || '', status: ci?.status || 'on_track' }); }}>
                          {ci ? 'Update' : 'Log Check-in'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Add Goal Modal */}
      {showGoalForm && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowGoalForm(false)}>
          <div className="modal">
            <div className="modal-title">Add New Goal</div>
            <form onSubmit={createGoal} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Goal Title *</label>
                <input className="form-input" value={gf.title} onChange={e => setGf(p => ({ ...p, title: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-textarea" value={gf.description} onChange={e => setGf(p => ({ ...p, description: e.target.value }))} />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Thrust Area *</label>
                  <select className="form-select" value={gf.thrust_area} onChange={e => setGf(p => ({ ...p, thrust_area: e.target.value }))}>
                    {THRUST_AREAS.map(a => <option key={a}>{a}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Unit of Measure *</label>
                  <select className="form-select" value={gf.uom_type} onChange={e => setGf(p => ({ ...p, uom_type: e.target.value }))}>
                    <option value="min">Min (higher is better)</option>
                    <option value="max">Max (lower is better)</option>
                    <option value="timeline">Timeline (date-based)</option>
                    <option value="zero">Zero (achieve zero)</option>
                  </select>
                </div>
              </div>
              <div className="grid-2">
                {gf.uom_type !== 'timeline' && gf.uom_type !== 'zero' && (
                  <div className="form-group">
                    <label className="form-label">Target Value *</label>
                    <input className="form-input" type="number" value={gf.target_value} onChange={e => setGf(p => ({ ...p, target_value: e.target.value }))} required />
                  </div>
                )}
                {gf.uom_type === 'timeline' && (
                  <div className="form-group">
                    <label className="form-label">Target Date *</label>
                    <input className="form-input" type="date" value={gf.target_date} onChange={e => setGf(p => ({ ...p, target_date: e.target.value }))} required />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Weightage % * <span style={{ color: '#64748b', fontWeight: 400 }}>(min 10, remaining: {100 - totalWeightage}%)</span></label>
                  <input className="form-input" type="number" min="10" max={100 - totalWeightage} value={gf.weightage} onChange={e => setGf(p => ({ ...p, weightage: e.target.value }))} required />
                </div>
              </div>
              {msg && <div className="alert alert-error">{msg}</div>}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
                <button type="button" className="btn btn-outline" onClick={() => { setShowGoalForm(false); setMsg(''); }}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>Save Goal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Check-in Modal */}
      {showCheckinForm && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCheckinForm(null)}>
          <div className="modal">
            <div className="modal-title">Log Q1 Check-in — {showCheckinForm.title}</div>
            <form onSubmit={saveCheckin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {showCheckinForm.uom_type !== 'timeline' && (
                <div className="form-group">
                  <label className="form-label">Actual Value Achieved</label>
                  <input className="form-input" type="number" step="any" value={cf.actual_value} onChange={e => setCf(p => ({ ...p, actual_value: e.target.value }))} placeholder={showCheckinForm.target_value ? `Target: ${showCheckinForm.target_value}` : ''} />
                </div>
              )}
              {showCheckinForm.uom_type === 'timeline' && (
                <div className="form-group">
                  <label className="form-label">Completion Date</label>
                  <input className="form-input" type="date" value={cf.actual_date} onChange={e => setCf(p => ({ ...p, actual_date: e.target.value }))} />
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-select" value={cf.status} onChange={e => setCf(p => ({ ...p, status: e.target.value }))}>
                  <option value="not_started">Not Started</option>
                  <option value="on_track">On Track</option>
                  <option value="at_risk">At Risk</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowCheckinForm(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
