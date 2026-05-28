import { Module } from '@nestjs/common';
import { CommonRoomController } from './common-room.controller';
import { CommonRoomService } from './common-room.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [CommonRoomController],
  providers: [CommonRoomService],
})
export class CommonRoomModule {}
