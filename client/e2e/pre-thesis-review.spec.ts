import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// Each test reviews an application to a topic of its own (see stack.js). The applicant may
// hold three undecided or accepted applications at a time; only FT-PTA-005 leaves one.

async function apply(page: Page, periodId: string, title: string) {
  await page.goto(`/student/topics?periodId=${periodId}`);
  await page.getByPlaceholder(/Search by title, code/).fill(title);
  await page
    .locator('div')
    .filter({ has: page.getByText(title, { exact: true }) })
    .filter({ has: page.getByRole('button', { name: 'Apply Now' }) })
    .last()
    .getByRole('button', { name: 'Apply Now' })
    .click();
  await page.getByLabel('Motivation Letter').fill('I would like to work on this topic.');
  await page.getByRole('button', { name: 'Submit Application' }).click();
  await expect(page.getByText('Application Submitted Successfully!')).toBeVisible();
}

const applicationRow = (page: Page, title: string) =>
  page.getByRole('row').filter({ hasText: title });

/** Opens the list and returns a check that the page was not reloaded since. */
async function openApplications(page: Page, periodId: string, title: string) {
  await page.goto(`/instructor/applications?periodId=${periodId}`);
  await expect(applicationRow(page, title)).toContainText('Pending Review');
  // A reload creates a new document, which would not have this attribute
  await page.evaluate(() => document.documentElement.setAttribute('data-e2e-opened', ''));
  return () => expect(page.locator('html')).toHaveAttribute('data-e2e-opened', '');
}

async function decide(page: Page, title: string, decision: 'Accept' | 'Deny') {
  await applicationRow(page, title).click();
  await page.getByRole('button', { name: `${decision} Application` }).click();
}

/** Waits for the confirmation dialog to appear and then close by itself. */
async function expectConfirmation(page: Page, decision: 'Accepted' | 'Denied') {
  const heading = page.getByRole('heading', { name: `Application ${decision}` });
  await expect(heading).toBeVisible();
  await expect(heading).toBeHidden();
}

for (const { id, decision, outcome, title } of [
  { id: 'FT-PTA-005', decision: 'Accept', outcome: 'Accepted', title: 'Campus Room Booking System' },
  { id: 'FT-PTA-006', decision: 'Deny', outcome: 'Denied', title: 'Library Seat Finder' },
] as const) {
  test(`${id}: the row shows "Instructor ${outcome}" without a reload`, async ({
    openAs,
    openPeriodId,
    capture,
  }) => {
    await apply(await openAs('applicant'), openPeriodId, title);

    const instructor = await openAs('instructor');
    const expectNoReload = await openApplications(instructor, openPeriodId, title);
    await capture(instructor, 'before-decision');

    await decide(instructor, title, decision);
    await expectConfirmation(instructor, outcome);

    const row = applicationRow(instructor, title);
    await expect(row).toContainText(`Instructor ${outcome}`);
    await expect(row).not.toContainText('Pending Review');
    await expectNoReload();
    await capture(instructor, 'after-decision');
  });
}

test('FT-PTA-007: a decision in a filtered list updates the list and the counts', async ({
  openAs,
  openPeriodId,
  capture,
}) => {
  const title = 'Shuttle Bus Tracker';
  await apply(await openAs('applicant'), openPeriodId, title);

  const instructor = await openAs('instructor');
  const expectNoReload = await openApplications(instructor, openPeriodId, title);
  const option = (label: string) =>
    instructor.getByRole('button', { name: new RegExp(`^${label} \\(\\d+\\)$`) }).last();
  const count = async (label: string) =>
    Number((await option(label).textContent())!.match(/\((\d+)\)/)![1]);

  await option('All Statuses').click();
  await expect(option('Pending')).not.toHaveText('Pending (0)');
  const pending = await count('Pending');
  const denied = await count('Denied');
  await capture(instructor, 'counts-before');
  await option('Pending').click();
  await expect(option('Pending')).toBeVisible();
  await expect(applicationRow(instructor, title)).toContainText('Pending Review');

  await decide(instructor, title, 'Deny');
  await expectConfirmation(instructor, 'Denied');
  await expect(applicationRow(instructor, title)).toHaveCount(0);
  await capture(instructor, 'left-pending-list');

  await option('Pending').click();
  await expect(option('Pending')).toHaveText(`Pending (${pending - 1})`);
  await expect(option('Denied')).toHaveText(`Denied (${denied + 1})`);
  await capture(instructor, 'counts-after');

  await option('All Statuses').click();
  await expect(applicationRow(instructor, title)).toContainText('Instructor Denied');
  await expectNoReload();
  await capture(instructor, 'denied-under-all-statuses');
});

test('FT-PTA-008: a second decision is refused and the list shows the real status', async ({
  openAs,
  openPeriodId,
  capture,
}) => {
  const title = 'Lab Equipment Inventory';
  await apply(await openAs('applicant'), openPeriodId, title);

  // The recorded window is the outdated one; the first decision is made in the other
  const outdated = await openAs('instructor');
  const other = await outdated.context().newPage();
  const expectNoReload = await openApplications(outdated, openPeriodId, title);
  await openApplications(other, openPeriodId, title);

  await decide(other, title, 'Deny');
  await expectConfirmation(other, 'Denied');
  await capture(other, 'denied-in-other-window');

  await expect(applicationRow(outdated, title)).toContainText('Pending Review');
  await capture(outdated, 'outdated-window-before');
  await decide(outdated, title, 'Accept');
  // Twice: in the dialog itself, and in the toast that disappears
  await expect(outdated.getByText('Application already reviewed')).toHaveCount(2);
  await expect(outdated.getByText(/status code/)).toBeHidden();
  await expect(outdated.getByRole('heading', { name: 'Application Accepted' })).toBeHidden();
  await capture(outdated, 'second-decision-refused');

  await outdated.keyboard.press('Escape');
  await expect(outdated.getByRole('heading', { name: 'Review Application' })).toBeHidden();
  const row = applicationRow(outdated, title);
  await expect(row).toContainText('Instructor Denied');
  await expect(row).not.toContainText('Pending Review');
  await expectNoReload();
  await capture(outdated, 'outdated-window-after');
});
