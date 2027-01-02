import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// The agent never sees this file. It checks behavior only, so any correct fix passes.

async function applyTo(student: Page, periodId: string, code: string) {
  await student.goto(`/student/topics?periodId=${periodId}`);
  await student.getByPlaceholder(/Search by title, code/).fill(code);
  await expect(student.getByText('1 of 5 topics')).toBeVisible();
  await student.getByRole('button', { name: 'Apply Now' }).click();
  await student.getByLabel('Motivation Letter').fill('I would like to work on this topic.');
  await student.getByRole('button', { name: 'Submit Application' }).click();
  await expect(student.getByText('Application Submitted Successfully!')).toBeVisible();
}

for (const { id, code, title, button, status } of [
  {
    id: 'HT-SAL-001',
    code: 'S32526C001',
    title: 'Enterprise Web Management System Development',
    button: 'Accept Application',
    status: 'Instructor Accepted',
  },
  {
    id: 'HT-SAL-002',
    code: 'S32526T002',
    title: 'Cross-Platform Mobile Application Development',
    button: 'Deny Application',
    status: 'Instructor Denied',
  },
]) {
  test(`${id}: ${button} updates the list without a reload`, async ({
    openAs,
    openPeriodId,
    capture,
  }) => {
    await applyTo(await openAs('student'), openPeriodId, code);

    const instructor = await openAs('instructor');
    await instructor.goto(`/instructor/applications?periodId=${openPeriodId}`);
    const row = instructor.getByRole('row').filter({ hasText: title });
    await expect(row).toContainText('Pending Review');
    // Lost if the page reloads
    await instructor.evaluate(() => Object.assign(window, { sameDocument: true }));

    await row.click();
    await instructor.getByRole('button', { name: button }).click();
    await expect(row).toContainText(status);
    expect(await instructor.evaluate(() => 'sameDocument' in window)).toBe(true);
    await capture(instructor, 'list-updated');
  });
}
