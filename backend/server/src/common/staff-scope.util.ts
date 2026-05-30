import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** null = unrestricted (admin); [] = no dorms assigned */
export async function getManagedDormitoryIds(
  prisma: PrismaService,
  userId: string,
  role: Role,
): Promise<string[] | null> {
  if (role === Role.ADMIN) return null;
  if (role === Role.WATCHMAN || role === Role.ACCOUNTANT || role === Role.MASTER) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { managedDormitories: { select: { id: true } } },
    });
    return user?.managedDormitories.map((d) => d.id) ?? [];
  }
  return [];
}

export function assertDormAccess(
  managedIds: string[] | null,
  dormitoryId: string | null | undefined,
): void {
  if (managedIds === null || !dormitoryId) return;
  if (!managedIds.includes(dormitoryId)) {
    throw new ForbiddenException('Немає доступу до цього гуртожитку');
  }
}

export async function getRoomDormitoryId(
  prisma: PrismaService,
  roomId: string,
): Promise<string> {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { floor: { select: { dormitoryId: true } } },
  });
  if (!room) throw new ForbiddenException('Кімнату не знайдено');
  return room.floor.dormitoryId;
}

export async function getFloorDormitoryId(
  prisma: PrismaService,
  floorId: string,
): Promise<string> {
  const floor = await prisma.floor.findUnique({
    where: { id: floorId },
    select: { dormitoryId: true },
  });
  if (!floor) throw new ForbiddenException('Поверх не знайдено');
  return floor.dormitoryId;
}
