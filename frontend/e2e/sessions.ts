import { BrowserContext, firefox, FullConfig } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import {
  E2E_NON_ADMIN_USER_WITH_ENV_PERMISSIONS,
  E2E_NON_ADMIN_USER_WITH_PROJECT_PERMISSIONS,
  E2E_USER,
  PASSWORD,
} from './config';

// Users that tests log in as many times per run. Everyone else logs in through the form.
const SESSION_USERS = [
  E2E_USER,
  E2E_NON_ADMIN_USER_WITH_ENV_PERMISSIONS,
  E2E_NON_ADMIN_USER_WITH_PROJECT_PERMISSIONS,
];

const SESSIONS_DIR = path.join(__dirname, '.sessions');

const sessionFile = (email: string) => path.join(SESSIONS_DIR, `${email}.json`);

type Session = Awaited<ReturnType<BrowserContext['storageState']>>;

export function readSession(email: string, password: string): Session | undefined {
  if (password !== PASSWORD) return undefined;
  const file = sessionFile(email);
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Teardown recreates the seeded users and their tokens, so this runs after it, every round.
// Tests can log out and reuse these sessions after, because logout in E2E
// keeps the token (account-store skips auth/logout/ when E2E is set).
export async function saveSessions(config: FullConfig) {
  fs.rmSync(SESSIONS_DIR, { force: true, recursive: true });
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });

  const { baseURL, launchOptions } = config.projects[0].use;
  const browser = await firefox.launch(launchOptions);
  try {
    for (const email of SESSION_USERS) {
      const context = await browser.newContext({ baseURL });
      const page = await context.newPage();
      await page.goto('/login', { waitUntil: 'domcontentloaded' });
      await page.locator('[name="email"]').fill(email);
      await page.locator('[name="password"]').fill(PASSWORD);
      await page.locator('#login-btn').click();
      await page.waitForURL((url) => url.pathname.includes('/organisation/'), { timeout: 60000 });
      await context.storageState({ path: sessionFile(email) });
      await context.close();
    }
  } finally {
    await browser.close();
  }
}
