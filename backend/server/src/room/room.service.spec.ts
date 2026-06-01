import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { RoomService } from './room.service';
import { PrismaService } from '../prisma/prisma.service';
import { Role, RoomStatus } from '@prisma/client';
import * as staffScope from '../common/staff-scope.util';

jest.mock('../common/staff-scope.util', () => ({
  getManagedDormitoryIds: jest.fn(),
  assertDormAccess: jest.fn(),
  getRoomDormitoryId: jest.fn(),
}));

const mockPrisma = {
  room: {
    findMany: jest.fn(),
    count: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  floor: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
  dormitory: {
    findMany: jest.fn(),
  },
  resident: {
    findMany: jest.fn(),
  },
  charge: {
    updateMany: jest.fn(),
  },
  $transaction: jest.fn((cb) => {
    if (typeof cb === 'function') {
      return cb(mockPrisma);
    }
    return Promise.all(cb);
  }),
};

describe('RoomService', () => {
  let service: RoomService;

  beforeEach(async () => {
    jest.clearAllMocks();
    
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RoomService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<RoomService>(RoomService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getRooms', () => {
    it('should return paginated and mapped rooms', async () => {
      const rooms = [{
        id: 'r1',
        number: '101',
        capacity: 2,
        status: RoomStatus.AVAILABLE,
        isFurnished: true,
        monthlyRate: 500,
        area: 20,
        description: 'Nice room',
        floorId: 'f1',
        floor: { number: 1, dormitory: { name: 'Dorm 1' } },
        residents: [{
          id: 'res1',
          user: { firstName: 'Ivan', email: 'ivan@test.com', phone: '123' },
          charges: [{ isPaid: true }]
        }]
      }];
      
      mockPrisma.room.findMany.mockResolvedValue(rooms);
      mockPrisma.room.count.mockResolvedValue(1);

      const result = await service.getRooms({ skip: 0, take: 10, search: '101' });

      expect(result.total).toBe(1);
      expect(result.data[0].id).toBe('r1');
      expect(result.data[0].occupancy).toBe(1);
      expect(result.data[0].residents[0].paymentStatus).toBe('PAID');
    });

    it('should filter by dormitory scope for users', async () => {
      (staffScope.getManagedDormitoryIds as jest.Mock).mockResolvedValue(['d1']);
      mockPrisma.room.findMany.mockResolvedValue([]);
      mockPrisma.room.count.mockResolvedValue(0);

      await service.getRooms({}, { id: 'u1', role: Role.WATCHMAN });

      expect(staffScope.getManagedDormitoryIds).toHaveBeenCalled();
    });
    
    it('should handle zero managed dormitories', async () => {
      (staffScope.getManagedDormitoryIds as jest.Mock).mockResolvedValue([]);
      mockPrisma.room.findMany.mockResolvedValue([]);
      mockPrisma.room.count.mockResolvedValue(0);

      await service.getRooms({}, { id: 'u1', role: Role.WATCHMAN });

      expect(mockPrisma.room.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: { floor: { dormitoryId: '__none__' } }
      }));
    });
  });

  describe('getRoomById', () => {
    it('should return room if found', async () => {
      mockPrisma.room.findUnique.mockResolvedValue({ id: 'r1', floor: { dormitoryId: 'd1' } });
      const room = await service.getRoomById('r1');
      expect(room.id).toBe('r1');
    });

    it('should throw NotFoundException if room not found', async () => {
      mockPrisma.room.findUnique.mockResolvedValue(null);
      await expect(service.getRoomById('r1')).rejects.toThrow(NotFoundException);
    });

    it('should assert access for watchman', async () => {
      mockPrisma.room.findUnique.mockResolvedValue({ id: 'r1', floor: { dormitoryId: 'd1' } });
      (staffScope.getManagedDormitoryIds as jest.Mock).mockResolvedValue(['d1']);
      
      await service.getRoomById('r1', { id: 'u1', role: Role.WATCHMAN });
      
      expect(staffScope.assertDormAccess).toHaveBeenCalled();
    });
  });

  describe('createRoom', () => {
    it('should create room', async () => {
      mockPrisma.room.create.mockResolvedValue({ id: 'r1' });
      const result = await service.createRoom({ number: '101', capacity: 2 });
      expect(result.id).toBe('r1');
    });

    it('should enforce access control for watchman', async () => {
      mockPrisma.floor.findUnique.mockResolvedValue({ dormitoryId: 'd1' });
      (staffScope.getManagedDormitoryIds as jest.Mock).mockResolvedValue(['d1']);
      mockPrisma.room.create.mockResolvedValue({ id: 'r1' });

      await service.createRoom({ floorId: 'f1' }, { id: 'u1', role: Role.WATCHMAN });
      
      expect(staffScope.assertDormAccess).toHaveBeenCalled();
    });
  });

  describe('updateRoom', () => {
    it('should update room and propagate monthlyRate changes', async () => {
      mockPrisma.room.update.mockResolvedValue({ id: 'r1', monthlyRate: 600, floor: { dormitory: { summerPriceIncrease: 100 } } });
      mockPrisma.resident.findMany.mockResolvedValue([{ id: 'res1', hasBenefits: false }]);
      
      await service.updateRoom('r1', { monthlyRate: 600 });
      
      expect(mockPrisma.room.update).toHaveBeenCalled();
      expect(mockPrisma.charge.updateMany).toHaveBeenCalled();
    });

    it('should enforce access control for watchman', async () => {
      (staffScope.getRoomDormitoryId as jest.Mock).mockResolvedValue('d1');
      (staffScope.getManagedDormitoryIds as jest.Mock).mockResolvedValue(['d1']);
      mockPrisma.floor.findUnique.mockResolvedValue({ dormitoryId: 'd1' });
      mockPrisma.room.update.mockResolvedValue({ id: 'r1', monthlyRate: 600 });
      mockPrisma.resident.findMany.mockResolvedValue([]);

      await service.updateRoom('r1', { floorId: 'f2' }, { id: 'u1', role: Role.WATCHMAN });
      
      expect(staffScope.assertDormAccess).toHaveBeenCalled();
    });
  });

  describe('deleteRoom', () => {
    it('should delete room', async () => {
      mockPrisma.room.delete.mockResolvedValue({ id: 'r1' });
      await service.deleteRoom('r1');
      expect(mockPrisma.room.delete).toHaveBeenCalledWith({ where: { id: 'r1' } });
    });
  });

  describe('getFloors', () => {
    it('should return floors', async () => {
      mockPrisma.floor.findMany.mockResolvedValue([{ id: 'f1' }]);
      const result = await service.getFloors();
      expect(result).toHaveLength(1);
    });

    it('should scope floors to user', async () => {
      (staffScope.getManagedDormitoryIds as jest.Mock).mockResolvedValue(['d1']);
      mockPrisma.floor.findMany.mockResolvedValue([]);
      await service.getFloors({ id: 'u1', role: Role.WATCHMAN });
      expect(mockPrisma.floor.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: { dormitoryId: { in: ['d1'] } }
      }));
    });
  });

  describe('getDormitories', () => {
    it('should return dormitories', async () => {
      mockPrisma.dormitory.findMany.mockResolvedValue([{ id: 'd1' }]);
      const result = await service.getDormitories();
      expect(result).toHaveLength(1);
    });

    it('should scope dormitories to user', async () => {
      (staffScope.getManagedDormitoryIds as jest.Mock).mockResolvedValue(['d1']);
      mockPrisma.dormitory.findMany.mockResolvedValue([]);
      await service.getDormitories({ id: 'u1', role: Role.WATCHMAN });
      expect(mockPrisma.dormitory.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: { in: ['d1'] } }
      }));
    });
  });
});
