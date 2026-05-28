import { Module } from '@nestjs/common';
import { DormitoryController } from './dormitory.controller';
import { DormitoryService } from './dormitory.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [DormitoryController],
  providers: [DormitoryService],
})
export class DormitoryModule {}
