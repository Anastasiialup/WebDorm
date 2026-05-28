import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Query } from '@nestjs/common';
import { BookingService } from './booking.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, BookingStatus } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  @Get()
  findAll(@CurrentUser() user: any) {
    if (user.role === Role.ADMIN) {
      return this.bookingService.findAll();
    }
    return this.bookingService.findAll(user.id);
  }

  @Get('room/:id')
  async getRoomBookings(@Param('id') commonRoomId: string) {
    // Admin or student can see existing bookings to know what's taken
    const bookings = await this.bookingService.findAll();
    return bookings.filter(b => b.commonRoomId === commonRoomId && (b.status === 'APPROVED' || b.status === 'PENDING'));
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() data: any) {
    return this.bookingService.create(userId, data);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  updateStatus(@Param('id') id: string, @Body('status') status: BookingStatus) {
    return this.bookingService.updateStatus(id, status);
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    if (user.role !== Role.ADMIN) {
      // Find the booking and check ownership
      const bookings = await this.bookingService.findAll(user.id);
      const isOwner = bookings.some(b => b.id === id);
      if (!isOwner) {
        throw new Error('You do not have permission to delete this booking.');
      }
    }
    return this.bookingService.delete(id);
  }
}
