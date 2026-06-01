import { Test, TestingModule } from '@nestjs/testing';
import { NotificationController } from './notification.controller';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationController', () => {
  let controller: NotificationController;
  let prismaService: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            user: {
              findUnique: jest.fn().mockResolvedValue({
                notifyViaTelegram: true,
                notifyViaEmail: true,
                telegramChatId: '123',
                telegramLinkToken: 'token',
              }),
              update: jest.fn().mockResolvedValue({
                notifyViaTelegram: true,
                notifyViaEmail: true,
              }),
            },
          },
        },
      ],
    }).compile();

    controller = module.get<NotificationController>(NotificationController);
    prismaService = module.get<PrismaService>(PrismaService);
  });

  it('should execute all endpoints successfully', async () => {
    await controller.getPreferences('user1');
    await controller.updatePreferences('user1', { notifyViaTelegram: false });
    
    // Path 1: already linked
    await controller.generateTelegramToken('user1');
    
    // Path 2: not linked, has token
    jest.spyOn(prismaService.user, 'findUnique').mockResolvedValueOnce({
      telegramChatId: null,
      telegramLinkToken: 'existing_token',
    } as any);
    await controller.generateTelegramToken('user1');
    
    // Path 3: not linked, no token
    jest.spyOn(prismaService.user, 'findUnique').mockResolvedValueOnce({
      telegramChatId: null,
      telegramLinkToken: null,
    } as any);
    await controller.generateTelegramToken('user1');
  });
});
