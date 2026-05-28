import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ─── Dormitories ───────────────────────────────────────────
  const dorms = [
    { id: 'dorm-1', name: 'Гуртожиток №1', address: 'вул. Чуднівська, 103', floors: 5 },
    { id: 'dorm-2', name: 'Гуртожиток №2', address: 'вул. Чуднівська, 105', floors: 9 },
    { id: 'dorm-3', name: 'Гуртожиток №3', address: 'вул. Чуднівська, 107', floors: 4 },
  ];

  for (const d of dorms) {
    const dorm = await prisma.dormitory.upsert({
      where: { id: d.id },
      update: {},
      create: {
        id: d.id,
        name: d.name,
        address: d.address,
        totalFloors: d.floors,
      },
    });

    for (let n = 1; n <= d.floors; n++) {
      await prisma.floor.upsert({
        where: { dormitoryId_number: { dormitoryId: dorm.id, number: n } },
        update: {},
        create: { dormitoryId: dorm.id, number: n },
      });
    }
  }

  // ─── Rooms (Demo for Dorm #1) ──────────────────────────────
  const firstDormFloors = await prisma.floor.findMany({ where: { dormitoryId: 'dorm-1' } });
  for (const floor of firstDormFloors) {
    for (let r = 1; r <= 5; r++) {
      const roomNumber = `${floor.number}${String(r).padStart(2, '0')}`;
      await prisma.room.upsert({
        where: { floorId_number: { floorId: floor.id, number: roomNumber } },
        update: {},
        create: {
          floorId: floor.id,
          number: roomNumber,
          capacity: r % 2 === 0 ? 3 : 2,
          monthlyRate: r % 2 === 0 ? 1500 : 1200,
        },
      });
    }
  }

  // ─── Common Rooms ──────────────────────────────────────────
  const commonRooms = [
    { name: 'Спортзал', capacity: 20, openTime: '07:00', closeTime: '22:00' },
    { name: 'Пральня', capacity: 10, openTime: '08:00', closeTime: '21:00' },
    { name: 'Кімната відпочинку', capacity: 15, openTime: '09:00', closeTime: '23:00' },
    { name: 'Кімната для навчання', capacity: 25, openTime: '06:00', closeTime: '00:00' },
  ];

  for (const cr of commonRooms) {
    await prisma.commonRoom.upsert({
      where: { id: `cr-${cr.name}` },
      update: {},
      create: { id: `cr-${cr.name}`, ...cr },
    });
  }

  // ─── Admin user ────────────────────────────────────────────
  const adminPassword = await bcrypt.hash('Admin123!', 12);
  await prisma.user.upsert({
    where: { email: 'admin@ztu.edu.ua' },
    update: {},
    create: {
      email: 'admin@ztu.edu.ua',
      firstName: 'Адміністратор',
      lastName: 'Системи',
      name: 'Адміністратор Системи',
      passwordHash: adminPassword,
      role: Role.ADMIN,
      emailVerified: new Date(),
    },
  });

  // ─── Accountant user ───────────────────────────────────────
  const accountPassword = await bcrypt.hash('Account123!', 12);
  await prisma.user.upsert({
    where: { email: 'accountant@ztu.edu.ua' },
    update: {},
    create: {
      email: 'accountant@ztu.edu.ua',
      firstName: 'Бухгалтер',
      lastName: 'Гуртожитку',
      name: 'Бухгалтер Гуртожитку',
      passwordHash: accountPassword,
      role: Role.ACCOUNTANT,
      emailVerified: new Date(),
    },
  });

  // ─── Master user ───────────────────────────────────────────
  const masterPassword = await bcrypt.hash('Master123!', 12);
  await prisma.user.upsert({
    where: { email: 'master@ztu.edu.ua' },
    update: {},
    create: {
      email: 'master@ztu.edu.ua',
      firstName: 'Майстер',
      lastName: 'Гуртожитку',
      name: 'Майстер Гуртожитку',
      passwordHash: masterPassword,
      role: Role.MASTER,
      emailVerified: new Date(),
    },
  });

  // ─── Demo student ─────────────────────────────────────────
  const studentPassword = await bcrypt.hash('Student123!', 12);
  await prisma.user.upsert({
    where: { email: 'student@ztu.edu.ua' },
    update: {},
    create: {
      email: 'student@ztu.edu.ua',
      firstName: 'Іван',
      lastName: 'Студентів',
      name: 'Іван Студентів',
      passwordHash: studentPassword,
      role: Role.STUDENT,
      emailVerified: new Date(),
    },
  });

  // ─── Welcome announcement ─────────────────────────────────
  const admin = await prisma.user.findUnique({ where: { email: 'admin@ztu.edu.ua' } });
  if (admin) {
    await prisma.announcement.upsert({
      where: { id: 'announce-welcome' },
      update: {},
      create: {
        id: 'announce-welcome',
        title: 'Ласкаво просимо до WebDorm!',
        content:
          'Система управління гуртожитком ЖПУ успішно запущена. Тут ви знайдете всі оголошення, інформацію про кімнати та послуги гуртожитку.',
        category: 'GENERAL',
        authorId: admin.id,
        isPublished: true,
        publishedAt: new Date(),
        isPinned: true,
      },
    });
  }

  console.log('✅ Seed completed!');
  console.log('\nDemo accounts:');
  console.log('  Admin:      admin@ztu.edu.ua      / Admin123!');
  console.log('  Accountant: accountant@ztu.edu.ua / Account123!');
  console.log('  Master:     master@ztu.edu.ua     / Master123!');
  console.log('  Student:    student@ztu.edu.ua    / Student123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
