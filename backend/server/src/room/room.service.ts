import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role, RoomStatus } from '@prisma/client';
import {
  assertDormAccess,
  getManagedDormitoryIds,
  getRoomDormitoryId,
} from '../common/staff-scope.util';

@Injectable()
export class RoomService {
  constructor(private prisma: PrismaService) {}

  private async dormFilter(user?: { id: string; role: Role }) {
    if (!user) return {};
    const managedIds = await getManagedDormitoryIds(
      this.prisma,
      user.id,
      user.role,
    );
    if (managedIds === null) return {};
    if (managedIds.length === 0) {
      return { floor: { dormitoryId: '__none__' } };
    }
    return { floor: { dormitoryId: { in: managedIds } } };
  }

  async getRooms(query: any, user?: { id: string; role: Role }) {
    const { skip = 0, take = 50, search, status, dormitoryId, floorId } = query;
    const dormScope = await this.dormFilter(user);

    let whereClause: any = { ...dormScope };

    const andConditions: any[] = [];
    if (whereClause.floor && whereClause.floor.dormitoryId && typeof whereClause.floor.dormitoryId === 'object' && 'in' in whereClause.floor.dormitoryId) {
       // Scope is applied later via AND
    }

    if (search) andConditions.push({ number: { contains: search, mode: 'insensitive' } });
    if (status) andConditions.push({ status });
    
    // Custom filters
    if (floorId) {
      andConditions.push({ floorId });
    } else if (dormitoryId) {
      andConditions.push({ floor: { dormitoryId } });
    }

    if (andConditions.length > 0) {
       whereClause = {
         AND: [dormScope, ...andConditions]
       };
    }

    const [rooms, total] = await this.prisma.$transaction([
      this.prisma.room.findMany({
        where: whereClause,
        include: {
          floor: { include: { dormitory: true } },
          block: true,
          residents: {
            include: {
              user: true,
              charges: { orderBy: { createdAt: 'desc' }, take: 1 },
            },
          },
        },
        skip: Number(skip),
        take: Number(take),
        orderBy: { number: 'asc' },
      }),
      this.prisma.room.count({ where: whereClause }),
    ]);

    const data = rooms.map((room) => ({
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
      floorId: room.floorId,
      blockId: (room as any).blockId || null,
      blockNumber: (room as any).block?.number || null,
      residents: room.residents.map((res) => ({
        id: res.id,
        name:
          `${res.user.firstName || ''} ${res.user.patronymic || ''} ${res.user.lastName || ''}`.trim() ||
          res.user.email,
        email: res.user.email,
        phone: res.user.phone,
        paymentStatus: res.charges[0]?.isPaid
          ? 'PAID'
          : res.charges[0]
            ? 'PENDING'
            : 'NO_CHARGES',
      })),
    }));

    return { data, total, skip: Number(skip), take: Number(take) };
  }

  async getRoomById(id: string, user?: { id: string; role: Role }) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        floor: { include: { dormitory: true } },
        residents: { include: { user: true, charges: true } },
      },
    });

    if (!room) throw new NotFoundException('Room not found');

    if (user?.role === Role.WATCHMAN) {
      const managedIds = await getManagedDormitoryIds(
        this.prisma,
        user.id,
        user.role,
      );
      assertDormAccess(managedIds, room.floor.dormitoryId);
    }

    return room;
  }

  async createRoom(data: any, user?: { id: string; role: Role }) {
    if (user?.role === Role.WATCHMAN) {
      const floor = await this.prisma.floor.findUnique({
        where: { id: data.floorId },
        select: { dormitoryId: true },
      });
      if (!floor) throw new NotFoundException('Floor not found');
      const managedIds = await getManagedDormitoryIds(
        this.prisma,
        user.id,
        user.role,
      );
      assertDormAccess(managedIds, floor.dormitoryId);
    }

    return this.prisma.room.create({
      data: {
        number: data.number,
        capacity: data.capacity,
        monthlyRate: data.monthlyRate,
        area: data.area,
        description: data.description,
        isFurnished: data.isFurnished,
        status: data.status || RoomStatus.AVAILABLE,
        floor: { connect: { id: data.floorId } },
        ...(data.blockId ? { block: { connect: { id: data.blockId } } } : {}),
      },
    });
  }

  async updateRoom(id: string, data: any, user?: { id: string; role: Role }) {
    if (user?.role === Role.WATCHMAN) {
      const currentDormId = await getRoomDormitoryId(this.prisma, id);
      const managedIds = await getManagedDormitoryIds(
        this.prisma,
        user.id,
        user.role,
      );
      assertDormAccess(managedIds, currentDormId);
      if (data.floorId) {
        const floor = await this.prisma.floor.findUnique({
          where: { id: data.floorId },
          select: { dormitoryId: true },
        });
        assertDormAccess(managedIds, floor?.dormitoryId);
      }
    }

    const updatedRoom = await this.prisma.room.update({
      where: { id },
      data: {
        number: data.number,
        capacity: data.capacity,
        monthlyRate: data.monthlyRate,
        area: data.area,
        description: data.description,
        isFurnished: data.isFurnished,
        status: data.status,
        ...(data.floorId ? { floorId: data.floorId } : {}),
        ...(data.blockId !== undefined ? { blockId: data.blockId || null } : {}),
      },
      include: {
        floor: { include: { dormitory: true } }
      }
    });

    if (data.monthlyRate !== undefined) {
      const now = new Date();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();
      const periodStr = `${month.toString().padStart(2, '0')}.${year}`;
      
      const isSummer = [6, 7, 8].includes(month);
      const summerIncrease = (isSummer && updatedRoom.floor?.dormitory?.summerPriceIncrease) || 0;
      const rate = updatedRoom.monthlyRate + summerIncrease;

      const residents = await this.prisma.resident.findMany({
        where: { roomId: id, isActive: true },
      });

      for (const res of residents) {
        const discount = res.hasBenefits ? 0.5 : 1.0;
        const finalAmount = Math.round(rate * discount);
        
        await this.prisma.charge.updateMany({
          where: {
            residentId: res.id,
            period: periodStr,
            isPaid: false,
            type: 'RENT',
          },
          data: {
            amount: finalAmount,
          }
        });
      }
    }

    return updatedRoom;
  }

  async deleteRoom(id: string, user?: { id: string; role: Role }) {
    if (user?.role === Role.WATCHMAN) {
      const dormId = await getRoomDormitoryId(this.prisma, id);
      const managedIds = await getManagedDormitoryIds(
        this.prisma,
        user.id,
        user.role,
      );
      assertDormAccess(managedIds, dormId);
    }

    return this.prisma.room.delete({ where: { id } });
  }

  async getFloors(user?: { id: string; role: Role }) {
    const managedIds = user
      ? await getManagedDormitoryIds(this.prisma, user.id, user.role)
      : null;

    return this.prisma.floor.findMany({
      where:
        managedIds === null
          ? {}
          : managedIds.length > 0
            ? { dormitoryId: { in: managedIds } }
            : { dormitoryId: '__none__' },
      include: { dormitory: true, blocks: { orderBy: { number: 'asc' } } },
      orderBy: [{ dormitory: { name: 'asc' } }, { number: 'asc' }],
    });
  }

  async getDormitories(user?: { id: string; role: Role }) {
    const managedIds = user
      ? await getManagedDormitoryIds(this.prisma, user.id, user.role)
      : null;

    return this.prisma.dormitory.findMany({
      where:
        managedIds === null
          ? {}
          : managedIds.length > 0
            ? { id: { in: managedIds } }
            : { id: '__none__' },
      orderBy: { name: 'asc' },
    });
  }
}
