import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto, LoginDto } from './dto/auth.dto';
import { Role } from '@prisma/client';
import { OAuth2Client } from 'google-auth-library';
import { RecaptchaService } from './recaptcha.service';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    role: Role;
    avatarUrl: string | null;
  };
}

@Injectable()
export class AuthService {
  private googleClient: OAuth2Client;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
    private recaptcha: RecaptchaService,
  ) {
    this.googleClient = new OAuth2Client(this.config.get<string>('GOOGLE_CLIENT_ID'));
  }

  // ─────────────────────────────────────────
  // Register
  // ─────────────────────────────────────────
  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        name: `${dto.firstName} ${dto.lastName}`,
        passwordHash,
        role: Role.STUDENT,
      },
    });

    return { ...this.generateTokens(user.id, user.email, user.role), user: this.sanitize(user) };
  }

  // ─────────────────────────────────────────
  // Login
  // ─────────────────────────────────────────
  async login(dto: LoginDto, remoteIp?: string): Promise<AuthResponse> {
    await this.recaptcha.verify(dto.recaptchaToken, remoteIp);

    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Невірний email або пароль');
    }
    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) throw new UnauthorizedException('Невірний email або пароль');
    if (!user.isActive) throw new UnauthorizedException('Обліковий запис деактивовано');

    return { ...this.generateTokens(user.id, user.email, user.role), user: this.sanitize(user) };
  }

  // ─────────────────────────────────────────
  // Google OAuth — upsert user
  // ─────────────────────────────────────────
  async googleLogin(googleUser: {
    googleId: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string;
  }): Promise<AuthResponse> {
    let user = await this.prisma.user.findFirst({
      where: { OR: [{ googleId: googleUser.googleId }, { email: googleUser.email }] },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: googleUser.email,
          googleId: googleUser.googleId,
          firstName: googleUser.firstName,
          lastName: googleUser.lastName,
          name: `${googleUser.firstName} ${googleUser.lastName}`,
          avatarUrl: googleUser.avatarUrl,
          emailVerified: new Date(),
          role: Role.STUDENT,
        },
      });
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: googleUser.googleId,
          avatarUrl: user.avatarUrl ?? googleUser.avatarUrl,
          emailVerified: user.emailVerified ?? new Date(),
        },
      });
    }

    return { ...this.generateTokens(user.id, user.email, user.role), user: this.sanitize(user) };
  }

  // ─────────────────────────────────────────
  // Google OAuth — Verify idToken
  // ─────────────────────────────────────────
  async googleLoginWithIdToken(idToken: string): Promise<AuthResponse> {
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: this.config.get<string>('GOOGLE_CLIENT_ID'),
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.email) throw new UnauthorizedException('Invalid Google Token');
      
      return this.googleLogin({
        googleId: payload.sub,
        email: payload.email,
        firstName: payload.given_name || 'Студент',
        lastName: payload.family_name || '',
        avatarUrl: payload.picture,
      });
    } catch (e) {
      throw new UnauthorizedException('Invalid Google Token');
    }
  }

  // ─────────────────────────────────────────
  // Get profile
  // ─────────────────────────────────────────
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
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
        resident: {
          select: {
            id: true,
            studentId: true,
            faculty: true,
            year: true,
            checkInDate: true,
            room: {
              select: {
                id: true,
                number: true,
                floor: { select: { number: true } },
              },
            },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // ─────────────────────────────────────────
  // Refresh tokens
  // ─────────────────────────────────────────
  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get<string>('JWT_SECRET'),
      });
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || !user.isActive) throw new UnauthorizedException();
      return this.generateTokens(user.id, user.email, user.role);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  // ─────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────
  private generateTokens(userId: string, email: string, role: Role): AuthTokens {
    const payload = { sub: userId, email, role };
    return {
      accessToken: this.jwtService.sign(payload, {
        secret: this.config.get<string>('JWT_SECRET'),
        expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '7d') as any,
      }),
      refreshToken: this.jwtService.sign(payload, {
        secret: this.config.get<string>('JWT_SECRET'),
        expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '30d') as any,
      }),
    };
  }

  private sanitize(user: any) {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      avatarUrl: user.avatarUrl,
    };
  }
}
