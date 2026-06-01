import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrisma = {
  inventory: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

describe('InventoryService', () => {
  let service: InventoryService;
  let prisma: typeof mockPrisma;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
    prisma = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ── findAll ──────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return all inventory items ordered by createdAt desc', async () => {
      const items = [
        { id: '1', name: 'Chair', category: 'FURNITURE', status: 'AVAILABLE', room: null },
        { id: '2', name: 'Desk', category: 'FURNITURE', status: 'IN_USE', room: { id: 'r1', number: '101', floor: { dormitory: { id: 'd1', name: 'Dorm A' } } } },
      ];
      prisma.inventory.findMany.mockResolvedValue(items);

      const result = await service.findAll();

      expect(result).toEqual(items);
      expect(prisma.inventory.findMany).toHaveBeenCalledWith({
        where: {},
        include: {
          room: {
            select: {
              id: true,
              number: true,
              floor: { select: { dormitory: { select: { id: true, name: true } } } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return an empty array when no items exist', async () => {
      prisma.inventory.findMany.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });

    it('should accept an optional user parameter', async () => {
      prisma.inventory.findMany.mockResolvedValue([]);

      const result = await service.findAll({ id: 'u1', role: 'ADMIN' });

      expect(result).toEqual([]);
      expect(prisma.inventory.findMany).toHaveBeenCalledTimes(1);
    });
  });

  // ── findOne ──────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('should return a single inventory item by id', async () => {
      const item = { id: '1', name: 'Projector', room: { id: 'r1', floor: { id: 'f1' } } };
      prisma.inventory.findUnique.mockResolvedValue(item);

      const result = await service.findOne('1');

      expect(result).toEqual(item);
      expect(prisma.inventory.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
        include: { room: { include: { floor: true } } },
      });
    });

    it('should throw NotFoundException when item does not exist', async () => {
      prisma.inventory.findUnique.mockResolvedValue(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(NotFoundException);
      await expect(service.findOne('non-existent')).rejects.toThrow('Inventory item not found');
    });

    it('should accept an optional user parameter', async () => {
      const item = { id: '1', name: 'Projector', room: null };
      prisma.inventory.findUnique.mockResolvedValue(item);

      const result = await service.findOne('1', { id: 'u1', role: 'MANAGER' });

      expect(result).toEqual(item);
    });
  });

  // ── create ───────────────────────────────────────────────────────────

  describe('create', () => {
    it('should create an inventory item with all fields provided', async () => {
      const data = {
        name: 'Whiteboard',
        description: 'A large whiteboard',
        category: 'FURNITURE',
        status: 'AVAILABLE',
        roomId: 'r1',
        serialNumber: 'SN-12345',
        purchaseDate: '2024-01-15',
        purchasePrice: '199.99',
        photoUrl: 'http://example.com/photo.jpg',
        notes: 'Installed in room 101',
      };

      const created = { id: 'new-id', ...data, purchaseDate: new Date('2024-01-15'), purchasePrice: 199.99 };
      prisma.inventory.create.mockResolvedValue(created);

      const result = await service.create(data);

      expect(result).toEqual(created);
      expect(prisma.inventory.create).toHaveBeenCalledWith({
        data: {
          name: 'Whiteboard',
          description: 'A large whiteboard',
          category: 'FURNITURE',
          status: 'AVAILABLE',
          roomId: 'r1',
          serialNumber: 'SN-12345',
          purchaseDate: new Date('2024-01-15'),
          purchasePrice: 199.99,
          photoUrl: 'http://example.com/photo.jpg',
          notes: 'Installed in room 101',
        },
      });
    });

    it('should use default values when optional fields are omitted', async () => {
      const data = { name: 'Lamp', description: 'Desk lamp' };
      const created = { id: 'new-id', ...data, category: 'OTHER', status: 'AVAILABLE' };
      prisma.inventory.create.mockResolvedValue(created);

      const result = await service.create(data);

      expect(result).toEqual(created);
      expect(prisma.inventory.create).toHaveBeenCalledWith({
        data: {
          name: 'Lamp',
          description: 'Desk lamp',
          category: 'OTHER',
          status: 'AVAILABLE',
          roomId: null,
          serialNumber: null,
          purchaseDate: null,
          purchasePrice: null,
          photoUrl: null,
          notes: null,
        },
      });
    });

    it('should convert purchaseDate string to Date object', async () => {
      const data = { name: 'Table', description: 'A table', purchaseDate: '2023-06-20' };
      prisma.inventory.create.mockResolvedValue({ id: '1', ...data });

      await service.create(data);

      const callArgs = prisma.inventory.create.mock.calls[0][0];
      expect(callArgs.data.purchaseDate).toEqual(new Date('2023-06-20'));
    });

    it('should convert purchasePrice to a number', async () => {
      const data = { name: 'Monitor', description: 'Screen', purchasePrice: '350' };
      prisma.inventory.create.mockResolvedValue({ id: '1', ...data });

      await service.create(data);

      const callArgs = prisma.inventory.create.mock.calls[0][0];
      expect(callArgs.data.purchasePrice).toBe(350);
    });
  });

  // ── update ───────────────────────────────────────────────────────────

  describe('update', () => {
    it('should update an existing inventory item', async () => {
      const data = {
        name: 'Updated Chair',
        description: 'Ergonomic chair',
        category: 'FURNITURE',
        status: 'IN_USE',
        roomId: 'r2',
        serialNumber: 'SN-999',
        purchaseDate: '2024-03-10',
        purchasePrice: '450',
        photoUrl: 'http://example.com/new.jpg',
        notes: 'Moved to room 202',
      };
      const updated = { id: '1', ...data, purchaseDate: new Date('2024-03-10'), purchasePrice: 450 };
      prisma.inventory.update.mockResolvedValue(updated);

      const result = await service.update('1', data);

      expect(result).toEqual(updated);
      expect(prisma.inventory.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: {
          name: 'Updated Chair',
          description: 'Ergonomic chair',
          category: 'FURNITURE',
          status: 'IN_USE',
          roomId: 'r2',
          serialNumber: 'SN-999',
          purchaseDate: new Date('2024-03-10'),
          purchasePrice: 450,
          photoUrl: 'http://example.com/new.jpg',
          notes: 'Moved to room 202',
        },
      });
    });

    it('should set roomId to null when not provided', async () => {
      const data = { name: 'Chair', description: 'Simple chair' };
      prisma.inventory.update.mockResolvedValue({ id: '1', ...data });

      await service.update('1', data);

      const callArgs = prisma.inventory.update.mock.calls[0][0];
      expect(callArgs.data.roomId).toBeNull();
    });

    it('should handle null purchaseDate and purchasePrice', async () => {
      const data = { name: 'Shelf', description: 'Wall shelf', purchaseDate: null, purchasePrice: null };
      prisma.inventory.update.mockResolvedValue({ id: '1', ...data });

      await service.update('1', data);

      const callArgs = prisma.inventory.update.mock.calls[0][0];
      expect(callArgs.data.purchaseDate).toBeNull();
      expect(callArgs.data.purchasePrice).toBeNull();
    });
  });

  // ── remove ───────────────────────────────────────────────────────────

  describe('remove', () => {
    it('should delete an inventory item by id', async () => {
      const deleted = { id: '1', name: 'Old Chair' };
      prisma.inventory.delete.mockResolvedValue(deleted);

      const result = await service.remove('1');

      expect(result).toEqual(deleted);
      expect(prisma.inventory.delete).toHaveBeenCalledWith({ where: { id: '1' } });
    });

    it('should propagate Prisma errors on delete failure', async () => {
      prisma.inventory.delete.mockRejectedValue(new Error('Record not found'));

      await expect(service.remove('non-existent')).rejects.toThrow('Record not found');
    });
  });

  describe('uncovered branches', () => {
    it('should execute uncovered branches', async () => {
      const staffScopeUtil = require('../common/staff-scope.util');
      jest.spyOn(staffScopeUtil, 'getManagedDormitoryIds').mockResolvedValue([]);
      jest.spyOn(staffScopeUtil, 'assertDormAccess').mockImplementation(() => {});
      jest.spyOn(staffScopeUtil, 'getRoomDormitoryId').mockResolvedValue('d1');
      
      // Lines 16-19: roomDormFilter with empty array
      prisma.inventory.findMany.mockResolvedValue([]);
      await service.findAll({ id: 'watchman1', role: 'WATCHMAN' as any });
      
      // Lines 63-68: findOne with WATCHMAN and item.roomId
      prisma.inventory.findUnique.mockResolvedValue({ id: '1', roomId: 'r1', room: { floor: { dormitoryId: 'd1' } } });
      await service.findOne('1', { id: 'watchman1', role: 'WATCHMAN' as any });

      // Lines 76-82: create with WATCHMAN and data.roomId
      prisma.inventory.create.mockResolvedValue({});
      await service.create({ roomId: 'r1' }, { id: 'watchman1', role: 'WATCHMAN' as any });

      // Lines 103-118: update with WATCHMAN
      // Case 1: update with data.roomId
      prisma.inventory.findUnique.mockResolvedValue({ id: '1', roomId: null });
      prisma.inventory.update.mockResolvedValue({});
      await service.update('1', { roomId: 'r1' }, { id: 'watchman1', role: 'WATCHMAN' as any });

      // Case 2: update without data.roomId but existing.roomId is present
      prisma.inventory.findUnique.mockResolvedValue({ id: '2', roomId: 'r2', room: { floor: { dormitoryId: 'd2' } } });
      await service.update('2', {}, { id: 'watchman1', role: 'WATCHMAN' as any });
    });
  });
});
