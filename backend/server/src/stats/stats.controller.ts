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
  async getDormitoryStats(@CurrentUser() user: { id: string; role: Role }) {
    return this.statsService.getDormitoryStats(user);
  }

  @Get('finance')
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  async getFinanceStats(@CurrentUser() user: { id: string; role: Role }) {
    return this.statsService.getFinanceStats(user);
  }

  @Get('maintenance')
  @Roles(Role.ADMIN, Role.MASTER)
  async getMaintenanceStats(@CurrentUser() user: { id: string; role: Role }) {
    return this.statsService.getMaintenanceStats(user);
  }
}
