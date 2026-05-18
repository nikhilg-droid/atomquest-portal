import { cookies } from 'next/headers';

export interface Session {
  id: number;
  name: string;
  email: string;
  role: 'employee' | 'manager' | 'admin';
  department: string;
  manager_id: number | null;
}

export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get('session')?.value;
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, 'base64').toString('utf-8')) as Session;
  } catch {
    return null;
  }
}

export function encodeSession(user: Session): string {
  return Buffer.from(JSON.stringify(user)).toString('base64');
}
