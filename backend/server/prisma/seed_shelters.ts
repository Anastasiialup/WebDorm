import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding dormitory shelters and first aid points...');

  const updates = [
    {
      id: 'dorm-1',
      type: 'коридорний',
      hasShelter: true,
      shelterLocation: 'вул. Чуднівська, 103 (Підвальне укриття корпусу №1)',
      shelterMapUrl: 'https://maps.google.com/?q=50.2460,28.6256', // Coordinates for Zhytomyr Polytechnic
      hasFirstAidStation: true,
      firstAidStationLocation: 'Кабінет медсестри №101 (1 поверх)',
    },
    {
      id: 'dorm-2',
      type: 'блочний',
      hasShelter: true,
      shelterLocation: 'вул. Чуднівська, 104 (Спеціалізоване сховище ліцею)',
      shelterMapUrl: 'https://maps.google.com/?q=50.2465,28.6291',
      hasFirstAidStation: true,
      firstAidStationLocation: 'Медпункт №102 (1 поверх)',
    },
    {
      id: 'dorm-3',
      type: 'коридорний',
      hasShelter: true,
      shelterLocation: 'вул. Чуднівська, 107 (Укриття підвального типу №3)',
      shelterMapUrl: 'https://maps.google.com/?q=50.2452,28.6212',
      hasFirstAidStation: true,
      firstAidStationLocation: 'Кабінет першої допомоги №103 (1 поверх)',
    },
  ];

  for (const item of updates) {
    const exists = await prisma.dormitory.findUnique({
      where: { id: item.id }
    });

    if (exists) {
      await prisma.dormitory.update({
        where: { id: item.id },
        data: {
          type: item.type,
          hasShelter: item.hasShelter,
          shelterLocation: item.shelterLocation,
          shelterMapUrl: item.shelterMapUrl,
          hasFirstAidStation: item.hasFirstAidStation,
          firstAidStationLocation: item.firstAidStationLocation,
        }
      });
      console.log(`✅ Updated ${item.id} with shelter & medical data`);
    } else {
      console.log(`⚠️ Dormitory ${item.id} not found, skipping`);
    }
  }

  console.log('🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
