import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// The demo student may hold three applications per period, so each test that applies
// uses a topic of its own.

const topicCard = (page: Page, code: string) =>
  // The innermost block that holds both the code and the action
  page
    .locator('div')
    .filter({ has: page.getByText(code, { exact: true }) })
    .filter({ has: page.getByRole('button', { name: 'Apply Now' }) })
    .last();

async function openTopic(page: Page, periodId: string, code: string) {
  await page.goto(`/student/topics?periodId=${periodId}`);
  await page.getByPlaceholder(/Search by title, code/).fill(code);
  await expect(topicCard(page, code)).toBeVisible();
}

async function submitApplication(page: Page, periodId: string, code: string) {
  await openTopic(page, periodId, code);
  await topicCard(page, code).getByRole('button', { name: 'Apply Now' }).click();
  await page.getByLabel('Motivation Letter').fill('I would like to work on this topic.');
  await page.getByRole('button', { name: 'Submit Application' }).click();
}

async function apply(page: Page, periodId: string, code: string) {
  await submitApplication(page, periodId, code);
  await expect(page.getByText('Application Submitted Successfully!')).toBeVisible();
  // The page reloads itself shortly after the message; navigating earlier would race it
  await page.waitForEvent('load');
}

async function myApplication(page: Page, periodId: string, code: string) {
  await page.goto(`/student?periodId=${periodId}`);
  const row = page.getByRole('button').filter({ hasText: code });
  await expect(row).toBeVisible();
  return row;
}

test('FT-PTA-001: student applies to a topic and sees it as pending', async ({
  openAs,
  openPeriodId,
  capture,
}) => {
  const student = await openAs('student');
  await submitApplication(student, openPeriodId, 'S32526T001');
  await expect(student.getByText('Application Submitted Successfully!')).toBeVisible();
  await capture(student, 'application-submitted');
  await student.waitForEvent('load');

  const application = await myApplication(student, openPeriodId, 'S32526T001');
  await expect(application).toContainText('Pending Review');
  await capture(student, 'application-pending');
});

test('FT-PTA-002: applying to the same topic again is refused', async ({
  openAs,
  openPeriodId,
  capture,
}) => {
  const student = await openAs('student');
  await apply(student, openPeriodId, 'S32526C002');

  await submitApplication(student, openPeriodId, 'S32526C002');
  // In the dialog itself, not only in the toast that disappears
  const dialogForm = student.locator('form');
  await expect(dialogForm.getByText('Already applied to this topic')).toBeVisible();
  await expect(student.getByText(/status code/)).toBeHidden();
  await expect(student.getByText('Application Submitted Successfully!')).toBeHidden();
  await capture(student, 'second-application-refused');

  // toHaveCount(1): the refusal left the first application alone and added no other
  await expect(await myApplication(student, openPeriodId, 'S32526C002')).toHaveCount(1);
  await capture(student, 'only-one-application');
});

test('FT-PTA-003: instructor accepts, student sees it accepted and one slot fewer', async ({
  openAs,
  openPeriodId,
  capture,
}) => {
  const student = await openAs('student');
  await apply(student, openPeriodId, 'S32526C001');
  // Counted after applying, so only the acceptance can explain the drop
  await openTopic(student, openPeriodId, 'S32526C001');
  const slots = topicCard(student, 'S32526C001').getByText(/^\d+$/);
  const before = Number(await slots.textContent());
  await capture(student, 'slots-before-acceptance');

  const instructor = await openAs('instructor');
  await instructor.goto(`/instructor/applications?periodId=${openPeriodId}`);
  await instructor
    .getByRole('row')
    .filter({ hasText: 'Enterprise Web Management System Development' })
    .click();
  await instructor.getByRole('button', { name: 'Accept Application' }).click();
  await expect(instructor.getByRole('heading', { name: 'Application Accepted' })).toBeVisible();
  await capture(instructor, 'instructor-accepted');

  const application = await myApplication(student, openPeriodId, 'S32526C001');
  await expect(application).toContainText('Instructor Accepted');
  await capture(student, 'student-sees-accepted');

  await openTopic(student, openPeriodId, 'S32526C001');
  await expect(slots).toHaveText(String(before - 1));
  await capture(student, 'slots-after-acceptance');
});

test('FT-PTA-004: student cannot open the instructor applications page', async ({
  openAs,
  openPeriodId,
  capture,
}) => {
  const student = await openAs('student');
  // Signed in first, so the refusal is about the role and not a missing session
  await student.goto(`/student?periodId=${openPeriodId}`);
  await expect(student.getByText('Demo Student')).toBeVisible();

  await student.goto(`/instructor/applications?periodId=${openPeriodId}`);
  await expect(student).toHaveURL(/\/login/);
  await expect(student.getByPlaceholder('Search by name, ID, topic...')).toBeHidden();
  await capture(student, 'redirected-to-login');
});
