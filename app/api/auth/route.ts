import { NextRequest, NextResponse } from 'next/server';
import { db, initDB } from '@/lib/db';
import { encodeSession, Session } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    await initDB();
    const { email, password } = await req.json();

    const result = await db.execute({
      sql: 'SELECT * FROM users WHERE email = ? AND password = ?',
      args: [email, password],
    });

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const user = result.rows[0];
    const session: Session = {
      id: user.id as number,
      name: user.name as string,
      email: user.email as string,
      role: user.role as 'employee' | 'manager' | 'admin',
      department: user.department as string,
      manager_id: user.manager_id as number | null,
    };

    const res = NextResponse.json({ success: true, role: session.role });
    res.cookies.set('session', encodeSession(session), {
      httpOnly: true,
      path: '/',
      maxAge: 60 * 60 * 8,
    });
    return res;
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete('session');
  return res;
}
