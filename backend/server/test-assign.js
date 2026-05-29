const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('./src/app.module');
const { AdminUserService } = require('./src/admin-user/admin-user.service');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const adminUserService = app.get(AdminUserService);

  const resident = await prisma.resident.findFirst({
    where: { user: { firstName: 'Анастасія' } },
    include: { user: true, room: true },
  });

  if (!resident) {
    console.log('User not found');
    return;
  }

  // Create a test room with 1 UAH
  const testRoom = await prisma.room.upsert({
    where: { id: 'test-room-1' },
    update: { monthlyRate: 1 },
    create: {
      id: 'test-room-1',
      number: '999',
      capacity: 1,
      monthlyRate: 1,
      floor: { connect: { id: resident.room.floorId } }
    }
  });

  console.log(`Assigning ${resident.user.firstName} to room ${testRoom.number} (Rate: ${testRoom.monthlyRate})`);

  await adminUserService.assignRoom(resident.userId, testRoom.id, { id: 'admin', role: 'ADMIN' }, new Date().toISOString());

  const charges = await prisma.charge.findMany({
    where: { residentId: resident.id, type: 'RENT' },
  });

  console.log('Charges after assignRoom:');
  console.log(charges.map(c => ({ period: c.period, amount: c.amount, description: c.description })));

  await app.close();
  await prisma.$disconnect();
}

bootstrap();
