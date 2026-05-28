import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { PieChart, BarChart, AreaChart } from '@/components/Charts';

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect('/auth/login');

  const { user } = session;
  const roleLabel: Record<string, string> = {
    ADMIN: 'Адміністратор',
    STUDENT: 'Студент',
    ACCOUNTANT: 'Бухгалтер',
    MASTER: 'Майстер',
    WATCHMAN: 'Вахтер',
  };

  // Fetch statistics based on role
  let stats: any = null;
  try {
    if (user.role === 'ADMIN' || user.role === 'WATCHMAN') {
      stats = await apiFetch<any>('api/admin/stats/dormitory');
    } else if (user.role === 'ACCOUNTANT') {
      stats = await apiFetch<any>('api/admin/stats/finance');
    } else if (user.role === 'MASTER') {
      stats = await apiFetch<any>('api/admin/stats/maintenance');
    }
  } catch (error) {
    console.error('Failed to fetch stats:', error);
  }

  // Format charts data
  const roomChartData = stats?.rooms?.counts
    ? [
        { label: 'Вільні місця', value: stats.rooms.vacantBeds || 0, color: '#10b981' },
        { label: 'Зайняті місця', value: stats.rooms.occupiedBeds || 0, color: '#8b5cf6' },
        { label: 'В ремонті', value: stats.rooms.counts.MAINTENANCE * 2 || 0, color: '#f43f5e' }, // approximation of beds in maintenance rooms
      ]
    : [];

  const maintenanceCatData = stats?.maintenance?.categoryCounts
    ? [
        { label: 'Електрика', value: stats.maintenance.categoryCounts.ELECTRICAL || 0 },
        { label: 'Сантехніка', value: stats.maintenance.categoryCounts.PLUMBING || 0 },
        { label: 'Меблі', value: stats.maintenance.categoryCounts.FURNITURE || 0 },
        { label: 'Опалення', value: stats.maintenance.categoryCounts.HEATING || 0 },
        { label: 'Інше', value: stats.maintenance.categoryCounts.OTHER || 0 },
      ]
    : [];

  const paymentStatusData = stats?.statusStats
    ? [
        { label: 'Сплачені', value: stats.statusStats.PAID?.count || 0 },
        { label: 'Очікують', value: stats.statusStats.PENDING?.count || 0 },
        { label: 'Борги', value: stats.statusStats.OVERDUE?.count || 0 },
      ]
    : [];

  const paymentTrendData = stats?.monthlyTrends || [];

  const masterStatusData = stats?.statusCounts
    ? [
        { label: 'Відкриті', value: stats.statusCounts.OPEN || 0 },
        { label: 'В роботі', value: stats.statusCounts.IN_PROGRESS || 0 },
        { label: 'Вирішені', value: stats.statusCounts.RESOLVED || 0 },
        { label: 'Закриті', value: stats.statusCounts.CLOSED || 0 },
      ]
    : [];

  return (
    <div className="min-h-screen bg-gray-950">
      {/* ── Sidebar + layout shell ─ to be built in next module ── */}
      <div className="py-12 px-6 flex items-center justify-center flex-col gap-4 animate-fade-in">
        <div className="card p-10 max-w-4xl w-full text-center">
          <div className="flex justify-center mb-6">
            <a href="/" title="Перейти на головну сторінку">
              <img src="/Logo.png" alt="WebDorm Logo" className="h-16 w-auto hover:scale-105 transition-all cursor-pointer drop-shadow-lg" />
            </a>
          </div>
          <h1 className="text-2xl font-bold gradient-text mb-2">
            Привіт, {user.name ?? user.email}!
          </h1>
          <p className="text-gray-400 text-sm mb-6">
            Ви увійшли як{' '}
            <span className="badge badge-purple">{roleLabel[user.role] ?? user.role}</span>
          </p>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 text-left">
            {/* Common for all roles */}
            <a href="/dashboard/profile" className="card-hover p-4">
              <div className="text-2xl mb-2">👤</div>
              <div className="font-medium text-sm">Мій кабінет</div>
            </a>
            <a href="/dashboard/plans" className="card-hover p-4 border-emerald-500/30 bg-emerald-500/5">
              <div className="text-2xl mb-2">🗺️</div>
              <div className="font-medium text-sm text-emerald-400">{user.role === 'STUDENT' ? 'План гуртожитку' : 'Плани гуртожитків'}</div>
            </a>
            <a href="/dashboard/info" className="card-hover p-4 border-blue-500/30 bg-blue-500/5">
              <div className="text-2xl mb-2">ℹ️</div>
              <div className="font-medium text-sm text-blue-400">Інформація та Підтримка</div>
            </a>

            {user.role === 'ADMIN' && (
              <>
                <a href="/admin/dormitories" className="card-hover p-4">
                  <div className="text-2xl mb-2">🏢</div>
                  <div className="font-medium text-sm">Гуртожитки</div>
                </a>
                <a href="/admin/rooms" className="card-hover p-4">
                  <div className="text-2xl mb-2">🏠</div>
                  <div className="font-medium text-sm">Житлові кімнати</div>
                </a>
                <a href="/admin/inventory" className="card-hover p-4">
                  <div className="text-2xl mb-2">📦</div>
                  <div className="font-medium text-sm">Інвентар</div>
                </a>
                <a href="/admin/rooms/common" className="card-hover p-4 border-indigo-500/30 bg-indigo-500/5">
                  <div className="text-2xl mb-2">🏋️</div>
                  <div className="font-medium text-sm text-indigo-300">Спільні приміщення</div>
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
                <a href="/admin/staff" className="card-hover p-4">
                  <div className="text-2xl mb-2">👔</div>
                  <div className="font-medium text-sm">Персонал</div>
                </a>
              </>
            )}
            {user.role === 'STUDENT' && (
              <>
                <a href="/dashboard/payments" className="card-hover p-4 border-emerald-500/30 bg-emerald-500/5">
                  <div className="text-2xl mb-2">💳</div>
                  <div className="font-medium text-sm text-emerald-400">Оплата</div>
                </a>
                <a href="/dashboard/applications" className="card-hover p-4">
                  <div className="text-2xl mb-2">📝</div>
                  <div className="font-medium text-sm">Мої заяви</div>
                </a>
                <a href="/dashboard/bookings" className="card-hover p-4">
                  <div className="text-2xl mb-2">📅</div>
                  <div className="font-medium text-sm">Бронювання</div>
                </a>
                <a href="/maintenance" className="card-hover p-4">
                  <div className="text-2xl mb-2">🔧</div>
                  <div className="font-medium text-sm">Тех. заявки</div>
                </a>
                <a href="/announcements" className="card-hover p-4">
                  <div className="text-2xl mb-2">📢</div>
                  <div className="font-medium text-sm">Оголошення</div>
                </a>
                <a href="/dashboard/pass" className="card-hover p-4 border-indigo-500/30 bg-indigo-500/5">
                  <div className="text-2xl mb-2">🎫</div>
                  <div className="font-medium text-sm text-indigo-300">Перепустка</div>
                </a>
              </>
            )}
            {user.role === 'ACCOUNTANT' && (
              <>
                <a href="/admin/finance" className="card-hover p-4 border-indigo-500/30 bg-indigo-500/5">
                  <div className="text-2xl mb-2">💳</div>
                  <div className="font-medium text-sm text-indigo-300">Оплата</div>
                </a>
                <a href="/admin/finance/reports" className="card-hover p-4 border-emerald-500/30 bg-emerald-500/5">
                  <div className="text-2xl mb-2">📊</div>
                  <div className="font-medium text-sm text-emerald-300">Звіти</div>
                </a>
                <a href="/admin/finance/debtors" className="card-hover p-4 border-rose-500/30 bg-rose-500/5">
                  <div className="text-2xl mb-2">🚨</div>
                  <div className="font-medium text-sm text-rose-300">Боржники</div>
                </a>
              </>
            )}
            {user.role === 'MASTER' && (
              <a href="/admin/maintenance" className="card-hover p-4 col-span-2">
                <div className="text-2xl mb-2">🔧</div>
                <div className="font-medium text-sm">Технічні заявки</div>
              </a>
            )}
            {user.role === 'WATCHMAN' && (
              <>
                <a href="/admin/residents" className="card-hover p-4">
                  <div className="text-2xl mb-2">👥</div>
                  <div className="font-medium text-sm">Мешканці</div>
                </a>
                <a href="/admin/rooms" className="card-hover p-4">
                  <div className="text-2xl mb-2">🏠</div>
                  <div className="font-medium text-sm">Житлові кімнати</div>
                </a>
                <a href="/admin/announcements" className="card-hover p-4">
                  <div className="text-2xl mb-2">📢</div>
                  <div className="font-medium text-sm">Оголошення</div>
                </a>
                <a href="/dashboard/plans" className="card-hover p-4 border-emerald-500/30 bg-emerald-500/5">
                  <div className="text-2xl mb-2">🗺️</div>
                  <div className="font-medium text-sm text-emerald-400">Перегляд плану</div>
                </a>
                <a href="/admin/floors" className="card-hover p-4">
                  <div className="text-2xl mb-2">🏢</div>
                  <div className="font-medium text-sm">Поверхи та plan</div>
                </a>
                <a href="/admin/inventory" className="card-hover p-4">
                  <div className="text-2xl mb-2">📦</div>
                  <div className="font-medium text-sm">Інвентар</div>
                </a>
                <a href="/admin/rooms/common" className="card-hover p-4 border-indigo-500/30 bg-indigo-500/5">
                  <div className="text-2xl mb-2">🏋️</div>
                  <div className="font-medium text-sm text-indigo-300">Спільні приміщення</div>
                </a>
              </>
            )}
          </div>

          {/* ─── ANALYTICS / CHARTS SECTION ─── */}
          {stats && (
            <div className="mt-12 text-left border-t border-gray-800 pt-8 animate-fade-in">
              <h2 className="text-xl font-bold text-gray-100 mb-6 flex items-center gap-2">
                📊 Аналітика та статистика
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {(user.role === 'ADMIN' || user.role === 'WATCHMAN') && (
                  <>
                    <PieChart
                      title="Завантаженість кімнат (ліжко-місця)"
                      data={roomChartData}
                    />
                    <BarChart
                      title="Заявки на ремонт за категоріями"
                      data={maintenanceCatData}
                      color="#3b82f6"
                    />
                  </>
                )}

                {user.role === 'ACCOUNTANT' && (
                  <>
                    <BarChart
                      title="Кількість платежів за статусами"
                      data={paymentStatusData}
                      color="#a855f7"
                    />
                    <AreaChart
                      title="Динаміка збору платежів (грн за останні 6 місяців)"
                      data={paymentTrendData}
                      color="#10b981"
                    />
                  </>
                )}

                {user.role === 'MASTER' && (
                  <>
                    <BarChart
                      title="Статуси моїх призначених ремонтів"
                      data={masterStatusData}
                      color="#f43f5e"
                    />
                    <PieChart
                      title="Категорії призначених ремонтів"
                      data={[
                        { label: 'Електрика', value: stats.categoryCounts?.ELECTRICAL || 0, color: '#f59e0b' },
                        { label: 'Сантехніка', value: stats.categoryCounts?.PLUMBING || 0, color: '#06b6d4' },
                        { label: 'Меблі', value: stats.categoryCounts?.FURNITURE || 0, color: '#8b5cf6' },
                        { label: 'Опалення', value: stats.categoryCounts?.HEATING || 0, color: '#ef4444' },
                        { label: 'Інше', value: stats.categoryCounts?.OTHER || 0, color: '#6b7280' },
                      ]}
                    />
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
