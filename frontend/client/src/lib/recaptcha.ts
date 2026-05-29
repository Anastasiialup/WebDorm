const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || '';

/** v2 = checkbox (інші ключі в Google). v3 = ваші поточні ключі. */
export const RECAPTCHA_VERSION =
  process.env.NEXT_PUBLIC_RECAPTCHA_VERSION === 'v2' ? 'v2' : 'v3';

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      render: (
        container: HTMLElement,
        params: { sitekey: string; theme?: 'light' | 'dark' },
      ) => number;
      getResponse: (widgetId?: number) => string;
      reset: (widgetId?: number) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
    onRecaptchaV2Load?: () => void;
  }
}

let v2LoadPromise: Promise<void> | null = null;
let v3LoadPromise: Promise<void> | null = null;
let v2WidgetId: number | null = null;

function injectScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const onReady = () => {
      if (!window.grecaptcha) {
        reject(new Error('grecaptcha missing'));
        return;
      }
      window.grecaptcha.ready(() => resolve());
    };

    if (window.grecaptcha) {
      onReady();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`,
    );
    if (existing) {
      if (window.grecaptcha) onReady();
      else {
        existing.addEventListener('load', onReady, { once: true });
        existing.addEventListener('error', () => reject(new Error('load failed')), {
          once: true,
        });
      }
      return;
    }

    // Remove conflicting recaptcha script (v2 vs v3 URL differ)
    document
      .querySelectorAll('script[src*="google.com/recaptcha/api.js"]')
      .forEach((el) => el.remove());

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = true;
    script.onload = onReady;
    script.onerror = () => reject(new Error('Failed to load reCAPTCHA'));
    document.head.appendChild(script);
  });
}

/** reCAPTCHA v2 — видимий чекбокс */
export async function loadRecaptchaV2(): Promise<void> {
  if (typeof window === 'undefined') {
    throw new Error('reCAPTCHA only in browser');
  }
  if (!v2LoadPromise) {
    v2LoadPromise = injectScript(
      'https://www.google.com/recaptcha/api.js?render=explicit',
    );
  }
  await v2LoadPromise;
}

export async function renderRecaptchaV2(container: HTMLElement): Promise<void> {
  if (!SITE_KEY) {
    throw new Error('NEXT_PUBLIC_RECAPTCHA_SITE_KEY is not set');
  }
  await loadRecaptchaV2();
  if (v2WidgetId !== null) return;
  v2WidgetId = window.grecaptcha!.render(container, {
    sitekey: SITE_KEY,
    theme: 'dark',
  });
}

export function getRecaptchaV2Token(): string {
  if (v2WidgetId === null || !window.grecaptcha) return '';
  return window.grecaptcha.getResponse(v2WidgetId) || '';
}

export function resetRecaptchaV2(): void {
  if (v2WidgetId !== null) window.grecaptcha?.reset(v2WidgetId);
}

/** reCAPTCHA v3 — без чекбокса */
export async function loadRecaptchaV3(): Promise<void> {
  if (typeof window === 'undefined') {
    throw new Error('reCAPTCHA only in browser');
  }
  if (!v3LoadPromise) {
    v3LoadPromise = injectScript(
      `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`,
    );
  }
  await v3LoadPromise;
}

export async function executeRecaptchaV3(action = 'login'): Promise<string> {
  await loadRecaptchaV3();
  return window.grecaptcha!.execute(SITE_KEY, { action });
}

export async function getRecaptchaToken(action = 'login'): Promise<string> {
  if (RECAPTCHA_VERSION === 'v3') {
    return executeRecaptchaV3(action);
  }
  const token = getRecaptchaV2Token();
  if (!token) throw new Error('complete captcha');
  return token;
}
