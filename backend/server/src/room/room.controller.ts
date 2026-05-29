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
import { RoomService } from './room.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Admin Rooms')
@Controller('admin/rooms')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.WATCHMAN)
@ApiBearerAuth()
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Get('meta/floors')
  async getFloors(@CurrentUser() user: { id: string; role: Role }) {
    return this.roomService.getFloors(user);
  }

  @Get('meta/dormitories')
  async getDormitories(@CurrentUser() user: { id: string; role: Role }) {
    return this.roomService.getDormitories(user);
  }

  @Get()
  async getRooms(
    @Query() query: any,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.roomService.getRooms(query, user);
  }

  @Get(':id')
  async getRoom(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.roomService.getRoomById(id, user);
  }

  @Post()
  async createRoom(
    @Body() data: any,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.roomService.createRoom(data, user);
  }

  @Patch(':id')
  async updateRoom(
    @Param('id') id: string,
    @Body() data: any,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.roomService.updateRoom(id, data, user);
  }

  @Delete(':id')
  async deleteRoom(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.roomService.deleteRoom(id, user);
  }
}
