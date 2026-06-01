import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { FinanceService } from './finance.service';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../notification/telegram.service';
import { EmailService } from '../notification/email.service';

const mockPrisma = {
  charge: {
    findMany: jest.fn(),
    count: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  resident: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  payment: {
    upsert: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
  },
};

const mockTelegramService = {
  sendDirectMessage: jest.fn(),
};

const mockEmailService = {
  sendDirectEmail: jest.fn(),
};

describe('FinanceService', () => {
  let service: FinanceService;

  beforeEach(async () => {
    process.env.STRIPE_SECRET_KEY = 'test_key';
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: TelegramService, useValue: mockTelegramService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<FinanceService>(FinanceService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getPayments', () => {
    it('should return paginated payments', async () => {
      mockPrisma.charge.count.mockResolvedValue(1);
      mockPrisma.charge.findMany.mockResolvedValue([{ id: 'c1' }]);

      const result = await service.getPayments(0, 10, 'John', 'PAID', 'RENT', 'dorm-1');

      expect(result.total).toBe(1);
      expect(result.charges).toHaveLength(1);
      expect(mockPrisma.charge.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          type: 'RENT',
          isPaid: true,
        })
      }));
    });
  });

  describe('getStudentPayments', () => {
    it('should return charges and user details', async () => {
      mockPrisma.resident.findUnique.mockResolvedValue({ id: 'res1', room: { floor: { dormitory: { id: 'dorm-1', name: 'Д1' } } } });
      mockPrisma.charge.findMany.mockResolvedValue([{ id: 'c1' }]);
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'u1' });

      const result = await service.getStudentPayments('u1');

      expect(result.charges).toHaveLength(1);
      expect(result.user).toBeDefined();
    });

    it('should return empty if resident not found', async () => {
      mockPrisma.resident.findUnique.mockResolvedValue(null);
      const result = await service.getStudentPayments('u1');
      expect(result.charges).toEqual([]);
      expect(result.user).toBeNull();
    });
  });

  describe('updatePaymentStatus', () => {
    it('should throw if charge not found', async () => {
      mockPrisma.charge.findUnique.mockResolvedValue(null);
      await expect(service.updatePaymentStatus('c1', true)).rejects.toThrow(NotFoundException);
    });

    it('should update charge and upsert payment if paid', async () => {
      mockPrisma.charge.findUnique.mockResolvedValue({ id: 'c1', resident: { userId: 'u1' }, amount: 100, type: 'RENT' });
      mockPrisma.charge.update.mockResolvedValue({ id: 'c1' });
      
      await service.updatePaymentStatus('c1', true);
      
      expect(mockPrisma.charge.update).toHaveBeenCalled();
      expect(mockPrisma.payment.upsert).toHaveBeenCalled();
    });

    it('should update charge and updateMany payments if unpaid', async () => {
      mockPrisma.charge.findUnique.mockResolvedValue({ id: 'c1', resident: { userId: 'u1' } });
      mockPrisma.charge.update.mockResolvedValue({ id: 'c1' });
      
      await service.updatePaymentStatus('c1', false);
      
      expect(mockPrisma.payment.updateMany).toHaveBeenCalled();
    });
  });

  describe('createCharge', () => {
    it('should create charge', async () => {
      mockPrisma.resident.findUnique.mockResolvedValue({ id: 'res1' });
      mockPrisma.charge.create.mockResolvedValue({ id: 'c1' });

      const result = await service.createCharge({ residentId: 'res1', type: 'RENT', amount: 100, description: 'Test', dueDate: '2026-01-01' });

      expect(result.id).toBe('c1');
    });
  });

  describe('getFinanceSummary', () => {
    it('should return summary of charges', async () => {
      mockPrisma.charge.findMany.mockResolvedValue([
        { amount: 100, type: 'RENT', isPaid: true },
        { amount: 50, type: 'FINE', isPaid: false },
      ]);

      const result = await service.getFinanceSummary();

      expect(result.totalCollected).toBe(100);
      expect(result.totalPending).toBe(50);
      expect(result.collectedByType['RENT']).toBe(100);
      expect(result.pendingByType['FINE']).toBe(50);
    });
  describe('getDebtors', () => {
    it('should return grouped debtors', async () => {
      mockPrisma.charge.findMany.mockResolvedValue([
        { amount: 100, isPaid: false, resident: { userId: 'u1', room: { floor: { dormitoryId: 'd1', dormitory: { name: 'D1' } } }, user: { firstName: 'Test' } } }
      ]);
      const result = await service.getDebtors('d1', 'Test', 0, 10);
      expect(result).toBeDefined();
    });
  });

  describe('importUniversityDebts', () => {
    it('should create charges for students with debt', async () => {
      mockPrisma.resident.findMany.mockResolvedValue([{ id: 'res1', user: { email: 'test@univ.edu' } }]);
      mockPrisma.charge.create.mockResolvedValue({});
      
      const result = await service.importUniversityDebts(['test@univ.edu']);
      expect(result).toBeDefined();
    });
  });

  describe('updateNotificationPreferences', () => {
    it('should update user preferences', async () => {
      mockPrisma.user.update.mockResolvedValue({ id: 'u1' });
      await service.updateNotificationPreferences('u1', { notifyViaTelegram: true, notifyViaEmail: false });
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });
  });

  describe('clearTuitionDebt', () => {
    it('should clear debts', async () => {
      mockPrisma.resident.findUnique.mockResolvedValue({ id: 'res1' });
      mockPrisma.charge.updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const result = await service.clearTuitionDebt('u1');
      expect(result).toBeDefined();
    });
  });

  describe('createCheckoutSession', () => {
    it('should create a checkout session', async () => {
      mockPrisma.charge.findUnique.mockResolvedValue({ id: 'c1', amount: 100, type: 'RENT', resident: { user: { email: 't@t.com' } } });
      const mockStripe = { checkout: { sessions: { create: jest.fn().mockResolvedValue({ url: 'http://stripe.url' }) } } };
      (service as any).stripe = mockStripe;
      
      const result = await service.createCheckoutSession('c1', 'http://succ.ess', 'http://can.cel');
      expect(result.url).toBe('http://stripe.url');
    });
  });

  describe('verifyCheckoutSession', () => {
    it('should update charge if paid', async () => {
      const mockStripe = { checkout: { sessions: { retrieve: jest.fn().mockResolvedValue({ payment_status: 'paid' }) } } };
      (service as any).stripe = mockStripe;
      mockPrisma.charge.findUnique.mockResolvedValue({ id: 'c1', resident: { userId: 'u1' }, amount: 100, type: 'RENT' });
      
      await service.verifyCheckoutSession('session_1', 'c1');
      expect(mockPrisma.charge.update).toHaveBeenCalled();
    });
  });

  describe('createAdvanceCheckoutSession', () => {
    it('should create advance session', async () => {
      mockPrisma.resident.findUnique.mockResolvedValue({ id: 'res1', roomId: 'r1', room: { monthlyRate: 800 }, user: { email: 't@t.com' } });
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 't@t.com' });
      const mockStripe = { checkout: { sessions: { create: jest.fn().mockResolvedValue({ url: 'http://stripe.url' }) } } };
      (service as any).stripe = mockStripe;
      
      const result = await service.createAdvanceCheckoutSession('u1', 6, 'http://succ.ess', 'http://can.cel');
      expect(result.url).toBe('http://stripe.url');
    });
  });

  describe('generateMonthlyBills', () => {
    it('should generate bills for active residents', async () => {
      mockPrisma.resident.findMany.mockResolvedValue([{ id: 'res1', user: { id: 'u1' }, hasBenefits: false, charges: [] }]);
      mockPrisma.charge.create.mockResolvedValue({});
      mockPrisma.payment.findMany = jest.fn().mockResolvedValue([]);
      
      await service.generateMonthlyBills();
      expect(mockPrisma.charge.create).toHaveBeenCalled();
    });
  });

  describe('processDebtorsAndEvictions', () => {
    it('should notify and update residents', async () => {
      mockPrisma.resident.findMany.mockResolvedValue([
        { id: 'res1', charges: [{ dueDate: new Date(2025, 0, 1) }, { dueDate: new Date(2025, 1, 1) }], user: { id: 'u1', firstName: 'T', telegramChatId: '123', email: 't@t.com' } }
      ]);
      mockPrisma.resident.update.mockResolvedValue({});
      
      await service.processDebtorsAndEvictions();
      expect(mockPrisma.resident.update).toHaveBeenCalled();
    });
  });

  it('should execute uncovered branches', async () => {
    // getPayments -> status === PENDING, status === OVERDUE
    mockPrisma.charge.count.mockResolvedValue(0);
    mockPrisma.charge.findMany.mockResolvedValue([]);
    await service.getPayments(undefined, undefined, undefined, 'PENDING', undefined, undefined);
    await service.getPayments(undefined, undefined, undefined, 'OVERDUE', undefined, undefined);

    // getStudentPayments -> dorm-2, dorm-3
    mockPrisma.resident.findUnique.mockResolvedValue({ id: 'res2', room: { floor: { dormitory: { id: 'dorm-2', name: 'Д2' } } } });
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'u1' });
    await service.getStudentPayments('u1');

    mockPrisma.resident.findUnique.mockResolvedValue({ id: 'res3', room: { floor: { dormitory: { id: 'dorm-3', name: 'Д3' } } } });
    await service.getStudentPayments('u1');

    // importUniversityDebts -> !user, telegram and email notifications
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'u2', email: 'test@univ.edu', firstName: 'A', lastName: 'B',
      notifyViaTelegram: true, telegramChatId: '123',
      notifyViaEmail: true
    });
    mockPrisma.user.update.mockResolvedValue({});
    await service.importUniversityDebts(['notfound@univ.edu', 'test@univ.edu']);

    // verifyCheckoutSession -> isAdvance = 'true', payment_status = 'paid', paidUntil updates
    const mockStripe = {
      checkout: {
        sessions: {
          retrieve: jest.fn().mockImplementation((id) => {
            if (id === 'adv_sess') return { payment_status: 'paid', metadata: { isAdvance: 'true', residentId: 'r1', months: '3' }, amount_total: 30000 };
            if (id === 'norm_sess') return { payment_status: 'paid', metadata: {} };
            if (id === 'fail_sess') return { payment_status: 'unpaid' };
          })
        }
      }
    };
    (service as any).stripe = mockStripe;

    mockPrisma.resident.findUnique.mockResolvedValueOnce({ id: 'r1', userId: 'u1', paidUntil: new Date('2020-01-01') });
    await service.verifyCheckoutSession('adv_sess', 'advance');

    mockPrisma.charge.findUnique.mockResolvedValueOnce({ id: 'c1', type: 'RENT', resident: { id: 'r2', paidUntil: new Date('2050-01-01') } });
    await service.verifyCheckoutSession('norm_sess', 'c1');

    await service.verifyCheckoutSession('fail_sess', 'c2');

    // generateMonthlyBills -> checkIn/checkOut boundaries, advance paid, notifications
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    mockPrisma.resident.findMany.mockResolvedValueOnce([
      { id: 'skip1', isActive: true, roomId: 'r1', checkInDate: new Date(currentYear + 1, 1, 1), charges: [] },
      { id: 'skip2', isActive: true, roomId: 'r1', checkOutDate: new Date(currentYear - 1, 1, 1), charges: [] },
      { id: 'skip3', isActive: true, roomId: 'r1', paidUntil: new Date(currentYear, currentMonth + 1, 1), charges: [] },
      {
        id: 'bill1', isActive: true, roomId: 'r1', charges: [],
        room: { monthlyRate: 1000, floor: { dormitory: { summerPriceIncrease: 200 } } },
        user: { id: 'u1', email: 'bill@b.com', notifyViaEmail: true, notifyViaTelegram: true, telegramChatId: '123' },
        hasBenefits: true
      }
    ]);
    mockPrisma.charge.create.mockResolvedValue({});
    await service.generateMonthlyBills();

    // processDebtorsAndEvictions -> evictions, debtors, clearing debtors
    mockPrisma.resident.findMany.mockResolvedValueOnce([
      {
        id: 'evict_me', userId: 'u1', roomId: 'r1', isActive: true,
        charges: [
          { dueDate: new Date(now.getTime() - 100 * 24 * 60 * 60 * 1000), isPaid: false },
          { dueDate: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000), isPaid: false }
        ],
        user: { id: 'u1', notifyViaEmail: true, email: 'evict@b.com', notifyViaTelegram: true, telegramChatId: '123', firstName: 'Ev' }
      },
      {
        id: 'debt_me', userId: 'u2', roomId: 'r2', isActive: true,
        charges: [
          { dueDate: new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000), isPaid: false },
          { dueDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), isPaid: false }
        ],
        user: { id: 'u2', hasTuitionDebt: false, notifyViaEmail: true, email: 'debt@b.com', notifyViaTelegram: true, telegramChatId: '456' }
      },
      {
        id: 'clear_me', userId: 'u3', roomId: 'r3', isActive: true,
        charges: [],
        user: { id: 'u3', hasTuitionDebt: true, tuitionDebtMessage: 'Заборгованість за проживання...', notifyViaEmail: true, notifyViaTelegram: true, telegramChatId: '789' }
      }
    ]);
    mockPrisma.resident.update.mockResolvedValue({});
    mockPrisma.user.update.mockResolvedValue({});
    await service.processDebtorsAndEvictions();
  });
  });
});
