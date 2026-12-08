import { test, expect } from '../test-setup';
import { createHelpers, log } from '../helpers';
import { E2E_USER, PASSWORD } from '../config';

test.describe('Login Tests', () => {
  test('Users can log in with the form and log out @oss', async ({ page }) => {
    const { loginWithForm, logout, setText, click } = createHelpers(page);

    log('Wrong password shows an error')
    await page.goto('/login', { waitUntil: 'domcontentloaded' })
    await setText('[name="email"]', E2E_USER)
    await setText('[name="password"]', 'not-the-password')
    await click('#login-btn')
    await expect(page.locator('#error-alert')).toBeVisible()
    await expect(page).toHaveURL(/\/login/)

    log('Correct password logs in')
    await loginWithForm(E2E_USER, PASSWORD)

    log('Logging out returns to the login page')
    await logout()
    await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible()
  });
});
