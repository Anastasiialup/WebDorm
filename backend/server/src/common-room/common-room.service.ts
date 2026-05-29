import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import {
  assertDormAccess,
  getManagedDormitoryIds,
} from '../common/staff-scope.util';

@Injectable()
export class CommonRoomService {
  constructor(private prisma: PrismaService) {}

  async findAll(user?: { id: string; role: Role }) {
    if (user?.role === Role.STUDENT) {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: user.id },
        include: { resident: { include: { room: { include: { floor: true } } } } },
      });
      const dormId = dbUser?.resident?.room?.floor?.dormitoryId;
      if (dormId) {
        return this.prisma.commonRoom.findMany({
          where: {
            OR: [{ dormitoryId: dormId }, { dormitoryId: null }],
          },
          include: { dormitory: true },
        });
      }
    }

    if (user?.role === Role.WATCHMAN) {
      const managedIds = await getManagedDormitoryIds(
        this.prisma,
        user.id,
        user.role,
      );
      if (!managedIds?.length) return [];
      return this.prisma.commonRoom.findMany({
        where: {
          OR: [
            { dormitoryId: { in: managedIds } },
            { dormitoryId: null },
          ],
        },
        include: { dormitory: true },
      });
    }

    return this.prisma.commonRoom.findMany({
      include: { dormitory: true },
    });
  }

  private async assertWatchmanDorm(
    user: { id: string; role: Role },
    dormitoryId: string | null | undefined,
  ) {
    if (user.role !== Role.WATCHMAN) return;
    if (!dormitoryId) {
      throw new ForbiddenException('Вахтер може керувати лише приміщеннями свого гуртожитку');
    }
    const managedIds = await getManagedDormitoryIds(
      this.prisma,
      user.id,
      user.role,
    );
    assertDormAccess(managedIds, dormitoryId);
  }

  async create(data: any, user?: { id: string; role: Role }) {
    if (user) await this.assertWatchmanDorm(user, data.dormitoryId);
    return this.prisma.commonRoom.create({ data });
  }

  async update(id: string, data: any, user?: { id: string; role: Role }) {
    const existing = await this.prisma.commonRoom.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Common room not found');
    if (user) {
      await this.assertWatchmanDorm(
        user,
        data.dormitoryId ?? existing.dormitoryId,
      );
    }
    return this.prisma.commonRoom.update({ where: { id }, data });
  }

  async delete(id: string, user?: { id: string; role: Role }) {
    const existing = await this.prisma.commonRoom.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Common room not found');
    if (user) await this.assertWatchmanDorm(user, existing.dormitoryId);
    return this.prisma.commonRoom.delete({ where: { id } });
  }
}
