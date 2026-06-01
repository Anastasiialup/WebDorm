import { Test, TestingModule } from '@nestjs/testing';
import { AnnouncementController } from './announcement.controller';
import { AnnouncementService } from './announcement.service';
import { Role } from '@prisma/client';

describe('AnnouncementController', () => {
  let controller: AnnouncementController;
  let service: AnnouncementService;

  const mockAnnouncementService = {
    findAll: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({}),
    vote: jest.fn().mockResolvedValue({}),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnnouncementController],
      providers: [
        {
          provide: AnnouncementService,
          useValue: mockAnnouncementService,
        },
      ],
    }).compile();

    controller = module.get<AnnouncementController>(AnnouncementController);
    service = module.get<AnnouncementService>(AnnouncementService);
  });

  it('should execute all endpoints successfully', async () => {
    const user = { id: 'user-1', role: Role.ADMIN };

    await controller.findAll('true', user);
    expect(service.findAll).toHaveBeenCalledWith(false, user.id, user.role);

    await controller.findAll('false', user);
    expect(service.findAll).toHaveBeenCalledWith(true, user.id, user.role);

    await controller.create(user, { title: 'Test' });
    expect(service.create).toHaveBeenCalledWith(user.id, { title: 'Test' }, user.role);

    await controller.update('1', { title: 'Updated' }, user);
    expect(service.update).toHaveBeenCalledWith('1', { title: 'Updated' }, user);

    await controller.delete('1', user);
    expect(service.delete).toHaveBeenCalledWith('1', user);

    await controller.vote('1', user.id, 0);
    expect(service.vote).toHaveBeenCalledWith('1', user.id, 0);
  });
});
