/**
 * Typed API client that automatically attaches the backend JWT from the
 * current NextAuth session. Works in both Server and Client Components.
 */
import { auth } from '@/auth';
import { getSession } from 'next-auth/react';

const getBaseUrl = () => {
  if (typeof window === 'undefined') {
    // On the server, we hit the internal backend directly to avoid proxy / relative URL issues
    return process.env.BACKEND_URL ?? 'http://localhost:3000/';
  }
  // On the client, we use the Next.js proxy endpoint
  return process.env.NEXT_PUBLIC_API_ENDPOINT ?? 'http://localhost:3000/';
};

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

async function getAccessToken(): Promise<string | undefined> {
  try {
    const isServer = typeof window === 'undefined';
    const session = isServer ? await auth() : await getSession();
    return (session as any)?.accessToken;
  } catch {
    return undefined;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const token = await getAccessToken();
  
  // Debug log for unauthorized issues (only in development)
  if (!token && !path.includes('auth/login')) {
    console.warn(`[apiFetch] No access token found for path: ${path}. Request may fail with 401.`);
  }

  const isFormData = options.body instanceof FormData;

  const headers: HeadersInit = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const BASE = getBaseUrl();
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
