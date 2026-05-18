import { NextRequest, NextResponse } from 'next/server';
import { db, initDB } from '@/lib/db';
import { getSession } from '@/lib/session';
import { computeScore } from '@/lib/scoring';

export async function GET(req: NextRequest) {
  try {
    await initDB();
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const goalId = searchParams.get('goalId');
    const userId = searchParams.get('userId');

    let sql = '';
    let args: (string | number)[] = [];

    if (goalId) {
      sql = 'SELECT * FROM checkins WHERE goal_id = ? ORDER BY quarter';
      args = [Number(goalId)];
    } else if (userId) {
      const targetId = userId === 'me' ? session.id : Number(userId);
      sql = `SELECT c.*, g.title as goal_title, g.weightage, g.uom_type
             FROM checkins c JOIN goals g ON c.goal_id = g.id
             WHERE g.owner_id = ? ORDER BY g.id, c.quarter`;
      args = [targetId];
    } else if (session.role === 'admin') {
      sql = `SELECT c.*, g.title as goal_title, g.weightage, g.uom_type, u.name as owner_name
             FROM checkins c JOIN goals g ON c.goal_id = g.id JOIN users u ON g.owner_id = u.id
             ORDER BY u.name, g.id, c.quarter`;
      args = [];
    } else {
      sql = `SELECT c.*, g.title as goal_title, g.weightage, g.uom_type, u.name as owner_name
             FROM checkins c JOIN goals g ON c.goal_id = g.id JOIN users u ON g.owner_id = u.id
             WHERE g.approver_id = ? ORDER BY u.name, g.id, c.quarter`;
      args = [session.id];
    }

    const result = await db.execute({ sql, args });
    return NextResponse.json(result.rows);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await initDB();
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { goal_id, quarter, actual_value, actual_date, status } = body;

    const goalResult = await db.execute({ sql: 'SELECT * FROM goals WHERE id = ?', args: [goal_id] });
    if (!goalResult.rows.length) return NextResponse.json({ error: 'Goal not found' }, { status: 404 });
    const goal = goalResult.rows[0];

    if (goal.owner_id !== session.id && session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const score = computeScore(
      goal.uom_type as 'min' | 'max' | 'timeline' | 'zero',
      goal.target_value as number | null,
      goal.target_date as string | null,
      actual_value ?? null,
      actual_date ?? null
    );

    const existing = await db.execute({
      sql: 'SELECT id FROM checkins WHERE goal_id = ? AND quarter = ?',
      args: [goal_id, quarter],
    });

    if (existing.rows.length > 0) {
      await db.execute({
        sql: `UPDATE checkins SET actual_value=?, actual_date=?, status=?, score=?, updated_at=datetime('now') WHERE goal_id=? AND quarter=?`,
        args: [actual_value ?? null, actual_date ?? null, status, score, goal_id, quarter],
      });
    } else {
      await db.execute({
        sql: `INSERT INTO checkins (goal_id, quarter, actual_value, actual_date, status, score) VALUES (?,?,?,?,?,?)`,
        args: [goal_id, quarter, actual_value ?? null, actual_date ?? null, status, score],
      });
    }

    return NextResponse.json({ success: true, score });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await initDB();
    const session = await getSession();
    if (!session || (session.role !== 'manager' && session.role !== 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const { checkin_id, manager_comment } = await req.json();
    await db.execute({
      sql: `UPDATE checkins SET manager_comment=?, updated_at=datetime('now') WHERE id=?`,
      args: [manager_comment, checkin_id],
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
