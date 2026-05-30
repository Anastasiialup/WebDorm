import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import {
  assertDormAccess,
  getManagedDormitoryIds,
  getRoomDormitoryId,
} from '../common/staff-scope.util';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  private roomDormFilter(managedIds: string[] | null) {
    if (managedIds === null) return {};
    if (managedIds.length === 0) {
      return { room: { floor: { dormitoryId: '__none__' } } };
    }
    return {
      OR: [
        { roomId: null },
        { room: { floor: { dormitoryId: { in: managedIds } } } }
      ]
    };
  }

  async findAll(user?: { id: string; role: Role }) {
    const managedIds = user
      ? await getManagedDormitoryIds(this.prisma, user.id, user.role)
      : null;

    const scope = this.roomDormFilter(managedIds);

    return this.prisma.inventory.findMany({
      where: managedIds === null ? {} : scope,
      include: {
        room: {
          select: {
            id: true,
            number: true,
            floor: {
              select: {
                dormitory: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, user?: { id: string; role: Role }) {
    const item = await this.prisma.inventory.findUnique({
      where: { id },
      include: {
        room: { include: { floor: true } },
      },
    });
    if (!item) throw new NotFoundException('Inventory item not found');

    if (user?.role === Role.WATCHMAN && item.roomId) {
      const managedIds = await getManagedDormitoryIds(
        this.prisma,
        user.id,
        user.role,
      );
      assertDormAccess(managedIds, item.room?.floor?.dormitoryId);
    }

    return item;
  }

  async create(data: any, user?: { id: string; role: Role }) {
    if (user?.role === Role.WATCHMAN && data.roomId) {
      const dormId = await getRoomDormitoryId(this.prisma, data.roomId);
      const managedIds = await getManagedDormitoryIds(
        this.prisma,
        user.id,
        user.role,
      );
      assertDormAccess(managedIds, dormId);
    }

    return this.prisma.inventory.create({
      data: {
        name: data.name,
        description: data.description,
        category: data.category || 'OTHER',
        status: data.status || 'AVAILABLE',
        roomId: data.roomId || null,
        serialNumber: data.serialNumber || null,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
        purchasePrice: data.purchasePrice ? Number(data.purchasePrice) : null,
        photoUrl: data.photoUrl || null,
        notes: data.notes || null,
      },
    });
  }

  async update(id: string, data: any, user?: { id: string; role: Role }) {
    if (user?.role === Role.WATCHMAN) {
      const existing = await this.findOne(id, user);
      if (data.roomId) {
        const dormId = await getRoomDormitoryId(this.prisma, data.roomId);
        const managedIds = await getManagedDormitoryIds(
          this.prisma,
          user.id,
          user.role,
        );
        assertDormAccess(managedIds, dormId);
      } else if (existing.roomId) {
        const managedIds = await getManagedDormitoryIds(
          this.prisma,
          user.id,
          user.role,
        );
        assertDormAccess(managedIds, existing.room?.floor?.dormitoryId);
      }
    }

    return this.prisma.inventory.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        category: data.category,
        status: data.status,
        roomId: data.roomId || null,
        serialNumber: data.serialNumber || null,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
        purchasePrice: data.purchasePrice ? Number(data.purchasePrice) : null,
        photoUrl: data.photoUrl,
        notes: data.notes,
      },
    });
  }

  async remove(id: string) {
    return this.prisma.inventory.delete({ where: { id } });
  }
}
