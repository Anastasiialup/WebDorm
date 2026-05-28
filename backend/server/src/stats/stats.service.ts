import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MaintenanceStatus, MaintenancePriority, RoomStatus, PaymentStatus, PaymentType } from '@prisma/client';

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDormitoryStats() {
    // 1. Room occupancy stats
    const rooms = await this.prisma.room.findMany({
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
      ELECTRICAL: 0, // "Електрика"
      PLUMBING: 0,   // "Сантехніка"
      FURNITURE: 0,  // "Меблі та фурнітура"
      HEATING: 0,    // "Опалення"
      OTHER: 0,      // "Інше"
    };

    maintenanceRequests.forEach((req) => {
      // Count statuses
      if (req.status in maintenanceStatusCounts) {
        maintenanceStatusCounts[req.status]++;
      }
      // Count priorities
      if (req.priority in maintenancePriorityCounts) {
        maintenancePriorityCounts[req.priority]++;
      }

      // Keyword matching for categories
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

    return {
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
    };
  }

  async getFinanceStats() {
    // 1. Payment counts & amounts by status
    const payments = await this.prisma.payment.findMany({
      select: {
        amount: true,
        status: true,
        type: true,
        paidAt: true,
        createdAt: true,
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
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyRevenue[key] = 0;
    }

    payments.forEach((p) => {
      if (p.status in statusStats) {
        statusStats[p.status].count++;
        statusStats[p.status].totalAmount += p.amount;
      }
      if (p.type in typeStats) {
        typeStats[p.type] += p.amount;
      }

      // Add to monthly if PAID and within 6 months
      if (p.status === PaymentStatus.PAID && p.paidAt) {
        const date = new Date(p.paidAt);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        if (key in monthlyRevenue) {
          monthlyRevenue[key] += p.amount;
        }
      }
    });

    const monthlyTrends = Object.entries(monthlyRevenue).map(([month, amount]) => ({
      month,
      amount,
    }));

    return {
      statusStats,
      typeStats,
      monthlyTrends,
      totalPayments: payments.length,
    };
  }

  async getMaintenanceStats(masterId?: string) {
    const where: any = {};
    if (masterId) {
      where.assignedToId = masterId;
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

    return {
      statusCounts,
      priorityCounts,
      categoryCounts: categories,
      totalRequests: requests.length,
    };
  }
}
