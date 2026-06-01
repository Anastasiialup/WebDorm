import { Test, TestingModule } from '@nestjs/testing';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';

describe('StatsController', () => {
  let controller: StatsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StatsController],
      providers: [
        {
          provide: StatsService,
          useValue: {
            getDormitoryStats: jest.fn().mockResolvedValue({}),
            getFinanceStats: jest.fn().mockResolvedValue({}),
            getMaintenanceStats: jest.fn().mockResolvedValue({}),
          },
        },
      ],
    }).compile();

    controller = module.get<StatsController>(StatsController);
  });

  it('should execute all endpoints successfully', async () => {
    const user = { id: 'user1', role: 'ADMIN' as any };
    await controller.getDormitoryStats(user);
    await controller.getFinanceStats(user);
    await controller.getMaintenanceStats(user);
  });
});
