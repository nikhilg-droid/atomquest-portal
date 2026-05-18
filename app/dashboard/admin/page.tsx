'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getStatusLabel } from '@/lib/scoring';

interface Goal { id: number; title: string; description: string; thrust_area: string; uom_type: string; target_value: number | null; weightage: number; status: string; owner_name: string; department: string; approver_name: string; }
interface User { id: number; name: string; email: string; role: string; department: string; }
interface CompletionRow { name: string; department: string; total_goals: number; locked_goals: number; total_checkins: number; avg_score: number | null; }
interface AuditRow { id: number; goal_title: string; changed_by_name: string; field: string; old_value: string; new_value: string; changed_at: string; }

const THRUST_AREAS = ['Product Delivery', 'Quality', 'Learning & Development', 'Reliability', 'Innovation', 'Team Collaboration', 'Customer Success', 'Cost Optimisation', 'Architecture', 'Compliance'];

export default function AdminDashboard() {
  const router = useRouter();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [completion, setCompletion] = useState<CompletionRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [view, setView] = useState<'dashboard' | 'goals' | 'users' | 'reports' | 'audit' | 'kpi'>('dashboard');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [kpiForm, setKpiForm] = useState({ title: '', description: '', thrust_area: THRUST_AREAS[0], uom_type: 'min', target_value: '', target_date: '', weightage: '', selectedUsers: [] as number[] });
  const [showKpiModal, setShowKpiModal] = useState(false);
  const employees = users.filter(u => u.role === 'employee');

  const fetchAll = useCallback(async () => {
    const [gr, ur, cr, ar] = await Promise.all([
      fetch('/api/goals?cycleId=1'),
      fetch('/api/users'),
      fetch('/api/reports?type=completion&cycleId=1'),
      fetch('/api/reports?type=audit'),
    ]);
    if (gr.status === 401) { router.push('/'); return; }
    if (gr.ok) setGoals(await gr.json());
    if (ur.ok) setUsers(await ur.json());
    if (cr.ok) setCompletion(await cr.json());
    if (ar.ok) setAudit(await ar.json());
  }, [router]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  async function logout() { await fetch('/api/auth', { method: 'DELETE' }); router.push('/'); }

  async function exportCSV() {
    const url = '/api/reports?type=goals&cycleId=1&format=csv';
    const res = await fetch(url);
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'atomquest_report.csv';
    a.click();
  }

  async function pushKPI(e: React.FormEvent) {
    e.preventDefault();
    if (kpiForm.selectedUsers.length === 0) { setMsg('Select at least one employee'); return; }
    setSaving(true);
    // Push a shared goal to each selected employee
    for (const uid of kpiForm.selectedUsers) {
      await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: kpiForm.title,
          description: kpiForm.description,
          thrust_area: kpiForm.thrust_area,
          uom_type: kpiForm.uom_type,
          target_value: kpiForm.target_value ? Number(kpiForm.target_value) : null,
          target_date: kpiForm.target_date || null,
          weightage: Number(kpiForm.weightage),
          cycle_id: 1,
          _override_user_id: uid, // handled in API for admin
        }),
      });
    }
    setMsg(`Shared KPI pushed to ${kpiForm.selectedUsers.length} employee(s)!`);
    setShowKpiModal(false);
    setKpiForm({ title: '', description: '', thrust_area: THRUST_AREAS[0], uom_type: 'min', target_value: '', target_date: '', weightage: '', selectedUsers: [] });
    await fetchAll();
    setSaving(false);
  }

  const totalGoals = goals.length;
  const lockedGoals = goals.filter(g => g.status === 'locked').length;
  const pendingGoals = goals.filter(g => g.status === 'submitted').length;
  const avgCompletion = completion.length ? (completion.reduce((s, r) => s + (r.avg_score || 0), 0) / completion.length).toFixed(1) : '—';

  function toggleUser(uid: number) {
    setKpiForm(p => ({
      ...p,
      selectedUsers: p.selectedUsers.includes(uid)
        ? p.selectedUsers.filter(id => id !== uid)
        : [...p.selectedUsers, uid],
    }));
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'goals', label: 'All Goals', icon: '🎯' },
    { id: 'kpi', label: 'Push Shared KPI', icon: '📤' },
    { id: 'users', label: 'Users', icon: '👥' },
    { id: 'reports', label: 'Completion Report', icon: '📈' },
    { id: 'audit', label: 'Audit Log', icon: '🔍' },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo"><h1>AtomQuest</h1><span>Admin Portal</span></div>
        <nav className="sidebar-nav">
          {navItems.map(n => (
            <button key={n.id} onClick={() => setView(n.id as typeof view)} className={view === n.id ? 'active' : ''}>
              <span>{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <strong>Admin / HR</strong>
          <span>FY 2025-26</span>
          <button onClick={logout} style={{ marginTop: 10, background: 'rgba(255,255,255,0.08)', border: 'none', color: 'rgba(255,255,255,0.6)', borderRadius: 6, padding: '6px 12px', cursor: 'pointer', fontSize: 12, width: '100%' }}>Sign Out</button>
        </div>
      </aside>

      <main className="main-content">
        <div className="topbar">
          <span className="topbar-title">{navItems.find(n => n.id === view)?.label}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline btn-sm" onClick={exportCSV}>⬇ Export CSV</button>
            <button className="btn btn-primary btn-sm" onClick={() => setView('kpi')}>📤 Push KPI</button>
          </div>
        </div>

        <div className="page-body">
          {msg && <div className="alert alert-ok mb-4" style={{ cursor: 'pointer' }} onClick={() => setMsg('')}>{msg} <span style={{ marginLeft: 'auto', opacity: 0.6 }}>✕</span></div>}

          {/* DASHBOARD */}
          {view === 'dashboard' && (
            <>
              <div className="grid-4 mb-6">
                <div className="stat-card">
                  <div className="stat-value">{employees.length}</div>
                  <div className="stat-label">Employees</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">{totalGoals}</div>
                  <div className="stat-label">Total Goals</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value" style={{ color: '#7c3aed' }}>{lockedGoals}</div>
                  <div className="stat-label">Locked Goals</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value" style={{ color: pendingGoals > 0 ? '#dc2626' : '#16a34a' }}>{pendingGoals}</div>
                  <div className="stat-label">Awaiting Approval</div>
                </div>
              </div>

              <div className="grid-2 gap-4 mb-6">
                <div className="card">
                  <div className="section-title">Goal Status Breakdown</div>
                  {(['draft', 'submitted', 'approved', 'locked', 'rejected'] as const).map(s => {
                    const count = goals.filter(g => g.status === s).length;
                    const pct = totalGoals ? Math.round(count / totalGoals * 100) : 0;
                    return (
                      <div key={s} style={{ marginBottom: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span className={`badge badge-${s}`}>{getStatusLabel(s)}</span></span>
                          <span style={{ fontWeight: 600 }}>{count}</span>
                        </div>
                        <div className="progress-wrap">
                          <div className="progress-bar" style={{ width: `${pct}%`, background: s === 'locked' ? '#7c3aed' : s === 'approved' ? '#16a34a' : s === 'submitted' ? '#2563eb' : s === 'rejected' ? '#dc2626' : '#cbd5e1' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="card">
                  <div className="section-title">Completion Summary</div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Goals</th>
                          <th>Check-ins</th>
                          <th>Avg Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {completion.map((r, i) => (
                          <tr key={i}>
                            <td><strong style={{ fontSize: 13 }}>{r.name}</strong><br /><span style={{ fontSize: 11, color: '#64748b' }}>{r.department}</span></td>
                            <td>{r.locked_goals}/{r.total_goals}</td>
                            <td>{r.total_checkins}</td>
                            <td>
                              <strong style={{ color: (r.avg_score || 0) >= 80 ? '#16a34a' : (r.avg_score || 0) >= 50 ? '#d97706' : '#94a3b8' }}>
                                {r.avg_score != null ? `${r.avg_score}%` : '—'}
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div className="section-title" style={{ margin: 0 }}>Recent Audit Activity</div>
                  <button className="btn btn-outline btn-sm" onClick={() => setView('audit')}>View All</button>
                </div>
                {audit.slice(0, 5).length === 0 ? (
                  <div style={{ color: '#64748b', fontSize: 13 }}>No audit events yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {audit.slice(0, 5).map(a => (
                      <div key={a.id} style={{ display: 'flex', gap: 12, fontSize: 13, padding: '8px 10px', background: '#f8fafc', borderRadius: 6 }}>
                        <span style={{ color: '#64748b', flexShrink: 0 }}>{new Date(a.changed_at).toLocaleDateString()}</span>
                        <span><strong>{a.changed_by_name}</strong> changed <strong>{a.field}</strong> on "{a.goal_title}": <span style={{ color: '#dc2626' }}>{a.old_value}</span> → <span style={{ color: '#16a34a' }}>{a.new_value}</span></span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ALL GOALS */}
          {view === 'goals' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div className="section-title" style={{ margin: 0 }}>All Goals — FY 2025-26</div>
                <span style={{ fontSize: 13, color: '#64748b' }}>{goals.length} goals total</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Dept</th>
                      <th>Goal</th>
                      <th>Thrust Area</th>
                      <th>UoM</th>
                      <th>Target</th>
                      <th>Weight</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {goals.map(g => (
                      <tr key={g.id}>
                        <td><strong>{g.owner_name}</strong></td>
                        <td style={{ fontSize: 12, color: '#64748b' }}>{g.department}</td>
                        <td style={{ maxWidth: 200 }}>{g.title}</td>
                        <td style={{ fontSize: 12 }}>{g.thrust_area}</td>
                        <td><code style={{ fontSize: 11, background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>{g.uom_type.toUpperCase()}</code></td>
                        <td>{g.target_value ?? '—'}</td>
                        <td><strong>{g.weightage}%</strong></td>
                        <td><span className={`badge badge-${g.status}`}>{getStatusLabel(g.status)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PUSH KPI */}
          {view === 'kpi' && (
            <div className="card" style={{ maxWidth: 640 }}>
              <div className="section-title">Push Shared Departmental KPI</div>
              <div className="alert alert-info mb-4">
                Use this to push a shared KPI to multiple employees simultaneously. Each recipient will see it as a goal on their sheet and can only adjust the weightage.
              </div>
              <form onSubmit={pushKPI} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">KPI Title *</label>
                  <input className="form-input" value={kpiForm.title} onChange={e => setKpiForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Zero critical incidents across team" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="form-textarea" value={kpiForm.description} onChange={e => setKpiForm(p => ({ ...p, description: e.target.value }))} placeholder="Describe what needs to be achieved…" />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Thrust Area *</label>
                    <select className="form-select" value={kpiForm.thrust_area} onChange={e => setKpiForm(p => ({ ...p, thrust_area: e.target.value }))}>
                      {THRUST_AREAS.map(a => <option key={a}>{a}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Unit of Measure *</label>
                    <select className="form-select" value={kpiForm.uom_type} onChange={e => setKpiForm(p => ({ ...p, uom_type: e.target.value }))}>
                      <option value="min">Min (higher is better)</option>
                      <option value="max">Max (lower is better)</option>
                      <option value="timeline">Timeline (date-based)</option>
                      <option value="zero">Zero (achieve zero)</option>
                    </select>
                  </div>
                </div>
                <div className="grid-2">
                  {kpiForm.uom_type !== 'timeline' && kpiForm.uom_type !== 'zero' && (
                    <div className="form-group">
                      <label className="form-label">Target Value</label>
                      <input className="form-input" type="number" value={kpiForm.target_value} onChange={e => setKpiForm(p => ({ ...p, target_value: e.target.value }))} />
                    </div>
                  )}
                  {kpiForm.uom_type === 'timeline' && (
                    <div className="form-group">
                      <label className="form-label">Target Date</label>
                      <input className="form-input" type="date" value={kpiForm.target_date} onChange={e => setKpiForm(p => ({ ...p, target_date: e.target.value }))} />
                    </div>
                  )}
                  <div className="form-group">
                    <label className="form-label">Default Weightage %</label>
                    <input className="form-input" type="number" min="10" max="100" value={kpiForm.weightage} onChange={e => setKpiForm(p => ({ ...p, weightage: e.target.value }))} required />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Push to Employees * <span style={{ fontWeight: 400, color: '#64748b' }}>({kpiForm.selectedUsers.length} selected)</span></label>
                  <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                    {employees.map(u => (
                      <label key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', background: kpiForm.selectedUsers.includes(u.id) ? '#eff6ff' : 'white' }}>
                        <input type="checkbox" checked={kpiForm.selectedUsers.includes(u.id)} onChange={() => toggleUser(u.id)} />
                        <span style={{ fontSize: 14 }}>{u.name}</span>
                        <span style={{ fontSize: 12, color: '#64748b', marginLeft: 'auto' }}>{u.department}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    📤 Push KPI to {kpiForm.selectedUsers.length} Employee{kpiForm.selectedUsers.length !== 1 ? 's' : ''}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* USERS */}
          {view === 'users' && (
            <div className="card">
              <div className="section-title">All Users</div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th></tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id}>
                        <td><strong>{u.name}</strong></td>
                        <td style={{ fontSize: 13, color: '#64748b' }}>{u.email}</td>
                        <td>
                          <span className={`badge ${u.role === 'admin' ? 'badge-rejected' : u.role === 'manager' ? 'badge-submitted' : 'badge-draft'}`}>
                            {u.role.charAt(0).toUpperCase() + u.role.slice(1)}
                          </span>
                        </td>
                        <td>{u.department}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REPORTS */}
          {view === 'reports' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 14, color: '#64748b' }}>Real-time completion dashboard for FY 2025-26</div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={exportCSV}>⬇ Download CSV Report</button>
              </div>
              <div className="grid-4 mb-6">
                <div className="stat-card"><div className="stat-value">{employees.length}</div><div className="stat-label">Employees</div></div>
                <div className="stat-card"><div className="stat-value">{completion.filter(r => r.locked_goals > 0).length}</div><div className="stat-label">Goals Set</div></div>
                <div className="stat-card"><div className="stat-value">{completion.filter(r => r.total_checkins > 0).length}</div><div className="stat-label">Q1 Check-ins Done</div></div>
                <div className="stat-card"><div className="stat-value">{avgCompletion}{avgCompletion !== '—' ? '%' : ''}</div><div className="stat-label">Avg Score</div></div>
              </div>
              <div className="card">
                <div className="section-title">Employee Completion Status</div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Department</th>
                        <th>Goals (Locked/Total)</th>
                        <th>Q1 Check-ins</th>
                        <th>Avg Score</th>
                        <th>Progress</th>
                      </tr>
                    </thead>
                    <tbody>
                      {completion.map((r, i) => {
                        const score = r.avg_score || 0;
                        return (
                          <tr key={i}>
                            <td><strong>{r.name}</strong></td>
                            <td>{r.department}</td>
                            <td>{r.locked_goals} / {r.total_goals}</td>
                            <td>
                              <span className={`badge ${r.total_checkins > 0 ? 'badge-on_track' : 'badge-not_started'}`}>
                                {r.total_checkins > 0 ? `${r.total_checkins} submitted` : 'Not submitted'}
                              </span>
                            </td>
                            <td>
                              <strong style={{ color: score >= 80 ? '#16a34a' : score >= 50 ? '#d97706' : '#94a3b8' }}>
                                {r.avg_score != null ? `${r.avg_score}%` : '—'}
                              </strong>
                            </td>
                            <td style={{ width: 120 }}>
                              <div className="progress-wrap">
                                <div className="progress-bar" style={{ width: `${score}%`, background: score >= 80 ? '#16a34a' : score >= 50 ? '#d97706' : '#e2e8f0' }} />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* AUDIT LOG */}
          {view === 'audit' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div className="section-title" style={{ margin: 0 }}>Audit Log — Post-Lock Changes</div>
                <span style={{ fontSize: 13, color: '#64748b' }}>{audit.length} events</span>
              </div>
              {audit.length === 0 ? (
                <div style={{ color: '#64748b', fontSize: 13, textAlign: 'center', padding: '32px 0' }}>
                  No audit events yet. Changes to locked goals will appear here.
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>When</th><th>Changed By</th><th>Goal</th><th>Field</th><th>Old Value</th><th>New Value</th></tr>
                    </thead>
                    <tbody>
                      {audit.map(a => (
                        <tr key={a.id}>
                          <td style={{ fontSize: 12, color: '#64748b', whiteSpace: 'nowrap' }}>{new Date(a.changed_at).toLocaleString()}</td>
                          <td><strong style={{ fontSize: 13 }}>{a.changed_by_name}</strong></td>
                          <td style={{ maxWidth: 180, fontSize: 13 }}>{a.goal_title}</td>
                          <td><code style={{ fontSize: 11, background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>{a.field}</code></td>
                          <td style={{ color: '#dc2626', fontSize: 13 }}>{a.old_value}</td>
                          <td style={{ color: '#16a34a', fontSize: 13 }}>{a.new_value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
