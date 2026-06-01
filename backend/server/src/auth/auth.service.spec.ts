import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RecaptchaService } from './recaptcha.service';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({
    verifyIdToken: jest.fn(),
  })),
}));

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
};

const mockJwtService = {
  sign: jest.fn(),
  verify: jest.fn(),
};

const mockConfigService = {
  get: jest.fn((key: string, defaultValue?: string) => {
    const config: Record<string, string> = {
      GOOGLE_CLIENT_ID: 'mock-google-client-id',
      JWT_SECRET: 'mock-jwt-secret',
      JWT_EXPIRES_IN: '7d',
      JWT_REFRESH_EXPIRES_IN: '30d',
    };
    return config[key] ?? defaultValue;
  }),
};

const mockRecaptchaService = {
  verify: jest.fn().mockResolvedValue(undefined),
};

describe('AuthService', () => {
  let service: AuthService;

  const mockUser = {
    id: 'user-id-1',
    email: 'john@example.com',
    firstName: 'John',
    lastName: 'Doe',
    name: 'John Doe',
    passwordHash: 'hashed-password',
    role: 'STUDENT',
    avatarUrl: null,
    isActive: true,
    googleId: null,
    emailVerified: null,
    phone: null,
    createdAt: new Date('2024-01-01'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    mockJwtService.sign.mockReturnValue('mock-token');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: RecaptchaService, useValue: mockRecaptchaService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─────────────────────────────────────────
  // register()
  // ─────────────────────────────────────────
  describe('register()', () => {
    const registerDto = {
      email: 'john@example.com',
      firstName: 'John',
      lastName: 'Doe',
      password: 'StrongPassword123!',
    };

    it('should register a new user successfully', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      mockPrisma.user.create.mockResolvedValue(mockUser);

      const result = await service.register(registerDto);

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: registerDto.email },
      });
      expect(bcrypt.hash).toHaveBeenCalledWith(registerDto.password, 12);
      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: {
          email: registerDto.email,
          firstName: registerDto.firstName,
          lastName: registerDto.lastName,
          name: `${registerDto.firstName} ${registerDto.lastName}`,
          passwordHash: 'hashed-password',
          role: 'STUDENT',
        },
      });
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user).toEqual({
        id: mockUser.id,
        email: mockUser.email,
        firstName: mockUser.firstName,
        lastName: mockUser.lastName,
        role: mockUser.role,
        avatarUrl: mockUser.avatarUrl,
      });
    });

    it('should throw ConflictException if email already exists', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
      await expect(service.register(registerDto)).rejects.toThrow(
        'A user with this email already exists',
      );
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────
  // login()
  // ─────────────────────────────────────────
  describe('login()', () => {
    const loginDto = {
      email: '  John@Example.com  ',
      password: 'StrongPassword123!',
      recaptchaToken: 'valid-recaptcha-token',
    };

    it('should login successfully with valid credentials', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login(loginDto);

      expect(mockRecaptchaService.verify).toHaveBeenCalledWith(
        loginDto.recaptchaToken,
        undefined,
      );
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'john@example.com' },
      });
      expect(bcrypt.compare).toHaveBeenCalledWith(loginDto.password, mockUser.passwordHash);
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.id).toBe(mockUser.id);
    });

    it('should pass remoteIp to recaptcha verification', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await service.login(loginDto, '192.168.1.1');

      expect(mockRecaptchaService.verify).toHaveBeenCalledWith(
        loginDto.recaptchaToken,
        '192.168.1.1',
      );
    });

    it('should throw UnauthorizedException if user is not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      await expect(service.login(loginDto)).rejects.toThrow('Невірний email або пароль');
    });

    it('should throw UnauthorizedException if user has no passwordHash (Google-only user)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        passwordHash: null,
      });

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      await expect(service.login(loginDto)).rejects.toThrow('Невірний email або пароль');
    });

    it('should throw UnauthorizedException if password is wrong', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      await expect(service.login(loginDto)).rejects.toThrow('Невірний email або пароль');
    });

    it('should throw UnauthorizedException if user is inactive', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ ...mockUser, isActive: false });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      await expect(service.login(loginDto)).rejects.toThrow('Обліковий запис деактивовано');
    });
  });

  // ─────────────────────────────────────────
  // googleLogin()
  // ─────────────────────────────────────────
  describe('googleLogin()', () => {
    const googleUser = {
      googleId: 'google-123',
      email: 'john@example.com',
      firstName: 'John',
      lastName: 'Doe',
      avatarUrl: 'https://example.com/avatar.png',
    };

    it('should create a new user if none exists', async () => {
      mockPrisma.user.findFirst.mockResolvedValue(null);
      const createdUser = {
        ...mockUser,
        googleId: googleUser.googleId,
        avatarUrl: googleUser.avatarUrl,
        emailVerified: new Date(),
      };
      mockPrisma.user.create.mockResolvedValue(createdUser);

      const result = await service.googleLogin(googleUser);

      expect(mockPrisma.user.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [{ googleId: googleUser.googleId }, { email: googleUser.email }],
        },
      });
      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: googleUser.email,
          googleId: googleUser.googleId,
          firstName: googleUser.firstName,
          lastName: googleUser.lastName,
          name: 'John Doe',
          avatarUrl: googleUser.avatarUrl,
          role: 'STUDENT',
        }),
      });
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe(googleUser.email);
    });

    it('should link googleId to existing user without googleId', async () => {
      const existingUser = { ...mockUser, googleId: null, avatarUrl: null, emailVerified: null };
      mockPrisma.user.findFirst.mockResolvedValue(existingUser);
      const updatedUser = {
        ...existingUser,
        googleId: googleUser.googleId,
        avatarUrl: googleUser.avatarUrl,
        emailVerified: new Date(),
      };
      mockPrisma.user.update.mockResolvedValue(updatedUser);

      const result = await service.googleLogin(googleUser);

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: existingUser.id },
        data: expect.objectContaining({
          googleId: googleUser.googleId,
          avatarUrl: googleUser.avatarUrl,
        }),
      });
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(result).toHaveProperty('accessToken');
      expect(result.user.id).toBe(existingUser.id);
    });

    it('should preserve existing avatarUrl when linking googleId', async () => {
      const existingUser = {
        ...mockUser,
        googleId: null,
        avatarUrl: 'https://existing-avatar.com/pic.png',
        emailVerified: new Date('2024-01-01'),
      };
      mockPrisma.user.findFirst.mockResolvedValue(existingUser);
      mockPrisma.user.update.mockResolvedValue({
        ...existingUser,
        googleId: googleUser.googleId,
      });

      await service.googleLogin(googleUser);

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: existingUser.id },
        data: expect.objectContaining({
          googleId: googleUser.googleId,
          avatarUrl: existingUser.avatarUrl,
          emailVerified: existingUser.emailVerified,
        }),
      });
    });

    it('should return tokens for existing user that already has googleId', async () => {
      const existingGoogleUser = {
        ...mockUser,
        googleId: googleUser.googleId,
        avatarUrl: 'https://example.com/avatar.png',
      };
      mockPrisma.user.findFirst.mockResolvedValue(existingGoogleUser);

      const result = await service.googleLogin(googleUser);

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.id).toBe(existingGoogleUser.id);
    });
  });

  // ─────────────────────────────────────────
  // getProfile()
  // ─────────────────────────────────────────
  describe('getProfile()', () => {
    it('should return user profile with resident data', async () => {
      const profileData = {
        id: mockUser.id,
        email: mockUser.email,
        firstName: mockUser.firstName,
        lastName: mockUser.lastName,
        name: mockUser.name,
        phone: null,
        avatarUrl: null,
        role: 'STUDENT',
        isActive: true,
        emailVerified: null,
        createdAt: new Date('2024-01-01'),
        resident: {
          id: 'res-1',
          studentId: 'S12345',
          faculty: 'CS',
          year: 2,
          checkInDate: new Date('2024-09-01'),
          room: {
            id: 'room-1',
            number: '101',
            floor: { number: 1 },
          },
        },
      };
      mockPrisma.user.findUnique.mockResolvedValue(profileData);

      const result = await service.getProfile('user-id-1');

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-id-1' },
        select: expect.objectContaining({
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          name: true,
          phone: true,
          avatarUrl: true,
          role: true,
          isActive: true,
          emailVerified: true,
          createdAt: true,
          resident: expect.any(Object),
        }),
      });
      expect(result).toEqual(profileData);
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getProfile('non-existent-id')).rejects.toThrow(NotFoundException);
      await expect(service.getProfile('non-existent-id')).rejects.toThrow('User not found');
    });
  });

  // ─────────────────────────────────────────
  // refreshTokens()
  // ─────────────────────────────────────────
  describe('refreshTokens()', () => {
    it('should return new tokens for a valid refresh token', async () => {
      mockJwtService.verify.mockReturnValue({ sub: mockUser.id, email: mockUser.email, role: mockUser.role });
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockJwtService.sign
        .mockReturnValueOnce('new-access-token')
        .mockReturnValueOnce('new-refresh-token');

      const result = await service.refreshTokens('valid-refresh-token');

      expect(mockJwtService.verify).toHaveBeenCalledWith('valid-refresh-token', {
        secret: 'mock-jwt-secret',
      });
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockUser.id },
      });
      expect(result).toEqual({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      });
    });

    it('should throw UnauthorizedException for invalid/expired token', async () => {
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('jwt expired');
      });

      await expect(service.refreshTokens('expired-token')).rejects.toThrow(UnauthorizedException);
      await expect(service.refreshTokens('expired-token')).rejects.toThrow(
        'Invalid or expired refresh token',
      );
    });

    it('should throw UnauthorizedException if user is not found', async () => {
      mockJwtService.verify.mockReturnValue({ sub: 'non-existent-id', email: 'x@x.com', role: 'STUDENT' });
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.refreshTokens('valid-token-deleted-user')).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.refreshTokens('valid-token-deleted-user')).rejects.toThrow(
        'Invalid or expired refresh token',
      );
    });

    it('should throw UnauthorizedException if user is inactive', async () => {
      mockJwtService.verify.mockReturnValue({ sub: mockUser.id, email: mockUser.email, role: mockUser.role });
      mockPrisma.user.findUnique.mockResolvedValue({ ...mockUser, isActive: false });

      await expect(service.refreshTokens('valid-token-inactive-user')).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.refreshTokens('valid-token-inactive-user')).rejects.toThrow(
        'Invalid or expired refresh token',
      );
    });
  });

  // ─────────────────────────────────────────
  // generateTokens (tested indirectly)
  // ─────────────────────────────────────────
  describe('generateTokens (via register)', () => {
    it('should call jwtService.sign twice with correct payload', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      mockPrisma.user.create.mockResolvedValue(mockUser);
      mockJwtService.sign
        .mockReturnValueOnce('access-token-value')
        .mockReturnValueOnce('refresh-token-value');

      const result = await service.register({
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        password: 'StrongPassword123!',
      });

      expect(mockJwtService.sign).toHaveBeenCalledTimes(2);
      expect(mockJwtService.sign).toHaveBeenNthCalledWith(
        1,
        { sub: mockUser.id, email: mockUser.email, role: mockUser.role },
        { secret: 'mock-jwt-secret', expiresIn: '7d' },
      );
      expect(mockJwtService.sign).toHaveBeenNthCalledWith(
        2,
        { sub: mockUser.id, email: mockUser.email, role: mockUser.role },
        { secret: 'mock-jwt-secret', expiresIn: '30d' },
      );
      expect(result.accessToken).toBe('access-token-value');
      expect(result.refreshToken).toBe('refresh-token-value');
    });
  });

  // ─────────────────────────────────────────
  // sanitize (tested indirectly)
  // ─────────────────────────────────────────
  describe('sanitize (via register)', () => {
    it('should return only safe user fields', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      mockPrisma.user.create.mockResolvedValue({
        ...mockUser,
        passwordHash: 'should-not-be-in-response',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.register({
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        password: 'StrongPassword123!',
      });

      expect(result.user).toEqual({
        id: mockUser.id,
        email: mockUser.email,
        firstName: mockUser.firstName,
        lastName: mockUser.lastName,
        role: mockUser.role,
        avatarUrl: mockUser.avatarUrl,
      });
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user).not.toHaveProperty('createdAt');
      expect(result.user).not.toHaveProperty('updatedAt');
    });
  });
});
