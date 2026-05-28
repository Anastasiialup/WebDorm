import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DormitoryService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.dormitory.findMany({
      include: {
        _count: {
          select: { floors: true }
        }
      },
      orderBy: { name: 'asc' },
    });
  }

  async getPlans(user: any) {
    let whereClause = {};
    
    // Students only see their own dormitory
    if (user.role === 'STUDENT') {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: user.id },
        include: { resident: { include: { room: { include: { floor: true } } } } }
      });
      const dormId = dbUser?.resident?.room?.floor?.dormitoryId;
      if (dormId) {
        whereClause = { id: dormId };
      }
    }

    return this.prisma.dormitory.findMany({
      where: whereClause,
      include: {
        floors: {
          include: {
            rooms: true
          },
          orderBy: { number: 'asc' }
        }
      },
      orderBy: { name: 'asc' }
    });
  }

  async findOne(id: string) {
    const dorm = await this.prisma.dormitory.findUnique({
      where: { id },
      include: {
        floors: {
          include: {
            _count: {
              select: { rooms: true }
            }
          }
        }
      }
    });
    if (!dorm) throw new NotFoundException('Dormitory not found');
    return dorm;
  }

  async create(data: any) {
    const dorm = await this.prisma.dormitory.create({
      data: {
        name: data.name,
        address: data.address,
        description: data.description,
        type: data.type,
        totalFloors: Number(data.totalFloors),
        roomsPerBlock: data.roomsPerBlock ? Number(data.roomsPerBlock) : null,
        blocksPerFloor: data.blocksPerFloor ? Number(data.blocksPerFloor) : null,
        photoUrl: data.photoUrl,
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

    // Create floors
    await this.prisma.floor.createMany({
      data: Array.from({ length: dorm.totalFloors }, (_, i) => ({
        number: i + 1,
        dormitoryId: dorm.id,
      }))
    });

    return dorm;
  }

  async update(id: string, data: any) {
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
        planDocumentUrl: data.planDocumentUrl,
        planPhotos: data.planPhotos,
        hasShelter: data.hasShelter,
        shelterLocation: data.shelterLocation,
        shelterMapUrl: data.shelterMapUrl,
        hasFirstAidStation: data.hasFirstAidStation,
        firstAidStationLocation: data.firstAidStationLocation,
        phone: data.phone,
        email: data.email,
      }
    });

    if (data.totalFloors) {
      const targetCount = Number(data.totalFloors);
      console.log(`[DormitorySync] Syncing dorm ${id} to ${targetCount} floors`);
      
      // Aggressive sync: remove and recreate to avoid any ID/number conflicts
      await this.prisma.$transaction([
        this.prisma.floor.deleteMany({ where: { dormitoryId: id } }),
        this.prisma.floor.createMany({
          data: Array.from({ length: targetCount }, (_, i) => ({
            number: i + 1,
            dormitoryId: id,
          }))
        })
      ]);
      console.log(`[DormitorySync] Successfully recreated ${targetCount} floors`);
    }

    return updatedDorm;
  }

  async remove(id: string) {
    return this.prisma.dormitory.delete({
      where: { id },
    });
  }

  async updateFloor(floorId: string, data: any) {
    return this.prisma.floor.update({
      where: { id: floorId },
      data: {
        staffRoomsCount: Number(data.staffRoomsCount),
        restroomsCount: Number(data.restroomsCount),
        showersCount: Number(data.showersCount),
        kitchensCount: Number(data.kitchensCount),
        otherRoomsInfo: data.otherRoomsInfo,
        fireExtinguisherLocation: data.fireExtinguisherLocation,
      }
    });
  }
}
