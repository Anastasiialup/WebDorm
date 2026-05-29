import NextAuth, { NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';

const API = (
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_ENDPOINT ||
  'http://localhost:3000/'
).replace(/\/?$/, '/');

function apiUrl(path: string) {
  return `${API}${path.replace(/^\//, '')}`;
}

export const authConfig: NextAuthConfig = {
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),

    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        recaptchaToken: { label: 'reCAPTCHA', type: 'text' },
        accessToken: { label: 'Access Token', type: 'text' },
        refreshToken: { label: 'Refresh Token', type: 'text' },
        userId: { label: 'User ID', type: 'text' },
        role: { label: 'Role', type: 'text' },
        name: { label: 'Name', type: 'text' },
        image: { label: 'Image', type: 'text' },
      },
      async authorize(credentials) {
        // Session bootstrap after client already called POST /api/auth/login (reCAPTCHA used once)
        if (credentials?.accessToken && credentials?.userId) {
          try {
            const res = await fetch(apiUrl('api/auth/me'), {
              headers: {
                Authorization: `Bearer ${credentials.accessToken}`,
              },
            });
            if (!res.ok) return null;

            const profile = await res.json();
            return {
              id: String(credentials.userId),
              email: (credentials.email as string) || profile.email,
              name: (credentials.name as string) || profile.name || profile.email,
              image: (credentials.image as string) || profile.avatarUrl,
              role: (credentials.role as string) || profile.role,
              accessToken: credentials.accessToken as string,
              refreshToken: credentials.refreshToken as string,
            };
          } catch {
            return null;
          }
        }

        return null;
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role;
        token.accessToken = (user as { accessToken?: string }).accessToken;
        token.refreshToken = (user as { refreshToken?: string }).refreshToken;
      }

      if (account?.provider === 'google' && account.id_token) {
        try {
          const res = await fetch(apiUrl('api/auth/google/token'), {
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
          /* ignore */
        }
      }

      return token;
    },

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
