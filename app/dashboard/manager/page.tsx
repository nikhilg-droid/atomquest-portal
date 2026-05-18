'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getStatusLabel } from '@/lib/scoring';

interface Goal { id: number; title: string; description: string; thrust_area: string; uom_type: string; target_value: number | null; target_date: string | null; weightage: number; status: string; owner_id: number; owner_name: string; department: string; }
interface CheckIn { id: number; goal_id: number; goal_title: string; quarter: string; actual_value: number | null; status: string; score: number | null; manager_comment: string | null; owner_name: string; weightage: number; }
interface TeamMember { id: number; name: string; email: string; department: string; }

export default function ManagerDashboard() {
  const router = useRouter();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [checkins, setCheckins] = useState<CheckIn[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [view, setView] = useState<'dashboard' | 'approvals' | 'checkins' | 'team'>('dashboard');
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [editField, setEditField] = useState<{ target_value?: string; weightage?: string }>({});
  const [commentGoal, setCommentGoal] = useState<CheckIn | null>(null);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [managerName, setManagerName] = useState('');

  const fetchAll = useCallback(async () => {
    const [gr, cr, tr] = await Promise.all([
      fetch('/api/goals?cycleId=1'),
      fetch('/api/checkins'),
      fetch('/api/users'),
    ]);
    if (gr.status === 401) { router.push('/'); return; }
    if (gr.ok) setGoals(await gr.json());
    if (cr.ok) setCheckins(await cr.json());
    if (tr.ok) setTeam(await tr.json());
  }, [router]);

  useEffect(() => {
    fetchAll();
    fetch('/api/auth/me').then(r => r.json()).then(d => setManagerName(d.name || '')).catch(() => {});
  }, [fetchAll]);

  const pending = goals.filter(g => g.status === 'submitted');
  const approved = goals.filter(g => ['approved', 'locked'].includes(g.status));
  const teamCheckins = checkins.filter(c => c.owner_name);

  async function updateGoalStatus(id: number, status: string, updates?: { target_value?: number; weightage?: number }) {
    setSaving(true);
    const body: Record<string, unknown> = { id, status, ...updates };
    await fetch('/api/goals', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    setMsg(`Goal ${status === 'approved' ? 'approved' : status === 'locked' ? 'locked' : 'rejected'} successfully`);
    setEditGoal(null);
    await fetchAll();
    setSaving(false);
  }

  async function saveComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentGoal) return;
    setSaving(true);
    await fetch('/api/checkins', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ checkin_id: commentGoal.id, manager_comment: comment }) });
    setMsg('Comment saved!');
    setCommentGoal(null);
    await fetchAll();
    setSaving(false);
  }

  async function logout() { await fetch('/api/auth', { method: 'DELETE' }); router.push('/'); }

  const byEmployee = team.map(m => ({
    ...m,
    goals: goals.filter(g => g.owner_id === m.id),
    checkins: teamCheckins.filter(c => goals.find(g => g.id === c.goal_id && g.owner_id === m.id)),
  }));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo"><h1>AtomQuest</h1><span>Manager Portal</span></div>
        <nav className="sidebar-nav">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: '📊' },
            { id: 'approvals', label: `Approvals ${pending.length > 0 ? `(${pending.length})` : ''}`, icon: '✅' },
            { id: 'checkins', label: 'Team Check-ins', icon: '📋' },
            { id: 'team', label: 'My Team', icon: '👥' },
          ].map(n => (
            <button key={n.id} onClick={() => setView(n.id as typeof view)} className={view === n.id ? 'active' : ''}>
              <span>{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <strong>{managerName || 'Manager'}</strong>
          <span>FY 2025-26 · Q1 Active</span>
          <button onClick={logout} style={{ marginTop: 10, background: 'rgba(255,255,255,0.08)', border: 'none', color: 'rgba(255,255,255,0.6)', borderRadius: 6, padding: '6px 12px', cursor: 'pointer', fontSize: 12, width: '100%' }}>Sign Out</button>
        </div>
      </aside>

      <main className="main-content">
        <div className="topbar">
          <span className="topbar-title">{view === 'dashboard' ? 'Dashboard' : view === 'approvals' ? 'Goal Approvals' : view === 'checkins' ? 'Team Check-ins' : 'My Team'}</span>
          {pending.length > 0 && <span style={{ background: '#fef2f2', color: '#b91c1c', padding: '4px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600 }}>{pending.length} pending approval</span>}
        </div>

        <div className="page-body">
          {msg && <div className="alert alert-ok mb-4" style={{ cursor: 'pointer' }} onClick={() => setMsg('')}>{msg} <span style={{ marginLeft: 'auto', opacity: 0.6 }}>✕</span></div>}

          {/* DASHBOARD */}
          {view === 'dashboard' && (
            <>
              <div className="grid-4 mb-6">
                <div className="stat-card"><div className="stat-value">{team.length}</div><div className="stat-label">Team Members</div></div>
                <div className="stat-card"><div className="stat-value" style={{ color: '#dc2626' }}>{pending.length}</div><div className="stat-label">Pending Approvals</div></div>
                <div className="stat-card"><div className="stat-value" style={{ color: '#7c3aed' }}>{approved.length}</div><div className="stat-label">Approved Goals</div></div>
                <div className="stat-card"><div className="stat-value">{teamCheckins.length}</div><div className="stat-label">Q1 Check-ins Received</div></div>
              </div>

              {pending.length > 0 && (
                <div className="alert alert-warn mb-4">
                  ⚠️ {pending.length} goal(s) awaiting your approval.
                  <button className="btn btn-primary btn-sm" style={{ marginLeft: 8 }} onClick={() => setView('approvals')}>Review Now</button>
                </div>
              )}

              <div className="card">
                <div className="section-title">Team Overview</div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Department</th>
                        <th>Goals</th>
                        <th>Approved</th>
                        <th>Q1 Check-ins</th>
                        <th>Avg Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byEmployee.map(m => {
                        const avgS = m.checkins.length ? (m.checkins.reduce((s: number, c: CheckIn) => s + (c.score || 0), 0) / m.checkins.length * 100).toFixed(0) : '—';
                        return (
                          <tr key={m.id}>
                            <td><strong>{m.name}</strong></td>
                            <td>{m.department}</td>
                            <td>{m.goals.length}</td>
                            <td>{m.goals.filter((g: Goal) => ['approved', 'locked'].includes(g.status)).length}</td>
                            <td>{m.checkins.length}</td>
                            <td><strong style={{ color: Number(avgS) >= 80 ? '#16a34a' : Number(avgS) >= 50 ? '#d97706' : '#dc2626' }}>{avgS}{avgS !== '—' ? '%' : ''}</strong></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* APPROVALS */}
          {view === 'approvals' && (
            <>
              {pending.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: 40 }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
                  <div style={{ fontWeight: 600, color: '#0f2d5c' }}>No pending approvals</div>
                  <div style={{ color: '#64748b', fontSize: 14, marginTop: 4 }}>All goals have been reviewed.</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {pending.map(g => (
                    <div key={g.id} className="card-sm" style={{ borderLeft: '3px solid #2563eb' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <span style={{ fontWeight: 600 }}>{g.title}</span>
                            <span style={{ fontSize: 12, color: '#64748b' }}>by {g.owner_name}</span>
                          </div>
                          <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>{g.description}</div>
                          <div style={{ display: 'flex', gap: 14, fontSize: 12, color: '#64748b' }}>
                            <span>🏷 {g.thrust_area}</span>
                            <span>📐 {g.uom_type.toUpperCase()}</span>
                            {g.target_value && <span>🎯 {g.target_value}</span>}
                            <span style={{ fontWeight: 600, color: '#1a4480' }}>⚖ {g.weightage}%</span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                          <button className="btn btn-outline btn-sm" onClick={() => { setEditGoal(g); setEditField({ target_value: String(g.target_value || ''), weightage: String(g.weightage) }); }}>Edit & Approve</button>
                          <button className="btn btn-success btn-sm" onClick={() => updateGoalStatus(g.id, 'approved')} disabled={saving}>Approve</button>
                          <button className="btn btn-danger btn-sm" onClick={() => updateGoalStatus(g.id, 'rejected')} disabled={saving}>Reject</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {approved.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <div className="section-title">Approved Goals</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {approved.map(g => (
                      <div key={g.id} className="card-sm" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ flex: 1 }}>
                          <span style={{ fontWeight: 600, fontSize: 14 }}>{g.title}</span>
                          <span style={{ fontSize: 12, color: '#64748b', marginLeft: 8 }}>{g.owner_name} · {g.weightage}%</span>
                        </div>
                        <span className={`badge badge-${g.status}`}>{getStatusLabel(g.status)}</span>
                        {g.status === 'approved' && (
                          <button className="btn btn-sm" style={{ background: '#faf5ff', color: '#6d28d9', border: '1px solid #e9d5ff' }} onClick={() => updateGoalStatus(g.id, 'locked')} disabled={saving}>🔒 Lock</button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* CHECK-INS */}
          {view === 'checkins' && (
            <>
              {teamCheckins.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: 40 }}>
                  <div style={{ color: '#64748b', fontSize: 14 }}>No check-ins submitted yet by your team.</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {teamCheckins.map(c => (
                    <div key={c.id} className="card-sm" style={{ borderLeft: `3px solid ${(c.score || 0) >= 0.8 ? '#16a34a' : (c.score || 0) >= 0.5 ? '#d97706' : '#dc2626'}` }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, marginBottom: 4 }}>{c.goal_title}</div>
                          <div style={{ display: 'flex', gap: 14, fontSize: 13, color: '#64748b', flexWrap: 'wrap' }}>
                            <span>👤 {c.owner_name}</span>
                            <span>Q: {c.quarter.toUpperCase()}</span>
                            <span>Actual: <strong>{c.actual_value ?? '—'}</strong></span>
                            <span className={`badge badge-${c.status}`}>{getStatusLabel(c.status)}</span>
                            <span>Score: <strong style={{ color: (c.score || 0) >= 0.8 ? '#16a34a' : '#d97706' }}>{((c.score || 0) * 100).toFixed(0)}%</strong></span>
                          </div>
                          {c.manager_comment && (
                            <div style={{ marginTop: 6, fontSize: 12, color: '#1e40af', background: '#eff6ff', padding: '5px 10px', borderRadius: 6 }}>
                              💬 {c.manager_comment}
                            </div>
                          )}
                        </div>
                        <button className="btn btn-outline btn-sm" onClick={() => { setCommentGoal(c); setComment(c.manager_comment || ''); }}>
                          {c.manager_comment ? 'Edit Comment' : 'Add Comment'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* TEAM */}
          {view === 'team' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {byEmployee.map(m => (
                <div key={m.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{m.name}</div>
                      <div style={{ fontSize: 13, color: '#64748b' }}>{m.department} · {m.email}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '4px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600 }}>{m.goals.length} goals</span>
                    </div>
                  </div>
                  {m.goals.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {m.goals.map((g: Goal) => {
                        const ci = m.checkins.find((c: CheckIn) => c.goal_id === g.id);
                        return (
                          <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: '#f8fafc', borderRadius: 8 }}>
                            <div style={{ flex: 1, fontSize: 13 }}>
                              <span style={{ fontWeight: 500 }}>{g.title}</span>
                              <span style={{ color: '#64748b', marginLeft: 8 }}>{g.weightage}%</span>
                            </div>
                            <span className={`badge badge-${g.status}`}>{getStatusLabel(g.status)}</span>
                            {ci && <span style={{ fontSize: 12, color: (ci.score || 0) >= 0.8 ? '#16a34a' : '#d97706', fontWeight: 600 }}>Q1: {((ci.score || 0) * 100).toFixed(0)}%</span>}
                          </div>
                        );
                      })}
                    </div>
                  ) : <div style={{ fontSize: 13, color: '#64748b' }}>No goals added yet.</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Edit & Approve Modal */}
      {editGoal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setEditGoal(null)}>
          <div className="modal">
            <div className="modal-title">Review Goal — {editGoal.title}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#f8fafc', borderRadius: 8, padding: 14, fontSize: 13, color: '#64748b' }}>
                <div><strong>Employee:</strong> {editGoal.owner_name}</div>
                <div><strong>Thrust Area:</strong> {editGoal.thrust_area}</div>
                <div><strong>UoM:</strong> {editGoal.uom_type.toUpperCase()}</div>
                {editGoal.description && <div><strong>Description:</strong> {editGoal.description}</div>}
              </div>
              <div className="form-group">
                <label className="form-label">Target Value (editable)</label>
                <input className="form-input" type="number" value={editField.target_value} onChange={e => setEditField(p => ({ ...p, target_value: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Weightage % (editable)</label>
                <input className="form-input" type="number" min="10" max="100" value={editField.weightage} onChange={e => setEditField(p => ({ ...p, weightage: e.target.value }))} />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
                <button className="btn btn-outline" onClick={() => setEditGoal(null)}>Cancel</button>
                <button className="btn btn-danger" onClick={() => updateGoalStatus(editGoal.id, 'rejected')} disabled={saving}>Reject</button>
                <button className="btn btn-success" onClick={() => updateGoalStatus(editGoal.id, 'approved', { target_value: Number(editField.target_value), weightage: Number(editField.weightage) })} disabled={saving}>Approve with Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Comment Modal */}
      {commentGoal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setCommentGoal(null)}>
          <div className="modal">
            <div className="modal-title">Add Check-in Comment</div>
            <div style={{ marginBottom: 14, padding: 12, background: '#f8fafc', borderRadius: 8, fontSize: 13, color: '#64748b' }}>
              <div><strong>{commentGoal.goal_title}</strong></div>
              <div>Employee: {commentGoal.owner_name} · Q{commentGoal.quarter.slice(1)} · Score: {((commentGoal.score || 0) * 100).toFixed(0)}%</div>
            </div>
            <form onSubmit={saveComment} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Your Comment</label>
                <textarea className="form-textarea" value={comment} onChange={e => setComment(e.target.value)} placeholder="Provide structured feedback on this check-in…" />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setCommentGoal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>Save Comment</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
