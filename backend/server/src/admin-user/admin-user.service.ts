import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import {
  assertDormAccess,
  getManagedDormitoryIds,
  getRoomDormitoryId,
} from '../common/staff-scope.util';
import { TelegramService } from '../notification/telegram.service';
import { EmailService } from '../notification/email.service';

@Injectable()
export class AdminUserService {
  constructor(
    private prisma: PrismaService,
    private telegramService: TelegramService,
    private emailService: EmailService,
  ) {}

  async getResidents(
    query: any,
    actor?: { id: string; role: Role },
  ) {
    const { skip = 0, take = 20, search, dormitoryId } = query;
    const managedIds = actor
      ? await getManagedDormitoryIds(this.prisma, actor.id, actor.role)
      : null;

    let whereClause: any = { role: Role.STUDENT };

    let dormFilterIds: string[] | null = null;
    if (managedIds !== null) {
      if (managedIds.length === 0) {
        return { data: [], total: 0, skip: Number(skip), take: Number(take) };
      }
      dormFilterIds = managedIds;
    }

    if (dormitoryId) {
       if (dormFilterIds) {
         if (!dormFilterIds.includes(dormitoryId)) {
            return { data: [], total: 0, skip: Number(skip), take: Number(take) };
         }
         dormFilterIds = [dormitoryId];
       } else {
         dormFilterIds = [dormitoryId];
       }
    }

    if (dormFilterIds) {
      whereClause = {
        ...whereClause,
        OR: [
          {
            resident: {
              room: {
                floor: { dormitoryId: { in: dormFilterIds } },
              },
            },
          },
          { resident: null },
          { resident: { roomId: null } }
        ],
      };
    }

    if (search) {
      whereClause = {
        AND: [
          whereClause,
          {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { patronymic: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          },
        ],
      };
    }

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where: whereClause,
        include: {
          resident: {
            include: {
              room: {
                include: {
                  floor: { include: { dormitory: true } },
                },
              },
              warnings: true,
            },
          },
          applications: {
            orderBy: { requestedAt: 'desc' },
            take: 1,
            select: { status: true },
          },
          payments: {
            where: { type: 'RENT' },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true },
          },
        },
        skip: Number(skip),
        take: Number(take),
        orderBy: { lastName: 'asc' },
      }),
      this.prisma.user.count({ where: whereClause }),
    ]);

    const data = users.map((user) => {
      const room = user.resident?.room;
      const dormName = room?.floor?.dormitory?.name;
      return {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        patronymic: user.patronymic,
        email: user.email,
        phone: user.phone,
        roomNumber: room
          ? `${dormName ? dormName + ' - ' : ''}Кімн. ${room.number}`
          : 'Не заселено',
        paymentStatus: user.payments?.[0]?.status || 'NO_DATA',
        applicationStatus: user.applications?.[0]?.status || 'NO_DATA',
        isActive: user.isActive,
        checkInDate: user.resident?.checkInDate || null,
        paidUntil: user.resident?.paidUntil || null,
        hasBenefits: user.resident?.hasBenefits || false,
        warningsCount: user.resident?.warnings?.length || 0,
      };
    });

    return { data, total, skip: Number(skip), take: Number(take) };
  }

  async getWarnings(userId: string) {
    const resident = await this.prisma.resident.findFirst({
      where: { userId },
      include: {
        warnings: {
          orderBy: { issuedAt: 'desc' },
          include: { issuedBy: { select: { firstName: true, lastName: true, role: true } } },
        },
      },
    });

    if (!resident) throw new NotFoundException('Resident not found');
    return resident.warnings;
  }

  async addWarning(userId: string, reason: string, actor: { id: string; role: Role }) {
    if (actor.role !== Role.ADMIN && actor.role !== Role.WATCHMAN) {
      throw new ForbiddenException('Тільки адміністратор або вахтер можуть видавати попередження');
    }

    const resident = await this.prisma.resident.findFirst({
      where: { userId },
      include: { user: true },
    });

    if (!resident) throw new NotFoundException('Resident not found');

    const newWarning = await this.prisma.warning.create({
      data: {
        residentId: resident.id,
        reason,
        issuedById: actor.id,
      },
    });

    const warningsCount = await this.prisma.warning.count({
      where: { residentId: resident.id },
    });

    const user = resident.user;
    
    // Notifications
    const emailSubject = `Отримано нове попередження (${warningsCount}/3)`;
    let emailHtml = `<p>Шановний(а) ${user.firstName || 'студенте'},</p>
      <p>Вам було винесено попередження. Причина: <strong>${reason}</strong>.</p>
      <p>Це ваше ${warningsCount}-е попередження.</p>`;
    
    let tgMsg = `⚠️ <b>Отримано нове попередження (${warningsCount}/3)</b>\n\nПричина: ${reason}`;

    if (warningsCount >= 3) {
      emailHtml += `<p style="color: red; font-weight: bold;">УВАГА: Ви отримали 3 або більше попереджень. Вашу справу передано на розгляд адміністрації для вирішення питання щодо виселення з гуртожитку.</p>`;
      tgMsg += `\n\n🚨 <b>УВАГА:</b> Ви отримали 3 попередження. Вашу справу передано на розгляд щодо виселення з гуртожитку!`;
    }

    emailHtml += `<p>З повагою,<br/>Адміністрація гуртожитку</p>`;

    if (user.notifyViaEmail && user.email) {
      await this.emailService.sendDirectEmail(user.email, emailSubject, emailHtml).catch(e => console.error(e));
    }

    if (user.notifyViaTelegram && user.telegramChatId) {
      await this.telegramService.sendDirectMessage(user.telegramChatId, tgMsg).catch(e => console.error(e));
    }

    return newWarning;
  }

  async getStaff(query: any) {
    const { skip = 0, take = 20, search } = query;

    let whereClause: any = {
      role: { notIn: [Role.STUDENT, Role.GUEST] },
    };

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
            select: { id: true, name: true },
          },
        },
        skip: Number(skip),
        take: Number(take),
        orderBy: { lastName: 'asc' },
      }),
      this.prisma.user.count({ where: whereClause }),
    ]);

    return { data: users, total, skip: Number(skip), take: Number(take) };
  }

  async createUser(data: any) {
    const { managedDormitoryIds, password, passwordHash, ...userData } = data;

    let hashed = passwordHash;
    if (password) {
      hashed = await bcrypt.hash(password, 12);
    } else if (passwordHash && !passwordHash.startsWith('$2')) {
      hashed = await bcrypt.hash(passwordHash, 12);
    }

    try {
      return await this.prisma.user.create({
        data: {
          ...userData,
          ...(hashed && { passwordHash: hashed }),
          ...(managedDormitoryIds && {
            managedDormitories: {
              connect: managedDormitoryIds.map((id: string) => ({ id })),
            },
          }),
        },
        include: {
          managedDormitories: { select: { id: true, name: true } },
        },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException('Користувач з таким email вже існує');
      }
      throw error;
    }
  }

  async updateUser(
    id: string,
    data: any,
    actor?: { id: string; role: Role },
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { resident: true },
    });
    if (!user) throw new NotFoundException('User not found');

    if (actor?.role === Role.WATCHMAN) {
      if (user.role !== Role.STUDENT) {
        throw new ForbiddenException('Вахтер не може редагувати персонал');
      }
      if (data.role !== undefined || data.managedDormitoryIds !== undefined) {
        throw new ForbiddenException('Недостатньо прав для цієї дії');
      }
    }

    const { hasBenefits, paidUntil, checkInDate, managedDormitoryIds, password, ...userData } =
      data;

    if (password) {
      userData.passwordHash = await bcrypt.hash(password, 12);
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: {
        ...userData,
        name: `${userData.firstName || user.firstName || ''} ${userData.patronymic || user.patronymic || ''} ${userData.lastName || user.lastName || ''}`
          .replace(/\s+/g, ' ')
          .trim(),
        ...(managedDormitoryIds !== undefined && {
          managedDormitories: {
            set: managedDormitoryIds.map((did: string) => ({ id: did })),
          },
        }),
      },
    });

    if (user.resident) {
      await this.prisma.resident.update({
        where: { id: user.resident.id },
        data: {
          hasBenefits:
            hasBenefits !== undefined ? Boolean(hasBenefits) : undefined,
          paidUntil:
            paidUntil !== undefined
              ? paidUntil
                ? new Date(paidUntil)
                : null
              : undefined,
          checkInDate:
            checkInDate !== undefined
              ? checkInDate
                ? new Date(checkInDate)
                : null
              : undefined,
          checkOutDate:
            data.checkOutDate !== undefined
              ? data.checkOutDate
                ? new Date(data.checkOutDate)
                : null
              : undefined,
        },
      });
    }

    return updatedUser;
  }

  async deleteUser(id: string) {
    return this.prisma.user.delete({ where: { id } });
  }

  async assignRoom(
    userId: string,
    roomId: string | null,
    actor?: { id: string; role: Role },
    checkInDateStr?: string,
    checkOutDateStr?: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { resident: { include: { room: { include: { floor: true } } } } },
    });

    if (!user || user.role !== Role.STUDENT) {
      throw new NotFoundException('Student not found');
    }

    if (roomId) {
      const latestApp = await this.prisma.application.findFirst({
        where: { userId },
        orderBy: { requestedAt: 'desc' },
      });
      if (!latestApp || latestApp.status !== 'APPROVED') {
        throw new BadRequestException('Не можна поселити студента: немає схваленої заяви');
      }
    }

    if (actor?.role === Role.WATCHMAN) {
      const managedIds = await getManagedDormitoryIds(
        this.prisma,
        actor.id,
        actor.role,
      );
      if (roomId) {
        const dormId = await getRoomDormitoryId(this.prisma, roomId);
        assertDormAccess(managedIds, dormId);
      } else if (user.resident?.room?.floor?.dormitoryId) {
        assertDormAccess(managedIds, user.resident.room.floor.dormitoryId);
      }
    }

    const checkInDate = checkInDateStr ? new Date(checkInDateStr) : new Date();
    const checkOutDate = checkOutDateStr ? new Date(checkOutDateStr) : undefined;

    if (!roomId) {
      if (user.resident) {
        return this.prisma.resident.update({
          where: { id: user.resident.id },
          data: { roomId: null, checkOutDate: new Date() },
        });
      }
      return null;
    }

    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { residents: true, floor: { include: { dormitory: true } } },
    });

    if (!room) throw new NotFoundException('Room not found');
    if (
      room.residents.length >= room.capacity &&
      (!user.resident || user.resident.roomId !== roomId)
    ) {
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
        data: { roomId, checkInDate, ...(checkOutDate !== undefined && { checkOutDate }) },
      });
    } else {
      isNewCheckIn = true;
      resident = await this.prisma.resident.create({
        data: {
          userId,
          roomId,
          isActive: true,
          checkInDate,
          ...(checkOutDate !== undefined && { checkOutDate }),
        },
      });
    }

    if (roomId) {
      const monthNames = [
        'січень', 'лютий', 'березень', 'квітень', 'травень', 'червень',
        'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень',
      ];

      const month = checkInDate.getMonth() + 1;
      const year = checkInDate.getFullYear();
      const periodStr = `${month.toString().padStart(2, '0')}.${year}`;

      const existingCharge = await this.prisma.charge.findFirst({
        where: {
          residentId: resident.id,
          type: 'RENT',
          period: periodStr,
        },
      });

      const isSummer = [6, 7, 8].includes(month);
      const summerIncrease = (isSummer && room?.floor?.dormitory?.summerPriceIncrease) || 0;

      const rate = (room.monthlyRate || 800) + summerIncrease;
      const discount = resident.hasBenefits ? 0.5 : 1.0;
      const finalAmount = Math.round(rate * discount);
      const description = `Оплата за проживання (${monthNames[checkInDate.getMonth()]} ${year})${summerIncrease > 0 ? ' (літній тариф)' : ''}`;

      const dueDate = new Date();
      dueDate.setMonth(dueDate.getMonth() + 1);

      if (!existingCharge) {
        await this.prisma.charge.create({
          data: {
            residentId: resident.id,
            type: 'RENT',
            amount: finalAmount,
            description,
            dueDate,
            period: periodStr,
            isPaid: false,
          },
        });
      } else if (!existingCharge.isPaid) {
        await this.prisma.charge.update({
          where: { id: existingCharge.id },
          data: {
            amount: finalAmount,
            description,
          },
        });
      }
    }

    return resident;
  }
}
