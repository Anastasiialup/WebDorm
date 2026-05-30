import { Injectable, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import { PrismaService } from '../prisma/prisma.service';
const nodemailer = require('nodemailer');

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly mailerService: MailerService,
    private readonly prisma: PrismaService,
  ) {}

  async broadcastAnnouncement(title: string, content: string, dormitoryId: string | null, imageUrl?: string | null) {
    let users;
    if (dormitoryId) {
      users = await this.prisma.user.findMany({
        where: {
          notifyViaEmail: true,
          resident: { room: { floor: { dormitoryId } } },
        },
      });
    } else {
      users = await this.prisma.user.findMany({
        where: {
          notifyViaEmail: true,
        },
      });
    }

    const emails = users.map(u => u.email).filter(e => e);
    
    if (emails.length === 0) return;

    try {
      const info = await this.mailerService.sendMail({
        to: 'noreply@webdorm.ztu.edu.ua',
        bcc: emails,
        subject: `Оновлення WebDorm: ${title}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
            <h2 style="color: #4F46E5;">WebDorm 📢</h2>
            <h3 style="color: #333;">${title}</h3>
            ${imageUrl ? `<div style="margin: 15px 0;"><img src="${imageUrl}" style="max-width: 100%; border-radius: 8px;" alt="announcement image" /></div>` : ''}
            <p style="color: #555; line-height: 1.6; white-space: pre-wrap;">${content}</p>
            <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
            <p style="font-size: 12px; color: #999;">
              Ви отримали цей лист, оскільки підписалися на розсилку новин гуртожитку.
              Ви можете змінити свої налаштування у розділі "Інформація" свого кабінету.
            </p>
          </div>
        `,
      });
      this.logger.log(`Broadcasted email to ${emails.length} users.`);
      const testUrl = nodemailer.getTestMessageUrl(info);
      if (testUrl) {
        this.logger.log(`✉️ Test Email Preview URL: ${testUrl}`);
      }
    } catch (e) {
      this.logger.error('Failed to send broadcast emails', e);
    }
  }

  async sendDirectEmail(toEmail: string, subject: string, htmlContent: string) {
    try {
      const info = await this.mailerService.sendMail({
        to: toEmail,
        subject,
        html: htmlContent,
      });
      this.logger.log(`Direct email sent to ${toEmail}`);
      const testUrl = nodemailer.getTestMessageUrl(info);
      if (testUrl) {
        this.logger.log(`✉️ Test Email Preview URL: ${testUrl}`);
      }
    } catch (e) {
      this.logger.error(`Failed to send direct email to ${toEmail}`, e);
    }
  }
}
