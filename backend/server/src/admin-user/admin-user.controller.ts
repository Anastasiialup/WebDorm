import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminUserService } from './admin-user.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Admin Users')
@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class AdminUserController {
  constructor(private readonly adminUserService: AdminUserService) {}

  @Get('residents')
  @Roles(Role.ADMIN, Role.WATCHMAN, Role.ACCOUNTANT)
  async getResidents(
    @Query() query: any,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.adminUserService.getResidents(query, user);
  }

  @Get('staff')
  @Roles(Role.ADMIN)
  async getStaff(@Query() query: any) {
    return this.adminUserService.getStaff(query);
  }

  @Get('residents/:id/warnings')
  @Roles(Role.ADMIN, Role.WATCHMAN)
  async getWarnings(@Param('id') id: string) {
    return this.adminUserService.getWarnings(id);
  }

  @Post('residents/:id/warnings')
  @Roles(Role.ADMIN, Role.WATCHMAN)
  async addWarning(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.adminUserService.addWarning(id, reason, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.WATCHMAN)
  async createUser(@Body() data: any) {
    return this.adminUserService.createUser(data);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.WATCHMAN)
  async updateUser(
    @Param('id') id: string,
    @Body() data: any,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.adminUserService.updateUser(id, data, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  async deleteUser(@Param('id') id: string) {
    return this.adminUserService.deleteUser(id);
  }

  @Post(':id/assign-room')
  @Roles(Role.ADMIN, Role.WATCHMAN)
  async assignRoom(
    @Param('id') id: string,
    @Body('roomId') roomId: string | null,
    @Body('checkInDate') checkInDate?: string,
    @Body('checkOutDate') checkOutDate?: string,
    @CurrentUser() actor?: { id: string; role: Role },
  ) {
    return this.adminUserService.assignRoom(
      id,
      roomId,
      actor,
      checkInDate,
      checkOutDate,
    );
  }
}
