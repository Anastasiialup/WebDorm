import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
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
import { StatsModule } from './stats/stats.module';
import { ImageKitInterceptor } from './upload/imagekit.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),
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
    StatsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ImageKitInterceptor,
    },
  ],
})
export class AppModule {}
