import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MaintenanceStatus, MaintenancePriority, RoomStatus, PaymentStatus, PaymentType, Role } from '@prisma/client';

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getDormitoriesForUser(user: { id: string; role: Role }) {
    if (user.role === Role.ADMIN) {
      return this.prisma.dormitory.findMany({
        orderBy: { name: 'asc' },
      });
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { managedDormitories: { orderBy: { name: 'asc' } } },
    });

    return dbUser?.managedDormitories || [];
  }

  async getDormitoryStats(user: { id: string; role: Role }) {
    const dorms = await this.getDormitoriesForUser(user);
    const results: any[] = [];

    for (const dorm of dorms) {
      // 1. Room occupancy stats
      const rooms = await this.prisma.room.findMany({
        where: {
          floor: { dormitoryId: dorm.id },
        },
        select: {
          status: true,
          capacity: true,
          residents: { select: { id: true } },
        },
      });

      const roomCounts = {
        AVAILABLE: 0,
        OCCUPIED: 0,
        MAINTENANCE: 0,
        RESERVED: 0,
      };

      let totalBeds = 0;
      let occupiedBeds = 0;

      rooms.forEach((r) => {
        if (r.status in roomCounts) {
          roomCounts[r.status]++;
        }
        totalBeds += r.capacity;
        occupiedBeds += r.residents.length;
      });

      // 2. Maintenance requests stats
      const maintenanceRequests = await this.prisma.maintenanceRequest.findMany({
        where: {
          OR: [
            { dormitoryId: dorm.id },
            { room: { floor: { dormitoryId: dorm.id } } },
          ],
        },
        select: {
          title: true,
          description: true,
          status: true,
          priority: true,
        },
      });

      const maintenanceStatusCounts = {
        OPEN: 0,
        IN_PROGRESS: 0,
        RESOLVED: 0,
        CLOSED: 0,
      };

      const maintenancePriorityCounts = {
        LOW: 0,
        MEDIUM: 0,
        HIGH: 0,
        URGENT: 0,
      };

      const categories = {
        ELECTRICAL: 0,
        PLUMBING: 0,
        FURNITURE: 0,
        HEATING: 0,
        OTHER: 0,
      };

      maintenanceRequests.forEach((req) => {
        if (req.status in maintenanceStatusCounts) {
          maintenanceStatusCounts[req.status]++;
        }
        if (req.priority in maintenancePriorityCounts) {
          maintenancePriorityCounts[req.priority]++;
        }

        const text = `${req.title} ${req.description}`.toLowerCase();
        if (/електр|світл|ламп|розет/i.test(text)) {
          categories.ELECTRICAL++;
        } else if (/вод|труб|кран|сантех|протіка|душ|туалет/i.test(text)) {
          categories.PLUMBING++;
        } else if (/мебл|ліжк|шаф|стіл|стілец|двер|зам/i.test(text)) {
          categories.FURNITURE++;
        } else if (/опал|тепл|батаре|холод/i.test(text)) {
          categories.HEATING++;
        } else {
          categories.OTHER++;
        }
      });

      results.push({
        dormitoryId: dorm.id,
        dormitoryName: dorm.name,
        rooms: {
          counts: roomCounts,
          totalRooms: rooms.length,
          totalBeds,
          occupiedBeds,
          vacantBeds: totalBeds - occupiedBeds,
        },
        maintenance: {
          statusCounts: maintenanceStatusCounts,
          priorityCounts: maintenancePriorityCounts,
          categoryCounts: categories,
          totalRequests: maintenanceRequests.length,
        },
      });
    }

    return results;
  }

  async getFinanceStats(user: { id: string; role: Role }) {
    const dorms = await this.getDormitoriesForUser(user);
    const results: any[] = [];
    const now = new Date();

    for (const dorm of dorms) {
      const charges = await this.prisma.charge.findMany({
        where: {
          resident: {
            room: {
              floor: { dormitoryId: dorm.id },
            },
          },
        },
        select: {
          amount: true,
          type: true,
          dueDate: true,
          isPaid: true,
          createdAt: true,
          payment: { select: { status: true, paidAt: true } },
        },
      });

      const statusStats = {
        PAID: { count: 0, totalAmount: 0 },
        PENDING: { count: 0, totalAmount: 0 },
        OVERDUE: { count: 0, totalAmount: 0 },
        CANCELLED: { count: 0, totalAmount: 0 },
      };

      const typeStats = {
        RENT: 0,
        UTILITY: 0,
        FINE: 0,
        DEPOSIT: 0,
        OTHER: 0,
      };

      // Monthly data for last 6 months
      const monthlyRevenue: Record<string, number> = {};
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthlyRevenue[key] = 0;
      }

      charges.forEach((c) => {
        let status = 'PENDING';
        if (c.isPaid || c.payment?.status === PaymentStatus.PAID) {
          status = 'PAID';
        } else if (c.payment?.status === PaymentStatus.CANCELLED) {
          status = 'CANCELLED';
        } else if (c.dueDate < now) {
          status = 'OVERDUE';
        }

        if (status in statusStats) {
          statusStats[status as keyof typeof statusStats].count++;
          statusStats[status as keyof typeof statusStats].totalAmount += c.amount;
        }

        if (c.type in typeStats) {
          typeStats[c.type] += c.amount;
        }

        if (status === 'PAID') {
          // Use payment.paidAt if available, otherwise fallback to now (or maybe we don't know exact date)
          const paidAt = c.payment?.paidAt || c.createdAt;
          const date = new Date(paidAt);
          const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          if (key in monthlyRevenue) {
            monthlyRevenue[key] += c.amount;
          }
        }
      });

      const monthlyTrends = Object.entries(monthlyRevenue).map(([month, amount]) => ({
        month,
        amount,
      }));

      results.push({
        dormitoryId: dorm.id,
        dormitoryName: dorm.name,
        statusStats,
        typeStats,
        monthlyTrends,
        totalPayments: charges.length,
      });
    }

    return results;
  }

  async getMaintenanceStats(user: { id: string; role: Role }) {
    const dorms = await this.getDormitoriesForUser(user);
    const results: any[] = [];

    for (const dorm of dorms) {
      const where: any = {
        OR: [
          { dormitoryId: dorm.id },
          { room: { floor: { dormitoryId: dorm.id } } },
        ],
      };
      if (user.role === Role.MASTER) {
        where.assignedToId = user.id;
      }

      const requests = await this.prisma.maintenanceRequest.findMany({
        where,
        select: {
          status: true,
          priority: true,
          title: true,
          description: true,
        },
      });

      const statusCounts = {
        OPEN: 0,
        IN_PROGRESS: 0,
        RESOLVED: 0,
        CLOSED: 0,
      };

      const priorityCounts = {
        LOW: 0,
        MEDIUM: 0,
        HIGH: 0,
        URGENT: 0,
      };

      const categories = {
        ELECTRICAL: 0,
        PLUMBING: 0,
        FURNITURE: 0,
        HEATING: 0,
        OTHER: 0,
      };

      requests.forEach((req) => {
        if (req.status in statusCounts) {
          statusCounts[req.status]++;
        }
        if (req.priority in priorityCounts) {
          priorityCounts[req.priority]++;
        }

        const text = `${req.title} ${req.description}`.toLowerCase();
        if (/електр|світл|ламп|розет/i.test(text)) {
          categories.ELECTRICAL++;
        } else if (/вод|труб|кран|сантех|протіка|душ|туалет/i.test(text)) {
          categories.PLUMBING++;
        } else if (/мебл|ліжк|шаф|стіл|стілец|двер|зам/i.test(text)) {
          categories.FURNITURE++;
        } else if (/опал|тепл|батаре|холод/i.test(text)) {
          categories.HEATING++;
        } else {
          categories.OTHER++;
        }
      });

      results.push({
        dormitoryId: dorm.id,
        dormitoryName: dorm.name,
        statusCounts,
        priorityCounts,
        categoryCounts: categories,
        totalRequests: requests.length,
      });
    }

    return results;
  }
}
