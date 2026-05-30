'use client';

import { useState, useEffect, useRef } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { loginWithCredentials } from '@/lib/auth-api';
import {
  RECAPTCHA_VERSION,
  renderRecaptchaV2,
  getRecaptchaToken,
  resetRecaptchaV2,
  loadRecaptchaV3,
} from '@/lib/recaptcha';

const IS_V2 = RECAPTCHA_VERSION === 'v2';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaError, setCaptchaError] = useState('');

  const captchaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        if (IS_V2) {
          const el = captchaRef.current;
          if (!el) {
            requestAnimationFrame(() => {
              if (!cancelled) void init();
            });
            return;
          }
          await renderRecaptchaV2(el);
        } else {
          await loadRecaptchaV3();
        }
        if (!cancelled) {
          setCaptchaReady(true);
          setCaptchaError('');
        }
      } catch {
        if (!cancelled) {
          setCaptchaError(
            'Не вдалося завантажити reCAPTCHA. Перевірте ключі та додайте localhost у Google Console → Domains.',
          );
        }
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    let recaptchaToken: string;
    try {
      recaptchaToken = await getRecaptchaToken('login');
    } catch {
      if (IS_V2) {
        setError('Поставте галочку «Я не робот» перед входом.');
        resetRecaptchaV2();
      } else {
        setError(
          captchaError ||
            'Перевірка reCAPTCHA недоступна. Перезавантажте сторінку.',
        );
      }
      return;
    }

    setLoading(true);

    try {
      const data = await loginWithCredentials(email, password, recaptchaToken);

      const res = await signIn('credentials', {
        redirect: false,
        callbackUrl,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        userId: data.user.id,
        email: data.user.email,
        role: data.user.role,
        name: `${data.user.firstName ?? ''} ${data.user.lastName ?? ''}`.trim(),
        image: data.user.avatarUrl ?? undefined,
      });

      if (res?.error) {
        setError('Не вдалося створити сесію. Спробуйте ще раз.');
        if (IS_V2) resetRecaptchaV2();
      } else {
        router.push(callbackUrl);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Помилка входу';
      setError(message);
      if (IS_V2) resetRecaptchaV2();
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setGoogleLoading(true);
    await signIn('google', { callbackUrl });
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950 px-4 py-12">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full bg-indigo-600/20 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-md animate-fade-in">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-block hover:opacity-80 transition-opacity">
            <img src="/logo.png" alt="WebDorm Logo" className="h-14 w-auto mx-auto" />
          </Link>
          <p className="text-gray-400 mt-4 text-sm">Система управління гуртожитком ЖПУ</p>
        </div>

        <div className="card p-8">
          <h2 className="text-xl font-semibold text-gray-100 mb-6">Вхід до системи</h2>

          <button
            id="google-login-btn"
            type="button"
            onClick={handleGoogle}
            disabled={googleLoading}
            className="btn-secondary w-full mb-4"
          >
            {googleLoading ? (
              <span className="h-4 w-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            {googleLoading ? 'Завантаження...' : 'Увійти через Google'}
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-gray-800" />
            <span className="text-xs text-gray-500">або</span>
            <div className="flex-1 h-px bg-gray-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="label">Email</label>
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="label">Пароль</label>
              <input
                id="login-password"
                type="password"
                className="input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <div>
              <label className="label">Перевірка безпеки</label>
              {IS_V2 ? (
                <div className="flex justify-center rounded-xl border border-gray-800 bg-gray-900/50 p-3 min-h-[78px]">
                  <div ref={captchaRef} />
                </div>
              ) : (
                <div className="rounded-xl border border-gray-800 bg-gray-900/50 px-4 py-3 flex items-center gap-3">
                  <span className="text-2xl shrink-0" aria-hidden>🛡️</span>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Google reCAPTCHA перевірить вас автоматично після натискання «Увійти».
                    Окремого чекбокса немає — це нормально для вашого типу ключів (v3).
                  </p>
                </div>
              )}
              {!IS_V2 && (
                <>
                  {captchaReady && (
                    <span className="block text-xs text-emerald-400/80 mt-1">Захист активний</span>
                  )}
                  {!captchaReady && !captchaError && (
                    <span className="block text-xs text-amber-400/80 mt-1">Завантаження...</span>
                  )}
                </>
              )}
              {captchaError && (
                <p className="text-xs text-red-400/90 mt-2">{captchaError}</p>
              )}
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <button
              id="login-submit-btn"
              type="submit"
              disabled={loading || (!IS_V2 && !captchaReady)}
              className="btn-primary w-full"
            >
              {loading ? (
                <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : null}
              {loading ? 'Вхід...' : 'Увійти'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-gray-500 mt-6 mb-8">
          Немає акаунту?{' '}
          <Link href="/auth/register" className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors">
            Зареєструватись
          </Link>
        </p>
      </div>
    </div>
  );
}
