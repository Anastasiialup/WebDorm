import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { v4 as uuidv4 } from 'uuid';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(private prisma: PrismaService) {}

  @Get('preferences')
  async getPreferences(@CurrentUser('id') userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        notifyViaTelegram: true,
        notifyViaEmail: true,
        telegramChatId: true,
        telegramLinkToken: true,
      },
    });

    return {
      notifyViaTelegram: user?.notifyViaTelegram,
      notifyViaEmail: user?.notifyViaEmail,
      isTelegramLinked: !!user?.telegramChatId,
      telegramLinkToken: user?.telegramLinkToken,
    };
  }

  @Patch('preferences')
  async updatePreferences(
    @CurrentUser('id') userId: string,
    @Body() body: { notifyViaTelegram?: boolean; notifyViaEmail?: boolean }
  ) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        notifyViaTelegram: body.notifyViaTelegram,
        notifyViaEmail: body.notifyViaEmail,
      },
      select: {
        notifyViaTelegram: true,
        notifyViaEmail: true,
      },
    });
  }

  @Get('telegram/token')
  async generateTelegramToken(@CurrentUser('id') userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user?.telegramChatId) {
      return { token: null, message: 'Already linked' };
    }

    let token = user?.telegramLinkToken;
    if (!token) {
      token = uuidv4();
      await this.prisma.user.update({
        where: { id: userId },
        data: { telegramLinkToken: token },
      });
    }

    return { token };
  }
}
