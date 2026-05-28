// Admin residents and staff service
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';

@Injectable()
export class AdminUserService {
  constructor(private prisma: PrismaService) {}

  async getResidents(query: any) {
    const { skip = 0, take = 20, search } = query;
    
    let whereClause: any = { role: Role.STUDENT };
    
    if (search) {
      whereClause.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { patronymic: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where: whereClause,
        include: {
          resident: {
            include: {
              room: {
                include: {
                  floor: {
                    include: { dormitory: true }
                  }
                }
              }
            }
          },
          applications: {
            orderBy: { requestedAt: 'desc' },
            take: 1,
            select: { status: true }
          },
          payments: {
            where: { type: 'RENT' },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true }
          }
        },
        skip: Number(skip),
        take: Number(take),
        orderBy: { lastName: 'asc' },
      }),
      this.prisma.user.count({ where: whereClause })
    ]);

    // Map to a flatter structure for the frontend table
    const data = users.map(user => {
      const room = user.resident?.room;
      const dormName = room?.floor?.dormitory?.name;
      return {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        patronymic: user.patronymic,
        email: user.email,
        phone: user.phone,
        roomNumber: room ? `${dormName ? dormName + ' - ' : ''}РљС–РјРЅ. ${room.number}` : 'РќРµ Р·Р°СЃРµР»РµРЅРѕ',
        paymentStatus: user.payments?.[0]?.status || 'NO_DATA',
        applicationStatus: user.applications?.[0]?.status || 'NO_DATA',
        isActive: user.isActive,
        checkInDate: user.resident?.checkInDate || null,
        paidUntil: user.resident?.paidUntil || null,
        hasBenefits: user.resident?.hasBenefits || false,
      };
    });

    return { data, total, skip: Number(skip), take: Number(take) };
  }

  async getStaff(query: any) {
    const { skip = 0, take = 20, search } = query;
    
    let whereClause: any = { role: { not: Role.STUDENT } };
    
    if (search) {
      whereClause.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          patronymic: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          managedDormitories: {
            select: {
              id: true,
              name: true,
            }
          }
        },
        skip: Number(skip),
        take: Number(take),
        orderBy: { lastName: 'asc' },
      }),
      this.prisma.user.count({ where: whereClause })
    ]);

    return { data: users, total, skip: Number(skip), take: Number(take) };
  }

  async createUser(data: any) {
    const { managedDormitoryIds, ...userData } = data;
    
    // Generate a placeholder password if none is provided
    // In a real app, send an invite email.
    return this.prisma.user.create({
      data: {
        ...userData,
        ...(managedDormitoryIds && {
          managedDormitories: {
            connect: managedDormitoryIds.map((id: string) => ({ id }))
          }
        })
      }
    });
  }

  async updateUser(id: string, data: any) {
    const user = await this.prisma.user.findUnique({ where: { id }, include: { resident: true } });
    if (!user) throw new NotFoundException('User not found');

    const { hasBenefits, paidUntil, managedDormitoryIds, ...userData } = data;

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: {
        ...userData,
        name: `${userData.firstName || user.firstName || ''} ${userData.patronymic || user.patronymic || ''} ${userData.lastName || user.lastName || ''}`.replace(/\s+/g, ' ').trim(),
        ...(managedDormitoryIds !== undefined && {
          managedDormitories: {
            set: managedDormitoryIds.map((did: string) => ({ id: did }))
          }
        })
      }
    });

    if (user.resident) {
      await this.prisma.resident.update({
        where: { id: user.resident.id },
        data: {
          hasBenefits: hasBenefits !== undefined ? Boolean(hasBenefits) : undefined,
          paidUntil: paidUntil !== undefined ? (paidUntil ? new Date(paidUntil) : null) : undefined,
        }
      });
    }

    return updatedUser;
  }

  async deleteUser(id: string) {
    return this.prisma.user.delete({ where: { id } });
  }

  async assignRoom(userId: string, roomId: string | null) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { resident: true }
    });

    if (!user || user.role !== Role.STUDENT) {
      throw new NotFoundException('Student not found');
    }

    // If roomId is null, we are "unsettling" the student
    if (!roomId) {
      if (user.resident) {
        return this.prisma.resident.update({
          where: { id: user.resident.id },
          data: { roomId: null, checkOutDate: new Date() }
        });
      }
      return null;
    }

    // Check room capacity
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { residents: true }
    });

    if (!room) throw new NotFoundException('Room not found');
    if (room.residents.length >= room.capacity && (!user.resident || user.resident.roomId !== roomId)) {
      throw new Error('Room is full');
    }

    let resident;
    let isNewCheckIn = false;

    if (user.resident) {
      if (!user.resident.roomId && roomId) {
        isNewCheckIn = true;
      }
      resident = await this.prisma.resident.update({
        where: { id: user.resident.id },
        data: { roomId, checkInDate: new Date() }
      });
    } else {
      isNewCheckIn = true;
      resident = await this.prisma.resident.create({
        data: {
          userId,
          roomId,
          isActive: true,
          checkInDate: new Date()
        }
      });
    }

    if (isNewCheckIn) {
      const now = new Date();
      const monthNames = ['СЃС–С‡РµРЅСЊ', 'Р»СЋС‚РёР№', 'Р±РµСЂРµР·РµРЅСЊ', 'РєРІС–С‚РµРЅСЊ', 'С‚СЂР°РІРµРЅСЊ', 'С‡РµСЂРІРµРЅСЊ', 'Р»РёРїРµРЅСЊ', 'СЃРµСЂРїРµРЅСЊ', 'РІРµСЂРµСЃРµРЅСЊ', 'Р¶РѕРІС‚РµРЅСЊ', 'Р»РёСЃС‚РѕРїР°Рґ', 'РіСЂСѓРґРµРЅСЊ'];
      
      const rate = room.monthlyRate || 800;
      const discount = resident.hasBenefits ? 0.5 : 1.0;
      const finalAmount = Math.round(rate * discount);

      await this.prisma.charge.create({
        data: {
          residentId: resident.id,
          type: 'RENT',
          amount: finalAmount,
          description: `РћРїР»Р°С‚Р° Р·Р° РїСЂРѕР¶РёРІР°РЅРЅСЏ (${monthNames[now.getMonth()]} ${now.getFullYear()})`,
          dueDate: new Date(now.getFullYear(), now.getMonth() + 1, 10), // Due by the 10th of next month
          period: `${(now.getMonth() + 1).toString().padStart(2, '0')}.${now.getFullYear()}`,
          isPaid: false
        }
      });
    }

    return resident;
  }
}

