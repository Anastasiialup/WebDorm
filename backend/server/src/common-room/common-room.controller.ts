import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { CommonRoomService } from './common-room.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('common-rooms')
@UseGuards(JwtAuthGuard)
export class CommonRoomController {
  constructor(private readonly commonRoomService: CommonRoomService) {}

  @Get()
  findAll(@CurrentUser() user: { id: string; role: Role }) {
    return this.commonRoomService.findAll(user);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.WATCHMAN)
  create(
    @Body() data: any,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.commonRoomService.create(data, user);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.WATCHMAN)
  update(
    @Param('id') id: string,
    @Body() data: any,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.commonRoomService.update(id, data, user);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.WATCHMAN)
  delete(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.commonRoomService.delete(id, user);
  }
}
