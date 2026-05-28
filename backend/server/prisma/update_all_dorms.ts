import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Updating all existing dormitories in the database with shelter/medical details...');

  const dormitories = await prisma.dormitory.findMany();

  if (dormitories.length === 0) {
    console.log('⚠️ No dormitories found in the database!');
    return;
  }

  for (const dorm of dormitories) {
    console.log(`Updating "${dorm.name}" (ID: ${dorm.id})...`);
    
    // Set default shelter location and coordinate map URLs if they are blank
    await prisma.dormitory.update({
      where: { id: dorm.id },
      data: {
        hasShelter: true,
        shelterLocation: dorm.shelterLocation || `вул. Чуднівська, 103 (Укриття підвального типу корпусу №1)`,
        shelterMapUrl: dorm.shelterMapUrl || 'https://maps.google.com/?q=50.2460,28.6256', // Coordinates for Zhytomyr Polytechnic
        hasFirstAidStation: true,
        firstAidStationLocation: dorm.firstAidStationLocation || 'Кабінет медисестри №101 (1 поверх)',
        type: dorm.type || 'коридорний',
      }
    });
  }

  console.log('🎉 Successfully updated all dormitories with safety & medical details!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
