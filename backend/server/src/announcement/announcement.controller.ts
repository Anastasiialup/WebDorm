import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Query,
} from '@nestjs/common';
import { AnnouncementService } from './announcement.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Announcements')
@Controller('announcements')
export class AnnouncementController {
  constructor(private readonly announcementService: AnnouncementService) {}

  @Get()
  @UseGuards(JwtAuthGuard) // We can make this optional, but for now let's use it to track votes for logged users
  async findAll(
    @Query('all') all?: string, 
    @CurrentUser() user?: any
  ) {
    return this.announcementService.findAll(all !== 'true', user?.id, user?.role);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  @ApiBearerAuth()
  async create(@CurrentUser('id') userId: string, @Body() data: any) {
    return this.announcementService.create(userId, data);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  @ApiBearerAuth()
  async update(@Param('id') id: string, @Body() data: any) {
    return this.announcementService.update(id, data);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  @ApiBearerAuth()
  async delete(@Param('id') id: string) {
    return this.announcementService.delete(id);
  }

  @Post(':id/vote')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async vote(
    @Param('id') id: string, 
    @CurrentUser('id') userId: string,
    @Body('optionIndex') optionIndex: number
  ) {
    return this.announcementService.vote(id, userId, optionIndex);
  }
}
