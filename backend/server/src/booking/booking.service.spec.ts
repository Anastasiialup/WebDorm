import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { BookingService } from './booking.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrisma = {
  booking: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

describe('BookingService', () => {
  let service: BookingService;
  let prisma: typeof mockPrisma;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<BookingService>(BookingService);
    prisma = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── findAll ────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return bookings for a specific user when userId is provided', async () => {
      const userId = 'user-1';
      const bookings = [
        { id: 'b1', userId, commonRoomId: 'room-1', startTime: new Date(), endTime: new Date(), status: 'APPROVED' },
      ];
      prisma.booking.findMany.mockResolvedValue(bookings);

      const result = await service.findAll(userId);

      expect(result).toEqual(bookings);
      expect(prisma.booking.findMany).toHaveBeenCalledWith({
        where: { userId },
        include: { commonRoom: { include: { dormitory: true } } },
        orderBy: { startTime: 'asc' },
      });
    });

    it('should return all bookings with user data when userId is not provided', async () => {
      const bookings = [
        { id: 'b1', userId: 'user-1', commonRoomId: 'room-1', startTime: new Date(), endTime: new Date(), status: 'APPROVED', user: { id: 'user-1' } },
        { id: 'b2', userId: 'user-2', commonRoomId: 'room-2', startTime: new Date(), endTime: new Date(), status: 'PENDING', user: { id: 'user-2' } },
      ];
      prisma.booking.findMany.mockResolvedValue(bookings);

      const result = await service.findAll();

      expect(result).toEqual(bookings);
      expect(prisma.booking.findMany).toHaveBeenCalledWith({
        include: { commonRoom: { include: { dormitory: true } }, user: true },
        orderBy: { startTime: 'asc' },
      });
    });

    it('should return an empty array when there are no bookings', async () => {
      prisma.booking.findMany.mockResolvedValue([]);

      const result = await service.findAll('user-no-bookings');

      expect(result).toEqual([]);
    });
  });

  // ─── create ─────────────────────────────────────────────────

  describe('create', () => {
    const userId = 'user-1';
    const createDto = {
      commonRoomId: 'room-1',
      startTime: '2026-06-10T10:00:00Z',
      endTime: '2026-06-10T12:00:00Z',
      purpose: 'Team meeting',
      attendees: 5,
    };

    it('should create a booking when there is no overlapping reservation', async () => {
      prisma.booking.findFirst.mockResolvedValue(null);
      const createdBooking = {
        id: 'b-new',
        userId,
        commonRoomId: createDto.commonRoomId,
        startTime: new Date(createDto.startTime),
        endTime: new Date(createDto.endTime),
        purpose: createDto.purpose,
        attendees: 5,
        status: 'APPROVED',
      };
      prisma.booking.create.mockResolvedValue(createdBooking);

      const result = await service.create(userId, createDto);

      expect(result).toEqual(createdBooking);
      expect(prisma.booking.findFirst).toHaveBeenCalledWith({
        where: {
          commonRoomId: createDto.commonRoomId,
          status: { in: ['APPROVED', 'PENDING'] },
          OR: [
            {
              startTime: { lt: new Date(createDto.endTime) },
              endTime: { gt: new Date(createDto.startTime) },
            },
          ],
        },
      });
      expect(prisma.booking.create).toHaveBeenCalledWith({
        data: {
          userId,
          commonRoomId: createDto.commonRoomId,
          startTime: new Date(createDto.startTime),
          endTime: new Date(createDto.endTime),
          purpose: createDto.purpose,
          attendees: 5,
          status: 'APPROVED',
        },
      });
    });

    it('should throw BadRequestException when there is an overlapping booking', async () => {
      prisma.booking.findFirst.mockResolvedValue({ id: 'existing-booking' });

      await expect(service.create(userId, createDto)).rejects.toThrow(BadRequestException);
      await expect(service.create(userId, createDto)).rejects.toThrow('Р¦РµР№ С‡Р°СЃ РІР¶Рµ Р·Р°Р±СЂРѕРЅСЊРѕРІР°РЅРѕ');
      expect(prisma.booking.create).not.toHaveBeenCalled();
    });

    it('should default attendees to 1 when not a valid number', async () => {
      prisma.booking.findFirst.mockResolvedValue(null);
      prisma.booking.create.mockResolvedValue({ id: 'b-new', attendees: 1 });

      const dtoWithoutAttendees = { ...createDto, attendees: undefined };
      await service.create(userId, dtoWithoutAttendees);

      expect(prisma.booking.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ attendees: 1 }),
        }),
      );
    });
  });

  // ─── updateStatus ───────────────────────────────────────────

  describe('updateStatus', () => {
    it('should update the status of a booking', async () => {
      const bookingId = 'b1';
      const newStatus = 'CANCELLED';
      const updatedBooking = { id: bookingId, status: newStatus };
      prisma.booking.update.mockResolvedValue(updatedBooking);

      const result = await service.updateStatus(bookingId, newStatus);

      expect(result).toEqual(updatedBooking);
      expect(prisma.booking.update).toHaveBeenCalledWith({
        where: { id: bookingId },
        data: { status: newStatus },
      });
    });
  });

  // ─── delete ─────────────────────────────────────────────────

  describe('delete', () => {
    it('should delete a booking by id', async () => {
      const bookingId = 'b1';
      const deletedBooking = { id: bookingId, status: 'APPROVED' };
      prisma.booking.delete.mockResolvedValue(deletedBooking);

      const result = await service.delete(bookingId);

      expect(result).toEqual(deletedBooking);
      expect(prisma.booking.delete).toHaveBeenCalledWith({
        where: { id: bookingId },
      });
    });
  });
});
