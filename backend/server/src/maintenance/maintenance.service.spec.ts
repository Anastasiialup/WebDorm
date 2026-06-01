import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MaintenanceService } from './maintenance.service';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../notification/telegram.service';
import { EmailService } from '../notification/email.service';

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
  maintenanceRequest: {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  $transaction: jest.fn((args: any) =>
    Array.isArray(args) ? Promise.all(args) : args(mockPrisma),
  ),
};

const mockTelegramService = {
  sendDirectMessage: jest.fn(),
};

const mockEmailService = {
  sendDirectEmail: jest.fn(),
};

describe('MaintenanceService', () => {
  let service: MaintenanceService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaintenanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: TelegramService, useValue: mockTelegramService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<MaintenanceService>(MaintenanceService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── createRequest ──────────────────────────────────────────────────

  describe('createRequest', () => {
    const userId = 'user-1';
    const requestData = {
      title: 'Broken pipe',
      description: 'Water leaking in bathroom',
      priority: 'HIGH',
    };

    it('should create a request when user has a dormitory and notify masters', async () => {
      const dormitoryId = 'dorm-1';
      const userWithRoom = {
        id: userId,
        resident: {
          roomId: 'room-1',
          room: {
            floor: { dormitoryId },
          },
        },
      };
      const createdRequest = {
        id: 'req-1',
        ...requestData,
        requestedById: userId,
        roomId: 'room-1',
        dormitoryId,
        status: 'OPEN',
      };
      const masters = [
        {
          id: 'master-1',
          notifyViaTelegram: true,
          telegramChatId: '123456',
          notifyViaEmail: true,
          email: 'master1@example.com',
        },
        {
          id: 'master-2',
          notifyViaTelegram: false,
          telegramChatId: null,
          notifyViaEmail: true,
          email: 'master2@example.com',
        },
      ];

      mockPrisma.user.findUnique.mockResolvedValue(userWithRoom);
      mockPrisma.maintenanceRequest.create.mockResolvedValue(createdRequest);
      mockPrisma.user.findMany.mockResolvedValue(masters);

      const result = await service.createRequest(userId, requestData);

      expect(result).toEqual(createdRequest);
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: userId },
        include: {
          resident: { include: { room: { include: { floor: true } } } },
        },
      });
      expect(mockPrisma.maintenanceRequest.create).toHaveBeenCalledWith({
        data: {
          title: requestData.title,
          description: requestData.description,
          priority: requestData.priority,
          requestedById: userId,
          roomId: 'room-1',
          dormitoryId,
          status: 'OPEN',
        },
      });
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: {
          role: 'MASTER',
          managedDormitories: { some: { id: dormitoryId } },
        },
      });
      // master-1 has both telegram and email enabled
      expect(mockTelegramService.sendDirectMessage).toHaveBeenCalledTimes(1);
      expect(mockTelegramService.sendDirectMessage).toHaveBeenCalledWith(
        '123456',
        expect.stringContaining('Broken pipe'),
      );
      // both masters have email enabled
      expect(mockEmailService.sendDirectEmail).toHaveBeenCalledTimes(2);
      expect(mockEmailService.sendDirectEmail).toHaveBeenCalledWith(
        'master1@example.com',
        expect.stringContaining('Broken pipe'),
        expect.stringContaining('Broken pipe'),
      );
      expect(mockEmailService.sendDirectEmail).toHaveBeenCalledWith(
        'master2@example.com',
        expect.stringContaining('Broken pipe'),
        expect.stringContaining('Broken pipe'),
      );
    });

    it('should create a request without dormitory and skip notifications', async () => {
      const userWithoutRoom = {
        id: userId,
        resident: null,
      };
      const createdRequest = {
        id: 'req-2',
        ...requestData,
        requestedById: userId,
        roomId: null,
        dormitoryId: null,
        status: 'OPEN',
      };

      mockPrisma.user.findUnique.mockResolvedValue(userWithoutRoom);
      mockPrisma.maintenanceRequest.create.mockResolvedValue(createdRequest);

      const result = await service.createRequest(userId, requestData);

      expect(result).toEqual(createdRequest);
      expect(mockPrisma.maintenanceRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          roomId: null,
          dormitoryId: null,
        }),
      });
      // No masters should be fetched when there is no dormitory
      expect(mockPrisma.user.findMany).not.toHaveBeenCalled();
      expect(mockTelegramService.sendDirectMessage).not.toHaveBeenCalled();
      expect(mockEmailService.sendDirectEmail).not.toHaveBeenCalled();
    });

    it('should create a request when user is null (edge case)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      const createdRequest = {
        id: 'req-3',
        ...requestData,
        requestedById: userId,
        roomId: null,
        dormitoryId: null,
        status: 'OPEN',
      };
      mockPrisma.maintenanceRequest.create.mockResolvedValue(createdRequest);

      const result = await service.createRequest(userId, requestData);

      expect(result).toEqual(createdRequest);
      expect(mockPrisma.maintenanceRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          roomId: null,
          dormitoryId: null,
        }),
      });
      expect(mockPrisma.user.findMany).not.toHaveBeenCalled();
    });

    it('should not send telegram if master has no chatId', async () => {
      const dormitoryId = 'dorm-1';
      const userWithRoom = {
        id: userId,
        resident: {
          roomId: 'room-1',
          room: { floor: { dormitoryId } },
        },
      };
      const masters = [
        {
          id: 'master-3',
          notifyViaTelegram: true,
          telegramChatId: null, // no chat id
          notifyViaEmail: false,
          email: null,
        },
      ];

      mockPrisma.user.findUnique.mockResolvedValue(userWithRoom);
      mockPrisma.maintenanceRequest.create.mockResolvedValue({ id: 'req-4' });
      mockPrisma.user.findMany.mockResolvedValue(masters);

      await service.createRequest(userId, requestData);

      expect(mockTelegramService.sendDirectMessage).not.toHaveBeenCalled();
      expect(mockEmailService.sendDirectEmail).not.toHaveBeenCalled();
    });

    it('should not send email if master has notifyViaEmail disabled', async () => {
      const dormitoryId = 'dorm-1';
      const userWithRoom = {
        id: userId,
        resident: {
          roomId: 'room-1',
          room: { floor: { dormitoryId } },
        },
      };
      const masters = [
        {
          id: 'master-4',
          notifyViaTelegram: false,
          telegramChatId: '999',
          notifyViaEmail: false,
          email: 'master4@example.com',
        },
      ];

      mockPrisma.user.findUnique.mockResolvedValue(userWithRoom);
      mockPrisma.maintenanceRequest.create.mockResolvedValue({ id: 'req-5' });
      mockPrisma.user.findMany.mockResolvedValue(masters);

      await service.createRequest(userId, requestData);

      expect(mockTelegramService.sendDirectMessage).not.toHaveBeenCalled();
      expect(mockEmailService.sendDirectEmail).not.toHaveBeenCalled();
    });

    it('should handle no masters found for the dormitory', async () => {
      const dormitoryId = 'dorm-1';
      const userWithRoom = {
        id: userId,
        resident: {
          roomId: 'room-1',
          room: { floor: { dormitoryId } },
        },
      };

      mockPrisma.user.findUnique.mockResolvedValue(userWithRoom);
      mockPrisma.maintenanceRequest.create.mockResolvedValue({ id: 'req-6' });
      mockPrisma.user.findMany.mockResolvedValue([]);

      const result = await service.createRequest(userId, requestData);

      expect(result).toEqual({ id: 'req-6' });
      expect(mockTelegramService.sendDirectMessage).not.toHaveBeenCalled();
      expect(mockEmailService.sendDirectEmail).not.toHaveBeenCalled();
    });
  });

  // ─── getMyRequests ──────────────────────────────────────────────────

  describe('getMyRequests', () => {
    it('should return user maintenance requests ordered by createdAt desc', async () => {
      const userId = 'user-1';
      const requests = [
        {
          id: 'req-1',
          title: 'Request 1',
          createdAt: new Date('2025-06-01'),
          assignedTo: { firstName: 'John', lastName: 'Doe', phone: '+380123456789' },
        },
        {
          id: 'req-2',
          title: 'Request 2',
          createdAt: new Date('2025-05-15'),
          assignedTo: null,
        },
      ];

      mockPrisma.maintenanceRequest.findMany.mockResolvedValue(requests);

      const result = await service.getMyRequests(userId);

      expect(result).toEqual(requests);
      expect(mockPrisma.maintenanceRequest.findMany).toHaveBeenCalledWith({
        where: { requestedById: userId },
        orderBy: { createdAt: 'desc' },
        include: {
          assignedTo: {
            select: { firstName: true, lastName: true, phone: true },
          },
        },
      });
    });

    it('should return empty array when user has no requests', async () => {
      mockPrisma.maintenanceRequest.findMany.mockResolvedValue([]);

      const result = await service.getMyRequests('user-no-requests');

      expect(result).toEqual([]);
    });
  });

  // ─── getMasters ─────────────────────────────────────────────────────

  describe('getMasters', () => {
    it('should return all users with MASTER role and selected fields', async () => {
      const masters = [
        {
          id: 'master-1',
          firstName: 'Ivan',
          lastName: 'Petrov',
          patronymic: 'Oleksiyovych',
          phone: '+380111111111',
          email: 'ivan@example.com',
          bio: 'Experienced plumber',
          avatarUrl: '/avatars/ivan.jpg',
        },
      ];

      mockPrisma.user.findMany.mockResolvedValue(masters);

      const result = await service.getMasters();

      expect(result).toEqual(masters);
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: { role: 'MASTER' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          patronymic: true,
          phone: true,
          email: true,
          bio: true,
          avatarUrl: true,
        },
      });
    });

    it('should return empty array when no masters exist', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);

      const result = await service.getMasters();

      expect(result).toEqual([]);
    });
  });

  // ─── getAllRequests ──────────────────────────────────────────────────

  describe('getAllRequests', () => {
    it('should return paginated requests without filters', async () => {
      const data = [{ id: 'req-1', title: 'Test request' }];
      const total = 1;

      mockPrisma.maintenanceRequest.findMany.mockResolvedValue(data);
      mockPrisma.maintenanceRequest.count.mockResolvedValue(total);
      mockPrisma.$transaction.mockResolvedValue([data, total]);

      const result = await service.getAllRequests();

      expect(result).toEqual({ data, total });
    });

    it('should filter by status when provided', async () => {
      const data = [{ id: 'req-1', status: 'OPEN' }];
      mockPrisma.$transaction.mockResolvedValue([data, 1]);

      const result = await service.getAllRequests('OPEN');

      expect(result).toEqual({ data, total: 1 });
    });

    it('should filter by dormitoryId when provided', async () => {
      const data = [{ id: 'req-1', dormitoryId: 'dorm-1' }];
      mockPrisma.$transaction.mockResolvedValue([data, 1]);

      const result = await service.getAllRequests(undefined, 'dorm-1');

      expect(result).toEqual({ data, total: 1 });
    });

    it('should return empty data for MASTER role user', async () => {
      const masterUser = { id: 'master-1', role: 'MASTER' };
      mockPrisma.user.findUnique.mockResolvedValue({ managedDormitories: [] });

      const result = await service.getAllRequests(
        undefined,
        undefined,
        0,
        10,
        masterUser,
      );

      expect(result).toEqual({ data: [], total: 0 });
      // $transaction should not be called for MASTER scope
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should use skip and take for pagination', async () => {
      mockPrisma.$transaction.mockResolvedValue([[], 0]);

      await service.getAllRequests(undefined, undefined, 20, 5);

      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });
  });

  // ─── updateRequest ──────────────────────────────────────────────────

  describe('updateRequest', () => {
    const requestId = 'req-1';
    const userId = 'admin-1';
    const existingRequest = {
      id: requestId,
      title: 'Test',
      status: 'OPEN',
      requestedById: 'user-1',
    };

    it('should throw NotFoundException when request does not exist', async () => {
      mockPrisma.maintenanceRequest.findUnique.mockResolvedValue(null);

      await expect(
        service.updateRequest(requestId, userId, { status: 'IN_PROGRESS' }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.maintenanceRequest.update).not.toHaveBeenCalled();
    });

    it('should update status to IN_PROGRESS with resolvedAt set to null', async () => {
      mockPrisma.maintenanceRequest.findUnique.mockResolvedValue(
        existingRequest,
      );
      const updatedRequest = { ...existingRequest, status: 'IN_PROGRESS' };
      mockPrisma.maintenanceRequest.update.mockResolvedValue(updatedRequest);

      const result = await service.updateRequest(requestId, userId, {
        status: 'IN_PROGRESS',
      });

      expect(result).toEqual(updatedRequest);
      expect(mockPrisma.maintenanceRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: expect.objectContaining({
          status: 'IN_PROGRESS',
          resolvedAt: null,
        }),
        include: expect.any(Object),
      });
    });

    it('should set resolvedAt when status is RESOLVED', async () => {
      mockPrisma.maintenanceRequest.findUnique.mockResolvedValue(
        existingRequest,
      );
      const updatedRequest = {
        ...existingRequest,
        status: 'RESOLVED',
        resolvedAt: new Date(),
      };
      mockPrisma.maintenanceRequest.update.mockResolvedValue(updatedRequest);

      const result = await service.updateRequest(requestId, userId, {
        status: 'RESOLVED',
      });

      expect(result).toEqual(updatedRequest);
      expect(mockPrisma.maintenanceRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: expect.objectContaining({
          status: 'RESOLVED',
          resolvedAt: expect.any(Date),
        }),
        include: expect.any(Object),
      });
    });

    it('should set resolvedAt when status is CLOSED', async () => {
      mockPrisma.maintenanceRequest.findUnique.mockResolvedValue(
        existingRequest,
      );
      const updatedRequest = {
        ...existingRequest,
        status: 'CLOSED',
        resolvedAt: new Date(),
      };
      mockPrisma.maintenanceRequest.update.mockResolvedValue(updatedRequest);

      const result = await service.updateRequest(requestId, userId, {
        status: 'CLOSED',
      });

      expect(result).toEqual(updatedRequest);
      expect(mockPrisma.maintenanceRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: expect.objectContaining({
          status: 'CLOSED',
          resolvedAt: expect.any(Date),
        }),
        include: expect.any(Object),
      });
    });

    it('should update adminNote', async () => {
      mockPrisma.maintenanceRequest.findUnique.mockResolvedValue(
        existingRequest,
      );
      const updatedRequest = {
        ...existingRequest,
        adminNote: 'Will fix tomorrow',
      };
      mockPrisma.maintenanceRequest.update.mockResolvedValue(updatedRequest);

      const result = await service.updateRequest(requestId, userId, {
        adminNote: 'Will fix tomorrow',
      });

      expect(result).toEqual(updatedRequest);
      expect(mockPrisma.maintenanceRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: expect.objectContaining({
          adminNote: 'Will fix tomorrow',
        }),
        include: expect.any(Object),
      });
    });

    it('should assign request to the current user when assignToMe is true', async () => {
      mockPrisma.maintenanceRequest.findUnique.mockResolvedValue(
        existingRequest,
      );
      const updatedRequest = {
        ...existingRequest,
        assignedToId: userId,
      };
      mockPrisma.maintenanceRequest.update.mockResolvedValue(updatedRequest);

      const result = await service.updateRequest(requestId, userId, {
        assignToMe: true,
      });

      expect(result).toEqual(updatedRequest);
      expect(mockPrisma.maintenanceRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: expect.objectContaining({
          assignedToId: userId,
        }),
        include: expect.any(Object),
      });
    });

    it('should update status, adminNote, and assignToMe simultaneously', async () => {
      mockPrisma.maintenanceRequest.findUnique.mockResolvedValue(
        existingRequest,
      );
      const updatedRequest = {
        ...existingRequest,
        status: 'IN_PROGRESS',
        adminNote: 'Working on it',
        assignedToId: userId,
      };
      mockPrisma.maintenanceRequest.update.mockResolvedValue(updatedRequest);

      const result = await service.updateRequest(requestId, userId, {
        status: 'IN_PROGRESS',
        adminNote: 'Working on it',
        assignToMe: true,
      });

      expect(result).toEqual(updatedRequest);
      expect(mockPrisma.maintenanceRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: expect.objectContaining({
          status: 'IN_PROGRESS',
          resolvedAt: null,
          adminNote: 'Working on it',
          assignedToId: userId,
        }),
        include: expect.any(Object),
      });
    });

    it('should handle adminNote set to empty string', async () => {
      mockPrisma.maintenanceRequest.findUnique.mockResolvedValue(
        existingRequest,
      );
      mockPrisma.maintenanceRequest.update.mockResolvedValue({
        ...existingRequest,
        adminNote: '',
      });

      await service.updateRequest(requestId, userId, { adminNote: '' });

      expect(mockPrisma.maintenanceRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: expect.objectContaining({ adminNote: '' }),
        include: expect.any(Object),
      });
    });
  });

  // ─── deleteRequest ──────────────────────────────────────────────────

  describe('deleteRequest', () => {
    it('should delete a maintenance request by id', async () => {
      const requestId = 'req-1';
      const deletedRequest = {
        id: requestId,
        title: 'Deleted request',
        status: 'CLOSED',
      };

      mockPrisma.maintenanceRequest.delete.mockResolvedValue(deletedRequest);

      const result = await service.deleteRequest(requestId);

      expect(result).toEqual(deletedRequest);
      expect(mockPrisma.maintenanceRequest.delete).toHaveBeenCalledWith({
        where: { id: requestId },
      });
    });

    it('should propagate Prisma error when request does not exist', async () => {
      mockPrisma.maintenanceRequest.delete.mockRejectedValue(
        new Error('Record to delete does not exist.'),
      );

      await expect(service.deleteRequest('non-existent-id')).rejects.toThrow(
        'Record to delete does not exist.',
      );
    });
  });
});
