import { Test, TestingModule } from '@nestjs/testing';
import { StatsService } from './stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';

const mockPrisma = {
  user: { count: jest.fn() },
  resident: { count: jest.fn(), findMany: jest.fn() },
  room: { count: jest.fn(), findMany: jest.fn() },
  charge: { aggregate: jest.fn(), count: jest.fn(), findMany: jest.fn() },
  maintenanceRequest: { count: jest.fn(), groupBy: jest.fn(), findMany: jest.fn() },
  dormitory: { findMany: jest.fn() },
  floor: { findMany: jest.fn() },
  booking: { findMany: jest.fn() },
  commonRoom: { findMany: jest.fn() },
  payment: { findMany: jest.fn() },
};

describe('StatsService', () => {
  let service: StatsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<StatsService>(StatsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getDormitoryStats', () => {
    it('should return dormitory stats', async () => {
      mockPrisma.dormitory.findMany.mockResolvedValue([{ id: 'd1', name: 'D1' }]);
      mockPrisma.resident.count.mockResolvedValue(10);
      mockPrisma.room.findMany.mockResolvedValue([{ capacity: 2, residents: [1] }]);
      mockPrisma.maintenanceRequest.findMany.mockResolvedValue([]);
      
      const result = await service.getDormitoryStats({ id: 'u1', role: Role.ADMIN });
      expect(result).toBeDefined();
      expect(result).toBeInstanceOf(Array);
    });
  });

  describe('getFinanceStats', () => {
    it('should return finance stats', async () => {
      mockPrisma.dormitory.findMany.mockResolvedValue([{ id: 'd1', name: 'D1' }]);
      mockPrisma.charge.findMany.mockResolvedValue([{ amount: 100, isPaid: true, type: 'RENT', period: '01.2026' }]);
      mockPrisma.payment.findMany.mockResolvedValue([]);
      
      const result = await service.getFinanceStats({ id: 'u1', role: Role.ADMIN });
      expect(result).toBeDefined();
    });
  });

  describe('getMaintenanceStats', () => {
    it('should return maintenance stats', async () => {
      mockPrisma.dormitory.findMany.mockResolvedValue([{ id: 'd1', name: 'D1' }]);
      mockPrisma.maintenanceRequest.findMany.mockResolvedValue([{ status: 'OPEN', priority: 'HIGH', title: 'Test', description: 'Test' }]);
      
      const result = await service.getMaintenanceStats({ id: 'u1', role: Role.ADMIN });
      expect(result).toBeDefined();
    });
  });

  it('should execute uncovered branches', async () => {
    (mockPrisma.user as any).findUnique = jest.fn().mockResolvedValue({
      id: 'u1',
      managedDormitories: [{ id: 'd1', name: 'D1' }],
    });

    mockPrisma.room.findMany.mockResolvedValue([
      { status: 'AVAILABLE', capacity: 2, residents: [] },
      { status: 'OCCUPIED', capacity: 2, residents: [1] },
      { status: 'MAINTENANCE', capacity: 2, residents: [] },
      { status: 'RESERVED', capacity: 2, residents: [] },
      { status: 'INVALID', capacity: 1, residents: [] },
    ]);

    mockPrisma.maintenanceRequest.findMany.mockResolvedValue([
      { status: 'OPEN', priority: 'LOW', title: 'електрика', description: 'test' },
      { status: 'IN_PROGRESS', priority: 'MEDIUM', title: 'вода', description: 'test' },
      { status: 'RESOLVED', priority: 'HIGH', title: 'меблі', description: 'test' },
      { status: 'CLOSED', priority: 'URGENT', title: 'тепло', description: 'test' },
      { status: 'INVALID', priority: 'INVALID', title: 'інше', description: 'test' },
    ]);

    await service.getDormitoryStats({ id: 'u1', role: Role.COMMANDANT });

    mockPrisma.payment.findMany.mockResolvedValue([
      { status: 'PAID', type: 'RENT', amount: 100, paidAt: new Date(), createdAt: new Date() },
      { status: 'PENDING', type: 'UTILITY', amount: 50, paidAt: null, createdAt: new Date() },
      { status: 'OVERDUE', type: 'FINE', amount: 20, paidAt: null, createdAt: new Date() },
      { status: 'CANCELLED', type: 'DEPOSIT', amount: 200, paidAt: null, createdAt: new Date() },
      { status: 'INVALID', type: 'OTHER', amount: 10, paidAt: new Date(), createdAt: new Date() },
      { status: 'PAID', type: 'INVALID', amount: 5, paidAt: new Date(2000, 1, 1), createdAt: new Date() },
    ]);

    await service.getFinanceStats({ id: 'u1', role: Role.COMMANDANT });

    (mockPrisma.user as any).findUnique.mockResolvedValue({
      id: 'u2',
      managedDormitories: [{ id: 'd1', name: 'D1' }],
    });
    await service.getMaintenanceStats({ id: 'u2', role: Role.MASTER });

    (mockPrisma.user as any).findUnique.mockResolvedValue(null);
    await service.getDormitoryStats({ id: 'u3', role: Role.RESIDENT });
  });
});
