import { PrismaClient } from '@prisma/client';

const LOCAL_URL = 'postgresql://webdorm:webdorm_secret@localhost:5432/webdorm_db?schema=public';
const NEON_URL = 'postgresql://neondb_owner:npg_qO8Nd5iufLeT@ep-twilight-mud-alkpfn1s-pooler.c-3.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

const localPrisma = new PrismaClient({
  datasources: { db: { url: LOCAL_URL } },
});

const neonPrisma = new PrismaClient({
  datasources: { db: { url: NEON_URL } },
});

async function main() {
  console.log('🧹 Clearing Neon database to prevent key violations...');
  await neonPrisma.inventory.deleteMany();
  await neonPrisma.pollVote.deleteMany();
  await neonPrisma.announcement.deleteMany();
  await neonPrisma.booking.deleteMany();
  await neonPrisma.maintenanceRequest.deleteMany();
  await neonPrisma.payment.deleteMany();
  await neonPrisma.charge.deleteMany();
  await neonPrisma.application.deleteMany();
  await neonPrisma.resident.deleteMany();
  await neonPrisma.commonRoom.deleteMany();
  await neonPrisma.room.deleteMany();
  await neonPrisma.floor.deleteMany();
  await neonPrisma.dormitory.deleteMany();
  await neonPrisma.session.deleteMany();
  await neonPrisma.account.deleteMany();
  await neonPrisma.user.deleteMany();
  console.log('🧹 Target database cleared.');

  console.log('🔄 Starting database sync from Local Docker to Neon Cloud...');

  // 1. Users
  console.log('👥 Syncing Users...');
  const users = await localPrisma.user.findMany();
  for (const u of users) {
    await neonPrisma.user.upsert({
      where: { id: u.id },
      update: u as any,
      create: u as any,
    });
  }

  // 2. Accounts & Sessions (NextAuth)
  console.log('🔑 Syncing NextAuth Accounts...');
  const accounts = await localPrisma.account.findMany();
  for (const acc of accounts) {
    await neonPrisma.account.upsert({
      where: { id: acc.id },
      update: acc as any,
      create: acc as any,
    });
  }

  console.log('⏳ Syncing NextAuth Sessions...');
  const sessions = await localPrisma.session.findMany();
  for (const s of sessions) {
    await neonPrisma.session.upsert({
      where: { id: s.id },
      update: s as any,
      create: s as any,
    });
  }

  // 3. Dormitories
  console.log('🏢 Syncing Dormitories...');
  const dorms = await localPrisma.dormitory.findMany();
  for (const d of dorms) {
    await neonPrisma.dormitory.upsert({
      where: { id: d.id },
      update: d as any,
      create: d as any,
    });
  }

  // 4. Floors
  console.log('🧱 Syncing Floors...');
  const floors = await localPrisma.floor.findMany();
  for (const f of floors) {
    await neonPrisma.floor.upsert({
      where: { id: f.id },
      update: f as any,
      create: f as any,
    });
  }

  // 5. Rooms
  console.log('🚪 Syncing Rooms...');
  const rooms = await localPrisma.room.findMany();
  for (const r of rooms) {
    await neonPrisma.room.upsert({
      where: { id: r.id },
      update: r as any,
      create: r as any,
    });
  }

  // 6. Common Rooms
  console.log('🛋️ Syncing Common Rooms...');
  const commonRooms = await localPrisma.commonRoom.findMany();
  for (const cr of commonRooms) {
    await neonPrisma.commonRoom.upsert({
      where: { id: cr.id },
      update: cr as any,
      create: cr as any,
    });
  }

  // 7. Residents
  console.log('👤 Syncing Residents...');
  const residents = await localPrisma.resident.findMany();
  for (const res of residents) {
    await neonPrisma.resident.upsert({
      where: { id: res.id },
      update: res as any,
      create: res as any,
    });
  }

  // 8. Applications
  console.log('📋 Syncing Applications...');
  const apps = await localPrisma.application.findMany();
  for (const a of apps) {
    await neonPrisma.application.upsert({
      where: { id: a.id },
      update: a as any,
      create: a as any,
    });
  }

  // 9. Charges
  console.log('💸 Syncing Charges...');
  const charges = await localPrisma.charge.findMany();
  for (const c of charges) {
    await neonPrisma.charge.upsert({
      where: { id: c.id },
      update: c as any,
      create: c as any,
    });
  }

  // 10. Payments
  console.log('💳 Syncing Payments...');
  const payments = await localPrisma.payment.findMany();
  for (const p of payments) {
    await neonPrisma.payment.upsert({
      where: { id: p.id },
      update: p as any,
      create: p as any,
    });
  }

  // 11. Maintenance Requests
  console.log('🔧 Syncing Maintenance Requests...');
  const requests = await localPrisma.maintenanceRequest.findMany();
  for (const req of requests) {
    await neonPrisma.maintenanceRequest.upsert({
      where: { id: req.id },
      update: req as any,
      create: req as any,
    });
  }

  // 12. Bookings
  console.log('📅 Syncing Bookings...');
  const bookings = await localPrisma.booking.findMany();
  for (const b of bookings) {
    await neonPrisma.booking.upsert({
      where: { id: b.id },
      update: b as any,
      create: b as any,
    });
  }

  // 13. Announcements
  console.log('📢 Syncing Announcements...');
  const announcements = await localPrisma.announcement.findMany();
  for (const ann of announcements) {
    await neonPrisma.announcement.upsert({
      where: { id: ann.id },
      update: ann as any,
      create: ann as any,
    });
  }

  // 14. Poll Votes
  console.log('🗳️ Syncing Poll Votes...');
  const votes = await localPrisma.pollVote.findMany();
  for (const v of votes) {
    await neonPrisma.pollVote.upsert({
      where: { id: v.id },
      update: v as any,
      create: v as any,
    });
  }

  // 15. Inventory
  console.log('📦 Syncing Inventory...');
  const inventory = await localPrisma.inventory.findMany();
  for (const inv of inventory) {
    await neonPrisma.inventory.upsert({
      where: { id: inv.id },
      update: inv as any,
      create: inv as any,
    });
  }

  console.log('🎉 Database sync completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during database sync:', e);
    process.exit(1);
  })
  .finally(async () => {
    await localPrisma.$disconnect();
    await neonPrisma.$disconnect();
  });
