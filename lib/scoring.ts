/**
 * Compute progress score (0–1) based on UoM type
 */
export function computeScore(
  uomType: 'min' | 'max' | 'timeline' | 'zero',
  targetValue: number | null,
  targetDate: string | null,
  actualValue: number | null,
  actualDate: string | null
): number {
  switch (uomType) {
    case 'min': {
      // Higher actual is better (e.g. revenue, units sold)
      if (!targetValue || !actualValue) return 0;
      return Math.min(actualValue / targetValue, 1);
    }
    case 'max': {
      // Lower actual is better (e.g. cost, defects)
      if (!targetValue || !actualValue || actualValue === 0) return 0;
      return Math.min(targetValue / actualValue, 1);
    }
    case 'timeline': {
      // Task completed on or before deadline
      if (!targetDate) return 0;
      if (!actualDate) return 0;
      const deadline = new Date(targetDate).getTime();
      const completion = new Date(actualDate).getTime();
      return completion <= deadline ? 1 : 0;
    }
    case 'zero': {
      // Binary: achieve exactly zero
      if (actualValue === null) return 0;
      return actualValue === 0 ? 1 : 0;
    }
    default:
      return 0;
  }
}

export function scoreToPercent(score: number): number {
  return Math.round(score * 100);
}

export function getScoreColor(score: number): string {
  if (score >= 0.8) return '#16a34a';
  if (score >= 0.5) return '#d97706';
  return '#dc2626';
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    draft: '#6b7280',
    submitted: '#2563eb',
    approved: '#16a34a',
    rejected: '#dc2626',
    locked: '#7c3aed',
    not_started: '#6b7280',
    on_track: '#16a34a',
    completed: '#0891b2',
    at_risk: '#dc2626',
  };
  return map[status] || '#6b7280';
}

export function getStatusLabel(status: string): string {
  const map: Record<string, string> = {
    draft: 'Draft',
    submitted: 'Submitted',
    approved: 'Approved',
    rejected: 'Rejected',
    locked: 'Locked',
    not_started: 'Not Started',
    on_track: 'On Track',
    completed: 'Completed',
    at_risk: 'At Risk',
    goal_setting: 'Goal Setting',
    q1: 'Q1 Check-in',
    q2: 'Q2 Check-in',
    q3: 'Q3 Check-in',
    q4: 'Q4 Check-in',
    closed: 'Closed',
  };
  return map[status] || status;
}
