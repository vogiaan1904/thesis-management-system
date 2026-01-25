import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedTheses() {
  console.log('Creating theses for verified registrations...');

  // NEW SCHEMA: This seed file is not compatible with the new dual-course workflow
  // The new workflow doesn't auto-create theses from registrations
  // Instead, instructors manually create theses for the THESIS course

  console.log('NOTE: This seed file is deprecated for the new dual-course workflow.');
  console.log('Theses are now created manually by instructors via the /thesis/create-manual endpoint.');
  console.log('Skipping thesis auto-creation.');
}

seedTheses()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
