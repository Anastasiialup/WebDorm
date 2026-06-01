import { Test, TestingModule } from '@nestjs/testing';
import { RecaptchaService } from './recaptcha.service';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';

describe('RecaptchaService', () => {
  let service: RecaptchaService;
  let mockConfigService: Partial<ConfigService>;
  
  beforeEach(async () => {
    mockConfigService = {
      get: jest.fn((key: string, defaultValue?: any) => {
        if (key === 'RECAPTCHA_SECRET_KEY') return 'test_secret';
        if (key === 'RECAPTCHA_MIN_SCORE') return '0.5';
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecaptchaService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<RecaptchaService>(RecaptchaService);
    
    global.fetch = jest.fn() as jest.Mock;
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should throw if token is empty', async () => {
    await expect(service.verify('')).rejects.toThrow(UnauthorizedException);
    await expect(service.verify(undefined)).rejects.toThrow(UnauthorizedException);
  });

  it('should verify successfully', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce({
        success: true,
        score: 0.9,
        action: 'login'
      })
    });

    await expect(service.verify('valid_token')).resolves.not.toThrow();
  });

  it('should throw if score is too low', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce({
        success: true,
        score: 0.1, // Less than 0.5
        action: 'login'
      })
    });

    await expect(service.verify('valid_token')).rejects.toThrow('Перевірка reCAPTCHA не пройдена (низький рейтинг)');
  });

  it('should throw if action does not match', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce({
        success: true,
        score: 0.9,
        action: 'other_action'
      })
    });

    await expect(service.verify('valid_token')).rejects.toThrow('Перевірка reCAPTCHA не пройдена');
  });

  it('should throw if google validation fails (invalid keys)', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce({
        success: false,
        'error-codes': ['invalid-keys']
      })
    });

    await expect(service.verify('valid_token')).rejects.toThrow('Невірні ключі reCAPTCHA на сервері');
  });
});
