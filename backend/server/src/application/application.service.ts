// Student housing applications service
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApplicationStatus } from '@prisma/client';

@Injectable()
export class ApplicationService {
  constructor(private prisma: PrismaService) {}

  async getMyApplication(userId: string, type: string = 'SETTLEMENT') {
    return this.prisma.application.findFirst({
      where: { userId, type },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });
  }

  async submitApplication(userId: string, data: {
    type?: string;
    applicationDocUrl?: string;
    passportUrl?: string;
    idCodeUrl?: string;
    photo3x4Url?: string;
    medicalCertUrl?: string;
    benefitCertUrl?: string;
  }) {
    const appType = data.type || 'SETTLEMENT';
    // Check if an application of this type already exists and is pending
    const existing = await this.prisma.application.findFirst({
      where: { userId, status: 'PENDING', type: appType },
    });

    if (existing) {
      return this.prisma.application.update({
        where: { id: existing.id },
        data: {
          ...data,
          status: 'PENDING',
          type: appType,
        },
      });
    }

    return this.prisma.application.create({
      data: {
        userId,
        ...data,
        status: 'PENDING',
        type: appType,
      },
    });
  }

  async findAll() {
    return this.prisma.application.findMany({
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: { requestedAt: 'desc' },
    });
  }

  async updateStatus(id: string, status: ApplicationStatus, adminNote?: string) {
    const app = await this.prisma.application.findUnique({ where: { id } });
    if (!app) throw new NotFoundException('Application not found');

    return this.prisma.application.update({
      where: { id },
      data: {
        status,
        adminNote,
        reviewedAt: new Date(),
      },
    });
  }

  async delete(id: string) {
    const app = await this.prisma.application.findUnique({ where: { id } });
    if (!app) throw new NotFoundException('Application not found');

    return this.prisma.application.delete({ where: { id } });
  }
}

