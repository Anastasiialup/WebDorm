const API = (
  process.env.NEXT_PUBLIC_API_ENDPOINT ||
  process.env.BACKEND_URL ||
  'http://localhost:3000/'
).replace(/\/?$/, '/');

export function getApiBase() {
  return API;
}

export function apiUrl(path: string) {
  return `${API}${path.replace(/^\//, '')}`;
}

export function parseApiError(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback;
  const msg = (body as { message?: string | string[] }).message;
  if (Array.isArray(msg)) return msg[0] ?? fallback;
  if (typeof msg === 'string') return msg;
  return fallback;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    role: string;
    avatarUrl: string | null;
  };
}

export async function loginWithCredentials(
  email: string,
  password: string,
  recaptchaToken: string,
): Promise<LoginResponse> {
  const res = await fetch(apiUrl('api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
      recaptchaToken,
    }),
  });

  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      parseApiError(
        body,
        res.status === 401
          ? 'Невірний email або пароль'
          : 'Помилка входу. Спробуйте ще раз.',
      ),
    );
  }

  return body as LoginResponse;
}
