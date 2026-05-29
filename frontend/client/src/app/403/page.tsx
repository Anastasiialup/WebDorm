import Link from 'next/link';

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-6">
      <div className="card p-10 max-w-md text-center space-y-4">
        <div className="text-5xl">🚫</div>
        <h1 className="text-2xl font-bold text-white">Доступ заборонено</h1>
        <p className="text-gray-400 text-sm">
          У вашого акаунта немає прав для перегляду цієї сторінки.
        </p>
        <Link href="/dashboard" className="btn-primary inline-block">
          На панель керування
        </Link>
      </div>
    </div>
  );
}
