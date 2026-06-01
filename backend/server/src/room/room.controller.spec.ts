import { Test, TestingModule } from '@nestjs/testing';
import { RoomController } from './room.controller';
import { RoomService } from './room.service';

describe('RoomController', () => {
  let controller: RoomController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RoomController],
      providers: [
        {
          provide: RoomService,
          useValue: {
            getFloors: jest.fn().mockResolvedValue([]),
            getDormitories: jest.fn().mockResolvedValue([]),
            getRooms: jest.fn().mockResolvedValue([]),
            getRoomById: jest.fn().mockResolvedValue({}),
            createRoom: jest.fn().mockResolvedValue({}),
            updateRoom: jest.fn().mockResolvedValue({}),
            deleteRoom: jest.fn().mockResolvedValue({}),
          },
        },
      ],
    }).compile();

    controller = module.get<RoomController>(RoomController);
  });

  it('should execute all endpoints successfully', async () => {
    const user = { id: 'user1', role: 'ADMIN' as any };
    await controller.getFloors(user);
    await controller.getDormitories(user);
    await controller.getRooms({}, user);
    await controller.getRoom('1', user);
    await controller.createRoom({}, user);
    await controller.updateRoom('1', {}, user);
    await controller.deleteRoom('1', user);
  });
});
