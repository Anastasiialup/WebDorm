import { Test, TestingModule } from '@nestjs/testing';
import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';
import { Role, BookingStatus } from '@prisma/client';

describe('BookingController', () => {
  let controller: BookingController;
  let service: BookingService;

  const mockBookingService = {
    findAll: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({}),
    updateStatus: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({}),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookingController],
      providers: [
        {
          provide: BookingService,
          useValue: mockBookingService,
        },
      ],
    }).compile();

    controller = module.get<BookingController>(BookingController);
    service = module.get<BookingService>(BookingService);
  });

  it('should execute all endpoints successfully', async () => {
    // Admin findAll
    const adminUser = { id: 'admin-1', role: Role.ADMIN };
    await controller.findAll(adminUser);
    expect(service.findAll).toHaveBeenCalledWith();

    // Student findAll
    const studentUser = { id: 'student-1', role: Role.STUDENT };
    await controller.findAll(studentUser);
    expect(service.findAll).toHaveBeenCalledWith('student-1');

    // getRoomBookings
    mockBookingService.findAll.mockResolvedValue([
      { id: 'b1', commonRoomId: 'room-1', status: 'APPROVED' },
      { id: 'b2', commonRoomId: 'room-1', status: 'REJECTED' },
      { id: 'b3', commonRoomId: 'room-2', status: 'APPROVED' },
    ]);
    const roomBookings = await controller.getRoomBookings('room-1');
    expect(roomBookings).toEqual([{ id: 'b1', commonRoomId: 'room-1', status: 'APPROVED' }]);

    // create
    await controller.create('user-1', { date: '2025-01-01' });
    expect(service.create).toHaveBeenCalledWith('user-1', { date: '2025-01-01' });

    // updateStatus
    await controller.updateStatus('1', BookingStatus.APPROVED);
    expect(service.updateStatus).toHaveBeenCalledWith('1', BookingStatus.APPROVED);

    // delete - Admin
    await controller.delete('b1', adminUser);
    expect(service.delete).toHaveBeenCalledWith('b1');

    // delete - Student (Owner)
    mockBookingService.findAll.mockResolvedValue([{ id: 'b2' }]);
    await controller.delete('b2', studentUser);
    expect(service.delete).toHaveBeenCalledWith('b2');

    // delete - Student (Not Owner)
    mockBookingService.findAll.mockResolvedValue([]);
    await expect(controller.delete('b3', studentUser)).rejects.toThrow('You do not have permission to delete this booking.');
  });
});
