# Test plan: instructor review of pre-thesis applications

Semester 3 (SEM3-2526), open for registration. Each row is covered by the test with the
same ID in `client/e2e/pre-thesis-review.spec.ts`. IDs continue from
`pre-thesis-application-test-plan.md`.

In every row the instructor stays on the Applications page: no reload and no navigation
between the decision and the expected result.

| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| FT-PTA-005 | Happy Path | Accepting an application updates its row without a reload | Instructor's list shows the application as "Pending Review" | Open the application; click Accept Application; let the dialog close | The same row shows "Instructor Accepted" and no longer "Pending Review" | HIGH |
| FT-PTA-006 | Happy Path | Denying an application updates its row without a reload | Instructor's list shows the application as "Pending Review" | Open the application; click Deny Application; let the dialog close | The same row shows "Instructor Denied" and no longer "Pending Review" | HIGH |
| FT-PTA-007 | Edge Case | A decision made in a filtered list updates the list and the filter counts | List filtered by Pending; the application is in it | Deny the application; open the status filter; choose All Statuses | The row leaves the Pending list; the Pending count drops by one and the Denied count rises by one; under All Statuses the row shows "Instructor Denied" | MEDIUM |
| FT-PTA-008 | Invalid | A decision on an application already decided in another window is refused, and the list shows the real status | Two instructor windows both show the application as "Pending Review"; it is then denied in the first | In the second window, open the application and click Accept Application; close the dialog | "Application already reviewed" is shown, with no "Application Accepted" message; the row in the second window shows "Instructor Denied" | HIGH |
