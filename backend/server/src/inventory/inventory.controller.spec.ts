import { Test, TestingModule } from '@nestjs/testing';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { Role } from '@prisma/client';

describe('InventoryController', () => {
  let controller: InventoryController;
  let service: InventoryService;

  const mockService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [
        {
          provide: InventoryService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<InventoryController>(InventoryController);
    service = module.get<InventoryService>(InventoryService);
  });

  it('should execute all endpoints successfully', async () => {
    const user = { id: 'user-id', role: Role.ADMIN };
    const data = { name: 'test' };
    const id = 'inv-id';

    await controller.findAll(user);
    await controller.findOne(id, user);
    await controller.create(data, user);
    await controller.update(id, data, user);
    await controller.remove(id);

    expect(service.findAll).toHaveBeenCalledWith(user);
    expect(service.findOne).toHaveBeenCalledWith(id, user);
    expect(service.create).toHaveBeenCalledWith(data, user);
    expect(service.update).toHaveBeenCalledWith(id, data, user);
    expect(service.remove).toHaveBeenCalledWith(id);
  });
});
