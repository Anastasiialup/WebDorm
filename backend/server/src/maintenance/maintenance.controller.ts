import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Query,
  Delete,
} from '@nestjs/common';
import { MaintenanceService } from './maintenance.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, MaintenanceStatus, MaintenancePriority } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Maintenance')
@Controller('maintenance')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class MaintenanceController {
  constructor(private readonly maintenanceService: MaintenanceService) {}

  // --- Student Routes ---

  @Post()
  async createRequest(
    @CurrentUser('id') userId: string,
    @Body() data: { title: string; description: string; priority: MaintenancePriority }
  ) {
    return this.maintenanceService.createRequest(userId, data);
  }

  @Get('my')
  async getMyRequests(@CurrentUser('id') userId: string) {
    return this.maintenanceService.getMyRequests(userId);
  }

  @Get('masters')
  async getMasters() {
    return this.maintenanceService.getMasters();
  }

  // --- Master/Admin Routes ---

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  async getAllRequests(
    @CurrentUser() user: { id: string; role: Role },
    @Query('status') status?: MaintenanceStatus,
    @Query('dormitoryId') dormitoryId?: string,
    @Query('skip') skip = '0',
    @Query('take') take = '10'
  ) {
    return this.maintenanceService.getAllRequests(status, dormitoryId, Number(skip), Number(take), user);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  async updateRequest(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() data: { status?: MaintenanceStatus; adminNote?: string; assignToMe?: boolean }
  ) {
    return this.maintenanceService.updateRequest(id, userId, data);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  async deleteRequest(@Param('id') id: string) {
    return this.maintenanceService.deleteRequest(id);
  }
}
