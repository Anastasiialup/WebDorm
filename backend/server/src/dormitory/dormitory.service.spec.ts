import { Test, TestingModule } from '@nestjs/testing';
import { DormitoryService } from './dormitory.service';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';

const mockPrisma = {
  dormitory: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  floor: {
    findMany: jest.fn(),
    createMany: jest.fn(),
    deleteMany: jest.fn(),
    update: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
  }
};

describe('DormitoryService', () => {
  let service: DormitoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DormitoryService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<DormitoryService>(DormitoryService);
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all dormitories with floor count', async () => {
      mockPrisma.dormitory.findMany.mockResolvedValue([
        { id: '1', name: 'Dorm 1', _count: { floors: 5 } }
      ]);
      const result = await service.findAll();
      expect(result).toEqual([{ id: '1', name: 'Dorm 1', _count: { floors: 5 }, totalFloors: 5 }]);
    });
  });

  describe('findOne', () => {
    it('should throw if not found', async () => {
      mockPrisma.dormitory.findUnique.mockResolvedValue(null);
      await expect(service.findOne('1')).rejects.toThrow(NotFoundException);
    });

    it('should return dormitory with floor count', async () => {
      mockPrisma.dormitory.findUnique.mockResolvedValue({ 
        id: '1', 
        floors: [{}, {}] 
      });
      const result = await service.findOne('1');
      expect(result.totalFloors).toBe(2);
    });
  });

  describe('create', () => {
    it('should create dormitory and sync floors', async () => {
      mockPrisma.dormitory.create.mockResolvedValue({ id: '1' });
      mockPrisma.floor.findMany.mockResolvedValue([]);
      
      await service.create({ name: 'Dorm 1', totalFloors: 2 });
      
      expect(mockPrisma.dormitory.create).toHaveBeenCalled();
      expect(mockPrisma.floor.createMany).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ number: 1, dormitoryId: '1' }),
          expect.objectContaining({ number: 2, dormitoryId: '1' })
        ])
      }));
    });
  });

  describe('update', () => {
    it('should throw ForbiddenException for WATCHMAN', async () => {
      await expect(service.update('1', {}, { id: 'w1', role: Role.WATCHMAN }))
        .rejects.toThrow(ForbiddenException);
    });

    it('should update dormitory and sync floors if totalFloors changed', async () => {
      mockPrisma.dormitory.findUnique.mockResolvedValue({ id: '1', _count: { floors: 2 } });
      mockPrisma.dormitory.update.mockResolvedValue({ id: '1' });
      mockPrisma.floor.findMany.mockResolvedValue([{ id: 'f1', number: 1 }, { id: 'f2', number: 2 }]);
      
      await service.update('1', { totalFloors: 3 });
      
      expect(mockPrisma.floor.createMany).toHaveBeenCalled();
      expect(mockPrisma.dormitory.update).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete the dormitory', async () => {
      mockPrisma.dormitory.delete.mockResolvedValue({ id: '1' });
      await service.remove('1');
      expect(mockPrisma.dormitory.delete).toHaveBeenCalledWith({ where: { id: '1' } });
    });
  });
});
