import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedTheses() {
  console.log('Creating theses for verified registrations...');

  // Find all VERIFIED registrations that don't have a thesis yet
  const verifiedWithoutThesis = await prisma.registration.findMany({
    where: {
      status: 'VERIFIED',
      thesis: null,
    },
    select: { id: true, verifiedAt: true },
  });

  console.log(
    `Found ${verifiedWithoutThesis.length} registrations without thesis`,
  );

  let created = 0;
  for (const reg of verifiedWithoutThesis) {
    try {
      await prisma.thesis.create({
        data: {
          registrationId: reg.id,
          status: 'IN_PROGRESS',
          createdAt: reg.verifiedAt || new Date(),
        },
      });
      created++;
    } catch (error) {
      console.error(`Failed to create thesis for registration ${reg.id}:`, error);
    }
  }

  console.log(`Created ${created} thesis records`);
}

seedTheses()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
