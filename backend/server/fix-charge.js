const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const resident = await prisma.resident.findFirst({
    where: { user: { firstName: 'Анастасія' } },
    include: { user: true, room: { include: { floor: { include: { dormitory: true } } } } },
  });

  if (!resident) {
    console.log('User not found');
    return;
  }

  const existingCharge = await prisma.charge.findFirst({
    where: { residentId: resident.id, period: '05.2026' },
  });

  if (existingCharge && !existingCharge.isPaid) {
    await prisma.charge.update({
      where: { id: existingCharge.id },
      data: { amount: resident.room.monthlyRate }
    });
    console.log(`Updated charge to ${resident.room.monthlyRate}`);
  }
}

main().then(() => prisma.$disconnect());
