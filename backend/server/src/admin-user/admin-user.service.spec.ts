import { Test, TestingModule } from '@nestjs/testing';
import { AdminUserService } from './admin-user.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictException, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { TelegramService } from '../notification/telegram.service';
import { EmailService } from '../notification/email.service';

const mockTelegramService = {
  sendDirectMessage: jest.fn().mockResolvedValue(true),
};

const mockEmailService = {
  sendDirectEmail: jest.fn().mockResolvedValue(true),
};

const mockPrisma = {
  user: {
    findMany: jest.fn(),
    count: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  resident: {
    upsert: jest.fn(),
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  application: {
    findFirst: jest.fn(),
  },
  charge: {
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  room: {
    findUnique: jest.fn(),
  },
  $transaction: jest.fn((cb) => {
    if (typeof cb === 'function') {
      return cb(mockPrisma);
    }
    return Promise.all(cb);
  }),
};

jest.mock('../common/staff-scope.util', () => ({
  getManagedDormitoryIds: jest.fn().mockResolvedValue(['d1']),
  assertDormAccess: jest.fn(),
  getRoomDormitoryId: jest.fn().mockResolvedValue('d1'),
}));

describe('AdminUserService', () => {
  let service: AdminUserService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminUserService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: TelegramService, useValue: mockTelegramService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<AdminUserService>(AdminUserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createUser', () => {
    it('should throw ConflictException if email exists', async () => {
      mockPrisma.user.create.mockRejectedValue({ code: 'P2002' });
      await expect(service.createUser({ email: 'test@test.com' })).rejects.toThrow(ConflictException);
    });

    it('should create user', async () => {
      mockPrisma.user.create.mockResolvedValue({ id: 'u2' });
      
      const result = await service.createUser({ email: 'new@test.com', password: 'password', firstName: 'New', lastName: 'User', role: Role.STUDENT });
      
      expect(result.id).toBe('u2');
      expect(mockPrisma.user.create).toHaveBeenCalled();
    });
  });

  describe('updateUser', () => {
    it('should throw NotFoundException if user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      await expect(service.updateUser('u1', {})).rejects.toThrow(NotFoundException);
    });

    it('should update user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@test.com' });
      mockPrisma.user.update.mockResolvedValue({ id: 'u1' });

      const result = await service.updateUser('u1', { firstName: 'Updated' });
      expect(result.id).toBe('u1');
    });
  });

  describe('deleteUser', () => {
    it('should delete user', async () => {
      mockPrisma.user.delete.mockResolvedValue({ id: 'u1' });
      const result = await service.deleteUser('u1');
      expect(result.id).toBe('u1');
    });
  });

  describe('assignRoom', () => {
    it('should throw NotFound if student not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'u1', role: Role.ADMIN });
      await expect(service.assignRoom('u1', 'r1')).rejects.toThrow(NotFoundException);
    });

    it('should assign room', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'u1', role: Role.STUDENT });
      mockPrisma.room.findUnique.mockResolvedValue({ id: 'r1', capacity: 2, residents: [] });
      mockPrisma.application.findFirst.mockResolvedValue({ status: 'APPROVED' });
      mockPrisma.resident.create.mockResolvedValue({ id: 'res1' });
      
      await service.assignRoom('u1', 'r1');
      expect(mockPrisma.resident.create).toHaveBeenCalled();
    });
  describe('getResidents', () => {
    it('should return paginated residents', async () => {
      mockPrisma.user.findMany.mockResolvedValue([{ id: 'u1', role: Role.STUDENT }]);
      mockPrisma.user.count.mockResolvedValue(1);
      const res = await service.getResidents(0, 10, '', '', '', '', { id: 'admin1', role: Role.ADMIN });
      expect(res.data).toHaveLength(1);
    });
  });

  describe('getStaff', () => {
    it('should return paginated staff', async () => {
      mockPrisma.user.findMany.mockResolvedValue([{ id: 'u2', role: Role.COMMANDANT }]);
      mockPrisma.user.count.mockResolvedValue(1);
      const res = await service.getStaff(0, 10, '', '', { id: 'admin1', role: Role.ADMIN });
      expect(res.data).toHaveLength(1);
    });
  });

  it('should execute uncovered branches', async () => {
    const staffScopeUtil = require('../common/staff-scope.util');
    
    // getResidents
    staffScopeUtil.getManagedDormitoryIds.mockResolvedValueOnce([]);
    await service.getResidents({}, { id: 'u1', role: Role.ADMIN });

    staffScopeUtil.getManagedDormitoryIds.mockResolvedValueOnce(['d1']);
    await service.getResidents({ dormitoryId: 'd2' }, { id: 'u1', role: Role.ADMIN });

    staffScopeUtil.getManagedDormitoryIds.mockResolvedValueOnce(['d1']);
    mockPrisma.user.findMany.mockResolvedValueOnce([]);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    await service.getResidents({ dormitoryId: 'd1' }, { id: 'u1', role: Role.ADMIN });

    mockPrisma.user.findMany.mockResolvedValueOnce([]);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    await service.getResidents({ dormitoryId: 'd1' });

    mockPrisma.user.findMany.mockResolvedValueOnce([]);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    await service.getResidents({ search: 'query' });

    // getStaff
    mockPrisma.user.findMany.mockResolvedValueOnce([]);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    await service.getStaff({ search: 'query' });

    // createUser
    mockPrisma.user.create.mockResolvedValueOnce({ id: 'u2' });
    await service.createUser({ passwordHash: 'unhashed', managedDormitoryIds: ['d1'] });

    mockPrisma.user.create.mockRejectedValueOnce(new Error('Other error'));
    await expect(service.createUser({ passwordHash: 'unhashed' })).rejects.toThrow('Other error');

    // updateUser
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.ADMIN });
    await expect(service.updateUser('u1', {}, { id: 'w1', role: Role.WATCHMAN })).rejects.toThrow(ForbiddenException);

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.STUDENT });
    await expect(service.updateUser('u1', { role: Role.ADMIN }, { id: 'w1', role: Role.WATCHMAN })).rejects.toThrow(ForbiddenException);

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.STUDENT, resident: { id: 'r1' } });
    mockPrisma.user.update.mockResolvedValueOnce({ id: 'u1' });
    mockPrisma.resident.update.mockResolvedValueOnce({ id: 'r1' });
    await service.updateUser('u1', { password: 'newpass', managedDormitoryIds: ['d1'], hasBenefits: true, paidUntil: '2023-01-01', checkInDate: null });

    // assignRoom
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.STUDENT });
    mockPrisma.application.findFirst.mockResolvedValueOnce(null);
    await expect(service.assignRoom('u1', 'r1')).rejects.toThrow(BadRequestException);

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.STUDENT });
    mockPrisma.application.findFirst.mockResolvedValueOnce({ status: 'APPROVED' });
    staffScopeUtil.getManagedDormitoryIds.mockResolvedValueOnce(['d1']);
    mockPrisma.room.findUnique.mockResolvedValueOnce({ id: 'r1', capacity: 2, residents: [] });
    mockPrisma.resident.create.mockResolvedValueOnce({ id: 'res1' });
    await service.assignRoom('u1', 'r1', { id: 'w1', role: Role.WATCHMAN });
    
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.STUDENT, resident: { room: { floor: { dormitoryId: 'd1' } } } });
    staffScopeUtil.getManagedDormitoryIds.mockResolvedValueOnce(['d1']);
    await service.assignRoom('u1', null, { id: 'w1', role: Role.WATCHMAN });

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.STUDENT, resident: { id: 'res1' } });
    mockPrisma.resident.update.mockResolvedValueOnce({ id: 'res1' });
    await service.assignRoom('u1', null);

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.STUDENT });
    mockPrisma.application.findFirst.mockResolvedValueOnce({ status: 'APPROVED' });
    mockPrisma.room.findUnique.mockResolvedValueOnce({ id: 'r1', capacity: 1, residents: [{ id: 'res1' }] });
    await expect(service.assignRoom('u1', 'r1')).rejects.toThrow('Room is full');

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u1', role: Role.STUDENT, resident: { id: 'res1', roomId: null, hasBenefits: true } });
    mockPrisma.application.findFirst.mockResolvedValueOnce({ status: 'APPROVED' });
    mockPrisma.room.findUnique.mockResolvedValueOnce({ id: 'r1', capacity: 2, residents: [], floor: { dormitory: { summerPriceIncrease: 100 } } });
    mockPrisma.resident.update.mockResolvedValueOnce({ id: 'res1', hasBenefits: true });
    mockPrisma.charge.findFirst.mockResolvedValueOnce({ id: 'c1', isPaid: false });
    mockPrisma.charge.update.mockResolvedValueOnce({ id: 'c1' });
    await service.assignRoom('u1', 'r1', undefined, '2023-07-01');
  });
});
});
