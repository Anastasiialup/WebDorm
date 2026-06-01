import { Test, TestingModule } from '@nestjs/testing';
import { AnnouncementService } from './announcement.service';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../notification/telegram.service';
import { EmailService } from '../notification/email.service';
import { NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';

const mockPrisma = {
  announcement: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  pollVote: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
  },
  $transaction: jest.fn((cb) => {
    if (typeof cb === 'function') {
      return cb(mockPrisma);
    }
    return Promise.all(cb);
  }),
};

const mockTelegramService = {
  broadcastAnnouncement: jest.fn(),
};

const mockEmailService = {
  broadcastAnnouncement: jest.fn(),
};

describe('AnnouncementService', () => {
  let service: AnnouncementService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnnouncementService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: TelegramService, useValue: mockTelegramService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<AnnouncementService>(AnnouncementService);
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return published announcements', async () => {
      mockPrisma.announcement.findMany.mockResolvedValue([{ id: '1', isPublished: true }]);
      const result = await service.findAll();
      expect(result).toEqual([{ id: '1', isPublished: true }]);
      expect(mockPrisma.announcement.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: { isPublished: true }
      }));
    });

    it('should return all announcements if onlyPublished is false', async () => {
      mockPrisma.announcement.findMany.mockResolvedValue([{ id: '1' }]);
      const result = await service.findAll(false);
      expect(result).toEqual([{ id: '1' }]);
      expect(mockPrisma.announcement.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: {}
      }));
    });
    
    it('should map votes if userId is provided', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'user1', resident: null });
      mockPrisma.announcement.findMany.mockResolvedValue([
        { id: '1', votes: [{ optionIndex: 2 }] }
      ]);
      const result = await service.findAll(true, 'user1', 'STUDENT');
      expect(result).toEqual([{ id: '1', myVote: 2, votes: undefined }]);
    });
  });

  describe('create', () => {
    it('should create and broadcast if published', async () => {
      mockPrisma.announcement.create.mockResolvedValue({ id: '1', isPublished: true, imageUrl: 'url' });
      await service.create('author1', { title: 'T', content: 'C', isPublished: true });
      expect(mockTelegramService.broadcastAnnouncement).toHaveBeenCalled();
      expect(mockEmailService.broadcastAnnouncement).toHaveBeenCalled();
    });

    it('should create and not broadcast if not published', async () => {
      mockPrisma.announcement.create.mockResolvedValue({ id: '1', isPublished: false });
      await service.create('author1', { title: 'T', content: 'C', isPublished: false });
      expect(mockTelegramService.broadcastAnnouncement).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should throw if not found', async () => {
      mockPrisma.announcement.findUnique.mockResolvedValue(null);
      await expect(service.update('1', {})).rejects.toThrow(NotFoundException);
    });

    it('should update and broadcast if newly published', async () => {
      mockPrisma.announcement.findUnique.mockResolvedValue({ id: '1', isPublished: false });
      mockPrisma.announcement.update.mockResolvedValue({ id: '1', isPublished: true, title: 'T', content: 'C' });
      
      await service.update('1', { isPublished: true });
      expect(mockTelegramService.broadcastAnnouncement).toHaveBeenCalledWith('T', 'C', undefined, undefined);
    });
  });

  describe('delete', () => {
    it('should delete existing announcement', async () => {
      mockPrisma.announcement.findUnique.mockResolvedValue({ id: '1' });
      mockPrisma.announcement.delete.mockResolvedValue({ id: '1' });
      await service.delete('1');
      expect(mockPrisma.announcement.delete).toHaveBeenCalledWith({ where: { id: '1' } });
    });
  });

  describe('vote', () => {
    it('should throw if announcement not found or not a POLL', async () => {
      mockPrisma.announcement.findUnique.mockResolvedValue(null);
      await expect(service.vote('1', 'u1', 0)).rejects.toThrow(NotFoundException);
      
      mockPrisma.announcement.findUnique.mockResolvedValue({ type: 'INFO' });
      await expect(service.vote('1', 'u1', 0)).rejects.toThrow(NotFoundException);
    });

    it('should throw if already voted', async () => {
      mockPrisma.announcement.findUnique.mockResolvedValue({ type: 'POLL' });
      mockPrisma.pollVote.findUnique.mockResolvedValue({ id: 'vote1' });
      await expect(service.vote('1', 'u1', 0)).rejects.toThrow(ConflictException);
    });

    it('should process vote successfully', async () => {
      mockPrisma.announcement.findUnique.mockResolvedValue({ 
        type: 'POLL', 
        metadata: { options: [{ text: 'A', votes: 0 }] } 
      });
      mockPrisma.pollVote.findUnique.mockResolvedValue(null);
      mockPrisma.announcement.update.mockResolvedValue({});
      
      await service.vote('1', 'u1', 0);
      expect(mockPrisma.pollVote.create).toHaveBeenCalled();
      expect(mockPrisma.announcement.update).toHaveBeenCalled();
    });
  });
});
