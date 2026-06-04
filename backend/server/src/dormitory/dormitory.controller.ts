import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { DormitoryService } from './dormitory.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('dormitories')
@UseGuards(JwtAuthGuard)
export class DormitoryController {
  constructor(private readonly dormitoryService: DormitoryService) {}

  @Get()
  findAll(@CurrentUser() user: { id: string; role: Role }) {
    return this.dormitoryService.findAll(user);
  }

  @Get('plans')
  getPlans(@CurrentUser() user: { id: string; role: Role }) {
    return this.dormitoryService.getPlans(user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: { id: string; role: Role }) {
    return this.dormitoryService.findOne(id, user);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  create(@Body() data: any) {
    return this.dormitoryService.create(data);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  update(@Param('id') id: string, @Body() data: any) {
    return this.dormitoryService.update(id, data);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  remove(@Param('id') id: string) {
    return this.dormitoryService.remove(id);
  }

  @Patch('floors/:floorId')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.WATCHMAN)
  updateFloor(
    @Param('floorId') floorId: string,
    @Body() data: any,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.dormitoryService.updateFloor(floorId, data, user);
  }

  @Patch('floors/:floorId/sync-blocks')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.WATCHMAN)
  async syncBlocks(
    @Param('floorId') floorId: string,
    @Body() body: { blocksCount: number; roomsPerBlock: number },
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.dormitoryService.syncBlocksForFloor(floorId, body.blocksCount, body.roomsPerBlock);
  }
}
