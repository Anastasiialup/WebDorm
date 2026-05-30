import { Module } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { EmailService } from './email.service';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationController } from './notification.controller';

@Module({
  imports: [
    PrismaModule,
    ConfigModule,
  ],
  controllers: [NotificationController],
  providers: [TelegramService, EmailService],
  exports: [TelegramService, EmailService],
})
export class NotificationModule {}
