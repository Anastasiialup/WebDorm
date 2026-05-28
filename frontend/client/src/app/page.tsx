import Link from 'next/link';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';

export default async function HomePage() {
  const session = await auth();
  // Allow logged-in users to view the info/landing page, but render appropriate navigation/buttons

  return (
    <main className="relative min-h-screen flex flex-col overflow-hidden">
      {/* ── Decorative background ────────── */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] rounded-full bg-indigo-600/15 blur-[140px]" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full bg-purple-600/15 blur-[120px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-blue-600/5 blur-[160px]" />
      </div>

      {/* ── Nav ──────────────────────────── */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-5 border-b border-gray-800/60 backdrop-blur-sm">
        <Link href="/" className="flex items-center">
          <img src="/logo.png" alt="WebDorm Logo" className="h-15 w-auto hover:opacity-80 transition-opacity" />
        </Link>
        <div className="flex items-center gap-3">
          {session?.user ? (
            <Link href="/dashboard" className="btn-primary">Панель керування</Link>
          ) : (
            <>
              <Link href="/auth/login" className="btn-ghost">Увійти</Link>
              <Link href="/auth/register" className="btn-primary">Зареєструватись</Link>
            </>
          )}
        </div>
      </nav>

      {/* ── Hero ─────────────────────────── */}
      <section className="relative z-10 flex flex-1 flex-col items-center justify-center text-center px-6 py-24 animate-fade-in">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-sm text-indigo-300 mb-8">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
          Житомирський Політехнічний Університет
        </div>

        <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-tight mb-6 max-w-3xl">
          Цифрова система управління{' '}
          <span className="gradient-text">гуртожитком</span>
        </h1>

        <p className="text-lg text-gray-400 max-w-xl mb-10 leading-relaxed">
          Зручне управління кімнатами, мешканцями, заявками на заселення, платежами,
          технічним обслуговуванням та бронюванням спільних приміщень — все в одному місці.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          {session?.user ? (
            <Link href="/dashboard" className="btn-primary px-7 py-3 text-base" style={{ backgroundColor: '#f965b9', borderColor: '#f965b9', color: '#fff' }}>
              Перейти до кабінету →
            </Link>
          ) : (
            <>
              <Link href="/auth/register" className="btn-primary px-7 py-3 text-base" style={{ backgroundColor: '#f965b9', borderColor: '#f965b9', color: '#fff' }}>
                Розпочати роботу →
              </Link>
              <Link href="/auth/login" className="btn-secondary px-7 py-3 text-base">
                Увійти до системи
              </Link>
            </>
          )}
        </div>
      </section>

      {/* ── Features ─────────────────────── */}
      <section className="relative z-10 px-8 pb-24">
        <div className="mx-auto max-w-5xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => (
            <div key={f.title} className="card-hover p-6 group">
              <div className="text-3xl mb-4">{f.icon}</div>
              <h3 className="font-semibold text-gray-100 mb-2">{f.title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Roles ────────────────────────── */}
      <section className="relative z-10 px-8 pb-24">
        <div className="mx-auto max-w-5xl">
          <h2 className="section-title text-center mb-2">Ролі в системі</h2>
          <p className="section-subtitle text-center mb-10">Кожен учасник має свій рівень доступу</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {roles.map((r) => (
              <div key={r.label} className="glass p-5 text-center">
                <div className="text-2xl mb-3">{r.icon}</div>
                <div className="font-semibold text-gray-200 text-sm mb-1">{r.label}</div>
                <div className="text-xs text-gray-500">{r.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────── */}
      <footer className="relative z-10 border-t border-gray-800/60 py-6 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} WebDorm · Житомирський Політехнічний Університет
      </footer>
    </main>
  );
}

const features = [
  { icon: '🏠', title: 'Управління кімнатами', desc: 'Повна інформація про кімнати, поверхи, заповненість та статус.' },
  { icon: '👥', title: 'Облік мешканців', desc: 'Профілі студентів, заявки на заселення, дати проживання.' },
  { icon: '💳', title: 'Платежі та нарахування', desc: 'Відстеження боргів, оплата оренди, фінансові звіти.' },
  { icon: '🔧', title: 'Технічні заявки', desc: 'Подача та відстеження заявок на ремонт і обслуговування.' },
  { icon: '📅', title: 'Бронювання приміщень', desc: 'Онлайн-бронювання спортзалу, пральні та інших зон.' },
  { icon: '📢', title: 'Оголошення', desc: 'Централізована дошка оголошень з категоріями та закріпленням.' },
];

const roles = [
  { icon: '🎓', label: 'Студент', desc: 'Особистий кабінет, заявки, платежі' },
  { icon: '👔', label: 'Адміністратор', desc: 'Повний доступ до всіх даних' },
  { icon: '💰', label: 'Бухгалтер', desc: 'Фінанси та звітність' },
  { icon: '🔨', label: 'Майстер', desc: 'Технічні заявки' },
];
