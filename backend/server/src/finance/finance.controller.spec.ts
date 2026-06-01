import { Test, TestingModule } from '@nestjs/testing';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';
import { Role } from '@prisma/client';

const mockFinanceService = {
  getPayments: jest.fn().mockResolvedValue({ total: 0, charges: [] }),
  getStudentPayments: jest.fn().mockResolvedValue({ user: {}, charges: [] }),
  getFinanceSummary: jest.fn().mockResolvedValue({}),
  getDebtors: jest.fn().mockResolvedValue({ total: 0, data: [] }),
  createCharge: jest.fn().mockResolvedValue({}),
  updatePaymentStatus: jest.fn().mockResolvedValue({}),
  importUniversityDebts: jest.fn().mockResolvedValue({ created: 0 }),
  updateNotificationPreferences: jest.fn().mockResolvedValue({}),
  clearTuitionDebt: jest.fn().mockResolvedValue({ count: 0 }),
  createCheckoutSession: jest.fn().mockResolvedValue({ url: 'http://test.url' }),
  createAdvanceCheckoutSession: jest.fn().mockResolvedValue({ url: 'http://test.url' }),
  generateMonthlyBills: jest.fn().mockResolvedValue({}),
  verifyCheckoutSession: jest.fn().mockResolvedValue({ success: true }),
};

describe('FinanceController', () => {
  let controller: FinanceController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceController],
      providers: [
        { provide: FinanceService, useValue: mockFinanceService },
      ],
    }).compile();

    controller = module.get<FinanceController>(FinanceController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should execute all endpoints successfully', async () => {
    const adminReq = { user: { id: 'admin1', role: Role.ADMIN }, headers: {} };
    const studentReq = { user: { id: 'student1', role: Role.STUDENT } };
    const res = { redirect: jest.fn() };
    
    await controller.getPayments(0, 10, '', '', '', '');
    await controller.getStudentPayments(studentReq);
    await controller.getAnyStudentPayments('u1');
    await controller.getFinanceSummary();
    await controller.getDebtors();
    await controller.createCharge({ residentId: 'r1', type: 'RENT', amount: 100, dueDate: '2026-01-01', description: 'desc' });
    await controller.updatePaymentStatus('c1', true);
    await controller.importUniversityDebts(['test@test.com']);
    await controller.updateNotificationPreferences(studentReq, { notifyViaTelegram: true, notifyViaEmail: true });
    await controller.clearTuitionDebt('u1');
    await controller.createCheckoutSession('c1', 'http://s', 'http://c');
    await controller.createAdvanceCheckoutSession(studentReq, 1, 'http://s', 'http://c');
    await controller.triggerMonthlyBillsVercelCron(adminReq);
    await controller.generateMonthlyBills();
    await controller.verifyCheckoutSession('s1', 'c1', res);
    
    expect(mockFinanceService.getPayments).toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalled();
  });
});
