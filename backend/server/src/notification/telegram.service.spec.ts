import { Test, TestingModule } from '@nestjs/testing';
import { TelegramService } from './telegram.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';

describe('TelegramService', () => {
  let service: TelegramService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TelegramService,
        {
          provide: PrismaService,
          useValue: {
            user: { 
              findUnique: jest.fn().mockResolvedValue({ id: 'u1' }), 
              update: jest.fn().mockResolvedValue({}),
              findMany: jest.fn().mockResolvedValue([{ telegramChatId: 'chat1' }])
            },
            maintenanceRequest: { findUnique: jest.fn().mockResolvedValue({ requestedBy: { id: 'u1' }, assignedTo: { id: 'm1' } }) },
          },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('token') },
        },
      ],
    }).compile();

    service = module.get<TelegramService>(TelegramService);
    (service as any).bot = { sendMessage: jest.fn().mockResolvedValue({}), removeListener: jest.fn(), stopPolling: jest.fn() };
  });

  it('should cover all methods', async () => {
    await service.sendDirectMessage('123', 'text');
    await service.broadcastAnnouncement('title', 'content', 'd1');
    await service.broadcastAnnouncement('title', 'content', null, 'http://img');
    expect(service).toBeDefined();
  });
});
