import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
const TelegramBot = require('node-telegram-bot-api');
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TelegramService implements OnModuleInit {
  private bot: any = null;
  private readonly logger = new Logger(TelegramService.name);

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {}

  onModuleInit() {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN') || '8851301801:AAGwyDKNfCcKebKsb8qluEkqk8bIwiNh3h4';
    if (!token) {
      this.logger.warn('Telegram Bot Token not provided, telegram service disabled.');
      return;
    }

    try {
      this.bot = new TelegramBot(token, { polling: true });
      this.setupListeners();
      this.logger.log('Telegram bot started successfully.');
    } catch (e) {
      this.logger.error('Failed to start Telegram bot', e);
    }
  }

  private setupListeners() {
    const botInstance = this.bot;
    if (!botInstance) return;

    botInstance.onText(/\/start (.+)/, async (msg, match) => {
      const chatId = msg.chat.id.toString();
      const token = match![1];

      try {
        const user = await this.prisma.user.findUnique({
          where: { telegramLinkToken: token },
        });

        if (!user) {
          botInstance.sendMessage(chatId, '❌ Невірний або протермінований токен.');
          return;
        }

        // Link the user
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            telegramChatId: chatId,
            telegramLinkToken: null, // Consume the token
            notifyViaTelegram: true,
          },
        });

        botInstance.sendMessage(
          chatId,
          `✅ Вітаємо, ${user.firstName || user.email}! Ваш акаунт WebDorm успішно під'єднано. Тепер ви будете отримувати новини тут.`
        );
      } catch (e) {
        this.logger.error('Error linking telegram account', e);
        botInstance.sendMessage(chatId, '❌ Сталася помилка. Спробуйте пізніше.');
      }
    });

    botInstance.onText(/\/start$/, (msg) => {
      botInstance.sendMessage(
        msg.chat.id,
        'Вітаємо у WebDorm Bot! Щоб під\'єднати свій акаунт, перейдіть в особистий кабінет на сайті (Інформація -> Telegram) і натисніть кнопку "Перейти в Telegram-бота".'
      );
    });
  }

  async broadcastAnnouncement(title: string, content: string, dormitoryId: string | null, imageUrl?: string | null) {
    const botInstance = this.bot;
    if (!botInstance) return;

    // Find target users
    let users;
    if (dormitoryId) {
      users = await this.prisma.user.findMany({
        where: {
          notifyViaTelegram: true,
          telegramChatId: { not: null },
          resident: { room: { floor: { dormitoryId } } },
        },
      });
    } else {
      users = await this.prisma.user.findMany({
        where: {
          notifyViaTelegram: true,
          telegramChatId: { not: null },
        },
      });
    }

    const message = `📢 <b>${title}</b>\n\n${content}`;

    for (const user of users) {
      try {
        if (imageUrl) {
          try {
            await botInstance.sendPhoto(user.telegramChatId!, imageUrl, { caption: message, parse_mode: 'HTML' });
          } catch (photoErr) {
            this.logger.error(`Failed to send telegram photo, falling back to message`, photoErr);
            await botInstance.sendMessage(user.telegramChatId!, message, { parse_mode: 'HTML' });
          }
        } else {
          await botInstance.sendMessage(user.telegramChatId!, message, { parse_mode: 'HTML' });
        }
      } catch (e) {
        this.logger.error(`Failed to send telegram message to ${user.telegramChatId}`, e);
        // Optional: if forbidden (user blocked bot), we could set notifyViaTelegram = false
      }
    }
  }

  async sendDirectMessage(chatId: string, message: string) {
    const botInstance = this.bot;
    if (!botInstance) return;
    try {
      await botInstance.sendMessage(chatId, message, { parse_mode: 'HTML' });
      this.logger.log(`Direct telegram message successfully sent to chat ID ${chatId}`);
    } catch (e) {
      this.logger.error(`Failed to send direct telegram message to ${chatId}`, e);
    }
  }
}
