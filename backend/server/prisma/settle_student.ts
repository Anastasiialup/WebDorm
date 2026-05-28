import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Settling demo student in Dormitory #1...');

  const student = await prisma.user.findUnique({
    where: { email: 'student@ztu.edu.ua' }
  });

  if (!student) {
    console.log('❌ Demo student student@ztu.edu.ua not found!');
    return;
  }

  // Find room 101 on floor 1 of dorm-1
  const room = await prisma.room.findFirst({
    where: { 
      floor: { 
        dormitoryId: 'dorm-1',
        number: 1
      },
      number: '101'
    }
  });

  if (!room) {
    console.log('❌ Room 101 in dorm-1 not found! Checking any room in dorm-1...');
    const anyRoom = await prisma.room.findFirst({
      where: { floor: { dormitoryId: 'dorm-1' } }
    });

    if (!anyRoom) {
      console.log('❌ No rooms found in dorm-1!');
      return;
    }

    const resident = await prisma.resident.upsert({
      where: { userId: student.id },
      update: { roomId: anyRoom.id },
      create: {
        userId: student.id,
        roomId: anyRoom.id,
        studentId: 'STUD123456',
        faculty: 'ФІТ',
        year: 2,
        isActive: true,
      }
    });
    console.log(`✅ Settled student in room ${anyRoom.number} of dorm-1!`);
    return;
  }

  const resident = await prisma.resident.upsert({
    where: { userId: student.id },
    update: { roomId: room.id },
    create: {
      userId: student.id,
      roomId: room.id,
      studentId: 'STUD123456',
      faculty: 'ФІТ',
      year: 2,
      isActive: true,
    }
  });

  console.log(`✅ Settled student in room ${room.number} of dorm-1 successfully!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
