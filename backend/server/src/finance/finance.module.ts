import { Module } from '@nestjs/common';
import { FinanceService } from './finance.service';
import { FinanceController } from './finance.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notification/notification.module';
import { FinanceSchedulerService } from './finance-scheduler.service';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [FinanceController],
  providers: [FinanceService, FinanceSchedulerService],
  exports: [FinanceService],
})
export class FinanceModule {}
