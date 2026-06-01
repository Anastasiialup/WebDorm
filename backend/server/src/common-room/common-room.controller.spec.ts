import { Test, TestingModule } from '@nestjs/testing';
import { CommonRoomController } from './common-room.controller';
import { CommonRoomService } from './common-room.service';
import { Role } from '@prisma/client';

describe('CommonRoomController', () => {
  let controller: CommonRoomController;
  let service: CommonRoomService;

  const mockService = {
    findAll: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommonRoomController],
      providers: [
        {
          provide: CommonRoomService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<CommonRoomController>(CommonRoomController);
    service = module.get<CommonRoomService>(CommonRoomService);
  });

  it('should execute all endpoints successfully', async () => {
    const user = { id: 'user-id', role: Role.ADMIN };
    const data = { name: 'test' };
    const id = 'room-id';

    await controller.findAll(user);
    await controller.create(data, user);
    await controller.update(id, data, user);
    await controller.delete(id, user);

    expect(service.findAll).toHaveBeenCalledWith(user);
    expect(service.create).toHaveBeenCalledWith(data, user);
    expect(service.update).toHaveBeenCalledWith(id, data, user);
    expect(service.delete).toHaveBeenCalledWith(id, user);
  });
});
