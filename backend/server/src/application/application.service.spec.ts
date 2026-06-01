import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ApplicationService } from './application.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrisma = {
  application: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

describe('ApplicationService', () => {
  let service: ApplicationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplicationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ApplicationService>(ApplicationService);
    jest.clearAllMocks();
  });

  // ───────────────────────────── getMyApplication ─────────────────────────────

  describe('getMyApplication', () => {
    it('should return the most recent application for the given user', async () => {
      const userId = 'user-1';
      const expected = {
        id: 'app-1',
        userId,
        status: 'PENDING',
        createdAt: new Date(),
        user: { firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
      };

      mockPrisma.application.findFirst.mockResolvedValue(expected);

      const result = await service.getMyApplication(userId);

      expect(result).toEqual(expected);
      expect(mockPrisma.application.findFirst).toHaveBeenCalledWith({
        where: { userId, type: 'SETTLEMENT' },
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { firstName: true, lastName: true, email: true } } },
      });
    });

    it('should return null when the user has no applications', async () => {
      mockPrisma.application.findFirst.mockResolvedValue(null);

      const result = await service.getMyApplication('non-existent-user');

      expect(result).toBeNull();
    });
  });

  // ──────────────────────────── submitApplication ─────────────────────────────

  describe('submitApplication', () => {
    const userId = 'user-1';
    const data = {
      applicationDocUrl: 'https://s3.example.com/doc.pdf',
      passportUrl: 'https://s3.example.com/passport.pdf',
      idCodeUrl: 'https://s3.example.com/id.pdf',
      photo3x4Url: 'https://s3.example.com/photo.jpg',
      medicalCertUrl: 'https://s3.example.com/medical.pdf',
      benefitCertUrl: 'https://s3.example.com/benefit.pdf',
    };

    it('should create a new application when no pending one exists', async () => {
      mockPrisma.application.findFirst.mockResolvedValue(null);
      const created = { id: 'app-new', userId, ...data, status: 'PENDING' };
      mockPrisma.application.create.mockResolvedValue(created);

      const result = await service.submitApplication(userId, data);

      expect(result).toEqual(created);
      expect(mockPrisma.application.findFirst).toHaveBeenCalledWith({
        where: { userId, status: 'PENDING', type: 'SETTLEMENT' },
      });
      expect(mockPrisma.application.create).toHaveBeenCalledWith({
        data: { userId, ...data, status: 'PENDING', type: 'SETTLEMENT' },
      });
      expect(mockPrisma.application.update).not.toHaveBeenCalled();
    });

    it('should update the existing pending application instead of creating a new one', async () => {
      const existing = { id: 'app-existing', userId, status: 'PENDING' };
      mockPrisma.application.findFirst.mockResolvedValue(existing);
      const updated = { ...existing, ...data, status: 'PENDING' };
      mockPrisma.application.update.mockResolvedValue(updated);

      const result = await service.submitApplication(userId, data);

      expect(result).toEqual(updated);
      expect(mockPrisma.application.update).toHaveBeenCalledWith({
        where: { id: existing.id },
        data: { ...data, status: 'PENDING', type: 'SETTLEMENT' },
      });
      expect(mockPrisma.application.create).not.toHaveBeenCalled();
    });

    it('should accept partial document data', async () => {
      const partialData = { applicationDocUrl: 'https://s3.example.com/doc.pdf' };
      mockPrisma.application.findFirst.mockResolvedValue(null);
      const created = { id: 'app-partial', userId, ...partialData, status: 'PENDING' };
      mockPrisma.application.create.mockResolvedValue(created);

      const result = await service.submitApplication(userId, partialData);

      expect(result).toEqual(created);
      expect(mockPrisma.application.create).toHaveBeenCalledWith({
        data: { userId, ...partialData, status: 'PENDING', type: 'SETTLEMENT' },
      });
    });

    it('should accept empty data object', async () => {
      mockPrisma.application.findFirst.mockResolvedValue(null);
      const created = { id: 'app-empty', userId, status: 'PENDING' };
      mockPrisma.application.create.mockResolvedValue(created);

      const result = await service.submitApplication(userId, {});

      expect(result).toEqual(created);
      expect(mockPrisma.application.create).toHaveBeenCalledWith({
        data: { userId, status: 'PENDING', type: 'SETTLEMENT' },
      });
    });
  });

  // ─────────────────────────────── findAll ────────────────────────────────────

  describe('findAll', () => {
    it('should return all applications with user data ordered by requestedAt desc', async () => {
      const applications = [
        {
          id: 'app-1',
          userId: 'user-1',
          status: 'PENDING',
          requestedAt: new Date('2026-06-01'),
          user: { firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
        },
        {
          id: 'app-2',
          userId: 'user-2',
          status: 'APPROVED',
          requestedAt: new Date('2026-05-31'),
          user: { firstName: 'Jane', lastName: 'Smith', email: 'jane@example.com' },
        },
      ];

      mockPrisma.application.findMany.mockResolvedValue(applications);

      const result = await service.findAll();

      expect(result).toEqual(applications);
      expect(result).toHaveLength(2);
      expect(mockPrisma.application.findMany).toHaveBeenCalledWith({
        include: { user: { select: { firstName: true, lastName: true, email: true } } },
        orderBy: { requestedAt: 'desc' },
      });
    });

    it('should return an empty array when there are no applications', async () => {
      mockPrisma.application.findMany.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
    });
  });

  // ──────────────────────────── updateStatus ──────────────────────────────────

  describe('updateStatus', () => {
    const appId = 'app-1';
    const existingApp = { id: appId, userId: 'user-1', status: 'PENDING' };

    it('should update application status with admin note', async () => {
      mockPrisma.application.findUnique.mockResolvedValue(existingApp);
      const updated = { ...existingApp, status: 'APPROVED', adminNote: 'Looks good', reviewedAt: expect.any(Date) };
      mockPrisma.application.update.mockResolvedValue(updated);

      const result = await service.updateStatus(appId, 'APPROVED', 'Looks good');

      expect(result).toEqual(updated);
      expect(mockPrisma.application.findUnique).toHaveBeenCalledWith({ where: { id: appId } });
      expect(mockPrisma.application.update).toHaveBeenCalledWith({
        where: { id: appId },
        data: { status: 'APPROVED', adminNote: 'Looks good', reviewedAt: expect.any(Date) },
      });
    });

    it('should update application status without admin note', async () => {
      mockPrisma.application.findUnique.mockResolvedValue(existingApp);
      const updated = { ...existingApp, status: 'REJECTED', adminNote: undefined, reviewedAt: expect.any(Date) };
      mockPrisma.application.update.mockResolvedValue(updated);

      const result = await service.updateStatus(appId, 'REJECTED');

      expect(result).toEqual(updated);
      expect(mockPrisma.application.update).toHaveBeenCalledWith({
        where: { id: appId },
        data: { status: 'REJECTED', adminNote: undefined, reviewedAt: expect.any(Date) },
      });
    });

    it('should throw NotFoundException when application does not exist', async () => {
      mockPrisma.application.findUnique.mockResolvedValue(null);

      await expect(service.updateStatus('non-existent', 'APPROVED')).rejects.toThrow(NotFoundException);
      await expect(service.updateStatus('non-existent', 'APPROVED')).rejects.toThrow('Application not found');

      expect(mockPrisma.application.update).not.toHaveBeenCalled();
    });
  });

  // ────────────────────────────── delete ──────────────────────────────────────

  describe('delete', () => {
    const appId = 'app-1';
    const existingApp = { id: appId, userId: 'user-1', status: 'PENDING' };

    it('should delete the application and return the deleted record', async () => {
      mockPrisma.application.findUnique.mockResolvedValue(existingApp);
      mockPrisma.application.delete.mockResolvedValue(existingApp);

      const result = await service.delete(appId);

      expect(result).toEqual(existingApp);
      expect(mockPrisma.application.findUnique).toHaveBeenCalledWith({ where: { id: appId } });
      expect(mockPrisma.application.delete).toHaveBeenCalledWith({ where: { id: appId } });
    });

    it('should throw NotFoundException when trying to delete a non-existent application', async () => {
      mockPrisma.application.findUnique.mockResolvedValue(null);

      await expect(service.delete('non-existent')).rejects.toThrow(NotFoundException);
      await expect(service.delete('non-existent')).rejects.toThrow('Application not found');

      expect(mockPrisma.application.delete).not.toHaveBeenCalled();
    });
  });
});
