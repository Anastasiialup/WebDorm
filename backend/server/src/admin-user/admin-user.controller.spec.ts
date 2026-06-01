import { Test, TestingModule } from '@nestjs/testing';
import { AdminUserController } from './admin-user.controller';
import { AdminUserService } from './admin-user.service';
import { Role } from '@prisma/client';

describe('AdminUserController', () => {
  let controller: AdminUserController;
  let service: AdminUserService;

  const mockAdminUserService = {
    getResidents: jest.fn().mockResolvedValue([]),
    getStaff: jest.fn().mockResolvedValue([]),
    createUser: jest.fn().mockResolvedValue({}),
    updateUser: jest.fn().mockResolvedValue({}),
    deleteUser: jest.fn().mockResolvedValue({}),
    assignRoom: jest.fn().mockResolvedValue({}),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminUserController],
      providers: [
        {
          provide: AdminUserService,
          useValue: mockAdminUserService,
        },
      ],
    }).compile();

    controller = module.get<AdminUserController>(AdminUserController);
    service = module.get<AdminUserService>(AdminUserService);
  });

  it('should execute all endpoints successfully', async () => {
    const user = { id: 'user-1', role: Role.ADMIN };
    
    await controller.getResidents({}, user);
    expect(service.getResidents).toHaveBeenCalledWith({}, user);

    await controller.getStaff({});
    expect(service.getStaff).toHaveBeenCalledWith({});

    await controller.createUser({ email: 'test@test.com' });
    expect(service.createUser).toHaveBeenCalledWith({ email: 'test@test.com' });

    await controller.updateUser('1', { name: 'New Name' }, user);
    expect(service.updateUser).toHaveBeenCalledWith('1', { name: 'New Name' }, user);

    await controller.deleteUser('1');
    expect(service.deleteUser).toHaveBeenCalledWith('1');

    await controller.assignRoom('1', 'room-1', '2025-01-01', '2025-05-31', user);
    expect(service.assignRoom).toHaveBeenCalledWith('1', 'room-1', user, '2025-01-01', '2025-05-31');
  });
});
