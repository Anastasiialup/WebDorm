import { PrismaClient, Role, RoomStatus, PaymentType, PaymentStatus, MaintenancePriority, MaintenanceStatus } from '@prisma/client';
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

  // ─── Mock Students & Residents for Occupancy ─────────────────
  const room101 = await prisma.room.findFirst({ where: { number: '101' } });
  const room102 = await prisma.room.findFirst({ where: { number: '102' } });
  const room204 = await prisma.room.findFirst({ where: { number: '204' } });

  const studentUser = await prisma.user.findUnique({ where: { email: 'student@ztu.edu.ua' } });
  if (studentUser && room101) {
    await prisma.resident.upsert({
      where: { userId: studentUser.id },
      update: { roomId: room101.id },
      create: {
        userId: studentUser.id,
        roomId: room101.id,
        studentId: 'KB-22101',
        faculty: 'ФКТМ',
        year: 2,
        checkInDate: new Date('2024-09-01'),
        isActive: true,
      },
    });
  }

  // Add more students for occupancy numbers
  const studentNames = [
    { email: 'olga@ztu.edu.ua', first: 'Ольга', last: 'Ковальчук', room: room101 },
    { email: 'petro@ztu.edu.ua', first: 'Петро', last: 'Сидоренко', room: room102 },
    { email: 'maria@ztu.edu.ua', first: 'Марія', last: 'Бойко', room: room204 },
  ];

  for (const s of studentNames) {
    if (s.room) {
      const pHash = await bcrypt.hash('Student123!', 12);
      const u = await prisma.user.upsert({
        where: { email: s.email },
        update: {},
        create: {
          email: s.email,
          firstName: s.first,
          lastName: s.last,
          name: `${s.first} ${s.last}`,
          passwordHash: pHash,
          role: Role.STUDENT,
          emailVerified: new Date(),
        },
      });

      await prisma.resident.upsert({
        where: { userId: u.id },
        update: { roomId: s.room.id },
        create: {
          userId: u.id,
          roomId: s.room.id,
          studentId: `KB-2210${Math.floor(Math.random() * 90) + 10}`,
          faculty: 'ФКТМ',
          year: 2,
          checkInDate: new Date('2024-09-01'),
          isActive: true,
        },
      });

      // Update room statuses to make it realistic
      await prisma.room.update({
        where: { id: s.room.id },
        data: { status: RoomStatus.OCCUPIED },
      });
    }
  }

  // Set one room as under maintenance
  const room103 = await prisma.room.findFirst({ where: { number: '103' } });
  if (room103) {
    await prisma.room.update({
      where: { id: room103.id },
      data: { status: RoomStatus.MAINTENANCE },
    });
  }

  // ─── Mock Payments for Accountant Charts ─────────────────────
  if (studentUser) {
    const paymentRecords = [
      { amount: 1500, type: PaymentType.RENT, status: PaymentStatus.PAID, paidAt: new Date(now.getFullYear(), now.getMonth() - 5, 12) },
      { amount: 1500, type: PaymentType.RENT, status: PaymentStatus.PAID, paidAt: new Date(now.getFullYear(), now.getMonth() - 4, 10) },
      { amount: 1500, type: PaymentType.RENT, status: PaymentStatus.PAID, paidAt: new Date(now.getFullYear(), now.getMonth() - 3, 11) },
      { amount: 1500, type: PaymentType.RENT, status: PaymentStatus.PAID, paidAt: new Date(now.getFullYear(), now.getMonth() - 2, 15) },
      { amount: 1500, type: PaymentType.RENT, status: PaymentStatus.PAID, paidAt: new Date(now.getFullYear(), now.getMonth() - 1, 9) },
      { amount: 1500, type: PaymentType.RENT, status: PaymentStatus.PENDING, paidAt: null },
      { amount: 450, type: PaymentType.UTILITY, status: PaymentStatus.PAID, paidAt: new Date(now.getFullYear(), now.getMonth() - 1, 15) },
      { amount: 450, type: PaymentType.UTILITY, status: PaymentStatus.OVERDUE, paidAt: null },
      { amount: 200, type: PaymentType.FINE, status: PaymentStatus.OVERDUE, paidAt: null },
    ];

    for (let i = 0; i < paymentRecords.length; i++) {
      const p = paymentRecords[i];
      await prisma.payment.upsert({
        where: { id: `payment-mock-${i}` },
        update: {},
        create: {
          id: `payment-mock-${i}`,
          userId: studentUser.id,
          amount: p.amount,
          type: p.type,
          status: p.status,
          paidAt: p.paidAt,
          description: `Оплата за ${p.type === PaymentType.RENT ? 'проживання' : p.type === PaymentType.UTILITY ? 'комунальні послуги' : 'штраф'}`,
        },
      });
    }
  }

  // ─── Mock Maintenance Requests for Master/Admin Charts ───────
  const masterUser = await prisma.user.findUnique({ where: { email: 'master@ztu.edu.ua' } });
  if (studentUser && masterUser) {
    const repairs = [
      { title: 'Ремонт розетки', desc: 'Іскрить розетка біля ліжка', priority: MaintenancePriority.HIGH, status: MaintenanceStatus.OPEN, assigned: false },
      { title: 'Протікає душ', desc: 'Змішувач протікає в душовій кімнаті', priority: MaintenancePriority.URGENT, status: MaintenanceStatus.IN_PROGRESS, assigned: true },
      { title: 'Зламався замок у шафі', desc: 'Не зачиняються дверцята шафи', priority: MaintenancePriority.LOW, status: MaintenanceStatus.RESOLVED, assigned: true },
      { title: 'Не гріє батарея', desc: 'Холодний радіатор опалення', priority: MaintenancePriority.HIGH, status: MaintenanceStatus.RESOLVED, assigned: true },
      { title: 'Світло в коридорі', desc: 'Перегоріла лампа розжарювання', priority: MaintenancePriority.MEDIUM, status: MaintenanceStatus.OPEN, assigned: false },
    ];

    for (let i = 0; i < repairs.length; i++) {
      const r = repairs[i];
      await prisma.maintenanceRequest.upsert({
        where: { id: `repair-mock-${i}` },
        update: {},
        create: {
          id: `repair-mock-${i}`,
          title: r.title,
          description: r.desc,
          priority: r.priority,
          status: r.status,
          requestedById: studentUser.id,
          assignedToId: r.assigned ? masterUser.id : null,
          roomId: room101?.id || null,
        },
      });
    }
  }

  console.log('✅ Seed completed!');
  console.log('\nDemo accounts:');
  console.log('  Admin:      admin@ztu.edu.ua      / Admin123!');
  console.log('  Accountant: accountant@ztu.edu.ua / Account123!');
  console.log('  Master:     master@ztu.edu.ua     / Master123!');
  console.log('  Student:    student@ztu.edu.ua    / Student123!');
}

const now = new Date();

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
