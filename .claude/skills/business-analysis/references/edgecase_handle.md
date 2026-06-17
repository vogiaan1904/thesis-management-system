Edge Case Analysis — Thesis Management System

  1. Defense Council — Member Unavailability

  Edge Case: A council member can no longer attend the defense

  System behavior: NOT HANDLED. There is no API to replace, remove, or swap individual council members. The only option is to DELETE
   the entire council (which fails if any grades have been submitted), then recreate it with the new composition and reassign all
  theses.

  Consequence: If even one UV grade has been submitted before the member becomes unavailable, the council is locked — it cannot be
  deleted, and the missing member cannot be replaced. The system is stuck.

  Edge Case: A council member is assigned to overlapping defense sessions

  System behavior: NOT HANDLED. A lecturer can sit on multiple councils, but there's no schedule/time-slot concept. Nothing prevents
   assigning the same person to two councils that defend on the same day/time.

  ---
  2. Grading Edge Cases

  Edge Case: A grader submits an incorrect grade, and the auto-calculation has already triggered

  System behavior: PARTIALLY HANDLED. Grades use an upsert pattern — a grader can resubmit to update their score. However, if ALL
  council grades were already submitted, the thesis auto-transitions to COMPLETED or FAILED. There is no way to revert this terminal
   status, even if a grade was wrong. The upsert updates the grade record, but the thesis status stays terminal.

  Edge Case: Reviewer submits a grade, then needs to be replaced

  System behavior: NOT HANDLED. DELETE /thesis-reviewers/:thesisId throws BadRequestException if a reviewer grade exists. The
  reviewer cannot be removed or replaced once they've graded, even if the grade was erroneous or the reviewer is disqualified.

  Edge Case: Phase 1 average is exactly 50.0

  System behavior: HANDLED. The condition is < 50 for NOT_ELIGIBLE, so exactly 50.0 results in ELIGIBLE_FOR_DEFENSE. This is correct
   but worth noting — a thesis with 50.0 proceeds to defense.

  Edge Case: Council has 3 members but system expects UV4

  System behavior: HANDLED. Final grade calculation counts actual submitted grades. A 3-member council produces 5 columns (HD + PB +
   UV1 + UV2 + UV3), and the average divides by 5, not 6.

  Edge Case: No grades can be deleted via API

  System behavior: There is no DELETE endpoint for grades. If a grade was submitted by mistake (e.g., wrong thesis, typo), the only
  recourse is to re-submit via upsert to overwrite the score. But you cannot remove a grade to un-trigger an auto-calculation.

  ---
  3. Thesis Status Transition Edge Cases

  Edge Case: Supervisor marks thesis DROPPED after reviewer has been assigned

  System behavior: NOT HANDLED for all states. The drop operation only works when thesis status is IN_PROGRESS. Once a reviewer is
  assigned (status becomes PHASE1_GRADING), the supervisor can no longer drop the thesis. There's no withdrawal mechanism after
  grading begins.

  Edge Case: A thesis reaches NOT_ELIGIBLE — can it get a second chance?

  System behavior: NOT HANDLED. NOT_ELIGIBLE is terminal. The spec explicitly notes this as an open question ("Can NOT_ELIGIBLE be
  re-evaluated? No for v1"). A student who fails Phase 1 has no recourse within the same period.

  Edge Case: All theses in a period are FAILED/DROPPED/NOT_ELIGIBLE (none COMPLETED)

  System behavior: BUG. The archive logic checks status: { not: 'COMPLETED' }, meaning it requires every thesis to be COMPLETED. A
  period where all theses failed/dropped can never be archived. The spec says archive should allow COMPLETED | FAILED | DROPPED |
  NOT_ELIGIBLE as terminal states.

  Edge Case: A thesis is DEFENSE_SCHEDULED but the council is deleted

  System behavior: HANDLED. Deleting a council reverts all assigned theses to ELIGIBLE_FOR_DEFENSE. But this only works if no
  council grades exist.

  ---
  4. Enrollment & Assignment Edge Cases

  Edge Case: Instructor creates thesis for a student who is already in another thesis for the same period

  System behavior: Depends on whether there's a unique constraint on (periodId, studentId) in the Thesis model. If yes, the DB
  rejects it. If no, a student could end up with two theses — worth verifying.

  Edge Case: EDUSoft file is uploaded twice with conflicting data

  System behavior: HANDLED. Smart upsert preserves manually-set credits and only overwrites with non-null values. Existing records
  are never deleted. However, if the second file has a different credit value than an admin's manual override, the file's value wins
   — the manual override is lost.

  Edge Case: Admin revokes enrollment after thesis is already in grading

  System behavior: The revoke endpoint checks period is not ARCHIVED, but there's no guard against revoking a thesis that's already
  PHASE1_GRADING or DEFENSE_SCHEDULED. Revoking enrollment on a thesis mid-grading could leave grades orphaned.

  Edge Case: Student applies to a pre-thesis topic at the exact moment it becomes FULL

  System behavior: HANDLED. The accept transaction runs inside prisma.$transaction, which ensures atomic slot checking. However, the
   application step only checks status !== FULL — two students could apply simultaneously to a topic with 1 slot remaining, but only
   one will be accepted.

  ---
  5. Period Lifecycle Edge Cases

  Edge Case: Auto-transition triggers but prerequisites aren't met

  System behavior: HANDLED. The cron job calls PeriodsService.transition(), which validates prerequisites. On failure, it emits
  AUTO_TRANSITION_BLOCKED with HIGH priority, notifying all admins. The period stays in its current status.

  Edge Case: Admin needs to revert a period to an earlier phase

  System behavior: NOT HANDLED. Period transitions are strictly one-way. If the admin accidentally transitions from REVIEW to
  VERIFICATION too early, there is no rollback. They must work within the current phase.

  Edge Case: Period has no theses when transitioning to EXECUTION

  System behavior: Depends on transition validation. The VERIFICATION → EXECUTION check requires "verified theses exist," but if all
   theses were revoked after passing that check, the period could be in EXECUTION with zero active theses.

  Edge Case: autoTransition is true but admin wants to hold a phase longer

  System behavior: PARTIALLY HANDLED. autoTransition can be toggled via PATCH /periods/:id, but only if the period is not in
  EXECUTION or ARCHIVED. If the admin forgets to turn it off before the trigger date, the transition happens automatically at 00:05
  AM.

  ---
  6. Permission & Access Edge Cases

  Edge Case: An instructor who is both supervisor AND council member for the same thesis

  System behavior: ALLOWED by spec. The grading-defense spec explicitly states "Supervisor/Reviewer CAN sit on the council
  evaluating their own theses." The same person grades HD (as supervisor) and one UV column (as council member). This is by design,
  matching real department practice.

  Edge Case: An instructor account is deactivated mid-semester while they have active theses/reviews

  System behavior: NOT HANDLED. There's no concept of deactivating an instructor account. If a lecturer leaves the department
  mid-semester, their theses, reviewer assignments, and council memberships remain in place with no mechanism to reassign them.

  Edge Case: Admin tries to assign a reviewer who has no domains set

  System behavior: HANDLED (soft constraint). Domain matching is a suggestion only — the admin can assign any instructor as reviewer
   regardless of domain overlap. The system just won't rank them highly in suggestions.

  ---
  7. Data Integrity Edge Cases

  Edge Case: Batch requirements change after students are already verified

  System behavior: NOT HANDLED. If an admin updates minimumPercentage or totalRequiredCredits in batch requirements after EDUSoft
  verification ran, previously-verified students are NOT re-evaluated. Their VERIFIED status remains even if they no longer meet the
   new threshold.

  Edge Case: Two admins performing conflicting operations simultaneously

  System behavior: PARTIALLY HANDLED. Critical operations like application acceptance use prisma.$transaction(). But many admin
  operations (enrollment verification, grade viewing, period transitions) don't have explicit optimistic locking. Two admins could
  make conflicting decisions in sequence.

  ---
  Summary Table

  ┌─────┬─────────────────────────────────────────────┬────────────────────────────────────────────┬──────────┐
  │  #  │                  Edge Case                  │                  Handled?                  │  Impact  │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 1   │ Council member replacement (no grades yet)  │ Workaround (delete & recreate council)     │ Medium   │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 2   │ Council member replacement (grades exist)   │ NOT HANDLED — system stuck                 │ Critical │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 3   │ Incorrect grade after auto-transition       │ NOT HANDLED — terminal status irreversible │ Critical │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 4   │ Reviewer replacement after grading          │ NOT HANDLED                                │ High     │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 5   │ DROPPED after grading begins                │ NOT HANDLED                                │ Medium   │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 6   │ NOT_ELIGIBLE re-evaluation                  │ NOT HANDLED (deferred to v2)               │ Medium   │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 7   │ Archive with FAILED/DROPPED theses          │ BUG — blocks archive forever               │ Critical │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 8   │ Instructor deactivated mid-semester         │ NOT HANDLED                                │ High     │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 9   │ Period status rollback                      │ NOT HANDLED                                │ Medium   │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 10  │ Batch requirement change after verification │ NOT HANDLED                                │ Medium   │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 11  │ Enrollment revoke during active grading     │ NOT HANDLED — no guard                     │ High     │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 12  │ Overlapping council schedules               │ NOT HANDLED (no time concept)              │ Low      │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 13  │ EDUSoft overwriting manual credits          │ By design (file wins)                      │ Low      │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 14  │ Phase 1 exactly 50.0                        │ HANDLED (passes)                           │ Info     │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 15  │ Auto-transition blocked                     │ HANDLED (notifies admins)                  │ Info     │
  ├─────┼─────────────────────────────────────────────┼────────────────────────────────────────────┼──────────┤
  │ 16  │ Concurrent topic slot race                  │ HANDLED (transaction on accept)            │ Info     │
  └─────┴─────────────────────────────────────────────┴────────────────────────────────────────────┴──────────┘