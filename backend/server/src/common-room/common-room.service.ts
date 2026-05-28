import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CommonRoomService {
  constructor(private prisma: PrismaService) {}

  async findAll(user?: any) {
    if (user?.role === 'STUDENT') {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: user.id },
        include: { resident: { include: { room: { include: { floor: true } } } } }
      });
      const dormId = dbUser?.resident?.room?.floor?.dormitoryId;
      if (dormId) {
        return this.prisma.commonRoom.findMany({
          where: {
            OR: [
              { dormitoryId: dormId },
              { dormitoryId: null }
            ]
          },
          include: { dormitory: true },
        });
      }
    }
    
    return this.prisma.commonRoom.findMany({
      include: { dormitory: true },
    });
  }

  async create(data: any) {
    return this.prisma.commonRoom.create({
      data,
    });
  }

  async update(id: string, data: any) {
    return this.prisma.commonRoom.update({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    return this.prisma.commonRoom.delete({
      where: { id },
    });
  }
}
