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
import { Role } from '@prisma/client';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Admin Users')
@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.WATCHMAN)
@ApiBearerAuth()
export class AdminUserController {
  constructor(private readonly adminUserService: AdminUserService) {}

  @Get('residents')
  async getResidents(@Query() query: any) {
    return this.adminUserService.getResidents(query);
  }

  @Get('staff')
  async getStaff(@Query() query: any) {
    return this.adminUserService.getStaff(query);
  }

  @Post()
  @Roles(Role.ADMIN) // Only ADMIN can create users
  async createUser(@Body() data: any) {
    return this.adminUserService.createUser(data);
  }

  @Patch(':id')
  async updateUser(@Param('id') id: string, @Body() data: any) {
    return this.adminUserService.updateUser(id, data);
  }

  @Delete(':id')
  @Roles(Role.ADMIN) // Only ADMIN can delete users
  async deleteUser(@Param('id') id: string) {
    return this.adminUserService.deleteUser(id);
  }

  @Post(':id/assign-room')
  async assignRoom(
    @Param('id') id: string,
    @Body() body: { roomId: string | null },
  ) {
    return this.adminUserService.assignRoom(id, body.roomId);
  }
}
