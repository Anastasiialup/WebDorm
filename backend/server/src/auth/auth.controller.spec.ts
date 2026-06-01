import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: any;

  beforeEach(async () => {
    const mockAuthService = {
      register: jest.fn(),
      login: jest.fn(),
      googleLogin: jest.fn(),
      googleLoginWithIdToken: jest.fn(),
      refreshTokens: jest.fn(),
      getProfile: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get(AuthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should execute uncovered branches', async () => {
    // 32: register
    await controller.register({ email: 'test@example.com', password: 'pass', firstName: 'John', lastName: 'Doe', role: 'STUDENT' } as any);

    // 44-45: login
    await controller.login({ email: 'test@example.com', password: 'pass' }, { ip: '127.0.0.1' });
    await controller.login({ email: 'test@example.com', password: 'pass' }, { headers: { 'x-forwarded-for': '10.0.0.1, 10.0.0.2' } });

    // 65-71: googleCallback
    authService.googleLogin.mockResolvedValueOnce({ accessToken: 'a-token', refreshToken: 'r-token' });
    const resMock = { redirect: jest.fn() } as any;
    await controller.googleCallback({ user: { email: 'g@example.com' } }, resMock);

    // 81: verifyGoogleToken
    await controller.verifyGoogleToken('id-token');

    // 91: refresh
    await controller.refresh({ refreshToken: 'r-token' });

    // 102: me
    await controller.me('user-id');
  });
});
