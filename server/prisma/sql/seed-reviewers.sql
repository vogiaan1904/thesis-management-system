-- =============================================================================
-- SQL Seed: Thesis Reviewer Assignments for SEM2-2526
--
-- Assigns reviewers to all SUBMITTED theses in the current period (SEM2-2526).
-- Run in a SQL query editor (pgAdmin, DBeaver, etc.) AFTER seed-students.sql.
--
-- Business rules:
--   - Reviewer != Supervisor (each thesis gets the "next" instructor)
--   - Only SUBMITTED theses get a reviewer
--   - Thesis status transitions to PHASE1_GRADING after assignment
--   - ADMIN001 is recorded as the assigner
--
-- Reviewer rotation:
--   each of the 23 instructors is reviewed by the next one (INST023 wraps to INST001)
--
-- Idempotent: skips theses that already have a reviewer.
-- =============================================================================

-- STEP 1: Insert reviewer assignments for all SUBMITTED theses in SEM2-2526
INSERT INTO thesis_reviewers (id, "thesisId", "reviewerId", "assignedBy", "assignedAt")
SELECT
  gen_random_uuid(),
  t.id,
  (SELECT reviewer.id
   FROM users supervisor
   JOIN users reviewer
     ON reviewer."userId" = 'INST' || lpad((substr(supervisor."userId", 5)::int % 23 + 1)::text, 3, '0')
   WHERE supervisor.id = t."instructorId"),
  (SELECT id FROM users WHERE "userId" = 'ADMIN001'),
  NOW()
FROM theses t
WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
  AND t.status = 'SUBMITTED'
  AND NOT EXISTS (
    SELECT 1 FROM thesis_reviewers tr WHERE tr."thesisId" = t.id
  );

-- STEP 2: Transition those theses from SUBMITTED to PHASE1_GRADING
UPDATE theses
SET status = 'PHASE1_GRADING', "updatedAt" = NOW()
WHERE "periodId" = (SELECT id FROM periods WHERE code = 'SEM2-2526')
  AND status = 'SUBMITTED'
  AND EXISTS (
    SELECT 1 FROM thesis_reviewers tr WHERE tr."thesisId" = theses.id
  );
