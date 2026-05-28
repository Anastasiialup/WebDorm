// Common room booking service
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BookingStatus } from '@prisma/client';

@Injectable()
export class BookingService {
  constructor(private prisma: PrismaService) {}

  async findAll(userId?: string) {
    if (userId) {
      return this.prisma.booking.findMany({
        where: { userId },
        include: { commonRoom: { include: { dormitory: true } } },
        orderBy: { startTime: 'asc' },
      });
    }
    return this.prisma.booking.findMany({
      include: { commonRoom: { include: { dormitory: true } }, user: true },
      orderBy: { startTime: 'asc' },
    });
  }

  async create(userId: string, data: any) {
    const { commonRoomId, startTime, endTime, purpose, attendees } = data;
    
    // Convert to Date objects
    const start = new Date(startTime);
    const end = new Date(endTime);

    // Check if slot is available (no overlapping APPROVED or PENDING bookings)
    const overlapping = await this.prisma.booking.findFirst({
      where: {
        commonRoomId,
        status: { in: [BookingStatus.APPROVED, BookingStatus.PENDING] },
        OR: [
          {
            startTime: { lt: end },
            endTime: { gt: start },
          }
        ],
      },
    });

    if (overlapping) {
      throw new BadRequestException('Р¦РµР№ С‡Р°СЃ РІР¶Рµ Р·Р°Р±СЂРѕРЅСЊРѕРІР°РЅРѕ');
    }

    return this.prisma.booking.create({
      data: {
        userId,
        commonRoomId,
        startTime: start,
        endTime: end,
        purpose,
        attendees: Number(attendees) || 1,
        status: BookingStatus.APPROVED, // Auto-approve per user request
      },
    });
  }

  async updateStatus(id: string, status: BookingStatus) {
    return this.prisma.booking.update({
      where: { id },
      data: { status },
    });
  }

  async delete(id: string) {
    return this.prisma.booking.delete({
      where: { id },
    });
  }
}

