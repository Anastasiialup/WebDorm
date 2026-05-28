import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UploadModule } from './upload/upload.module';
import { ApplicationModule } from './application/application.module';
import { AnnouncementModule } from './announcement/announcement.module';
import { AdminUserModule } from './admin-user/admin-user.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { RoomModule } from './room/room.module';
import { CommonRoomModule } from './common-room/common-room.module';
import { BookingModule } from './booking/booking.module';
import { DormitoryModule } from './dormitory/dormitory.module';
import { InventoryModule } from './inventory/inventory.module';
import { NotificationModule } from './notification/notification.module';
import { FinanceModule } from './finance/finance.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    AuthModule,
    UploadModule,
    ApplicationModule,
    AnnouncementModule,
    AdminUserModule,
    MaintenanceModule,
    RoomModule,
    CommonRoomModule,
    BookingModule,
    DormitoryModule,
    InventoryModule,
    NotificationModule,
    FinanceModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
