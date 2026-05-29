const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const resident = await prisma.resident.findFirst({
    include: {
      room: {
        include: {
          floor: {
            include: {
              dormitory: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' }
  });

  const userId = resident.userId;

  const charges = await prisma.charge.findMany({
    where: { residentId: resident.id },
  });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, firstName: true }
  });

  if (user) {
    let iban = 'UA883220010000026205327496421'; // default
    let recipientName = 'Іван (Рахунок гуртожитку)'; // default

    const dorm = resident?.room?.floor?.dormitory;
    if (dorm) {
      if (dorm.id === 'dorm-1' || dorm.name.includes('№1')) {
        iban = 'UA113220010000026205327496101';
        recipientName = 'Гуртожиток №1 ЖПУ (Оплата проживання)';
      } else if (dorm.id === 'dorm-2' || dorm.name.includes('№2')) {
        iban = 'UA223220010000026205327496202';
        recipientName = 'Гуртожиток №2 ЖПУ (Оплата проживання)';
      } else if (dorm.id === 'dorm-3' || dorm.name.includes('№3')) {
        iban = 'UA333220010000026205327496303';
        recipientName = 'Гуртожиток №3 ЖПУ (Оплата проживання)';
      }
    }
    user.iban = iban;
    user.recipientName = recipientName;
  }
  
  console.log("User:", user?.firstName);
  console.log("Dormitory:", resident?.room?.floor?.dormitory?.name);
  console.log("Resulting IBAN:", user.iban);
  console.log("Resulting Recipient:", user.recipientName);
}

main().then(() => prisma.$disconnect());
