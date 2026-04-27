import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 12);

  const staffUsers = [
    {
      email: 'admin@webdorm.com',
      firstName: 'System',
      lastName: 'Admin',
      role: Role.ADMIN,
    },
    {
      email: 'master@webdorm.com',
      firstName: 'Dorm',
      lastName: 'Master',
      role: Role.MASTER,
    },
    {
      email: 'accountant@webdorm.com',
      firstName: 'Finance',
      lastName: 'Accountant',
      role: Role.ACCOUNTANT,
    },
  ];

  console.log('Seeding staff accounts...');

  for (const user of staffUsers) {
    const existing = await prisma.user.findUnique({ where: { email: user.email } });
    if (!existing) {
      await prisma.user.create({
        data: {
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          name: `${user.firstName} ${user.lastName}`,
          role: user.role,
          passwordHash,
        },
      });
      console.log(`Created ${user.role} account: ${user.email} / password123`);
    } else {
      console.log(`Account ${user.email} already exists. Skipping.`);
    }
  }

  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
