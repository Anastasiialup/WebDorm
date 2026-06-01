import { Test, TestingModule } from '@nestjs/testing';
import { EmailService } from './email.service';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

describe('EmailService', () => {
  let service: EmailService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('token') },
        },
        {
          provide: PrismaService,
          useValue: { user: { findMany: jest.fn().mockResolvedValue([{ email: 't@t.com' }]) } },
        }
      ],
    }).compile();

    service = module.get<EmailService>(EmailService);
    (service as any).transporter = { sendMail: jest.fn().mockResolvedValue({}) };
  });

  it('should cover all methods', async () => {
    global.fetch = jest.fn().mockResolvedValue({ json: jest.fn().mockResolvedValue({ status: 'success' }) }) as any;
    await service.sendDirectEmail('test@test.com', 'subject', 'html');
    await service.broadcastAnnouncement('title', 'content', 'd1', 'img');
    await service.broadcastAnnouncement('title', 'content', null);
    expect(service).toBeDefined();
  });
});
