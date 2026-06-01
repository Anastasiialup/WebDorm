import { getManagedDormitoryIds, assertDormAccess, getRoomDormitoryId, getFloorDormitoryId } from './staff-scope.util';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';

describe('staff-scope.util', () => {
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      user: { findUnique: jest.fn() },
      room: { findUnique: jest.fn() },
      floor: { findUnique: jest.fn() },
    };
  });

  describe('getManagedDormitoryIds', () => {
    it('should return null for ADMIN', async () => {
      const result = await getManagedDormitoryIds(prismaMock as PrismaService, 'u1', Role.ADMIN);
      expect(result).toBeNull();
    });

    it('should return mapped ids for WATCHMAN', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        managedDormitories: [{ id: 'd1' }, { id: 'd2' }]
      });
      const result = await getManagedDormitoryIds(prismaMock as PrismaService, 'u1', Role.WATCHMAN);
      expect(result).toEqual(['d1', 'd2']);
    });

    it('should return empty array for STUDENT', async () => {
      const result = await getManagedDormitoryIds(prismaMock as PrismaService, 'u1', Role.STUDENT);
      expect(result).toEqual([]);
    });
  });

  describe('assertDormAccess', () => {
    it('should allow access if managedIds is null', () => {
      expect(() => assertDormAccess(null, 'd1')).not.toThrow();
    });

    it('should allow access if dormitoryId is in managedIds', () => {
      expect(() => assertDormAccess(['d1', 'd2'], 'd1')).not.toThrow();
    });

    it('should throw ForbiddenException if dormitoryId is not in managedIds', () => {
      expect(() => assertDormAccess(['d1'], 'd2')).toThrow(ForbiddenException);
    });
  });

  describe('getRoomDormitoryId', () => {
    it('should return dormitoryId from room', async () => {
      prismaMock.room.findUnique.mockResolvedValue({ floor: { dormitoryId: 'd1' } });
      const result = await getRoomDormitoryId(prismaMock as PrismaService, 'r1');
      expect(result).toBe('d1');
    });

    it('should throw if room not found', async () => {
      prismaMock.room.findUnique.mockResolvedValue(null);
      await expect(getRoomDormitoryId(prismaMock as PrismaService, 'r1')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getFloorDormitoryId', () => {
    it('should return dormitoryId from floor', async () => {
      prismaMock.floor.findUnique.mockResolvedValue({ dormitoryId: 'd1' });
      const result = await getFloorDormitoryId(prismaMock as PrismaService, 'f1');
      expect(result).toBe('d1');
    });

    it('should throw if floor not found', async () => {
      prismaMock.floor.findUnique.mockResolvedValue(null);
      await expect(getFloorDormitoryId(prismaMock as PrismaService, 'f1')).rejects.toThrow(ForbiddenException);
    });
  });
});
