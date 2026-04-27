/**
 * Typed API client that automatically attaches the backend JWT from the
 * current NextAuth session. Works in both Server and Client Components.
 */
import { auth } from '@/auth';

const BASE = process.env.NEXT_PUBLIC_API_ENDPOINT ?? 'http://localhost:3000/';

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

async function getAccessToken(): Promise<string | undefined> {
  try {
    const session = await auth();
    return session?.accessToken;
  } catch {
    return undefined;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const token = await getAccessToken();

  const isFormData = options.body instanceof FormData;

  const headers: HeadersInit = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const url = `${BASE}${path.startsWith('/') ? path.slice(1) : path}`;

  const res = await fetch(url, {
    ...options,
    headers,
    body: options.body !== undefined 
      ? (isFormData ? (options.body as FormData) : JSON.stringify(options.body)) 
      : undefined,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error?.message ?? `API error ${res.status}`);
  }

  // 204 No Content
  if (res.status === 204) return null as T;

  return res.json();
}
