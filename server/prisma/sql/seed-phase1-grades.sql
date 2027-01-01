-- =============================================================================
-- SQL Seed: Phase 1 Grades (Supervisor + Reviewer) for SEM2-2526
--
-- Inserts SUPERVISOR and REVIEWER grades with criteria-based scoring
-- for all PHASE1_GRADING theses in SEM2-2526.
--
-- Each grade has 7 criteria (GradeCriteria) matching the official rubric:
--   #1: max 15  #2: max 10  #3: max 20  #4: max 20
--   #5: max 10  #6: max 10  #7: max 15
-- The ThesisGrade.score = sum of all criteria scores.
--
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
      55 + ((rn * 17) % 41)  -- deterministic spread across 55-95
    ELSE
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
  WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
    AND t.status = 'PHASE1_GRADING'
    AND NOT EXISTS (
      SELECT 1 FROM thesis_grades tg
      WHERE tg."thesisId" = t.id AND tg."gradeType" = 'SUPERVISOR'
    )
) t;

-- STEP 2: Insert SUPERVISOR grade criteria
-- Distributes the total score proportionally across 7 criteria with deterministic variation.
-- Each criterion score = floor(totalScore * maxScore / 100) + small offset, clamped to [0, maxScore].
INSERT INTO grade_criteria (id, "thesisGradeId", "criterionIndex", "maxScore", score)
SELECT
  gen_random_uuid(),
  tg.id,
  c."criterionIndex",
  c."maxScore",
  -- Distribute score proportionally with per-criterion variation, clamp to [0, maxScore]
  LEAST(c."maxScore", GREATEST(0,
    FLOOR(tg.score * c."maxScore" / 100.0)
    + ((hashtext(tg.id || '-' || c."criterionIndex") % 3) - 1)  -- variation of -1, 0, or +1
  ))
FROM thesis_grades tg
CROSS JOIN (
  VALUES (1, 15), (2, 10), (3, 20), (4, 20), (5, 10), (6, 10), (7, 15)
) AS c("criterionIndex", "maxScore")
WHERE tg."gradeType" = 'SUPERVISOR'
  AND tg."thesisId" IN (
    SELECT id FROM theses WHERE "periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
  )
  AND NOT EXISTS (
    SELECT 1 FROM grade_criteria gc
    WHERE gc."thesisGradeId" = tg.id AND gc."criterionIndex" = c."criterionIndex"
  );

-- STEP 2b: Reconcile SUPERVISOR grade totals
-- After distributing with variation, the criteria sum may differ from ThesisGrade.score.
-- Update ThesisGrade.score to match the actual criteria sum for consistency.
UPDATE thesis_grades tg
SET score = criteria_sum.total
FROM (
  SELECT gc."thesisGradeId", SUM(gc.score) AS total
  FROM grade_criteria gc
  JOIN thesis_grades tg2 ON tg2.id = gc."thesisGradeId"
  WHERE tg2."gradeType" = 'SUPERVISOR'
    AND tg2."thesisId" IN (
      SELECT id FROM theses WHERE "periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
    )
  GROUP BY gc."thesisGradeId"
) criteria_sum
WHERE tg.id = criteria_sum."thesisGradeId";

-- STEP 3: Insert REVIEWER grades (graded by assigned reviewer)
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
      55 + ((rn * 23) % 36)  -- deterministic spread across 55-90
    ELSE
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
  WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
    AND t.status = 'PHASE1_GRADING'
    AND NOT EXISTS (
      SELECT 1 FROM thesis_grades tg
      WHERE tg."thesisId" = t.id AND tg."gradeType" = 'REVIEWER'
    )
) t
JOIN thesis_reviewers tr ON tr."thesisId" = t.id;

-- STEP 4: Insert REVIEWER grade criteria
INSERT INTO grade_criteria (id, "thesisGradeId", "criterionIndex", "maxScore", score)
SELECT
  gen_random_uuid(),
  tg.id,
  c."criterionIndex",
  c."maxScore",
  LEAST(c."maxScore", GREATEST(0,
    FLOOR(tg.score * c."maxScore" / 100.0)
    + ((hashtext(tg.id || '-' || c."criterionIndex") % 3) - 1)
  ))
FROM thesis_grades tg
CROSS JOIN (
  VALUES (1, 15), (2, 10), (3, 20), (4, 20), (5, 10), (6, 10), (7, 15)
) AS c("criterionIndex", "maxScore")
WHERE tg."gradeType" = 'REVIEWER'
  AND tg."thesisId" IN (
    SELECT id FROM theses WHERE "periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
  )
  AND NOT EXISTS (
    SELECT 1 FROM grade_criteria gc
    WHERE gc."thesisGradeId" = tg.id AND gc."criterionIndex" = c."criterionIndex"
  );

-- STEP 4b: Reconcile REVIEWER grade totals
UPDATE thesis_grades tg
SET score = criteria_sum.total
FROM (
  SELECT gc."thesisGradeId", SUM(gc.score) AS total
  FROM grade_criteria gc
  JOIN thesis_grades tg2 ON tg2.id = gc."thesisGradeId"
  WHERE tg2."gradeType" = 'REVIEWER'
    AND tg2."thesisId" IN (
      SELECT id FROM theses WHERE "periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
    )
  GROUP BY gc."thesisGradeId"
) criteria_sum
WHERE tg.id = criteria_sum."thesisGradeId";

-- STEP 5: Transition eligible theses to ELIGIBLE_FOR_DEFENSE
-- (phase1 avg >= 50)
UPDATE theses
SET status = 'ELIGIBLE_FOR_DEFENSE', "updatedAt" = NOW()
WHERE "periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
  AND status = 'PHASE1_GRADING'
  AND id IN (
    SELECT s.id FROM (
      SELECT
        t.id,
        (sup.score + rev.score) / 2.0 AS phase1_avg
      FROM theses t
      JOIN thesis_grades sup ON sup."thesisId" = t.id AND sup."gradeType" = 'SUPERVISOR'
      JOIN thesis_grades rev ON rev."thesisId" = t.id AND rev."gradeType" = 'REVIEWER'
      WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
        AND t.status = 'PHASE1_GRADING'
    ) s
    WHERE s.phase1_avg >= 50
  );

-- STEP 6: Transition failing theses to NOT_ELIGIBLE
-- (phase1 avg < 50)
UPDATE theses
SET status = 'NOT_ELIGIBLE', "updatedAt" = NOW()
WHERE "periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
  AND status = 'PHASE1_GRADING'
  AND id IN (
    SELECT s.id FROM (
      SELECT
        t.id,
        (sup.score + rev.score) / 2.0 AS phase1_avg
      FROM theses t
      JOIN thesis_grades sup ON sup."thesisId" = t.id AND sup."gradeType" = 'SUPERVISOR'
      JOIN thesis_grades rev ON rev."thesisId" = t.id AND rev."gradeType" = 'REVIEWER'
      WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
        AND t.status = 'PHASE1_GRADING'
    ) s
    WHERE s.phase1_avg < 50
  );
