import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  Res,
  Delete,
} from '@nestjs/common';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('finance')
@UseGuards(JwtAuthGuard)
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async getPayments(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('dormitoryId') dormitoryId?: string,
  ) {
    return this.financeService.getPayments(skip, take, search, status, type, dormitoryId);
  }

  @Get('student')
  async getStudentPayments(@Request() req: any) {
    return this.financeService.getStudentPayments(req.user.id);
  }

  @Get('student/:userId')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT, Role.WATCHMAN)
  async getAnyStudentPayments(@Param('userId') userId: string) {
    return this.financeService.getStudentPayments(userId);
  }

  @Get('summary')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async getFinanceSummary() {
    return this.financeService.getFinanceSummary();
  }

  @Get('debtors')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async getDebtors() {
    return this.financeService.getDebtors();
  }

  @Get('tuition-debtors')
  @UseGuards(RolesGuard)
  @Roles(Role.ACCOUNTANT, Role.ADMIN)
  async getTuitionDebtors() {
    return this.financeService.getTuitionDebtors();
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async createCharge(
    @Body()
    body: {
      residentId: string;
      type: string;
      amount: number;
      description: string;
      dueDate: string;
      period?: string;
    },
  ) {
    return this.financeService.createCharge(body);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async updatePaymentStatus(
    @Param('id') id: string,
    @Body('isPaid') isPaid: boolean,
  ) {
    return this.financeService.updatePaymentStatus(id, isPaid);
  }

  @Post('import')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async importUniversityDebts(@Body('emails') emails: string[]) {
    return this.financeService.importUniversityDebts(emails);
  }

  @Patch('notification/preferences')
  async updateNotificationPreferences(
    @Request() req: any,
    @Body() prefs: { notifyViaTelegram: boolean; notifyViaEmail: boolean },
  ) {
    return this.financeService.updateNotificationPreferences(req.user.id, prefs);
  }

  @Post('clear-debt/:userId')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async clearTuitionDebt(@Param('userId') userId: string) {
    return this.financeService.clearTuitionDebt(userId);
  }

  @Post('checkout/:chargeId')
  async createCheckoutSession(
    @Param('chargeId') chargeId: string,
    @Body('successUrl') successUrl: string,
    @Body('cancelUrl') cancelUrl: string,
  ) {
    return this.financeService.createCheckoutSession(chargeId, successUrl, cancelUrl);
  }

  @Post('checkout-advance')
  async createAdvanceCheckoutSession(
    @Request() req: any,
    @Body('months') months: number,
    @Body('successUrl') successUrl: string,
    @Body('cancelUrl') cancelUrl: string,
  ) {
    return this.financeService.createAdvanceCheckoutSession(req.user.id, Number(months), successUrl, cancelUrl);
  }

  @Get('trigger-bills')
  async triggerMonthlyBillsVercelCron(@Request() req: any) {
    // Vercel send the CRON_SECRET as a header or query parameter. We should verify it.
    const authHeader = req.headers['authorization'];
    if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return { status: 'Unauthorized' };
    }
    return this.financeService.generateMonthlyBills();
  }

  @Post('generate-monthly')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async generateMonthlyBills() {
    return this.financeService.generateMonthlyBills();
  }

  @Get('checkout/success')
  async verifyCheckoutSession(
    @Query('session_id') sessionId: string,
    @Query('charge_id') chargeId: string,
    @Res() res: any,
  ) {
    await this.financeService.verifyCheckoutSession(sessionId, chargeId);
    return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3001'}/dashboard/payments?success=true`);
  }

  @Delete('charges/:id')
  @Roles(Role.ACCOUNTANT, Role.ADMIN)
  async deleteCharge(@Param('id') chargeId: string) {
    return this.financeService.deleteCharge(chargeId);
  }
}
