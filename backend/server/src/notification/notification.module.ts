import { Module } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { EmailService } from './email.service';
import { MailerModule } from '@nestjs-modules/mailer';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationController } from './notification.controller';

@Module({
  imports: [
    PrismaModule,
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (config: ConfigService) => {
        const port = Number(config.get('SMTP_PORT')) || 587;
        const secure = port === 465;
        return {
          transport: {
            host: config.get('SMTP_HOST') || 'smtp.ethereal.email',
            port,
            secure,
            auth: {
              user: config.get('SMTP_USER') || 'fake@ethereal.email',
              pass: config.get('SMTP_PASS') || 'fakepass',
            },
          },
          defaults: {
            from: `"WebDorm Info" <${config.get('SMTP_USER') || 'noreply@webdorm.ztu.edu.ua'}>`,
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [NotificationController],
  providers: [TelegramService, EmailService],
  exports: [TelegramService, EmailService],
})
export class NotificationModule {}
