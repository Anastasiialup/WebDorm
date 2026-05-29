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

  const charges = await prisma.charge.findMany({
    where: { residentId: resident.id, type: 'RENT' },
  });

  console.log('Current room rate:', resident.room.monthlyRate);
  console.log('Charges:');
  console.log(charges.map(c => ({ id: c.id, period: c.period, amount: c.amount, description: c.description })));

}

main().then(() => prisma.$disconnect());
