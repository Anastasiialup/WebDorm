import NextAuth, { NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';

const API = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_ENDPOINT || 'http://localhost:3000/';

export const authConfig: NextAuthConfig = {
  providers: [
    // ─────────────────────────────────────────
    // Google OAuth
    // ─────────────────────────────────────────
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),

    // ─────────────────────────────────────────
    // Email / Password (Credentials)
    // ─────────────────────────────────────────
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        try {
          const res = await fetch(`${API}api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
            }),
          });

          if (!res.ok) return null;

          const data = await res.json();

          return {
            id: data.user.id,
            email: data.user.email,
            name: `${data.user.firstName ?? ''} ${data.user.lastName ?? ''}`.trim(),
            image: data.user.avatarUrl,
            role: data.user.role,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
          };
        } catch {
          return null;
        }
      },
    }),
  ],

  callbacks: {
    // ─────────────────────────────────────────
    // Called whenever a JWT is created/updated
    // ─────────────────────────────────────────
    async jwt({ token, user, account }) {
      // Initial sign-in
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.accessToken = (user as any).accessToken;
        token.refreshToken = (user as any).refreshToken;
      }

      // Google sign-in — exchange Google token for our backend JWT
      if (account?.provider === 'google' && account.id_token) {
        try {
          const res = await fetch(`${API}api/auth/google/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: account.id_token }),
          });
          if (res.ok) {
            const data = await res.json();
            token.id = data.user.id;
            token.role = data.user.role;
            token.accessToken = data.accessToken;
            token.refreshToken = data.refreshToken;
          }
        } catch {
          // silently fall through; token remains minimal
        }
      }

      return token;
    },

    // ─────────────────────────────────────────
    // Exposes token data to the session object
    // ─────────────────────────────────────────
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.accessToken = token.accessToken as string;
        session.refreshToken = token.refreshToken as string;
      }
      return session;
    },
  },

  pages: {
    signIn: '/auth/login',
    error: '/auth/error',
  },

  session: { strategy: 'jwt' },
  secret: process.env.AUTH_SECRET,
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
