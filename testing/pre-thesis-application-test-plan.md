# Test plan: pre-thesis application

Semester 3 (SEM3-2526), open for registration. Each row is covered by the test with the
same ID in `client/e2e/pre-thesis-application.spec.ts`.

| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| FT-PTA-001 | Happy Path | A student applies to a topic and sees it as pending | Student signed in; no application to S32526T001 | Apply from Pre-Thesis Topics; open Pre-Thesis Applications | Success message; the application is listed as "Pending Review" | HIGH |
| FT-PTA-002 | Invalid | Applying to the same topic again is refused with a clear message | Student has applied to S32526C002 | Apply to S32526C002 again | "Already applied to this topic"; still only one application | HIGH |
| FT-PTA-003 | Happy Path | The topic's instructor accepts it; the student sees it accepted and one slot fewer | Student has applied to S32526C001 | Instructor accepts from Applications; student reopens both pages | Application is "Instructor Accepted"; available slots drop by one | HIGH |
| FT-PTA-004 | Permission | A student cannot open the instructor applications page | Student signed in | Open /instructor/applications | Sent to the login page; no applications shown | HIGH |
