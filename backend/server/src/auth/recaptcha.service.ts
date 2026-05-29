import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface SiteverifyResponse {
  success: boolean;
  score?: number;
  action?: string;
  'error-codes'?: string[];
}

@Injectable()
export class RecaptchaService {
  constructor(private config: ConfigService) {}

  async verify(
    token: string | undefined,
    remoteIp?: string,
    expectedAction = 'login',
  ): Promise<void> {
    const secret = this.config.get<string>('RECAPTCHA_SECRET_KEY');
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        throw new UnauthorizedException('reCAPTCHA is not configured');
      }
      return;
    }

    if (!token?.trim()) {
      throw new UnauthorizedException('Підтвердіть, що ви не робот (reCAPTCHA)');
    }

    const params = new URLSearchParams({
      secret,
      response: token,
    });
    if (remoteIp) params.set('remoteip', remoteIp);

    const res = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    const data = (await res.json()) as SiteverifyResponse;

    if (!data.success) {
      const codes = data['error-codes'] ?? [];
      if (codes.includes('timeout-or-duplicate')) {
        throw new UnauthorizedException(
          'Термін дії reCAPTCHA закінчився. Оновіть сторінку та поставте галочку знову.',
        );
      }
      if (codes.includes('invalid-input-secret') || codes.includes('invalid-keys')) {
        throw new UnauthorizedException('Невірні ключі reCAPTCHA на сервері');
      }
      throw new UnauthorizedException('Перевірка reCAPTCHA не пройдена');
    }

    // v3: score + action (v2 responses omit these — still valid)
    if (data.score !== undefined) {
      const minScore = Number(this.config.get('RECAPTCHA_MIN_SCORE', '0.5'));
      if (data.score < minScore) {
        throw new UnauthorizedException('Перевірка reCAPTCHA не пройдена (низький рейтинг)');
      }
      if (data.action && data.action !== expectedAction) {
        throw new UnauthorizedException('Перевірка reCAPTCHA не пройдена');
      }
    }
  }
}
