import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { FinanceService } from './finance.service';

@Injectable()
export class FinanceSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(FinanceSchedulerService.name);

  constructor(private readonly financeService: FinanceService) {}

  onModuleInit() {
    this.logger.log('Finance Scheduler Service initialized.');
    
    // Run after 15 seconds to allow DB and Nest to be ready
    setTimeout(() => this.runScheduledTasks(), 15000);

    // Run every 24 hours
    setInterval(() => this.runScheduledTasks(), 24 * 60 * 60 * 1000);
  }

  private async runScheduledTasks() {
    this.logger.log('Starting scheduled finance check...');
    const now = new Date();
    
    // 1. Generate monthly bills for any residents missing a charge for this month
    // Runs daily (not just on the 1st) to catch residents settled mid-month
    try {
      this.logger.log('Checking for missing monthly bills...');
      const result = await this.financeService.generateMonthlyBills();
      this.logger.log(`Auto-generated ${result.generatedCount} bills.`);
    } catch (err) {
      this.logger.error('Failed to auto-generate monthly bills', err);
    }

    // 2. Check and alert debtors (unpaid >= 2 months), and trigger evictions if overdue
    try {
      this.logger.log('Running daily debtor and eviction check...');
      const summary = await this.financeService.processDebtorsAndEvictions();
      this.logger.log(`Debtor check complete: ${summary.debtorsCount} debtors flagged, ${summary.evictionsCount} evictions executed.`);
    } catch (err) {
      this.logger.error('Failed to run debtor and eviction check', err);
    }
  }
}
