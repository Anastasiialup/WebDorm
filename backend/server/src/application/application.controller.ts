import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  Query,
} from '@nestjs/common';
import { ApplicationService } from './application.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ApplicationStatus, Role } from '@prisma/client';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ImageKitInterceptor } from '../upload/imagekit.interceptor';

@ApiTags('Applications')
@Controller('applications')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(ImageKitInterceptor)
@ApiBearerAuth()
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Get('my')
  async getMy(
    @CurrentUser('id') userId: string,
    @Query('type') type?: string,
  ) {
    return this.applicationService.getMyApplication(userId, type);
  }

  @Post('submit')
  async submit(
    @CurrentUser('id') userId: string,
    @Body() data: any,
  ) {
    return this.applicationService.submitApplication(userId, data);
  }

  @Get()
  @Roles(Role.ADMIN)
  async findAll() {
    return this.applicationService.findAll();
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  async updateStatus(
    @Param('id') id: string,
    @Body() body: { status: ApplicationStatus; adminNote?: string },
  ) {
    return this.applicationService.updateStatus(id, body.status, body.adminNote);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  async delete(@Param('id') id: string) {
    return this.applicationService.delete(id);
  }
}
