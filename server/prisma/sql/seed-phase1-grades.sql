-- =============================================================================
-- SQL Seed: Phase 1 Grades (Supervisor + Reviewer) for HK22526
--
-- Inserts SUPERVISOR and REVIEWER grades for all PHASE1_GRADING theses in HK22526.
-- After grading, transitions thesis status:
--   - ~85% -> ELIGIBLE_FOR_DEFENSE (phase1 avg >= 50)
--   - ~15% -> NOT_ELIGIBLE (phase1 avg < 50)
--
-- Run in a SQL query editor AFTER seed-reviewers.sql.
--
-- Run order:
--   1. npm run db:reset (Prisma seed)
--   2. seed-students.sql
--   3. seed-reviewers.sql
--   4. seed-phase1-grades.sql (this file)
--
-- Idempotent: skips theses that already have Phase 1 grades.
-- =============================================================================

-- STEP 1: Insert SUPERVISOR grades (graded by thesis instructor)
-- Uses a deterministic scoring pattern based on row number:
--   - First ~85% of theses: scores between 55-95
--   - Last ~15% of theses: scores between 20-45
INSERT INTO thesis_grades (id, "thesisId", "graderId", "gradeType", score, comment, "gradedAt", "updatedAt")
SELECT
  gen_random_uuid(),
  t.id,
  t."instructorId",
  'SUPERVISOR',
  CASE
    WHEN rn <= passing_count THEN
      -- Passing range: scores from 55 to 95, varying by position
      55 + ((rn * 17) % 41)  -- deterministic spread across 55-95
    ELSE
      -- Failing range: scores from 20 to 45
      20 + ((rn * 13) % 26)  -- deterministic spread across 20-45
  END,
  CASE
    WHEN rn <= passing_count THEN 'Good progress on research objectives.'
    ELSE 'Insufficient progress. Major revisions needed.'
  END,
  NOW(),
  NOW()
FROM (
  SELECT
    t.id,
    t."instructorId",
    ROW_NUMBER() OVER (ORDER BY t."createdAt", t.id) AS rn,
    CEIL(COUNT(*) OVER () * 0.85) AS passing_count
  FROM theses t
  WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'HK22526')
    AND t.status = 'PHASE1_GRADING'
    AND NOT EXISTS (
      SELECT 1 FROM thesis_grades tg
      WHERE tg."thesisId" = t.id AND tg."gradeType" = 'SUPERVISOR'
    )
) t;

-- STEP 2: Insert REVIEWER grades (graded by assigned reviewer)
-- Uses complementary scoring to produce desired phase1 averages:
--   - Passing theses: reviewer scores 55-90
--   - Failing theses: reviewer scores 15-40
INSERT INTO thesis_grades (id, "thesisId", "graderId", "gradeType", score, comment, "gradedAt", "updatedAt")
SELECT
  gen_random_uuid(),
  t.id,
  tr."reviewerId",
  'REVIEWER',
  CASE
    WHEN rn <= passing_count THEN
      -- Passing range: scores from 55 to 90, different spread than supervisor
      55 + ((rn * 23) % 36)  -- deterministic spread across 55-90
    ELSE
      -- Failing range: scores from 15 to 40
      15 + ((rn * 11) % 26)  -- deterministic spread across 15-40
  END,
  CASE
    WHEN rn <= passing_count THEN 'Meets the expected standard for thesis defense.'
    ELSE 'Does not meet minimum quality standards for defense.'
  END,
  NOW(),
  NOW()
FROM (
  SELECT
    t.id,
    ROW_NUMBER() OVER (ORDER BY t."createdAt", t.id) AS rn,
    CEIL(COUNT(*) OVER () * 0.85) AS passing_count
  FROM theses t
  WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'HK22526')
    AND t.status = 'PHASE1_GRADING'
    AND NOT EXISTS (
      SELECT 1 FROM thesis_grades tg
      WHERE tg."thesisId" = t.id AND tg."gradeType" = 'REVIEWER'
    )
) t
JOIN thesis_reviewers tr ON tr."thesisId" = t.id;

-- STEP 3: Transition eligible theses to ELIGIBLE_FOR_DEFENSE
-- (phase1 avg >= 50)
UPDATE theses
SET status = 'ELIGIBLE_FOR_DEFENSE', "updatedAt" = NOW()
WHERE "periodId" = (SELECT id FROM periods WHERE code = 'HK22526')
  AND status = 'PHASE1_GRADING'
  AND id IN (
    SELECT s.id FROM (
      SELECT
        t.id,
        (sup.score + rev.score) / 2.0 AS phase1_avg
      FROM theses t
      JOIN thesis_grades sup ON sup."thesisId" = t.id AND sup."gradeType" = 'SUPERVISOR'
      JOIN thesis_grades rev ON rev."thesisId" = t.id AND rev."gradeType" = 'REVIEWER'
      WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'HK22526')
        AND t.status = 'PHASE1_GRADING'
    ) s
    WHERE s.phase1_avg >= 50
  );

-- STEP 4: Transition failing theses to NOT_ELIGIBLE
-- (phase1 avg < 50)
UPDATE theses
SET status = 'NOT_ELIGIBLE', "updatedAt" = NOW()
WHERE "periodId" = (SELECT id FROM periods WHERE code = 'HK22526')
  AND status = 'PHASE1_GRADING'
  AND id IN (
    SELECT s.id FROM (
      SELECT
        t.id,
        (sup.score + rev.score) / 2.0 AS phase1_avg
      FROM theses t
      JOIN thesis_grades sup ON sup."thesisId" = t.id AND sup."gradeType" = 'SUPERVISOR'
      JOIN thesis_grades rev ON rev."thesisId" = t.id AND rev."gradeType" = 'REVIEWER'
      WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'HK22526')
        AND t.status = 'PHASE1_GRADING'
    ) s
    WHERE s.phase1_avg < 50
  );
