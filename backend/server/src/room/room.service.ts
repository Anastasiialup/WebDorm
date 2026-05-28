// Dormitory rooms service
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RoomStatus } from '@prisma/client';

@Injectable()
export class RoomService {
  constructor(private prisma: PrismaService) {}

  async getRooms(query: any) {
    const { skip = 0, take = 50, search, status } = query;

    let whereClause: any = {};

    if (search) {
      whereClause.number = { contains: search, mode: 'insensitive' };
    }

    if (status) {
      whereClause.status = status;
    }

    const [rooms, total] = await this.prisma.$transaction([
      this.prisma.room.findMany({
        where: whereClause,
        include: {
          floor: {
            include: { dormitory: true }
          },
          residents: {
            include: {
              user: true,
              charges: {
                orderBy: { createdAt: 'desc' },
                take: 1
              }
            }
          }
        },
        skip: Number(skip),
        take: Number(take),
        orderBy: { number: 'asc' },
      }),
      this.prisma.room.count({ where: whereClause }),
    ]);

    // Map to a more readable structure for the frontend
    const data = rooms.map(room => ({
      id: room.id,
      number: room.number,
      capacity: room.capacity,
      occupancy: room.residents.length,
      status: room.status,
      isFurnished: room.isFurnished,
      monthlyRate: room.monthlyRate,
      area: room.area,
      description: room.description,
      dormitoryName: room.floor.dormitory.name,
      floorNumber: room.floor.number,
      residents: room.residents.map(res => ({
        id: res.id,
        name: `${res.user.firstName || ''} ${res.user.patronymic || ''} ${res.user.lastName || ''}`.trim() || res.user.email,
        email: res.user.email,
        phone: res.user.phone,
        paymentStatus: res.charges[0]?.isPaid ? 'PAID' : (res.charges[0] ? 'PENDING' : 'NO_CHARGES'),
      }))
    }));

    return { data, total, skip: Number(skip), take: Number(take) };
  }

  async getRoomById(id: string) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        floor: { include: { dormitory: true } },
        residents: { include: { user: true, charges: true } }
      }
    });

    if (!room) throw new NotFoundException('Room not found');
    return room;
  }

  async createRoom(data: any) {
    return this.prisma.room.create({
      data: {
        number: data.number,
        capacity: data.capacity,
        monthlyRate: data.monthlyRate,
        area: data.area,
        description: data.description,
        isFurnished: data.isFurnished,
        status: data.status || RoomStatus.AVAILABLE,
        floor: {
          connect: { id: data.floorId }
        }
      }
    });
  }

  async updateRoom(id: string, data: any) {
    return this.prisma.room.update({
      where: { id },
      data: {
        number: data.number,
        capacity: data.capacity,
        monthlyRate: data.monthlyRate,
        area: data.area,
        description: data.description,
        isFurnished: data.isFurnished,
        status: data.status,
        floorId: data.floorId
      }
    });
  }

  async deleteRoom(id: string) {
    return this.prisma.room.delete({
      where: { id }
    });
  }

  async getFloors() {
    return this.prisma.floor.findMany({
      include: { dormitory: true },
      orderBy: { number: 'asc' }
    });
  }

  async getDormitories() {
    return this.prisma.dormitory.findMany({
      orderBy: { name: 'asc' }
    });
  }
}

