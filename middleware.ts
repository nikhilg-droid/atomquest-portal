import { NextRequest, NextResponse } from 'next/server';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Only protect /dashboard routes
  if (!pathname.startsWith('/dashboard')) return NextResponse.next();

  const session = req.cookies.get('session')?.value;
  if (!session) {
    return NextResponse.redirect(new URL('/', req.url));
  }

  try {
    const user = JSON.parse(Buffer.from(session, 'base64').toString('utf-8'));
    const role = user.role;

    // Redirect to correct dashboard if accessing wrong one
    if (pathname.startsWith('/dashboard/employee') && role !== 'employee') {
      return NextResponse.redirect(new URL(`/dashboard/${role}`, req.url));
    }
    if (pathname.startsWith('/dashboard/manager') && role !== 'manager') {
      return NextResponse.redirect(new URL(`/dashboard/${role}`, req.url));
    }
    if (pathname.startsWith('/dashboard/admin') && role !== 'admin') {
      return NextResponse.redirect(new URL(`/dashboard/${role}`, req.url));
    }
    if (pathname === '/dashboard') {
      return NextResponse.redirect(new URL(`/dashboard/${role}`, req.url));
    }
  } catch {
    return NextResponse.redirect(new URL('/', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*'],
};
