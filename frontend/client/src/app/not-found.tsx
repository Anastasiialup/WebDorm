import Link from "next/link";

export default function NotFound() {
  return (
    <main className="relative min-h-screen flex flex-col justify-between overflow-hidden bg-gray-950">
      {/* ── Decorative background ────────── */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] rounded-full bg-indigo-600/10 blur-[130px]" />
        <div className="absolute bottom-1/4 right-1/4 w-[350px] h-[350px] rounded-full bg-purple-600/10 blur-[110px]" />
      </div>

      {/* Empty header for layout balance */}
      <div className="h-10 relative z-10" />

      {/* ── Content ──────────────────────── */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-6 animate-fade-in my-auto">
        {/* Logo redirecting to home */}
        <div className="mb-8">
          <Link href="/" title="Повернутися на головну">
            <img
              src="/logo.png"
              alt="WebDorm Logo"
              className="h-16 w-auto hover:scale-105 transition-all duration-300 drop-shadow-[0_0_15px_rgba(168,85,247,0.2)]"
            />
          </Link>
        </div>

        {/* 404 Code */}
        <h1 className="text-8xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 mb-4 animate-pulse">
          404
        </h1>

        {/* Message */}
        <h2 className="text-2xl font-bold text-gray-100 mb-3">
          Упс! Сторінку не знайдено
        </h2>

        <p className="text-gray-400 max-w-md mb-8 text-sm leading-relaxed">
          Схоже, адреса, за якою ви перейшли, застаріла, не існує або була перенесена на нове місце.
        </p>

        {/* Actions */}
        <div className="flex gap-4">
          <Link
            href="/"
            className="btn-primary px-6 py-2.5 text-sm"
            style={{ backgroundColor: "#f965b9", borderColor: "#f965b9", color: "#fff" }}
          >
            Повернутися на головну
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 py-6 text-center text-xs text-gray-600">
        © {new Date().getFullYear()} WebDorm · Житомирський Політехнічний Університет
      </footer>
    </main>
  );
}
