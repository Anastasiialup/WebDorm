const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const resident = await prisma.resident.findFirst({
    where: { user: { firstName: 'Анастасія' } },
    include: { room: true },
  });

  const charges = await prisma.charge.findMany({
    where: { residentId: resident.id },
  });

  console.log("Room ID:", resident.roomId);
  console.log("Room monthlyRate:", resident.room.monthlyRate);
  console.log("Charges:", charges.map(c => ({
    id: c.id, period: c.period, amount: c.amount, type: c.type, isPaid: c.isPaid
  })));

  const updated = await prisma.charge.updateMany({
    where: {
      residentId: resident.id,
      period: '05.2026',
      isPaid: false,
      type: 'RENT',
    },
    data: {
      amount: resident.room.monthlyRate,
    }
  });

  console.log("Manual update count:", updated.count);
}

main().then(() => prisma.$disconnect());
