import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { SessionProvider } from 'next-auth/react';
import { auth } from '@/auth';
import { Toaster } from 'react-hot-toast';

const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'WebDorm - Система управління гуртожитком ЖПУ',
  description:
    'Цифрова система управління гуртожитком Житомирського Політехнічного Університету. Управління кімнатами, мешканцями, заявками та платежами.',
  keywords: 'гуртожиток, ЖПУ, Житомир, управління, студенти',
  icons: {
    icon: '/favicon.png',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  return (
    <html lang="uk" className={inter.variable} suppressHydrationWarning data-scroll-behavior="smooth">
      <body className="min-h-screen bg-gray-950 text-gray-100 antialiased" suppressHydrationWarning>
        <SessionProvider session={session}>
          <Toaster position="bottom-right" toastOptions={{
            style: { background: '#1f2937', color: '#f3f4f6', border: '1px solid #374151' },
            success: { iconTheme: { primary: '#818cf8', secondary: '#1f2937' } }
          }} />
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}
