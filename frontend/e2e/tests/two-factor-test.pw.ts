import { authenticator } from 'otplib'
import { Page } from '@playwright/test'
import { test, expect } from '../test-setup'
import { log, createHelpers } from '../helpers'
import { E2E_TWO_FACTOR_USER, PASSWORD } from '../config'

// A code is valid for a 30 second window, and one already used can be refused,
// so wait for the next window when the current code was used.
const freshCode = async (secret: string, used: string[]) => {
  let code = authenticator.generate(secret)
  while (used.includes(code)) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    code = authenticator.generate(secret)
  }
  used.push(code)
  return code
}

const openSecurityTab = async (page: Page) => {
  const { gotoAccountSettings } = createHelpers(page)
  await gotoAccountSettings()
  await page.getByRole('button', { name: 'Security' }).click()
}

test.describe('Two-factor authentication', () => {
  test('Two-factor can be enabled, used to log in, and disabled @oss', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const { click, login, logout, setText, waitForElementVisible } =
      createHelpers(page)
    const used: string[] = []

    log('Login')
    await login(E2E_TWO_FACTOR_USER, PASSWORD)
    await openSecurityTab(page)

    log('Enable two-factor')
    await page
      .getByRole('button', { name: 'Enable Two-Factor Authentication' })
      .click()
    const keyText = await page.getByText(/Key:/).textContent()
    const secret = keyText?.match(/Key:\s*([A-Z2-7]+)/)?.[1]
    expect(secret).toBeTruthy()
    if (!secret) return

    log('A wrong code is refused')
    await page.getByLabel('Pin code').fill('000000')
    await page
      .getByRole('button', { name: 'Register with two-factor app' })
      .click()
    await expect(page.getByText('Invalid code')).toBeVisible()

    log('The right code enables two-factor')
    await page.getByLabel('Pin code').fill(await freshCode(secret, used))
    await page
      .getByRole('button', { name: 'Register with two-factor app' })
      .click()
    await expect(page.getByText('Two Factor has been enabled')).toBeVisible()

    log('Logging in asks for a code')
    await logout()
    await waitForElementVisible('[name="email"]')
    await setText('[name="email"]', E2E_TWO_FACTOR_USER)
    await setText('[name="password"]', PASSWORD)
    await click('#login-btn')
    const verify = page.getByRole('button', { name: 'Verify Code' })
    await expect(verify).toBeVisible()

    log('A wrong code is refused at login')
    await page.getByRole('textbox').fill('000000')
    await verify.click()
    await expect(page.getByText('Invalid pin code')).toBeVisible()

    log('The right code logs in')
    await page.getByRole('textbox').fill(await freshCode(secret, used))
    await verify.click()
    await page.waitForURL(/\/organisation\//)

    log('Disable two-factor')
    await openSecurityTab(page)
    await page.getByRole('button', { name: 'Disable two-factor' }).click()
    await expect(
      page.getByRole('button', { name: 'Enable Two-Factor Authentication' }),
    ).toBeVisible()
  })
})
