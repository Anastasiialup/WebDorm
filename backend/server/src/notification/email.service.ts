import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  
  // Google Apps Script Web App URL for sending emails via webdormitory@gmail.com
  private readonly appsScriptUrl = 'https://script.google.com/macros/s/AKfycbxTWxiH8l7F-b6rLGEl470FsRdlkyurkZnh6P5X76WaD9VC0FkbYzSpSTkvwUR2-9E/exec';

  constructor(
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

    this.logger.log(`Broadcasting email via Google Apps Script to ${emails.length} users individually...`);

    for (const email of emails) {
      try {
        const html = `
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
        `;

        const response = await fetch(this.appsScriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: email,
            subject: `Оновлення WebDorm: ${title}`,
            html: html,
          })
        });

        const result = await response.json().catch(() => ({ status: 'unknown' }));
        if (result.status !== 'success') {
          this.logger.error(`Apps Script API Error for ${email}:`, result);
        }
      } catch (e) {
        this.logger.error(`Failed to send broadcast email to ${email}`, e);
      }
    }
    this.logger.log(`Broadcast completed.`);
  }

  async sendDirectEmail(toEmail: string, subject: string, htmlContent: string) {
    try {
      const response = await fetch(this.appsScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toEmail,
          subject: subject,
          html: htmlContent,
        })
      });

      const result = await response.json().catch(() => ({ status: 'unknown' }));
      
      if (result.status !== 'success') {
        this.logger.error(`Apps Script API Error for ${toEmail}:`, result);
        return;
      }
      this.logger.log(`Direct email sent to ${toEmail} via Apps Script.`);
    } catch (e) {
      this.logger.error(`Failed to send direct email to ${toEmail}`, e);
    }
  }
}
