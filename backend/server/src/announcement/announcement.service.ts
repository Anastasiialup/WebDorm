import { ForbiddenException, Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import {
  assertDormAccess,
  getManagedDormitoryIds,
} from '../common/staff-scope.util';
import { TelegramService } from '../notification/telegram.service';
import { EmailService } from '../notification/email.service';

@Injectable()
export class AnnouncementService {
  constructor(
    private prisma: PrismaService,
    private telegramService: TelegramService,
    private emailService: EmailService,
  ) {}

  async findAll(onlyPublished = true, userId?: string, userRole?: string) {
    let dormitoryId: string | null = null;
    
    // If student, find their dormitory to filter
    if (userRole === 'STUDENT' && userId) {
      const student = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { resident: { include: { room: { include: { floor: true } } } } }
      });
      dormitoryId = student?.resident?.room?.floor?.dormitoryId || null;
    }

    const where: any = onlyPublished ? { isPublished: true } : {};
    
    // Filter by dormitory if applicable
    if (dormitoryId) {
      where.OR = [
        { dormitoryId: dormitoryId },
        { dormitoryId: null } // Include global announcements
      ];
    }

    const ads = await this.prisma.announcement.findMany({
      where,
      include: {
        author: {
          select: { firstName: true, lastName: true, avatarUrl: true },
        },
        dormitory: { select: { name: true } },
        votes: userId ? { where: { userId } } : false,
      },
      orderBy: [
        { isPinned: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    // Map to include a simple "hasVoted" or "myVote" field for the frontend
    if (userId) {
      return ads.map(ad => ({
        ...ad,
        myVote: (ad as any).votes?.[0]?.optionIndex ?? null,
        votes: undefined, // Hide raw votes array
      }));
    }

    return ads;
  }

  private async enforceWatchmanDorm(
    role: Role,
    userId: string,
    dormitoryId: string | null,
  ) {
    if (role !== Role.WATCHMAN) return;
    const managedIds = await getManagedDormitoryIds(this.prisma, userId, role);
    if (!dormitoryId) {
      throw new ForbiddenException('Вахтер може публікувати лише оголошення свого гуртожитку');
    }
    assertDormAccess(managedIds, dormitoryId);
  }

  async create(authorId: string, data: any, role?: Role) {
    const dormitoryId = data.dormitoryId === '' || !data.dormitoryId ? null : data.dormitoryId;
    if (role === Role.WATCHMAN) {
      await this.enforceWatchmanDorm(role, authorId, dormitoryId);
    }
    const {
      title,
      content,
      category,
      type,
      metadata,
      isPublished,
      expiresAt,
      isPinned,
      imageUrl,
    } = data;

    const announcement = await this.prisma.announcement.create({
      data: {
        title,
        content,
        category,
        type,
        metadata,
        isPublished,
        expiresAt,
        isPinned,
        imageUrl,
        dormitoryId,
        authorId,
        publishedAt: isPublished ? new Date() : null,
      },
    });

    if (isPublished) {
      this.telegramService.broadcastAnnouncement(title, content, dormitoryId, announcement.imageUrl);
      this.emailService.broadcastAnnouncement(title, content, dormitoryId, announcement.imageUrl);
    }

    return announcement;
  }

  async update(
    id: string,
    data: any,
    user?: { id: string; role: Role },
  ) {
    const existing = await this.prisma.announcement.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Announcement not found');

    if (user?.role === Role.WATCHMAN) {
      await this.enforceWatchmanDorm(user.role, user.id, existing.dormitoryId);
    }

    const newlyPublished = !existing.isPublished && data.isPublished;
    const dormitoryId = data.dormitoryId === '' || data.dormitoryId === null ? null : (data.dormitoryId === undefined ? existing.dormitoryId : data.dormitoryId);

    if (user?.role === Role.WATCHMAN) {
      await this.enforceWatchmanDorm(user.role, user.id, dormitoryId);
    }

    const {
      title,
      content,
      category,
      type,
      metadata,
      isPublished,
      expiresAt,
      isPinned,
      imageUrl,
    } = data;

    const announcement = await this.prisma.announcement.update({
      where: { id },
      data: {
        title,
        content,
        category,
        type,
        metadata,
        isPublished,
        expiresAt,
        isPinned,
        imageUrl,
        dormitoryId,
        publishedAt: newlyPublished ? new Date() : existing.publishedAt,
      },
    });

    if (newlyPublished) {
      this.telegramService.broadcastAnnouncement(announcement.title, announcement.content, announcement.dormitoryId, announcement.imageUrl);
      this.emailService.broadcastAnnouncement(announcement.title, announcement.content, announcement.dormitoryId, announcement.imageUrl);
    } else if (announcement.isPublished) {
      this.telegramService.broadcastAnnouncement(`[ОНОВЛЕНО] ${announcement.title}`, announcement.content, announcement.dormitoryId, announcement.imageUrl);
      this.emailService.broadcastAnnouncement(`[ОНОВЛЕНО] ${announcement.title}`, announcement.content, announcement.dormitoryId, announcement.imageUrl);
    }

    return announcement;
  }

  async delete(id: string, user?: { id: string; role: Role }) {
    const existing = await this.prisma.announcement.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Announcement not found');
    if (user?.role === Role.WATCHMAN) {
      await this.enforceWatchmanDorm(user.role, user.id, existing.dormitoryId);
    }
    return this.prisma.announcement.delete({ where: { id } });
  }

  async vote(id: string, userId: string, optionIndex: number) {
    // 1. Check if announcement exists and is a poll
    const announcement = await this.prisma.announcement.findUnique({ where: { id } });
    if (!announcement || announcement.type !== 'POLL') throw new NotFoundException('Poll not found');

    // 2. Check if user already voted
    const existingVote = await this.prisma.pollVote.findUnique({
      where: { userId_announcementId: { userId, announcementId: id } },
    });
    if (existingVote) throw new ConflictException('You have already voted on this poll');

    // 3. Verify option exists
    const metadata = (announcement.metadata as any) || { options: [] };
    if (!metadata.options[optionIndex]) throw new NotFoundException('Option not found');

    // 4. Record the vote and update counts in a transaction
    return this.prisma.$transaction(async (tx) => {
      // Create individual vote record
      await tx.pollVote.create({
        data: { userId, announcementId: id, optionIndex },
      });

      // Update aggregate counts in metadata
      metadata.options[optionIndex].votes = (metadata.options[optionIndex].votes || 0) + 1;
      
      return tx.announcement.update({
        where: { id },
        data: { metadata },
      });
    });
  }
}
