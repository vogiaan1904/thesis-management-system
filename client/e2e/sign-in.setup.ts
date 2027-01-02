import { test as setup } from '@playwright/test';
import { ACCOUNTS, clientIp, sessionFile, type Role } from './fixtures';

for (const role of Object.keys(ACCOUNTS) as Role[]) {
  setup(`sign in as ${role}`, async ({ page }, testInfo) => {
    const { email, password } = ACCOUNTS[role];
    await page.setExtraHTTPHeaders({ 'X-Forwarded-For': clientIp(testInfo) });
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    const home = role === 'applicant' ? 'student' : role;
    await page.waitForURL(`**/${home}**`);
    await page.context().storageState({ path: sessionFile(role) });
  });
}
