import { NextRequest, NextResponse } from 'next/server';
import { db, initDB } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function GET(req: NextRequest) {
  try {
    await initDB();
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    const cycleId = searchParams.get('cycleId') || '1';

    let sql = '';
    let args: (string | number)[] = [];

    if (session.role === 'admin') {
      sql = `SELECT g.*, u.name as owner_name, u.department, u2.name as approver_name
             FROM goals g
             JOIN users u ON g.owner_id = u.id
             LEFT JOIN users u2 ON g.approver_id = u2.id
             WHERE g.cycle_id = ?
             ORDER BY u.name, g.created_at`;
      args = [Number(cycleId)];
    } else if (session.role === 'manager') {
      sql = `SELECT g.*, u.name as owner_name, u.department, u2.name as approver_name
             FROM goals g
             JOIN users u ON g.owner_id = u.id
             LEFT JOIN users u2 ON g.approver_id = u2.id
             WHERE g.approver_id = ? AND g.cycle_id = ?
             ORDER BY u.name, g.created_at`;
      args = [session.id, Number(cycleId)];
    } else {
      const targetId = userId ? Number(userId) : session.id;
      sql = `SELECT g.*, u.name as owner_name, u.department
             FROM goals g
             JOIN users u ON g.owner_id = u.id
             WHERE g.owner_id = ? AND g.cycle_id = ?
             ORDER BY g.created_at`;
      args = [targetId, Number(cycleId)];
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
    const { title, description, thrust_area, uom_type, target_value, target_date, weightage, cycle_id, _override_user_id } = body;

    // Admin can push KPI to another user
    const ownerId = (session.role === 'admin' && _override_user_id) ? _override_user_id : session.id;

    if (Number(weightage) < 10) {
      return NextResponse.json({ error: 'Minimum weightage is 10%' }, { status: 400 });
    }

    // Validate: max 8 goals (skip for admin push)
    if (session.role !== 'admin') {
      const countResult = await db.execute({
        sql: 'SELECT COUNT(*) as count FROM goals WHERE owner_id = ? AND cycle_id = ?',
        args: [ownerId, cycle_id || 1],
      });
      if ((countResult.rows[0].count as number) >= 8) {
        return NextResponse.json({ error: 'Maximum 8 goals allowed per cycle' }, { status: 400 });
      }
    }

    // Get manager for this owner
    const managerResult = await db.execute({
      sql: 'SELECT manager_id FROM users WHERE id = ?',
      args: [ownerId],
    });
    const managerId = managerResult.rows[0]?.manager_id;

    const result = await db.execute({
      sql: `INSERT INTO goals (title, description, thrust_area, uom_type, target_value, target_date, weightage, status, owner_id, approver_id, cycle_id, is_shared)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [title, description || '', thrust_area, uom_type,
        target_value || null, target_date || null, weightage,
        session.role === 'admin' ? 'approved' : 'draft',
        ownerId, managerId || null, cycle_id || 1,
        session.role === 'admin' ? 1 : 0],
    });

    return NextResponse.json({ id: Number(result.lastInsertRowid) });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await initDB();
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { id, status, target_value, weightage, title, description } = body;

    // Fetch current goal
    const goalResult = await db.execute({ sql: 'SELECT * FROM goals WHERE id = ?', args: [id] });
    if (!goalResult.rows.length) return NextResponse.json({ error: 'Goal not found' }, { status: 404 });
    const goal = goalResult.rows[0];

    const isOwner = goal.owner_id === session.id;
    const isApprover = goal.approver_id === session.id;
    const isAdmin = session.role === 'admin';

    // Build update
    const updates: string[] = ['updated_at = datetime(\'now\')'];
    const args: (string | number | null)[] = [];

    if (status !== undefined && (isApprover || isAdmin)) {
      updates.push('status = ?'); args.push(status);
    }
    if (target_value !== undefined && (isApprover || isAdmin)) {
      // Audit log
      await db.execute({
        sql: 'INSERT INTO audit_logs (goal_id, changed_by, field, old_value, new_value) VALUES (?,?,?,?,?)',
        args: [id, session.id, 'target_value', String(goal.target_value), String(target_value)],
      });
      updates.push('target_value = ?'); args.push(target_value);
    }
    if (weightage !== undefined && (isApprover || isAdmin)) {
      await db.execute({
        sql: 'INSERT INTO audit_logs (goal_id, changed_by, field, old_value, new_value) VALUES (?,?,?,?,?)',
        args: [id, session.id, 'weightage', String(goal.weightage), String(weightage)],
      });
      updates.push('weightage = ?'); args.push(weightage);
    }
    if (title !== undefined && isOwner && goal.status === 'draft') {
      updates.push('title = ?'); args.push(title);
    }
    if (description !== undefined && isOwner && goal.status === 'draft') {
      updates.push('description = ?'); args.push(description);
    }

    args.push(id);
    await db.execute({ sql: `UPDATE goals SET ${updates.join(', ')} WHERE id = ?`, args });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await initDB();
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    const goalResult = await db.execute({ sql: 'SELECT * FROM goals WHERE id = ?', args: [Number(id)] });
    if (!goalResult.rows.length) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const goal = goalResult.rows[0];

    if (goal.owner_id !== session.id && session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (goal.status !== 'draft' && session.role !== 'admin') {
      return NextResponse.json({ error: 'Cannot delete submitted/approved goals' }, { status: 400 });
    }

    await db.execute({ sql: 'DELETE FROM goals WHERE id = ?', args: [Number(id)] });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
