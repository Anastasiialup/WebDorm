import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CommonRoomService } from './common-room.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrisma = {
  commonRoom: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

describe('CommonRoomService', () => {
  let service: CommonRoomService;
  let prisma: typeof mockPrisma;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommonRoomService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CommonRoomService>(CommonRoomService);
    prisma = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ── findAll ──────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return all common rooms with dormitory included', async () => {
      const rooms = [
        { id: '1', name: 'Study Hall', dormitoryId: 'd1', dormitory: { id: 'd1', name: 'Dorm A' } },
        { id: '2', name: 'Gym', dormitoryId: 'd2', dormitory: { id: 'd2', name: 'Dorm B' } },
      ];
      prisma.commonRoom.findMany.mockResolvedValue(rooms);

      const result = await service.findAll();

      expect(result).toEqual(rooms);
      expect(prisma.commonRoom.findMany).toHaveBeenCalledWith({ include: { dormitory: true } });
    });

    it('should return an empty array when no common rooms exist', async () => {
      prisma.commonRoom.findMany.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });

    it('should accept an optional user parameter', async () => {
      prisma.commonRoom.findMany.mockResolvedValue([]);

      const result = await service.findAll({ id: 'u1', role: 'ADMIN' });

      expect(result).toEqual([]);
      expect(prisma.commonRoom.findMany).toHaveBeenCalledTimes(1);
    });
  });

  // ── create ───────────────────────────────────────────────────────────

  describe('create', () => {
    it('should create a common room with the provided data', async () => {
      const data = { name: 'Laundry Room', dormitoryId: 'd1', capacity: 20 };
      const created = { id: 'new-id', ...data };
      prisma.commonRoom.create.mockResolvedValue(created);

      const result = await service.create(data);

      expect(result).toEqual(created);
      expect(prisma.commonRoom.create).toHaveBeenCalledWith({ data });
    });

    it('should pass through arbitrary data fields to Prisma', async () => {
      const data = { name: 'Kitchen', dormitoryId: 'd2', description: 'Shared kitchen', floor: 1 };
      prisma.commonRoom.create.mockResolvedValue({ id: '1', ...data });

      await service.create(data);

      expect(prisma.commonRoom.create).toHaveBeenCalledWith({ data });
    });

    it('should accept an optional user parameter without affecting the create call', async () => {
      const data = { name: 'TV Room', dormitoryId: 'd1' };
      prisma.commonRoom.create.mockResolvedValue({ id: '1', ...data });

      const result = await service.create(data, { id: 'u1', role: 'MANAGER' });

      expect(result).toBeDefined();
      expect(prisma.commonRoom.create).toHaveBeenCalledWith({ data });
    });
  });

  // ── update ───────────────────────────────────────────────────────────

  describe('update', () => {
    it('should update a common room when it exists', async () => {
      const existing = { id: '1', name: 'Old Name', dormitoryId: 'd1' };
      const data = { name: 'New Name' };
      const updated = { ...existing, ...data };

      prisma.commonRoom.findUnique.mockResolvedValue(existing);
      prisma.commonRoom.update.mockResolvedValue(updated);

      const result = await service.update('1', data);

      expect(result).toEqual(updated);
      expect(prisma.commonRoom.findUnique).toHaveBeenCalledWith({ where: { id: '1' } });
      expect(prisma.commonRoom.update).toHaveBeenCalledWith({ where: { id: '1' }, data });
    });

    it('should throw NotFoundException when updating a non-existent common room', async () => {
      prisma.commonRoom.findUnique.mockResolvedValue(null);

      await expect(service.update('non-existent', { name: 'X' })).rejects.toThrow(NotFoundException);
      await expect(service.update('non-existent', { name: 'X' })).rejects.toThrow('Common room not found');
    });

    it('should not call update when the room does not exist', async () => {
      prisma.commonRoom.findUnique.mockResolvedValue(null);

      await service.update('bad-id', { name: 'X' }).catch(() => {});

      expect(prisma.commonRoom.update).not.toHaveBeenCalled();
    });

    it('should accept an optional user parameter', async () => {
      const existing = { id: '1', name: 'Room', dormitoryId: 'd1' };
      prisma.commonRoom.findUnique.mockResolvedValue(existing);
      prisma.commonRoom.update.mockResolvedValue({ ...existing, name: 'Updated' });

      await service.update('1', { name: 'Updated' }, { id: 'u1', role: 'ADMIN' });

      expect(prisma.commonRoom.update).toHaveBeenCalledTimes(1);
    });
  });

  // ── delete ───────────────────────────────────────────────────────────

  describe('delete', () => {
    it('should delete a common room when it exists', async () => {
      const existing = { id: '1', name: 'Study Hall', dormitoryId: 'd1' };
      prisma.commonRoom.findUnique.mockResolvedValue(existing);
      prisma.commonRoom.delete.mockResolvedValue(existing);

      const result = await service.delete('1');

      expect(result).toEqual(existing);
      expect(prisma.commonRoom.findUnique).toHaveBeenCalledWith({ where: { id: '1' } });
      expect(prisma.commonRoom.delete).toHaveBeenCalledWith({ where: { id: '1' } });
    });

    it('should throw NotFoundException when deleting a non-existent common room', async () => {
      prisma.commonRoom.findUnique.mockResolvedValue(null);

      await expect(service.delete('non-existent')).rejects.toThrow(NotFoundException);
      await expect(service.delete('non-existent')).rejects.toThrow('Common room not found');
    });

    it('should not call delete when the room does not exist', async () => {
      prisma.commonRoom.findUnique.mockResolvedValue(null);

      await service.delete('bad-id').catch(() => {});

      expect(prisma.commonRoom.delete).not.toHaveBeenCalled();
    });

    it('should accept an optional user parameter', async () => {
      const existing = { id: '1', name: 'Gym', dormitoryId: 'd1' };
      prisma.commonRoom.findUnique.mockResolvedValue(existing);
      prisma.commonRoom.delete.mockResolvedValue(existing);

      const result = await service.delete('1', { id: 'u1', role: 'MANAGER' });

      expect(result).toEqual(existing);
    });
  });
});
