import { auth } from '@/auth';
import { NextResponse } from 'next/server';

const publicRoutes = ['/auth/login', '/auth/register', '/auth/error'];
const protectedRoutes = ['/dashboard', '/cabinet', '/admin', '/bookings', '/maintenance'];
const adminRoutes = ['/admin'];
const accountantRoutes = ['/admin/finance'];
const masterRoutes = ['/admin/maintenance'];

/** Routes watchman cannot access (staff CRUD, full dorm admin, finance, etc.) */
const watchmanBlockedPrefixes = [
  '/admin/staff',
  '/admin/dormitories',
  '/admin/applications',
  '/admin/finance',
  '/admin/maintenance',
];

export default auth((req) => {
  const { nextUrl, auth: session } = req;
  const isLoggedIn = !!session?.user;
  const userRole = session?.user?.role;
  const path = nextUrl.pathname;

  if (isLoggedIn && publicRoutes.some((r) => path.startsWith(r))) {
    return NextResponse.redirect(new URL('/dashboard', nextUrl));
  }

  if (!isLoggedIn && protectedRoutes.some((r) => path.startsWith(r))) {
    const loginUrl = new URL('/auth/login', nextUrl);
    loginUrl.searchParams.set('callbackUrl', path);
    return NextResponse.redirect(loginUrl);
  }

  if (path.startsWith('/admin') && userRole !== 'ADMIN') {
    if (accountantRoutes.some((r) => path.startsWith(r)) && userRole === 'ACCOUNTANT') {
      return NextResponse.next();
    }
    if (masterRoutes.some((r) => path.startsWith(r)) && userRole === 'MASTER') {
      return NextResponse.next();
    }
    if (userRole === 'WATCHMAN') {
      if (watchmanBlockedPrefixes.some((r) => path.startsWith(r))) {
        return NextResponse.redirect(new URL('/403', nextUrl));
      }
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL('/403', nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|public/).*)'],
};
