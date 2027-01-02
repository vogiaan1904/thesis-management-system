import { createHash } from 'node:crypto';
import path from 'node:path';
import {
  test as base,
  expect,
  type BrowserContext,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { API_URL, PASSWORDS } from './env';

export { expect };

/**
 * One account per role, and a second student added by stack.js. The instructor owns topic
 * S32526C001 and the S32526R topics.
 */
export const ACCOUNTS = {
  student: { email: 'student@example.com', password: PASSWORDS.student },
  applicant: { email: 'applicant@example.com', password: PASSWORDS.student },
  instructor: { email: 'instructor09@example.com', password: PASSWORDS.instructor },
  admin: { email: 'admin@example.com', password: PASSWORDS.admin },
};
export type Role = keyof typeof ACCOUNTS;

export const sessionFile = (role: Role) =>
  path.join(__dirname, `../test-results/sessions/${role}.json`);

/**
 * The API limits requests per client IP, and trusts one proxy hop. Giving each test
 * its own address keeps one test from using up another's allowance.
 */
export function clientIp(testInfo: TestInfo) {
  const key = `${testInfo.testId}/${testInfo.repeatEachIndex}/${testInfo.retry}`;
  const [a, b, c] = createHash('sha256').update(key).digest();
  return `10.${a}.${b}.${c}`;
}

interface Fixtures {
  /** Opens a recorded browser window signed in as a role. */
  openAs: (role: Role) => Promise<Page>;
  /** Attaches a named screenshot to the evidence. */
  capture: (page: Page, name: string) => Promise<void>;
  /** ID of the seeded period that is open for registration. */
  openPeriodId: string;
}

export const test = base.extend<Fixtures>({
  openAs: async ({ browser }, use, testInfo) => {
    const opened: { role: Role; context: BrowserContext; page: Page }[] = [];

    await use(async (role) => {
      const context = await browser.newContext({
        storageState: sessionFile(role),
        extraHTTPHeaders: { 'X-Forwarded-For': clientIp(testInfo) },
        // Playwright's video option only covers its built-in page
        recordVideo: {
          dir: testInfo.outputPath('video'),
          size: { width: 1280, height: 800 },
        },
      });
      const page = await context.newPage();
      opened.push({ role, context, page });
      return page;
    });

    for (const { role, context, page } of opened) {
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach(`failure-${role}`, {
          body: await page.screenshot(),
          contentType: 'image/png',
        });
      }
      await context.close();
      await testInfo.attach(`video-${role}`, {
        path: await page.video()!.path(),
        contentType: 'video/webm',
      });
    }
  },

  capture: async ({}, use, testInfo) => {
    await use(async (page, name) => {
      await testInfo.attach(name, {
        // Finishes animations first: a toast still fading in passes toBeVisible()
        body: await page.screenshot({ animations: 'disabled' }),
        contentType: 'image/png',
      });
    });
  },

  openPeriodId: async ({ playwright }, use, testInfo) => {
    const request = await playwright.request.newContext({
      storageState: sessionFile('student'),
      extraHTTPHeaders: { 'X-Forwarded-For': clientIp(testInfo) },
    });
    const { origins } = await request.storageState();
    const token = origins[0].localStorage.find(({ name }) => name === 'auth_token')!.value;
    const response = await request.get(`${API_URL}/periods`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.ok()).toBe(true);
    const body = await response.json();
    const periods: { id: string; code: string }[] = body.data ?? body;
    const period = periods.find(({ code }) => code === 'SEM3-2526');
    await request.dispose();
    await use(period!.id);
  },
});
