/**
 * Data Migration Script: Migrate existing semesters to Semester table
 * 
 * This script:
 * 1. Extracts unique semester codes from existing topics
 * 2. Creates Semester records for each unique code
 * 3. Links existing topics to their semester records
 * 4. Links existing verification batches to semesters
 * 
 * Run with: npx ts-node prisma/migrations/data/migrate_semesters.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface SemesterInfo {
  code: string;
  name: string;
  academicYear: string;
}

function parseSemesterCode(code: string): SemesterInfo {
  // Parse semester code (e.g., "HK251" -> year 2025, semester 1)
  // Format: HKxyy where x = semester (1, 2, 3), yy = year
  const yearPart = code.substring(2, 4);
  const semPart = code.substring(4, 5);
  
  const year = parseInt(`20${yearPart}`);
  const semNumber = parseInt(semPart);
  
  // Academic year calculation
  // HK1 (Fall) -> current year - next year (e.g., 2024-2025)
  // HK2 (Spring) -> previous year - current year (e.g., 2024-2025)
  // HK3 (Summer) -> same as spring
  let academicYear: string;
  if (semNumber === 1) {
    academicYear = `${year}-${year + 1}`;
  } else {
    academicYear = `${year - 1}-${year}`;
  }
  
  const semNames: Record<number, string> = {
    1: 'Học kỳ 1',
    2: 'Học kỳ 2',
    3: 'Học kỳ hè',
  };
  
  return {
    code,
    name: `${semNames[semNumber] || `Học kỳ ${semNumber}`} năm ${year}`,
    academicYear,
  };
}

async function migrateData() {
  console.log('🚀 Starting semester data migration...\n');
  
  try {
    // Step 1: Get all unique semester codes from topics
    console.log('📊 Step 1: Finding unique semesters from topics...');
    const uniqueSemesters = await prisma.topic.findMany({
      select: { semester: true },
      distinct: ['semester'],
    });
    
    console.log(`   Found ${uniqueSemesters.length} unique semester(s)\n`);
    
    // Step 2: Create semester records
    console.log('📝 Step 2: Creating semester records...');
    const createdSemesters: Record<string, string> = {}; // code -> id
    
    for (const { semester: code } of uniqueSemesters) {
      if (!code) continue;
      
      // Check if already exists
      const existing = await prisma.semester.findUnique({
        where: { code },
      });
      
      if (existing) {
        console.log(`   ⏭️  Semester ${code} already exists`);
        createdSemesters[code] = existing.id;
        continue;
      }
      
      // Parse and create
      const semesterInfo = parseSemesterCode(code);
      
      const created = await prisma.semester.create({
        data: {
          code: semesterInfo.code,
          name: semesterInfo.name,
          academicYear: semesterInfo.academicYear,
          status: 'EXECUTION', // Mark existing data as in execution phase
          isActive: false,
        },
      });
      
      createdSemesters[code] = created.id;
      console.log(`   ✅ Created semester: ${code} (${semesterInfo.name})`);
    }
    
    console.log('');
    
    // Step 3: Link topics to semesters
    console.log('🔗 Step 3: Linking topics to semesters...');
    const topics = await prisma.topic.findMany({
      select: { id: true, semester: true, semesterId: true },
    });
    
    let linkedTopics = 0;
    let skippedTopics = 0;
    
    for (const topic of topics) {
      // Skip if already linked
      if (topic.semesterId) {
        skippedTopics++;
        continue;
      }
      
      if (!topic.semester) {
        console.log(`   ⚠️  Topic ${topic.id} has no semester string`);
        continue;
      }
      
      const semesterId = createdSemesters[topic.semester];
      if (!semesterId) {
        console.log(`   ⚠️  No semester record found for ${topic.semester}`);
        continue;
      }
      
      await prisma.topic.update({
        where: { id: topic.id },
        data: { semesterId },
      });
      
      linkedTopics++;
    }
    
    console.log(`   ✅ Linked ${linkedTopics} topic(s)`);
    if (skippedTopics > 0) {
      console.log(`   ⏭️  Skipped ${skippedTopics} already-linked topic(s)`);
    }
    console.log('');
    
    // Step 4: Link verification batches to semesters
    console.log('🔗 Step 4: Linking verification batches to semesters...');
    const batches = await prisma.verificationBatch.findMany({
      select: { id: true, semester: true, semesterId: true },
    });
    
    let linkedBatches = 0;
    let skippedBatches = 0;
    
    for (const batch of batches) {
      // Skip if already linked
      if (batch.semesterId) {
        skippedBatches++;
        continue;
      }
      
      if (!batch.semester) {
        console.log(`   ⚠️  Batch ${batch.id} has no semester string`);
        continue;
      }
      
      const semesterId = createdSemesters[batch.semester];
      if (!semesterId) {
        // Create semester if it doesn't exist
        const semesterInfo = parseSemesterCode(batch.semester);
        const created = await prisma.semester.create({
          data: {
            code: semesterInfo.code,
            name: semesterInfo.name,
            academicYear: semesterInfo.academicYear,
            status: 'EXECUTION',
            isActive: false,
          },
        });
        createdSemesters[batch.semester] = created.id;
        console.log(`   ✅ Created missing semester: ${batch.semester}`);
      }
      
      await prisma.verificationBatch.update({
        where: { id: batch.id },
        data: { semesterId: createdSemesters[batch.semester] },
      });
      
      linkedBatches++;
    }
    
    console.log(`   ✅ Linked ${linkedBatches} verification batch(es)`);
    if (skippedBatches > 0) {
      console.log(`   ⏭️  Skipped ${skippedBatches} already-linked batch(es)`);
    }
    console.log('');
    
    // Summary
    console.log('═══════════════════════════════════════════════════');
    console.log('📋 MIGRATION SUMMARY');
    console.log('═══════════════════════════════════════════════════');
    console.log(`   Semesters created: ${Object.keys(createdSemesters).length}`);
    console.log(`   Topics linked: ${linkedTopics}`);
    console.log(`   Verification batches linked: ${linkedBatches}`);
    console.log('═══════════════════════════════════════════════════');
    console.log('\n✅ Migration completed successfully!\n');
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run migration
migrateData()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

