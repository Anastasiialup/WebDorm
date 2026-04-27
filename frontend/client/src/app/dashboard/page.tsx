import { auth } from '@/auth';
import { redirect } from 'next/navigation';

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect('/auth/login');

  const { user } = session;
  const roleLabel: Record<string, string> = {
    ADMIN: 'Адміністратор',
    STUDENT: 'Студент',
    ACCOUNTANT: 'Бухгалтер',
    MASTER: 'Майстер',
  };

  return (
    <div className="min-h-screen bg-gray-950">
      {/* ── Sidebar + layout shell ─ to be built in next module ── */}
      <div className="flex items-center justify-center min-h-screen flex-col gap-4 animate-fade-in">
        <div className="card p-10 max-w-lg w-full text-center">
          <div className="text-5xl mb-4">👋</div>
          <h1 className="text-2xl font-bold gradient-text mb-2">
            Привіт, {user.name ?? user.email}!
          </h1>
          <p className="text-gray-400 text-sm mb-6">
            Ви увійшли як{' '}
            <span className="badge badge-purple">{roleLabel[user.role] ?? user.role}</span>
          </p>
          
          <div className="mb-8">
            <a href="/dashboard/profile" className="btn-secondary w-full">
              👤 Особистий кабінет (Налаштування)
            </a>
          </div>

          <div className="grid grid-cols-2 gap-3 text-left">
            {user.role === 'ADMIN' && (
              <>
                <a href="/admin/rooms" className="card-hover p-4">
                  <div className="text-2xl mb-2">🏠</div>
                  <div className="font-medium text-sm">Кімнати</div>
                </a>
                <a href="/admin/residents" className="card-hover p-4">
                  <div className="text-2xl mb-2">👥</div>
                  <div className="font-medium text-sm">Мешканці</div>
                </a>
                <a href="/admin/applications" className="card-hover p-4">
                  <div className="text-2xl mb-2">📋</div>
                  <div className="font-medium text-sm">Заявки</div>
                </a>
                <a href="/admin/announcements" className="card-hover p-4">
                  <div className="text-2xl mb-2">📢</div>
                  <div className="font-medium text-sm">Оголошення</div>
                </a>
              </>
            )}
            {user.role === 'STUDENT' && (
              <>
                <a href="/dashboard/profile" className="card-hover p-4">
                  <div className="text-2xl mb-2">👤</div>
                  <div className="font-medium text-sm">Мій кабінет</div>
                </a>
                <a href="/bookings" className="card-hover p-4">
                  <div className="text-2xl mb-2">📅</div>
                  <div className="font-medium text-sm">Бронювання</div>
                </a>
                <a href="/maintenance" className="card-hover p-4">
                  <div className="text-2xl mb-2">🔧</div>
                  <div className="font-medium text-sm">Заявки</div>
                </a>
                <a href="/announcements" className="card-hover p-4">
                  <div className="text-2xl mb-2">📢</div>
                  <div className="font-medium text-sm">Оголошення</div>
                </a>
              </>
            )}
            {user.role === 'ACCOUNTANT' && (
              <>
                <a href="/admin/finance" className="card-hover p-4">
                  <div className="text-2xl mb-2">💳</div>
                  <div className="font-medium text-sm">Фінанси</div>
                </a>
                <a href="/admin/finance/reports" className="card-hover p-4">
                  <div className="text-2xl mb-2">📊</div>
                  <div className="font-medium text-sm">Звіти</div>
                </a>
              </>
            )}
            {user.role === 'MASTER' && (
              <a href="/admin/maintenance" className="card-hover p-4 col-span-2">
                <div className="text-2xl mb-2">🔧</div>
                <div className="font-medium text-sm">Технічні заявки</div>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
