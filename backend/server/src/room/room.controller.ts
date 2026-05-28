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
import { Role } from '@prisma/client';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Admin Rooms')
@Controller('admin/rooms')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Get()
  async getRooms(@Query() query: any) {
    return this.roomService.getRooms(query);
  }

  @Get(':id')
  async getRoom(@Param('id') id: string) {
    return this.roomService.getRoomById(id);
  }

  @Post()
  async createRoom(@Body() data: any) {
    return this.roomService.createRoom(data);
  }

  @Patch(':id')
  async updateRoom(@Param('id') id: string, @Body() data: any) {
    return this.roomService.updateRoom(id, data);
  }

  @Delete(':id')
  async deleteRoom(@Param('id') id: string) {
    return this.roomService.deleteRoom(id);
  }

  @Get('meta/floors')
  async getFloors() {
    return this.roomService.getFloors();
  }

  @Get('meta/dormitories')
  async getDormitories() {
    return this.roomService.getDormitories();
  }
}
