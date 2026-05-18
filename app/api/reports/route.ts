import { NextRequest, NextResponse } from 'next/server';
import { db, initDB } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function GET(req: NextRequest) {
  try {
    await initDB();
    const session = await getSession();
    if (!session || (session.role !== 'admin' && session.role !== 'manager')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'goals';
    const cycleId = searchParams.get('cycleId') || '1';

    if (type === 'audit') {
      const result = await db.execute({
        sql: `SELECT al.*, g.title as goal_title, u.name as changed_by_name
              FROM audit_logs al
              JOIN goals g ON al.goal_id = g.id
              JOIN users u ON al.changed_by = u.id
              ORDER BY al.changed_at DESC`,
        args: [],
      });
      return NextResponse.json(result.rows);
    }

    if (type === 'completion') {
      const result = await db.execute({
        sql: `SELECT u.name, u.department,
                COUNT(DISTINCT g.id) as total_goals,
                COUNT(DISTINCT CASE WHEN g.status = 'locked' THEN g.id END) as locked_goals,
                COUNT(DISTINCT c.id) as total_checkins,
                ROUND(AVG(c.score) * 100, 1) as avg_score
              FROM users u
              LEFT JOIN goals g ON g.owner_id = u.id AND g.cycle_id = ?
              LEFT JOIN checkins c ON c.goal_id = g.id
              WHERE u.role = 'employee'
              GROUP BY u.id, u.name, u.department
              ORDER BY u.name`,
        args: [Number(cycleId)],
      });
      return NextResponse.json(result.rows);
    }

    // Default: full goals + checkins export as CSV
    const result = await db.execute({
      sql: `SELECT u.name as employee, u.department,
              g.thrust_area, g.title as goal_title, g.uom_type,
              g.target_value, g.weightage, g.status as goal_status,
              c.quarter, c.actual_value, c.status as checkin_status,
              ROUND(c.score * 100, 1) as score_pct, c.manager_comment
            FROM goals g
            JOIN users u ON g.owner_id = u.id
            LEFT JOIN checkins c ON c.goal_id = g.id
            WHERE g.cycle_id = ?
            ORDER BY u.name, g.id, c.quarter`,
      args: [Number(cycleId)],
    });

    if (searchParams.get('format') === 'csv') {
      const rows = result.rows;
      if (!rows.length) return new NextResponse('No data', { status: 404 });

      const headers = Object.keys(rows[0]);
      const csv = [
        headers.join(','),
        ...rows.map(row =>
          headers.map(h => {
            const v = row[h];
            if (v === null || v === undefined) return '';
            const s = String(v);
            return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
          }).join(',')
        )
      ].join('\n');

      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="atomquest_report_${cycleId}.csv"`,
        },
      });
    }

    return NextResponse.json(result.rows);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
