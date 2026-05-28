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
    // 1. Get the resident profile
    const resident = await this.prisma.resident.findUnique({
      where: { userId },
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
    });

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

    return charge;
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
          tuitionDebtMessage: 'Р—Р°Р±РѕСЂРіРѕРІР°РЅС–СЃС‚СЊ Р·Р° РѕРїР»Р°С‚Сѓ РЅР°РІС‡Р°РЅРЅСЏ РІ СѓРЅС–РІРµСЂСЃРёС‚РµС‚С–. РўРµСЂРјС–РЅРѕРІРѕ РїРѕРіР°СЃС–С‚СЊ Р±РѕСЂРі, С–РЅР°РєС€Рµ РІРё Р±СѓРґРµС‚Рµ РІРёСЃРµР»РµРЅС– Р· РіСѓСЂС‚РѕР¶РёС‚РєСѓ!',
        },
      });

      updatedUsers.push(user.email);

      // Trigger Telegram alert if enabled
      if (user.notifyViaTelegram && user.telegramChatId) {
        const tgMsg = `вљ пёЏ <b>РџРћРџР•Р Р•Р”Р–Р•РќРќРЇ РџР Рћ Р’РРЎР•Р›Р•РќРќРЇ!</b> вљ пёЏ\n\nРџСЂРёРІС–С‚, ${user.firstName || 'СЃС‚СѓРґРµРЅС‚'}!\n\nРЈРЅС–РІРµСЂСЃРёС‚РµС‚ РЅР°РґС–СЃР»Р°РІ РѕС„С–С†С–Р№РЅРµ РїРѕРІС–РґРѕРјР»РµРЅРЅСЏ РїСЂРѕ РЅР°СЏРІРЅС–СЃС‚СЊ Сѓ РІР°СЃ <b>Р·Р°Р±РѕСЂРіРѕРІР°РЅРѕСЃС‚С– Р· РѕРїР»Р°С‚Рё Р·Р° РЅР°РІС‡Р°РЅРЅСЏ</b>.\n\nР—РіС–РґРЅРѕ Р· СЂРµРіР»Р°РјРµРЅС‚РѕРј РїСЂРѕР¶РёРІР°РЅРЅСЏ, РЅРµРІРёРїР»Р°С‚Р° Р±РѕСЂРіСѓ С” РїС–РґСЃС‚Р°РІРѕСЋ РґР»СЏ <b>РќР•Р“РђР™РќРћР“Рћ Р’РРЎР•Р›Р•РќРќРЇ</b> Р· РіСѓСЂС‚РѕР¶РёС‚РєСѓ.\n\nР‘СѓРґСЊ Р»Р°СЃРєР°, РЅРµРіР°Р№РЅРѕ Р·РІРµСЂРЅС–С‚СЊСЃСЏ РґРѕ Р±СѓС…РіР°Р»С‚РµСЂС–С— СѓРЅС–РІРµСЂСЃРёС‚РµС‚Сѓ Р°Р±Рѕ Р°РґРјС–РЅС–СЃС‚СЂР°С†С–С— РіСѓСЂС‚РѕР¶РёС‚РєСѓ!`;
        await this.telegramService.sendDirectMessage(user.telegramChatId, tgMsg);
      }

      // Trigger Email alert if enabled
      if (user.notifyViaEmail) {
        const emailSubject = `вљ пёЏ РџРћРџР•Р Р•Р”Р–Р•РќРќРЇ РџР Рћ Р’РРЎР•Р›Р•РќРќРЇ - WebDorm`;
        const emailHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 2px solid #EF4444; border-radius: 10px;">
            <h2 style="color: #DC2626; text-align: center;">вљ пёЏ РџРћРџР•Р Р•Р”Р–Р•РќРќРЇ РџР Рћ Р’РРЎР•Р›Р•РќРќРЇ вљ пёЏ</h2>
            <p style="font-size: 16px; color: #333; line-height: 1.6;">
              РЁР°РЅРѕРІРЅРёР№(Р°) <b>${user.firstName || ''} ${user.lastName || ''}</b>,
            </p>
            <p style="font-size: 15px; color: #444; line-height: 1.6;">
              Р’С–Рґ Р°РґРјС–РЅС–СЃС‚СЂР°С†С–С— СѓРЅС–РІРµСЂСЃРёС‚РµС‚Сѓ РЅР°РґС–Р№С€РѕРІ РѕС„С–С†С–Р№РЅРёР№ СЂРµС”СЃС‚СЂ СЃС‚СѓРґРµРЅС‚С–РІ, СЏРєС– РјР°СЋС‚СЊ <b>Р·Р°Р±РѕСЂРіРѕРІР°РЅС–СЃС‚СЊ Р· РѕРїР»Р°С‚Рё РЅР°РІС‡Р°РЅРЅСЏ</b>. Р’Р°С€Рµ С–Рј'СЏ РїСЂРёСЃСѓС‚РЅС” РІ С†СЊРѕРјСѓ СЃРїРёСЃРєСѓ.
            </p>
            <div style="background-color: #FEF2F2; border-left: 4px solid #EF4444; padding: 15px; margin: 20px 0; border-radius: 4px;">
              <p style="margin: 0; color: #991B1B; font-weight: bold; font-size: 15px;">
                РЈРІР°РіР°! Р’С–РґРїРѕРІС–РґРЅРѕ РґРѕ РїСЂР°РІРёР» РІРЅСѓС‚СЂС–С€РЅСЊРѕРіРѕ СЂРѕР·РїРѕСЂСЏРґРєСѓ, Р·Р°Р±РѕСЂРіРѕРІР°РЅС–СЃС‚СЊ РїРµСЂРµРґ СѓРЅС–РІРµСЂСЃРёС‚РµС‚РѕРј С‚СЏРіРЅРµ Р·Р° СЃРѕР±РѕСЋ РќР•Р“РђР™РќР• РїРѕР·Р±Р°РІР»РµРЅРЅСЏ РїСЂР°РІР° РїСЂРѕР¶РёРІР°РЅРЅСЏ РІ РіСѓСЂС‚РѕР¶РёС‚РєСѓ.
              </p>
            </div>
            <p style="font-size: 15px; color: #444; line-height: 1.6;">
              Р‘СѓРґСЊ Р»Р°СЃРєР°, С‚РµСЂРјС–РЅРѕРІРѕ Р·РґС–Р№СЃРЅС–С‚СЊ РѕРїР»Р°С‚Сѓ РЅР°РІС‡Р°РЅРЅСЏ С‚Р° РЅР°РґР°Р№С‚Рµ РєРІРёС‚Р°РЅС†С–СЋ РІ Р±СѓС…РіР°Р»С‚РµСЂС–СЋ РїСЂРѕС‚СЏРіРѕРј РЅР°Р№Р±Р»РёР¶С‡РёС… РґРЅС–РІ РґР»СЏ Р·Р°РїРѕР±С–РіР°РЅРЅСЏ РїРѕС‡Р°С‚РєСѓ РїСЂРѕС†РµРґСѓСЂРё РІРёСЃРµР»РµРЅРЅСЏ.
            </p>
            <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
            <p style="font-size: 12px; color: #777; text-align: center;">
              РЎРёСЃС‚РµРјР° СѓРїСЂР°РІР»С–РЅРЅСЏ РіСѓСЂС‚РѕР¶РёС‚РєРѕРј WebDorm В· Р–РёС‚РѕРјРёСЂСЃСЊРєРёР№ РџРѕР»С–С‚РµС…РЅС–С‡РЅРёР№ РЈРЅС–РІРµСЂСЃРёС‚РµС‚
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
    const monthNames = ['СЃС–С‡РµРЅСЊ', 'Р»СЋС‚РёР№', 'Р±РµСЂРµР·РµРЅСЊ', 'РєРІС–С‚РµРЅСЊ', 'С‚СЂР°РІРµРЅСЊ', 'С‡РµСЂРІРµРЅСЊ', 'Р»РёРїРµРЅСЊ', 'СЃРµСЂРїРµРЅСЊ', 'РІРµСЂРµСЃРµРЅСЊ', 'Р¶РѕРІС‚РµРЅСЊ', 'Р»РёСЃС‚РѕРїР°Рґ', 'РіСЂСѓРґРµРЅСЊ'];
    
    // Find all active residents with rooms
    const residents = await this.prisma.resident.findMany({
      where: {
        isActive: true,
        roomId: { not: null },
      },
      include: {
        room: true,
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

      // 2. Skip if paid in advance (paidUntil >= start of this month)
      const startOfCurrentMonth = new Date(year, month - 1, 1);
      if (res.paidUntil && new Date(res.paidUntil) >= startOfCurrentMonth) {
        continue;
      }

      // 3. Calculate amount
      const baseRate = res.room?.monthlyRate || 800;
      const discount = res.hasBenefits ? 0.5 : 1.0;
      const amount = Math.round(baseRate * discount);

      // 4. Create charge
      await this.prisma.charge.create({
        data: {
          residentId: res.id,
          type: 'RENT',
          amount,
          description: `РћРїР»Р°С‚Р° Р·Р° РїСЂРѕР¶РёРІР°РЅРЅСЏ (${monthNames[now.getMonth()]} ${year})`,
          dueDate: new Date(year, month, 10), // Due 10th of next month
          period,
          isPaid: false,
        }
      });

      generatedCount++;
    }

    return { success: true, generatedCount };
  }
}

