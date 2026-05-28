import { Controller, Get, UseGuards } from '@nestjs/common';
import { StatsService } from './stats.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Statistics')
@Controller('admin/stats')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('dormitory')
  @Roles(Role.ADMIN, Role.WATCHMAN)
  async getDormitoryStats() {
    return this.statsService.getDormitoryStats();
  }

  @Get('finance')
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async getFinanceStats() {
    return this.statsService.getFinanceStats();
  }

  @Get('maintenance')
  @Roles(Role.ADMIN, Role.MASTER)
  async getMaintenanceStats(@CurrentUser() user: { id: string; role: Role }) {
    // If it's a master, only show their assigned requests. Admin sees all.
    const masterId = user.role === Role.MASTER ? user.id : undefined;
    return this.statsService.getMaintenanceStats(masterId);
  }
}
