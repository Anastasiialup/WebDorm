import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Resend } from 'resend';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private resend: Resend;

  constructor(
    private readonly prisma: PrismaService,
  ) {
    this.resend = new Resend(process.env.RESEND_API_KEY || 're_A1HtL9np_8DWsyLZPwTSwAuGGmJ7mLPwc');
  }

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

    this.logger.log(`Broadcasting email via Resend to ${emails.length} users individually...`);

    for (const email of emails) {
      try {
        const { data, error } = await this.resend.emails.send({
          from: 'WebDorm <onboarding@resend.dev>',
          to: email,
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

        if (error) {
          this.logger.error(`Resend API Error for ${email}:`, error);
        }
      } catch (e) {
        this.logger.error(`Failed to send broadcast email to ${email}`, e);
      }
    }
    this.logger.log(`Broadcast completed.`);
  }

  async sendDirectEmail(toEmail: string, subject: string, htmlContent: string) {
    try {
      const { data, error } = await this.resend.emails.send({
        from: 'WebDorm <onboarding@resend.dev>',
        to: toEmail,
        subject,
        html: htmlContent,
      });

      if (error) {
        this.logger.error(`Resend API Error for ${toEmail}:`, error);
        return;
      }
      this.logger.log(`Direct email sent to ${toEmail} via Resend. ID: ${data?.id}`);
    } catch (e) {
      this.logger.error(`Failed to send direct email to ${toEmail}`, e);
    }
  }
}
