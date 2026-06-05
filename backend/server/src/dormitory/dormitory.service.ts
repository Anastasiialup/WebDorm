import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import {
  assertDormAccess,
  getFloorDormitoryId,
  getManagedDormitoryIds,
} from '../common/staff-scope.util';

@Injectable()
export class DormitoryService {
  constructor(private prisma: PrismaService) {}

  async findAll(user?: { id: string; role: Role }) {
    const managedIds = user
      ? await getManagedDormitoryIds(this.prisma, user.id, user.role)
      : null;

    const where =
      managedIds === null
        ? {}
        : managedIds.length > 0
          ? { id: { in: managedIds } }
          : { id: '__none__' };

    const dorms = await this.prisma.dormitory.findMany({
      where,
      include: {
        _count: { select: { floors: true } },
      },
      orderBy: { name: 'asc' },
    });

    return dorms.map((d) => ({
      ...d,
      totalFloors: d._count.floors,
    }));
  }

  async getPlans(user: { id: string; role: Role }) {
    let whereClause: Record<string, unknown> = {};

    if (user.role === Role.STUDENT) {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: user.id },
        include: { resident: { include: { room: { include: { floor: true } } } } },
      });
      const dormId = dbUser?.resident?.room?.floor?.dormitoryId;
      if (dormId) {
        whereClause = { id: dormId };
      } else {
        return [];
      }
    } else if (user.role === Role.WATCHMAN) {
      const managedIds = await getManagedDormitoryIds(this.prisma, user.id, user.role);
      if (!managedIds?.length) return [];
      whereClause = { id: { in: managedIds } };
    }

    const dorms = await this.prisma.dormitory.findMany({
      where: whereClause,
      include: {
        floors: {
          include: {
            blocks: {
              include: { rooms: { include: { residents: true } } },
              orderBy: { number: 'asc' },
            },
            rooms: { include: { residents: true } },
          },
          orderBy: { number: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    return dorms.map((d) => ({
      ...d,
      totalFloors: d.floors.length,
    }));
  }

  async findOne(id: string, user?: { id: string; role: Role }) {
    if (user?.role === Role.WATCHMAN) {
      const managedIds = await getManagedDormitoryIds(this.prisma, user.id, user.role);
      assertDormAccess(managedIds, id);
    }

    const dorm = await this.prisma.dormitory.findUnique({
      where: { id },
      include: {
        floors: {
          include: {
            _count: { select: { rooms: true } },
            blocks: {
              include: { rooms: { include: { residents: true } } },
              orderBy: { number: 'asc' },
            },
          },
          orderBy: { number: 'asc' },
        },
      },
    });
    if (!dorm) throw new NotFoundException('Dormitory not found');

    return {
      ...dorm,
      totalFloors: dorm.floors.length,
    };
  }

  async create(data: any) {
    const totalFloors = Number(data.totalFloors);
    const dorm = await this.prisma.dormitory.create({
      data: {
        name: data.name,
        address: data.address,
        description: data.description,
        type: data.type,
        totalFloors,
        roomsPerBlock: data.roomsPerBlock ? Number(data.roomsPerBlock) : null,
        blocksPerFloor: data.blocksPerFloor ? Number(data.blocksPerFloor) : null,
        photoUrl: data.photoUrl,
        summerPriceIncrease: data.summerPriceIncrease ? Number(data.summerPriceIncrease) : 0,
        planDocumentUrl: data.planDocumentUrl,
        planPhotos: data.planPhotos || [],
        hasShelter: data.hasShelter || false,
        shelterLocation: data.shelterLocation,
        shelterMapUrl: data.shelterMapUrl,
        hasFirstAidStation: data.hasFirstAidStation || false,
        firstAidStationLocation: data.firstAidStationLocation,
        phone: data.phone,
        email: data.email,
      },
    });

    await this.syncFloorsIncremental(dorm.id, totalFloors);
    return dorm;
  }

  async update(id: string, data: any, user?: { id: string; role: Role }) {
    if (user?.role === Role.WATCHMAN) {
      throw new ForbiddenException('Вахтер не може змінювати налаштування гуртожитку');
    }

    const existing = await this.prisma.dormitory.findUnique({
      where: { id },
      include: { _count: { select: { floors: true } } },
    });
    if (!existing) throw new NotFoundException('Dormitory not found');

    const updatedDorm = await this.prisma.dormitory.update({
      where: { id },
      data: {
        name: data.name,
        address: data.address,
        description: data.description,
        type: data.type,
        totalFloors: data.totalFloors ? Number(data.totalFloors) : undefined,
        roomsPerBlock: data.roomsPerBlock ? Number(data.roomsPerBlock) : null,
        blocksPerFloor: data.blocksPerFloor ? Number(data.blocksPerFloor) : null,
        photoUrl: data.photoUrl,
        summerPriceIncrease: data.summerPriceIncrease !== undefined ? Number(data.summerPriceIncrease) : undefined,
        planDocumentUrl: data.planDocumentUrl,
        planPhotos: data.planPhotos,
        hasShelter: data.hasShelter,
        shelterLocation: data.shelterLocation,
        shelterMapUrl: data.shelterMapUrl,
        hasFirstAidStation: data.hasFirstAidStation,
        firstAidStationLocation: data.firstAidStationLocation,
        phone: data.phone,
        email: data.email,
      },
    });

    if (data.totalFloors !== undefined) {
      const targetCount = Number(data.totalFloors);
      if (targetCount !== existing._count.floors) {
        await this.syncFloorsIncremental(id, targetCount);
        await this.prisma.dormitory.update({
          where: { id },
          data: { totalFloors: targetCount },
        });
      }
    }

    return updatedDorm;
  }

  /** Add missing floors 1..N; remove only floors above N (cascade deletes their rooms). */
  private async syncFloorsIncremental(dormitoryId: string, targetCount: number) {
    if (targetCount < 1) return;

    const existing = await this.prisma.floor.findMany({
      where: { dormitoryId },
      select: { id: true, number: true },
      orderBy: { number: 'asc' },
    });

    const dorm = await this.prisma.dormitory.findUnique({
      where: { id: dormitoryId },
      select: { blocksPerFloor: true, roomsPerBlock: true },
    });

    const existingNumbers = new Set(existing.map((f) => f.number));
    const toCreate: { number: number; dormitoryId: string; blocksCount?: number | null; roomsPerBlock?: number | null }[] = [];

    for (let n = 1; n <= targetCount; n++) {
      if (!existingNumbers.has(n)) {
        toCreate.push({ 
          number: n, 
          dormitoryId,
          blocksCount: dorm?.blocksPerFloor || null,
          roomsPerBlock: dorm?.roomsPerBlock || null,
        });
      }
    }

    if (toCreate.length > 0) {
      await this.prisma.floor.createMany({ data: toCreate });
      
      if (dorm?.blocksPerFloor && dorm.blocksPerFloor > 0) {
        const newFloors = await this.prisma.floor.findMany({
          where: { dormitoryId, number: { in: toCreate.map(c => c.number) } },
          select: { id: true },
        });
        for (const f of newFloors) {
          await this.syncBlocks(f.id, dorm.blocksPerFloor, dorm.roomsPerBlock || undefined);
        }
      }
    }

    await this.prisma.floor.deleteMany({
      where: { dormitoryId, number: { gt: targetCount } },
    });
  }

  async remove(id: string) {
    return this.prisma.dormitory.delete({ where: { id } });
  }

  async updateFloor(
    floorId: string,
    data: any,
    user?: { id: string; role: Role },
  ) {
    if (user?.role === Role.WATCHMAN) {
      const dormId = await getFloorDormitoryId(this.prisma, floorId);
      const managedIds = await getManagedDormitoryIds(this.prisma, user.id, user.role);
      assertDormAccess(managedIds, dormId);
    }

    const updateData: any = {
      staffRoomsCount: Number(data.staffRoomsCount),
      restroomsCount: Number(data.restroomsCount),
      showersCount: Number(data.showersCount),
      kitchensCount: Number(data.kitchensCount),
      otherRoomsInfo: data.otherRoomsInfo,
      fireExtinguisherLocation: data.fireExtinguisherLocation,
    };

    if (data.blocksCount !== undefined) {
      updateData.blocksCount = Number(data.blocksCount);
    }
    if (data.roomsPerBlock !== undefined) {
      updateData.roomsPerBlock = Number(data.roomsPerBlock);
    }

    const updated = await this.prisma.floor.update({
      where: { id: floorId },
      data: updateData,
    });

    if (data.blocksCount !== undefined && Number(data.blocksCount) > 0) {
      await this.syncBlocks(
        floorId,
        Number(data.blocksCount),
        data.roomsPerBlock ? Number(data.roomsPerBlock) : undefined,
      );
    }

    return updated;
  }

  /**
   * Sync blocks for a floor: create missing blocks 1..blocksCount,
   * delete blocks with number > blocksCount,
   * then auto-distribute unassigned rooms among blocks.
   */
  private async syncBlocks(
    floorId: string,
    blocksCount: number,
    roomsPerBlock?: number,
  ) {
    if (blocksCount < 1) return;

    const existing = await this.prisma.block.findMany({
      where: { floorId },
      select: { id: true, number: true },
      orderBy: { number: 'asc' },
    });

    const existingNumbers = new Set(existing.map((b) => b.number));
    const toCreate: { number: number; floorId: string }[] = [];

    for (let n = 1; n <= blocksCount; n++) {
      if (!existingNumbers.has(n)) {
        toCreate.push({ number: n, floorId });
      }
    }

    if (toCreate.length > 0) {
      await this.prisma.block.createMany({ data: toCreate });
    }

    await this.prisma.block.deleteMany({
      where: { floorId, number: { gt: blocksCount } },
    });

    // Auto-distribute unassigned rooms if roomsPerBlock is provided
    if (roomsPerBlock && roomsPerBlock > 0) {
      const blocks = await this.prisma.block.findMany({
        where: { floorId },
        orderBy: { number: 'asc' },
      });

      const unassignedRooms = await this.prisma.room.findMany({
        where: { floorId, blockId: null },
        orderBy: { number: 'asc' },
      });

      for (let i = 0; i < unassignedRooms.length; i++) {
        const blockIndex = Math.floor(i / roomsPerBlock);
        if (blockIndex < blocks.length) {
          await this.prisma.room.update({
            where: { id: unassignedRooms[i].id },
            data: { blockId: blocks[blockIndex].id },
          });
        }
      }
    }
  }

  async syncBlocksForFloor(
    floorId: string,
    blocksCount: number,
    roomsPerBlock: number,
  ) {
    await this.syncBlocks(floorId, blocksCount, roomsPerBlock);

    await this.prisma.floor.update({
      where: { id: floorId },
      data: { blocksCount, roomsPerBlock },
    });

    return this.prisma.floor.findUnique({
      where: { id: floorId },
      include: {
        blocks: {
          include: { rooms: { include: { residents: true } } },
          orderBy: { number: 'asc' },
        },
        rooms: { include: { residents: true } },
      },
    });
  }
}
