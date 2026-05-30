// Maintenance requests service
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MaintenancePriority, MaintenanceStatus, Role } from '@prisma/client';
import { getManagedDormitoryIds } from '../common/staff-scope.util';

@Injectable()
export class MaintenanceService {
  constructor(private prisma: PrismaService) {}

  // --- Student Methods ---

  async createRequest(userId: string, data: { title: string; description: string; priority: MaintenancePriority }) {
    // Try to find user's room and dormitory
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { 
        resident: { 
          include: { 
            room: { 
              include: { 
                floor: true 
              } 
            } 
          } 
        } 
      }
    });

    const dormitoryId = user?.resident?.room?.floor?.dormitoryId || null;

    return this.prisma.maintenanceRequest.create({
      data: {
        title: data.title,
        description: data.description,
        priority: data.priority,
        requestedById: userId,
        roomId: user?.resident?.roomId || null,
        dormitoryId: dormitoryId,
        status: MaintenanceStatus.OPEN,
      }
    });
  }

  async getMyRequests(userId: string) {
    return this.prisma.maintenanceRequest.findMany({
      where: { requestedById: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        assignedTo: {
          select: { firstName: true, lastName: true, phone: true }
        }
      }
    });
  }

  async getMasters() {
    return this.prisma.user.findMany({
      where: { role: Role.MASTER },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        patronymic: true,
        phone: true,
        email: true,
        bio: true,
        avatarUrl: true,
      }
    });
  }

  // --- Master/Admin Methods ---

  async getAllRequests(status?: MaintenanceStatus, dormitoryId?: string, skip = 0, take = 10, user?: { id: string; role: Role }) {
    const where: any = {};
    if (status) where.status = status;

    if (user && user.role === Role.MASTER) {
      const managedIds = await getManagedDormitoryIds(this.prisma, user.id, user.role);
      if (managedIds !== null) {
        if (managedIds.length === 0) {
          return { data: [], total: 0 };
        }
        if (dormitoryId && !managedIds.includes(dormitoryId)) {
          return { data: [], total: 0 };
        }
        where.dormitoryId = dormitoryId ? dormitoryId : { in: managedIds };
      }
    } else {
      if (dormitoryId) where.dormitoryId = dormitoryId;
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.maintenanceRequest.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          requestedBy: {
            select: { firstName: true, lastName: true, phone: true, email: true }
          },
          assignedTo: {
            select: { firstName: true, lastName: true }
          },
          room: {
            select: { number: true, floor: { select: { dormitory: { select: { name: true } } } } }
          },
          dormitory: { select: { name: true } }
        }
      }),
      this.prisma.maintenanceRequest.count({ where })
    ]);

    return { data, total };
  }

  async updateRequest(id: string, userId: string, data: { status?: MaintenanceStatus; adminNote?: string; assignToMe?: boolean }) {
    const req = await this.prisma.maintenanceRequest.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Request not found');

    const updateData: any = {};
    if (data.status) {
      updateData.status = data.status;
      if (data.status === MaintenanceStatus.RESOLVED || data.status === MaintenanceStatus.CLOSED) {
        updateData.resolvedAt = new Date();
      } else {
        updateData.resolvedAt = null;
      }
    }
    
    if (data.adminNote !== undefined) updateData.adminNote = data.adminNote;
    if (data.assignToMe) updateData.assignedToId = userId;

    return this.prisma.maintenanceRequest.update({
      where: { id },
      data: updateData,
      include: {
        requestedBy: {
          select: { firstName: true, lastName: true, phone: true, email: true }
        },
        assignedTo: {
          select: { firstName: true, lastName: true }
        },
        room: {
          select: { number: true, floor: { select: { dormitory: { select: { name: true } } } } }
        }
      }
    });
  }

  async deleteRequest(id: string) {
    return this.prisma.maintenanceRequest.delete({
      where: { id },
    });
  }
}

