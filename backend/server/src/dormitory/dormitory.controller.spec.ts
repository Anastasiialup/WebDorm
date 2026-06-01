import { Test, TestingModule } from '@nestjs/testing';
import { DormitoryController } from './dormitory.controller';
import { DormitoryService } from './dormitory.service';
import { Role } from '@prisma/client';

describe('DormitoryController', () => {
  let controller: DormitoryController;
  let service: DormitoryService;

  const mockService = {
    findAll: jest.fn(),
    getPlans: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    updateFloor: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DormitoryController],
      providers: [
        {
          provide: DormitoryService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<DormitoryController>(DormitoryController);
    service = module.get<DormitoryService>(DormitoryService);
  });

  it('should execute all endpoints successfully', async () => {
    const user = { id: 'user-id', role: Role.ADMIN };
    const data = { name: 'test' };
    const id = 'dorm-id';
    const floorId = 'floor-id';

    await controller.findAll(user);
    await controller.getPlans(user);
    await controller.findOne(id, user);
    await controller.create(data);
    await controller.update(id, data);
    await controller.remove(id);
    await controller.updateFloor(floorId, data, user);

    expect(service.findAll).toHaveBeenCalledWith(user);
    expect(service.getPlans).toHaveBeenCalledWith(user);
    expect(service.findOne).toHaveBeenCalledWith(id, user);
    expect(service.create).toHaveBeenCalledWith(data);
    expect(service.update).toHaveBeenCalledWith(id, data);
    expect(service.remove).toHaveBeenCalledWith(id);
    expect(service.updateFloor).toHaveBeenCalledWith(floorId, data, user);
  });
});
