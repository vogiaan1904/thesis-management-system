-- =============================================================================
-- SQL Seed: Thesis Reviewer Assignments for HK22526
--
-- Assigns reviewers to all SUBMITTED theses in the current period (HK22526).
-- Run in a SQL query editor (pgAdmin, DBeaver, etc.) AFTER seed-students.sql.
--
-- Business rules:
--   - Reviewer != Supervisor (each thesis gets the "next" instructor)
--   - Only SUBMITTED theses get a reviewer
--   - Thesis status transitions to PHASE1_GRADING after assignment
--   - ADMIN001 is recorded as the assigner
--
-- Reviewer rotation:
--   INST001 supervises -> INST002 reviews
--   INST002 supervises -> INST003 reviews
--   INST003 supervises -> INST004 reviews
--   INST004 supervises -> INST005 reviews
--   INST005 supervises -> INST006 reviews
--   INST006 supervises -> INST001 reviews
--
-- Idempotent: skips theses that already have a reviewer.
-- =============================================================================

-- STEP 1: Insert reviewer assignments for all SUBMITTED theses in HK22526
INSERT INTO thesis_reviewers (id, "thesisId", "reviewerId", "assignedBy", "assignedAt")
SELECT
  gen_random_uuid(),
  t.id,
  CASE
    WHEN t."instructorId" = (SELECT id FROM users WHERE "userId" = 'INST001')
      THEN (SELECT id FROM users WHERE "userId" = 'INST002')
    WHEN t."instructorId" = (SELECT id FROM users WHERE "userId" = 'INST002')
      THEN (SELECT id FROM users WHERE "userId" = 'INST003')
    WHEN t."instructorId" = (SELECT id FROM users WHERE "userId" = 'INST003')
      THEN (SELECT id FROM users WHERE "userId" = 'INST004')
    WHEN t."instructorId" = (SELECT id FROM users WHERE "userId" = 'INST004')
      THEN (SELECT id FROM users WHERE "userId" = 'INST005')
    WHEN t."instructorId" = (SELECT id FROM users WHERE "userId" = 'INST005')
      THEN (SELECT id FROM users WHERE "userId" = 'INST006')
    WHEN t."instructorId" = (SELECT id FROM users WHERE "userId" = 'INST006')
      THEN (SELECT id FROM users WHERE "userId" = 'INST001')
  END,
  (SELECT id FROM users WHERE "userId" = 'ADMIN001'),
  NOW()
FROM theses t
WHERE t."periodId" = (SELECT id FROM periods WHERE code = 'HK22526')
  AND t.status = 'SUBMITTED'
  AND NOT EXISTS (
    SELECT 1 FROM thesis_reviewers tr WHERE tr."thesisId" = t.id
  );

-- STEP 2: Transition those theses from SUBMITTED to PHASE1_GRADING
UPDATE theses
SET status = 'PHASE1_GRADING', "updatedAt" = NOW()
WHERE "periodId" = (SELECT id FROM periods WHERE code = 'HK22526')
  AND status = 'SUBMITTED'
  AND EXISTS (
    SELECT 1 FROM thesis_reviewers tr WHERE tr."thesisId" = theses.id
  );
