import { Test, TestingModule } from '@nestjs/testing';
import { MaintenanceController } from './maintenance.controller';
import { MaintenanceService } from './maintenance.service';
import { Role, MaintenanceStatus, MaintenancePriority } from '@prisma/client';

describe('MaintenanceController', () => {
  let controller: MaintenanceController;
  let service: MaintenanceService;

  const mockService = {
    createRequest: jest.fn(),
    getMyRequests: jest.fn(),
    getMasters: jest.fn(),
    getAllRequests: jest.fn(),
    updateRequest: jest.fn(),
    deleteRequest: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MaintenanceController],
      providers: [
        {
          provide: MaintenanceService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<MaintenanceController>(MaintenanceController);
    service = module.get<MaintenanceService>(MaintenanceService);
  });

  it('should execute all endpoints successfully', async () => {
    const user = { id: 'user-id', role: Role.ADMIN };
    const userId = 'user-id';
    const id = 'main-id';
    const createData = { title: 'test', description: 'test desc', priority: MaintenancePriority.LOW };
    const updateData = { status: MaintenanceStatus.IN_PROGRESS };

    await controller.createRequest(userId, createData);
    await controller.getMyRequests(userId);
    await controller.getMasters();
    await controller.getAllRequests(user, undefined, undefined, '0', '10');
    await controller.updateRequest(id, userId, updateData);
    await controller.deleteRequest(id);

    expect(service.createRequest).toHaveBeenCalledWith(userId, createData);
    expect(service.getMyRequests).toHaveBeenCalledWith(userId);
    expect(service.getMasters).toHaveBeenCalled();
    expect(service.getAllRequests).toHaveBeenCalledWith(undefined, undefined, 0, 10, user);
    expect(service.updateRequest).toHaveBeenCalledWith(id, userId, updateData);
    expect(service.deleteRequest).toHaveBeenCalledWith(id);
  });
});
