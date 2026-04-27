import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { SessionProvider } from 'next-auth/react';
import { auth } from '@/auth';

const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'WebDorm — Система управління гуртожитком ЖПУ',
  description:
    'Цифрова система управління гуртожитком Житомирського Політехнічного Університету. Управління кімнатами, мешканцями, заявками та платежами.',
  keywords: 'гуртожиток, ЖПУ, Житомир, управління, студенти',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  return (
    <html lang="uk" className={inter.variable}>
      <body className="min-h-screen bg-gray-950 text-gray-100 antialiased">
        <SessionProvider session={session}>{children}</SessionProvider>
      </body>
    </html>
  );
}
