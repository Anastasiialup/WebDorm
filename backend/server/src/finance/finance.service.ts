// Finance management and invoicing service
import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../notification/telegram.service';
import { EmailService } from '../notification/email.service';
import Stripe from 'stripe';

@Injectable()
export class FinanceService {
  private readonly logger = new Logger(FinanceService.name);
  private stripe: any;

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegramService: TelegramService,
    private readonly emailService: EmailService,
  ) {
    this.stripe = new Stripe((process.env.STRIPE_SECRET_KEY || '').trim(), {
      apiVersion: '2026-04-22.dahlia' as any,
    });
  }

  async getPayments(
    skip?: number,
    take?: number,
    search?: string,
    status?: string,
    type?: string,
    dormitoryId?: string,
  ) {
    const where: any = {};

    if (type && type !== 'ALL') {
      where.type = type;
    }

    if (status && status !== 'ALL') {
      if (status === 'PAID') {
        where.isPaid = true;
      } else if (status === 'PENDING') {
        where.isPaid = false;
        where.dueDate = { gte: new Date() };
      } else if (status === 'OVERDUE') {
        where.isPaid = false;
        where.dueDate = { lt: new Date() };
      }
    }

    if (dormitoryId && dormitoryId !== 'ALL') {
      where.resident = {
        room: {
          floor: {
            dormitoryId: dormitoryId,
          },
        },
      };
    }

    if (search) {
      where.OR = [
        {
          resident: {
            user: {
              OR: [
                { firstName: { contains: search, mode: 'insensitive' } },
                { lastName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
              ],
            },
          },
        },
        {
          description: { contains: search, mode: 'insensitive' },
        },
      ];
    }

    const total = await this.prisma.charge.count({ where });

    const charges = await this.prisma.charge.findMany({
      where,
      skip: skip ? Number(skip) : undefined,
      take: take ? Number(take) : undefined,
      orderBy: { dueDate: 'desc' },
      include: {
        resident: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
              },
            },
            room: {
              include: {
                floor: {
                  include: {
                    dormitory: true,
                  },
                },
              },
            },
          },
        },
        payment: true,
      },
    });

    return { total, charges };
  }

  async getStudentPayments(userId: string) {
    // 1. Get the resident profile (with room and dormitory details)
    const resident = await this.prisma.resident.findUnique({
      where: { userId },
      include: {
        room: {
          include: {
            floor: {
              include: {
                dormitory: true,
              },
            },
          },
        },
      },
    });

    if (!resident) {
      return { charges: [], user: null };
    }

    // 2. Fetch all charges for this resident
    const charges = await this.prisma.charge.findMany({
      where: { residentId: resident.id },
      orderBy: { dueDate: 'desc' },
      include: {
        payment: true,
      },
    });

    // 3. Get user notification choices
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        notifyViaTelegram: true,
        notifyViaEmail: true,
        hasTuitionDebt: true,
        tuitionDebtMessage: true,
      },
    }) as any;

    if (user) {
      let iban = 'UA883220010000026205327496421'; // default
      let recipientName = 'Іван (Рахунок гуртожитку)'; // default

      const dorm = resident?.room?.floor?.dormitory;
      if (dorm) {
        if (dorm.id === 'dorm-1' || dorm.name.includes('№1')) {
          iban = 'UA113220010000026205327496101';
          recipientName = 'Гуртожиток №1 ЖПУ (Оплата проживання)';
        } else if (dorm.id === 'dorm-2' || dorm.name.includes('№2')) {
          iban = 'UA223220010000026205327496202';
          recipientName = 'Гуртожиток №2 ЖПУ (Оплата проживання)';
        } else if (dorm.id === 'dorm-3' || dorm.name.includes('№3')) {
          iban = 'UA333220010000026205327496303';
          recipientName = 'Гуртожиток №3 ЖПУ (Оплата проживання)';
        }
      }
      user.iban = iban;
      user.recipientName = recipientName;
    }

    return { charges, user };
  }

  async updatePaymentStatus(chargeId: string, isPaid: boolean) {
    const charge = await this.prisma.charge.findUnique({
      where: { id: chargeId },
      include: { resident: true },
    });

    if (!charge) throw new NotFoundException('Charge not found');

    // 1. Update Charge table
    const updatedCharge = await this.prisma.charge.update({
      where: { id: chargeId },
      data: { isPaid },
    });

    // 2. Sync with Payment table
    if (isPaid) {
      await this.prisma.payment.upsert({
        where: { chargeId },
        update: { status: 'PAID', paidAt: new Date() },
        create: {
          userId: charge.resident.userId,
          chargeId,
          amount: charge.amount,
          status: 'PAID',
          type: charge.type,
          description: `РћРїР»Р°С‚Р°: ${charge.description || 'Р Р°С…СѓРЅРѕРє'}`,
          paidAt: new Date(),
        },
      });
    } else {
      await this.prisma.payment.updateMany({
        where: { chargeId },
        data: { status: 'PENDING', paidAt: null },
      });
    }

    return updatedCharge;
  }

  async createCharge(data: {
    residentId: string;
    type: string;
    amount: number;
    description: string;
    dueDate: string;
    period?: string;
  }) {
    const resident = await this.prisma.resident.findUnique({
      where: { id: data.residentId },
    });
    if (!resident) throw new NotFoundException('Resident not found');

    const charge = await this.prisma.charge.create({
      data: {
        residentId: data.residentId,
        type: data.type as any,
        amount: Number(data.amount),
        description: data.description,
        dueDate: new Date(data.dueDate),
        period: data.period || null,
        isPaid: false,
      },
    });

    // Send notifications if user has them enabled
    const user = await this.prisma.user.findUnique({ where: { id: resident.userId } });
    if (user) {
      const formattedDueDate = charge.dueDate ? new Date(charge.dueDate).toLocaleDateString('uk-UA') : 'не вказано';
      
      if (user.notifyViaTelegram && user.telegramChatId) {
        const tgMsg = `💳 <b>НОВИЙ РАХУНОК (Ручне нарахування)</b>\n\nПривіт, ${user.firstName || 'студент'}!\n\nДля вас сформовано новий рахунок.\nПризначення: <b>${charge.description}</b>\n\nСума: <b>${charge.amount} ₴</b>\nТермін оплати: до <b>${formattedDueDate}</b>.\n\nБудь ласка, здійсніть оплату в особистому кабінеті.`;
        await this.telegramService.sendDirectMessage(user.telegramChatId, tgMsg);
      }

      if (user.notifyViaEmail && user.email) {
        const emailSubject = `💳 Новий рахунок від WebDorm: ${charge.description}`;
        const emailHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
            <h2 style="color: #4F46E5; text-align: center;">💳 Новий рахунок від WebDorm</h2>
            <p style="font-size: 15px; color: #333;">Вітаємо, <b>${user.firstName || ''}</b>!</p>
            <p style="font-size: 14px; color: #555; line-height: 1.6;">Вам виставлено новий рахунок.</p>
            <div style="background-color: #F3F4F6; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr>
                  <td style="padding: 5px 0; color: #666;">Призначення:</td>
                  <td style="padding: 5px 0; text-align: right; font-weight: bold; color: #333;">${charge.description}</td>
                </tr>
                <tr>
                  <td style="padding: 5px 0; color: #666;">Сума до сплати:</td>
                  <td style="padding: 5px 0; text-align: right; font-weight: bold; color: #4F46E5; font-size: 18px;">${charge.amount} ₴</td>
                </tr>
                <tr>
                  <td style="padding: 5px 0; color: #666;">Сплатити до:</td>
                  <td style="padding: 5px 0; text-align: right; font-weight: bold; color: #E11D48;">${formattedDueDate}</td>
                </tr>
              </table>
            </div>
            <p style="font-size: 14px; color: #555;">Сплатити рахунок можна онлайн в особистому кабінеті або через банківські реквізити.</p>
          </div>
        `;
        await this.emailService.sendDirectEmail(user.email, emailSubject, emailHtml);
      }
    }

    return charge;
  }

  async deleteCharge(chargeId: string) {
    const charge = await this.prisma.charge.findUnique({
      where: { id: chargeId },
      include: { payment: true },
    });
    if (!charge) throw new NotFoundException('Charge not found');
    
    // If it has a payment, we can delete the payment too (cascade or manually)
    if (charge.payment) {
      await this.prisma.payment.delete({ where: { id: charge.payment.id } });
    }
    
    return this.prisma.charge.delete({
      where: { id: chargeId },
    });
  }

  async getFinanceSummary() {
    const charges = await this.prisma.charge.findMany();

    const summary = {
      totalCollected: 0,
      totalPending: 0,
      collectedByType: {} as Record<string, number>,
      pendingByType: {} as Record<string, number>,
    };

    charges.forEach((c) => {
      const amt = c.amount;
      const type = c.type.toString();

      if (c.isPaid) {
        summary.totalCollected += amt;
        summary.collectedByType[type] = (summary.collectedByType[type] || 0) + amt;
      } else {
        summary.totalPending += amt;
        summary.pendingByType[type] = (summary.pendingByType[type] || 0) + amt;
      }
    });

    return summary;
  }

  async getDebtors() {
    const now = new Date();

    // Find all residents with unpaid charges past due date
    const overdueCharges = await this.prisma.charge.findMany({
      where: {
        isPaid: false,
        dueDate: { lt: now },
      },
      include: {
        resident: {
          include: {
            user: true,
            room: {
              include: {
                floor: {
                  include: {
                    dormitory: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    // Group by resident
    const debtorsMap = new Map<string, any>();

    overdueCharges.forEach((charge) => {
      const res = charge.resident;
      if (!res) return;

      if (!debtorsMap.has(res.id)) {
        debtorsMap.set(res.id, {
          residentId: res.id,
          studentId: res.studentId,
          faculty: res.faculty,
          year: res.year,
          user: {
            firstName: res.user.firstName,
            lastName: res.user.lastName,
            email: res.user.email,
            phone: res.user.phone,
          },
          room: res.room ? {
            number: res.room.number,
            dormitory: res.room.floor.dormitory.name,
          } : null,
          missedCount: 0,
          missedPayments: [] as { description: string; amount: number; dueDate: Date }[],
        });
      }

      const debtor = debtorsMap.get(res.id);
      debtor.missedCount += 1;
      debtor.missedPayments.push({
        description: charge.description || 'Р Р°С…СѓРЅРѕРє',
        amount: charge.amount,
        dueDate: charge.dueDate,
      });
    });

    return Array.from(debtorsMap.values());
  }

  async getTuitionDebtors() {
    const users = await this.prisma.user.findMany({
      where: { hasTuitionDebt: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        resident: {
          select: {
            studentId: true,
            faculty: true,
            year: true,
            room: {
              select: {
                number: true,
                floor: {
                  select: {
                    dormitory: { select: { name: true } },
                  }
                },
              },
            },
          },
        },
      },
    });

    return users.map((u) => ({
      userId: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      phone: u.phone,
      studentId: u.resident?.studentId || 'Не вказано',
      faculty: u.resident?.faculty || 'Не вказано',
      year: u.resident?.year || 0,
      room: u.resident?.room ? {
        number: u.resident.room.number,
        dormitory: u.resident.room.floor.dormitory.name,
      } : null,
    }));
  }

  async importUniversityDebts(studentEmails: string[]) {
    const updatedUsers: string[] = [];

    for (const email of studentEmails) {
      const user = await this.prisma.user.findUnique({
        where: { email: email.trim() },
      });

      if (!user) {
        this.logger.warn(`Import: student with email ${email} not found in database.`);
        continue;
      }

      // Mark user with tuition debt
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          hasTuitionDebt: true,
          tuitionDebtMessage: 'Заборгованість за оплату навчання в університеті. Терміново погасіть борг, інакше ви будете виселені з гуртожитку!',
        },
      });

      updatedUsers.push(user.email);

      // Trigger Telegram alert if enabled
      if (user.notifyViaTelegram && user.telegramChatId) {
        const tgMsg = `⚠️ <b>ПОПЕРЕДЖЕННЯ ПРО ВИСЕЛЕННЯ!</b> ⚠️\n\nПривіт, ${user.firstName || 'студент'}!\n\nУніверситет надіслав офіційне повідомлення про наявність у вас <b>заборгованості з оплати за навчання</b>.\n\nЗгідно з регламентом проживання, невиплата боргу є підставою для <b>НЕГАЙНОГО ВИСЕЛЕННЯ</b> з гуртожитку.\n\nБудь ласка, негайно зверніться до бухгалтерії університету або адміністрації гуртожитку!`;
        await this.telegramService.sendDirectMessage(user.telegramChatId, tgMsg);
      }

      // Trigger Email alert if enabled
      if (user.notifyViaEmail) {
        const emailSubject = `⚠️ ПОПЕРЕДЖЕННЯ ПРО ВИСЕЛЕННЯ - WebDorm`;
        const emailHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 2px solid #EF4444; border-radius: 10px;">
            <h2 style="color: #DC2626; text-align: center;">⚠️ ПОПЕРЕДЖЕННЯ ПРО ВИСЕЛЕННЯ ⚠️</h2>
            <p style="font-size: 16px; color: #333; line-height: 1.6;">
              Шановний(а) <b>${user.firstName || ''} ${user.lastName || ''}</b>,
            </p>
            <p style="font-size: 15px; color: #444; line-height: 1.6;">
              Від адміністрації університету надійшов офіційний реєстр студентів, які мають <b>заборгованість з оплати навчання</b>. Ваше ім'я присутнє в цьому списку.
            </p>
            <div style="background-color: #FEF2F2; border-left: 4px solid #EF4444; padding: 15px; margin: 20px 0; border-radius: 4px;">
              <p style="margin: 0; color: #991B1B; font-weight: bold; font-size: 15px;">
                Увага! Відповідно до правил внутрішнього розпорядку, заборгованість перед університетом тягне за собою НЕГАЙНЕ позбавлення права проживання в гуртожитку.
              </p>
            </div>
            <p style="font-size: 15px; color: #444; line-height: 1.6;">
              Будь ласка, терміново здійсніть оплату навчання та надайте квитанцію в бухгалтерію протягом найближчих днів для запобігання початку процедури виселення.
            </p>
            <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
            <p style="font-size: 12px; color: #777; text-align: center;">
              Система управління гуртожитком WebDorm · Житомирський Політехнічний Університет
            </p>
          </div>
        `;
        await this.emailService.sendDirectEmail(user.email, emailSubject, emailHtml);
      }
    }

    return { success: true, updatedCount: updatedUsers.length, emails: updatedUsers };
  }

  async updateNotificationPreferences(userId: string, prefs: { notifyViaTelegram: boolean; notifyViaEmail: boolean }) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        notifyViaTelegram: prefs.notifyViaTelegram,
        notifyViaEmail: prefs.notifyViaEmail,
      },
    });
  }

  async clearTuitionDebt(userId: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        hasTuitionDebt: false,
        tuitionDebtMessage: null,
      },
    });
  }

  async createCheckoutSession(chargeId: string, successUrl: string, cancelUrl: string) {
    const charge = await this.prisma.charge.findUnique({
      where: { id: chargeId },
      include: {
        resident: {
          include: { user: true },
        },
      },
    });

    if (!charge) throw new NotFoundException('Р Р°С…СѓРЅРѕРє РЅРµ Р·РЅР°Р№РґРµРЅРѕ');
    if (charge.isPaid) throw new Error('Р Р°С…СѓРЅРѕРє РІР¶Рµ СЃРїР»Р°С‡РµРЅРѕ');

    // Amount in cents
    const unitAmount = Math.round(charge.amount * 100);
    const productName = charge.description || 'Р Р°С…СѓРЅРѕРє РіСѓСЂС‚РѕР¶РёС‚РєСѓ';

    const session = await this.stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'uah',
            product_data: {
              name: productName,
              description: `Р Р°С…СѓРЅРѕРє #${charge.id.slice(-6)}`,
            },
            unit_amount: unitAmount,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${successUrl}?session_id={CHECKOUT_SESSION_ID}&charge_id=${chargeId}`,
      cancel_url: cancelUrl,
      customer_email: charge.resident?.user.email,
    });

    return { url: session.url };
  }
  async verifyCheckoutSession(sessionId: string, chargeId: string) {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status === 'paid') {
      if (session.metadata?.isAdvance === 'true') {
        const residentId = session.metadata.residentId;
        const months = parseInt(session.metadata.months, 10);
        const amount = session.amount_total / 100;

        const resident = await this.prisma.resident.findUnique({
          where: { id: residentId },
        }) as any;

        if (resident) {
          // Calculate new paidUntil
          let currentPaidUntil = resident.paidUntil ? new Date(resident.paidUntil) : new Date();
          if (currentPaidUntil < new Date()) {
            currentPaidUntil = new Date();
          }
          currentPaidUntil.setMonth(currentPaidUntil.getMonth() + months);

          // Create a paid charge to register in payment history
          const charge = await this.prisma.charge.create({
            data: {
              residentId,
              type: 'RENT',
              amount,
              description: `РџРµСЂРµРґРїР»Р°С‚Р° РїСЂРѕР¶РёРІР°РЅРЅСЏ РЅР° ${months} РјС–СЃ.`,
              dueDate: new Date(),
              isPaid: true,
              period: `Advance-${months}M`
            }
          });

          // Create a payment record
          await this.prisma.payment.create({
            data: {
              userId: resident.userId,
              chargeId: charge.id,
              amount,
              status: 'PAID',
              type: 'RENT',
              description: `РџРµСЂРµРґРїР»Р°С‚Р° РїСЂРѕР¶РёРІР°РЅРЅСЏ РЅР° ${months} РјС–СЃ.`,
              paidAt: new Date()
            }
          });

          // Update resident paidUntil
          await this.prisma.resident.update({
            where: { id: residentId },
            data: { paidUntil: currentPaidUntil } as any
          });
        }
        return true;
      } else if (chargeId && chargeId !== 'advance') {
        await this.updatePaymentStatus(chargeId, true);
        
        // Also update paidUntil for 1 month if this is a RENT payment
        const charge = await this.prisma.charge.findUnique({
          where: { id: chargeId },
          include: { resident: true }
        }) as any;
        if (charge && charge.type === 'RENT' && charge.resident) {
          let currentPaidUntil = charge.resident.paidUntil ? new Date(charge.resident.paidUntil) : new Date();
          if (currentPaidUntil < new Date()) {
            currentPaidUntil = new Date();
          }
          currentPaidUntil.setMonth(currentPaidUntil.getMonth() + 1);
          await this.prisma.resident.update({
            where: { id: charge.resident.id },
            data: { paidUntil: currentPaidUntil } as any
          });
        }
        return true;
      }
    }

    return false;
  }

  async createAdvanceCheckoutSession(userId: string, months: number, successUrl: string, cancelUrl: string) {
    const resident = await this.prisma.resident.findUnique({
      where: { userId },
      include: { room: true, user: true },
    }) as any;

    if (!resident) throw new NotFoundException('РџСЂРѕС„С–Р»СЊ РјРµС€РєР°РЅС†СЏ РЅРµ Р·РЅР°Р№РґРµРЅРѕ');
    if (!resident.roomId || !resident.room) throw new Error('РЎС‚СѓРґРµРЅС‚ РЅРµ Р·Р°СЃРµР»РµРЅРёР№ РІ РєС–РјРЅР°С‚Сѓ');

    const baseRate = resident.room.monthlyRate || 800;
    const discount = resident.hasBenefits ? 0.5 : 1.0;
    const amount = Math.round(baseRate * discount * months);

    const session = await this.stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'uah',
            product_data: {
              name: `РџРµСЂРµРґРїР»Р°С‚Р° РїСЂРѕР¶РёРІР°РЅРЅСЏ (${months} РјС–СЃ.)`,
              description: `РљС–РјРЅР°С‚Р° ${resident.room.number}. РўР°СЂРёС„: ${baseRate} в‚ґ/РјС–СЃ. ${resident.hasBenefits ? '(РџС–Р»СЊРіРѕРІР° Р·РЅРёР¶РєР° 50%)' : ''}`,
            },
            unit_amount: amount * 100,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${successUrl}?session_id={CHECKOUT_SESSION_ID}&charge_id=advance`,
      cancel_url: cancelUrl,
      customer_email: resident.user.email,
      metadata: {
        isAdvance: 'true',
        months: months.toString(),
        residentId: resident.id
      }
    });

    return { url: session.url };
  }

  async generateMonthlyBills() {
    const now = new Date();
    const month = now.getMonth() + 1; // 1-12
    const year = now.getFullYear();
    const period = `${month.toString().padStart(2, '0')}.${year}`;
    const monthNames = [
      'січень', 'лютий', 'березень', 'квітень', 'травень', 'червень',
      'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень',
    ];
    
    // Find all active residents with rooms
    const residents = await this.prisma.resident.findMany({
      where: {
        isActive: true,
        roomId: { not: null },
      },
      include: {
        room: {
          include: {
            floor: {
              include: {
                dormitory: true,
              },
            },
          },
        },
        user: true,
        charges: {
          where: {
            type: 'RENT',
            period,
          }
        }
      }
    }) as any[];

    let generatedCount = 0;

    for (const res of residents) {
      // 1. Skip if already billed for this month
      if (res.charges.length > 0) continue;

      // 1.5. Skip if the billing month is before checkInDate's month and year
      if (res.checkInDate) {
        const checkIn = new Date(res.checkInDate);
        const checkInYear = checkIn.getFullYear();
        const checkInMonth = checkIn.getMonth() + 1;
        if (year < checkInYear || (year === checkInYear && month < checkInMonth)) {
          continue;
        }
      }

      // 1.6. Skip if the billing month is after checkOutDate's month and year
      if (res.checkOutDate) {
        const checkOut = new Date(res.checkOutDate);
        const checkOutYear = checkOut.getFullYear();
        const checkOutMonth = checkOut.getMonth() + 1;
        if (year > checkOutYear || (year === checkOutYear && month > checkOutMonth)) {
          continue;
        }
      }

      // 2. Skip if paid in advance (paidUntil >= start of this month)
      const startOfCurrentMonth = new Date(year, month - 1, 1);
      if (res.paidUntil && new Date(res.paidUntil) >= startOfCurrentMonth) {
        continue;
      }

      // 3. Calculate amount
      const isSummer = [6, 7, 8].includes(month);
      const summerIncrease = (isSummer && res.room?.floor?.dormitory?.summerPriceIncrease) || 0;
      const baseRate = (res.room?.monthlyRate || 800) + summerIncrease;
      const discount = res.hasBenefits ? 0.5 : 1.0;
      const amount = Math.round(baseRate * discount);

      // Calculate dueDate: +1 month from now
      const dueDate = new Date();
      dueDate.setMonth(dueDate.getMonth() + 1);
      const formattedDueDate = `${dueDate.getDate().toString().padStart(2, '0')}.${(dueDate.getMonth() + 1).toString().padStart(2, '0')}.${dueDate.getFullYear()}`;

      // 4. Create charge
      await this.prisma.charge.create({
        data: {
          residentId: res.id,
          type: 'RENT',
          amount,
          description: `Оплата за проживання (${monthNames[now.getMonth()]} ${year})${summerIncrease > 0 ? ' (літній тариф)' : ''}`,
          dueDate,
          period,
          isPaid: false,
        }
      });

      // 5. Send Telegram Notification
      if (res.user?.notifyViaTelegram && res.user.telegramChatId) {
        const tgMsg = `💳 <b>НОВИЙ РАХУНОК ЗА ПРОЖИВАННЯ</b>\n\nПривіт, ${res.user.firstName || 'студент'}!\n\nВиписано новий рахунок за проживання у гуртожитку за <b>${monthNames[now.getMonth()]} ${year}</b>.\n\nСума: <b>${amount} ₴</b>\nТермін оплати: до <b>${formattedDueDate}</b>.\n\nБудь ласка, здійсніть оплату в особистому кабінеті.`;
        await this.telegramService.sendDirectMessage(res.user.telegramChatId, tgMsg);
      }

      // 6. Send Email Notification
      if (res.user?.notifyViaEmail && res.user.email) {
        const emailSubject = `💳 Новий рахунок за проживання за ${monthNames[now.getMonth()]} - WebDorm`;
        const emailHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
            <h2 style="color: #4F46E5; text-align: center;">💳 Новий рахунок від WebDorm</h2>
            <p style="font-size: 15px; color: #333;">
              Вітаємо, <b>${res.user.firstName || ''}</b>!
            </p>
            <p style="font-size: 14px; color: #555; line-height: 1.6;">
              Для вас сформовано рахунок за проживання за <b>${monthNames[now.getMonth()]} ${year}</b>.
            </p>
            <div style="background-color: #F3F4F6; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr>
                  <td style="padding: 5px 0; color: #666;">Призначення:</td>
                  <td style="padding: 5px 0; text-align: right; font-weight: bold; color: #333;">Оплата за проживання (${monthNames[now.getMonth()]} ${year})${summerIncrease > 0 ? ' (літній тариф)' : ''}</td>
                </tr>
                <tr>
                  <td style="padding: 5px 0; color: #666;">Сума до сплати:</td>
                  <td style="padding: 5px 0; text-align: right; font-weight: bold; color: #4F46E5; font-size: 18px;">${amount} ₴</td>
                </tr>
                <tr>
                  <td style="padding: 5px 0; color: #666;">Сплатити до:</td>
                  <td style="padding: 5px 0; text-align: right; font-weight: bold; color: #E11D48;">${formattedDueDate}</td>
                </tr>
              </table>
            </div>
            <p style="font-size: 14px; color: #555;">
              Сплатити рахунок можна онлайн в особистому кабінеті або через банківські реквізити.
            </p>
            <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
            <p style="font-size: 11px; color: #999; text-align: center;">
              Система управління гуртожитком WebDorm
            </p>
          </div>
        `;
        await this.emailService.sendDirectEmail(res.user.email, emailSubject, emailHtml);
      }

      generatedCount++;
    }

    return { success: true, generatedCount };
  }

  async processDebtorsAndEvictions() {
    const now = new Date();
    this.logger.log('Scanning for debtors and overdue evictions...');

    // Find all active residents
    const residents = await this.prisma.resident.findMany({
      where: {
        isActive: true,
        roomId: { not: null },
      },
      include: {
        user: true,
        charges: {
          where: {
            isPaid: false,
            dueDate: { lt: now },
          },
          orderBy: { dueDate: 'asc' }, // oldest first
        },
      },
    });

    let debtorsCount = 0;
    let evictionsCount = 0;

    for (const res of residents) {
      const overdueCount = res.charges.length;

      if (overdueCount >= 2) {
        // Oldest unpaid charge
        const oldestCharge = res.charges[0];
        const timeDiff = now.getTime() - oldestCharge.dueDate.getTime();
        const daysDiff = Math.floor(timeDiff / (1000 * 60 * 60 * 24));

        // If the oldest bill is overdue by 90 days or more, trigger eviction
        if (daysDiff >= 90) {
          evictionsCount++;
          this.logger.log(`Evicting resident ${res.id} due to ${overdueCount} overdue payments. Oldest overdue by ${daysDiff} days.`);

          // 1. Evict resident
          await this.prisma.resident.update({
            where: { id: res.id },
            data: {
              roomId: null,
              isActive: false,
              checkOutDate: now,
              notes: `Виселено автоматично за заборгованість (${overdueCount} неоплачених рахунків).`,
            },
          });

          // 2. Clear debtor status
          await this.prisma.user.update({
            where: { id: res.userId },
            data: {
              hasTuitionDebt: false,
              tuitionDebtMessage: null,
            },
          });

          // 3. Telegram notification
          if (res.user.notifyViaTelegram && res.user.telegramChatId) {
            const tgMsg = `🔴 <b>ПОВІДОМЛЕННЯ ПРО ВИСЕЛЕННЯ</b> 🔴\n\nПривіт, ${res.user.firstName || 'студент'}!\n\nВас офіційно <b>ВИСЕЛЕНО</b> з гуртожитку через заборгованість за проживання понад 3 місяці (${overdueCount} неоплачених рахунків).\n\nЗвільніть кімнату та зверніться до адміністратора для здачі ключів.`;
            await this.telegramService.sendDirectMessage(res.user.telegramChatId, tgMsg);
          }

          // 4. Email notification
          if (res.user.notifyViaEmail) {
            const emailSubject = `🔴 ПОВІДОМЛЕННЯ ПРО ВИСЕЛЕННЯ - WebDorm`;
            const emailHtml = `
              <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 3px solid #EF4444; border-radius: 10px;">
                <h2 style="color: #DC2626; text-align: center;">🔴 ПОВІДОМЛЕННЯ ПРО ВИСЕЛЕННЯ 🔴</h2>
                <p style="font-size: 15px; color: #333; line-height: 1.6;">
                  Шановний(а) <b>${res.user.firstName || ''} ${res.user.lastName || ''}</b>,
                </p>
                <p style="font-size: 14px; color: #444; line-height: 1.6;">
                  Повідомляємо, що вас офіційно <b>ВИСЕЛЕНО</b> з гуртожитку у зв'язку з несплатою заборгованості за проживання (${overdueCount} неоплачених рахунків).
                </p>
                <div style="background-color: #FEF2F2; border-left: 4px solid #EF4444; padding: 15px; margin: 20px 0; border-radius: 4px;">
                  <p style="margin: 0; color: #991B1B; font-weight: bold; font-size: 14px;">
                    Будь ласка, терміново здайте кімнату та поверніть ключі вахтеру або коменданту гуртожитку.
                  </p>
                </div>
                <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
                <p style="font-size: 11px; color: #777; text-align: center;">
                  Система управління гуртожитком WebDorm
                </p>
              </div>
            `;
            await this.emailService.sendDirectEmail(res.user.email, emailSubject, emailHtml);
          }
        } else {
          // Mark as debtor
          debtorsCount++;
          if (!res.user.hasTuitionDebt || !res.user.tuitionDebtMessage?.includes('За проживання')) {
            await this.prisma.user.update({
              where: { id: res.userId },
              data: {
                hasTuitionDebt: true,
                tuitionDebtMessage: `Заборгованість за проживання у гуртожитку понад 2 місяці (${overdueCount} неоплачених рахунків). Терміново сплатіть борг, інакше вас буде виселено!`,
              },
            });

            // Telegram alert
            if (res.user.notifyViaTelegram && res.user.telegramChatId) {
              const tgMsg = `⚠️ <b>ПОПЕРЕДЖЕННЯ ПРО БОРГ</b> ⚠️\n\nПривіт, ${res.user.firstName || 'студент'}!\n\nУ вас виявлено <b>заборгованість за проживання</b> понад 2 місяці (${overdueCount} neoплачених рахунків).\n\nТерміново здійсніть оплату протягом місяця, інакше вас буде автоматично виселено!`;
              await this.telegramService.sendDirectMessage(res.user.telegramChatId, tgMsg);
            }

            // Email alert
            if (res.user.notifyViaEmail) {
              const emailSubject = `⚠️ ПОПЕРЕДЖЕННЯ ПРО ЗАБОРГОВАНІСТЬ - WebDorm`;
              const emailHtml = `
                <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 2px solid #F59E0B; border-radius: 10px;">
                  <h2 style="color: #D97706; text-align: center;">⚠️ ПОПЕРЕДЖЕННЯ ПРО ЗАБОРГОВАНІСТЬ ⚠️</h2>
                  <p style="font-size: 15px; color: #333; line-height: 1.6;">
                    Шановний(а) <b>${res.user.firstName || ''} </b>,
                  </p>
                  <p style="font-size: 14px; color: #444; line-height: 1.6;">
                    Повідомляємо, що у вашому профілі знайдено <b>неоплачену заборгованість за проживання понад 2 місяці</b> (${overdueCount} рахунків).
                  </p>
                  <div style="background-color: #FFFBEB; border-left: 4px solid #F59E0B; padding: 15px; margin: 20px 0; border-radius: 4px;">
                    <p style="margin: 0; color: #92400E; font-weight: bold; font-size: 14px;">
                      Згідно з правилами проживання, у разі несплати заборгованості протягом 30 днів вас буде автоматично виселено з гуртожитку.
                    </p>
                  </div>
                  <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
                  <p style="font-size: 11px; color: #777; text-align: center;">
                    Система управління гуртожитком WebDorm
                  </p>
                </div>
              `;
              await this.emailService.sendDirectEmail(res.user.email, emailSubject, emailHtml);
            }
          }
        }
      } else {
        // Clear debtor status if paid off
        if (res.user.hasTuitionDebt && res.user.tuitionDebtMessage?.includes('За проживання')) {
          await this.prisma.user.update({
            where: { id: res.userId },
            data: {
              hasTuitionDebt: false,
              tuitionDebtMessage: null,
            },
          });

          if (res.user.notifyViaTelegram && res.user.telegramChatId) {
            const tgMsg = `✅ <b>ЗАБОРГОВАНІСТЬ ПОГАШЕНО!</b>\n\nДякуємо! Ваш борг за проживання успішно погашено, статус боржника знято.`;
            await this.telegramService.sendDirectMessage(res.user.telegramChatId, tgMsg);
          }
        }
      }
    }

    return { success: true, debtorsCount, evictionsCount };
  }
}

