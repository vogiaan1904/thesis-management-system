# Database Management Guide

This guide covers best practices for managing your database, especially for demo and testing purposes.

---

## Quick Reset Commands

### Full Database Reset (Recommended for Demos)

```bash
# Navigate to server directory
cd server

# Reset database (drops, recreates, migrates, and seeds)
npm run db:reset
```

This single command will:
1. Drop the entire database
2. Recreate it from scratch
3. Run all migrations
4. Execute the seed script with fresh demo data

**Use this before every demo session to ensure consistent state.**

---

## Available Database Commands

### Reset Commands

```bash
# Full reset (drop, migrate, seed)
npm run db:reset

# Alternative using Prisma directly
npm run prisma:reset
npx prisma migrate reset --force

# Reset and immediately start the server
npm run db:fresh
```

### Seed Commands

```bash
# Run seed only (without reset)
npm run prisma:seed

# Or using Prisma directly
npx prisma db seed
```

**Note:** Running seed without reset may cause duplicate key errors if data already exists.

### Migration Commands

```bash
# Create and apply new migration
npm run prisma:migrate

# Apply existing migrations only
npx prisma migrate deploy

# View migration status
npx prisma migrate status
```

### Database Tools

```bash
# Open Prisma Studio (GUI database browser)
npm run prisma:studio

# Generate Prisma Client (after schema changes)
npm run prisma:generate
```

---

## Best Practices for Demo Sessions

### Before Each Demo

1. **Reset the database to clean state:**
   ```bash
   npm run db:reset
   ```

2. **Verify the seed data:**
   - Open Prisma Studio: `npm run prisma:studio`
   - Check that all demo accounts exist
   - Verify semester HK252 is active

3. **Start the application:**
   ```bash
   npm run start:dev
   ```

### During Development

**When making schema changes:**

```bash
# 1. Update prisma/schema.prisma
# 2. Create migration
npx prisma migrate dev --name describe_your_change

# 3. Prisma Client is auto-generated
# 4. Update seed.ts if needed
# 5. Test with fresh data
npm run db:reset
```

**When testing features:**

```bash
# Reset between test runs
npm run db:reset

# Or just reseed if schema hasn't changed
npm run prisma:seed
```

---

## Database Reset Strategies

### Strategy 1: Full Reset (Recommended)

**When to use:**
- Before demos
- After breaking changes
- When database is in unknown state
- Daily development start

**Command:**
```bash
npm run db:reset
```

**Pros:**
- Guaranteed clean state
- Catches migration issues
- Fast (usually 5-10 seconds)

**Cons:**
- Loses all existing data

---

### Strategy 2: Seed Only

**When to use:**
- Empty database
- Quick data refresh
- Schema hasn't changed

**Command:**
```bash
npm run prisma:seed
```

**Pros:**
- Faster than full reset
- Preserves database structure

**Cons:**
- May fail if data exists (duplicate keys)
- Doesn't fix schema drift

---

### Strategy 3: Manual Data Cleanup

**When to use:**
- Want to keep some data
- Testing specific scenarios
- Debugging

**Commands:**
```bash
# Open Prisma Studio
npm run prisma:studio

# Manually delete records
# Then run seed
npm run prisma:seed
```

**Pros:**
- Fine-grained control
- Can preserve specific records

**Cons:**
- Time-consuming
- Risk of foreign key violations
- Not reproducible

---

## Common Scenarios

### Scenario: Multiple Demos in One Day

```bash
# Before each demo session
npm run db:reset

# Takes ~10 seconds, ensures consistency
```

### Scenario: Testing Registration Flow

```bash
# 1. Start with fresh data
npm run db:reset

# 2. Run your tests
# Use Student 3 or Student 4 (available for new registrations)

# 3. Reset for next test
npm run db:reset
```

### Scenario: Database Schema Changed

```bash
# 1. Update prisma/schema.prisma
# 2. Create migration
npx prisma migrate dev --name your_change_name

# 3. Update seed.ts to match new schema
# 4. Test full reset
npm run db:reset
```

### Scenario: Seed Script Has Bugs

```bash
# 1. Fix prisma/seed.ts
# 2. Test the fix
npm run db:reset

# If it fails, check:
# - Database connection
# - Schema matches seed expectations
# - No typos in enum values
# - Foreign key references are correct
```

---

## Seed Data Design Principles

Your current seed (`prisma/seed.ts`) follows these best practices:

### 1. Idempotent Operations

```typescript
// Uses upsert instead of create
const admin = await prisma.user.upsert({
  where: { email: 'admin@university.edu.vn' },
  update: {}, // Don't update if exists
  create: { /* ... */ }
});
```

**Benefit:** Can run seed multiple times without errors (though full reset is still recommended).

### 2. Realistic Demo Data

- Real Vietnamese names
- Proper academic structure
- Various workflow states (pending, approved, denied, completed)
- Historical data (previous semester)

**Benefit:** Demos feel authentic and cover edge cases.

### 3. Test All User Roles

- Admin
- Department Officer  
- Multiple Instructors
- Multiple Students (each with different states)

**Benefit:** Can demo any workflow without switching environments.

### 4. Time-Relative Data

```typescript
const now = new Date();
const registrationStart = new Date(now);
registrationStart.setDate(now.getDate() - 7);
```

**Benefit:** Active semester is always "current" regardless of when seed runs.

### 5. Linked Data

- Topics linked to templates
- Registrations linked to students and topics
- Theses linked to registrations
- Submissions linked to theses

**Benefit:** Demonstrates real relationships and workflows.

---

## Troubleshooting

### Error: "Unique constraint failed"

**Cause:** Trying to seed data that already exists.

**Solution:**
```bash
npm run db:reset
```

### Error: "Foreign key constraint failed"

**Cause:** Seed script trying to create relationships in wrong order.

**Solution:**
- Check seed.ts order (users → semesters → templates → topics → registrations → theses)
- Ensure parent records are created first

### Error: "Database connection failed"

**Cause:** PostgreSQL not running or wrong credentials.

**Solution:**
```bash
# Check PostgreSQL is running
# macOS (if using Homebrew):
brew services list

# Start if needed:
brew services start postgresql

# Verify .env file has correct DATABASE_URL
```

### Seed is Slow (>30 seconds)

**Cause:** bcrypt salt rounds too high.

**Solution:**
```bash
# In .env file, set:
BCRYPT_SALT_ROUNDS=10

# Default is 10, acceptable range is 8-12
# Lower = faster (but less secure)
# For dev/demo, 10 is fine
```

### Want to Add More Demo Data

**Steps:**
1. Edit `prisma/seed.ts`
2. Add new records (follow existing patterns)
3. Test: `npm run db:reset`
4. Document in `DEMO_DATA.md`

---

## Production Considerations

**WARNING:** Never run `npm run db:reset` in production!

For production:

```bash
# Only run migrations
npx prisma migrate deploy

# Never run seed in production
# (or create separate prod-safe seed with minimal data)
```

Consider:
- Separate seed files: `seed.ts` (dev/demo) vs `seed.prod.ts` (minimal)
- Environment checks in seed script
- Database backups before migrations

---

## Quick Reference

| Task | Command | Time | Data Loss |
|------|---------|------|-----------|
| Full reset (demo prep) | `npm run db:reset` | ~10s | Yes (all) |
| Seed only | `npm run prisma:seed` | ~5s | No |
| View data | `npm run prisma:studio` | N/A | No |
| Create migration | `npx prisma migrate dev` | ~5s | No |
| Check status | `npx prisma migrate status` | <1s | No |

---

## Daily Workflow Example

### Morning (Start of work day)

```bash
cd server
npm run db:reset
npm run start:dev
```

### During Development

```bash
# Make changes to code/schema
# Test features

# If database gets messy:
npm run db:reset

# Continue development
```

### Before Demo/Meeting

```bash
# 5 minutes before:
npm run db:reset

# Verify in Prisma Studio:
npm run prisma:studio

# Start server:
npm run start:dev

# Ready to demo!
```

### End of Day

```bash
# Optional: reset for clean start tomorrow
npm run db:reset

# Or leave as-is and reset tomorrow morning
```

---

## Advanced: Custom Reset Scripts

If you need more control, create custom scripts:

### Example: Reset with Custom Options

Create `prisma/reset-custom.ts`:

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function resetCustom() {
  console.log('Deleting all data...');
  
  // Delete in order (respecting foreign keys)
  await prisma.thesisSubmission.deleteMany();
  await prisma.thesis.deleteMany();
  await prisma.registration.deleteMany();
  await prisma.topic.deleteMany();
  await prisma.topicTemplate.deleteMany();
  await prisma.semester.deleteMany();
  await prisma.user.deleteMany();
  
  console.log('Data deleted, running seed...');
  
  // Run seed
  // (you could import and call seed logic here)
}

resetCustom()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

Add to package.json:

```json
"db:reset-custom": "ts-node prisma/reset-custom.ts && npm run prisma:seed"
```

---

## Summary

**For demos and testing: Always use `npm run db:reset`**

This ensures:
- Clean, consistent state
- No leftover test data
- All demo accounts available
- Active semester is current
- Fast and reliable

**Time investment:** 10 seconds per reset
**Benefit:** Reproducible demos every time

