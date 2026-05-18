import { NextRequest, NextResponse } from 'next/server';
import { db, initDB } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function GET(req: NextRequest) {
  try {
    await initDB();
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const role = searchParams.get('role');

    let sql = '';
    let args: (string | number)[] = [];

    if (session.role === 'admin') {
      sql = role
        ? 'SELECT id, name, email, role, department, manager_id FROM users WHERE role = ? ORDER BY name'
        : 'SELECT id, name, email, role, department, manager_id FROM users ORDER BY name';
      args = role ? [role] : [];
    } else if (session.role === 'manager') {
      sql = 'SELECT id, name, email, role, department FROM users WHERE manager_id = ? ORDER BY name';
      args = [session.id];
    } else {
      // Employees can get their own info
      sql = 'SELECT id, name, email, role, department, manager_id FROM users WHERE id = ?';
      args = [session.id];
    }

    const result = await db.execute({ sql, args });
    return NextResponse.json(result.rows);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
