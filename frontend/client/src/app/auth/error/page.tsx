'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

const errors: Record<string, string> = {
  Configuration: 'Помилка конфігурації сервера.',
  AccessDenied: 'Доступ заборонено.',
  Verification: 'Посилання для підтвердження застаріло.',
  Default: 'Виникла помилка під час входу.',
};

export default function AuthErrorPage() {
  const searchParams = useSearchParams();
  const errorCode = searchParams.get('error') || 'Default';
  const message = errors[errorCode] ?? errors.Default;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950 px-4">
      <div className="card p-10 max-w-md w-full text-center animate-fade-in">
        <div className="text-5xl mb-4">⚠️</div>
        <h1 className="text-xl font-bold text-gray-100 mb-2">Помилка аутентифікації</h1>
        <p className="text-gray-400 text-sm mb-6">{message}</p>
        <Link href="/auth/login" className="btn-primary">
          Спробувати знову
        </Link>
      </div>
    </div>
  );
}
