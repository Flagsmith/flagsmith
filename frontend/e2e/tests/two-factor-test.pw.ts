import { generateSync } from 'otplib'
import { APIRequestContext, Page } from '@playwright/test'
import { test, expect } from '../test-setup'
import { log, createHelpers } from '../helpers'
import { E2E_TWO_FACTOR_USER, PASSWORD } from '../config'
import Project from '../../common/project'

// A code is valid for a 30 second window, and one already used can be refused,
// so wait for the next window when the current code was used.
const freshCode = async (secret: string, used: string[]) => {
  let code = generateSync({ secret })
  while (used.includes(code)) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    code = generateSync({ secret })
  }
  used.push(code)
  return code
}

const openSecurityTab = async (page: Page) => {
  const { gotoAccountSettings } = createHelpers(page)
  await gotoAccountSettings()
  await page.getByRole('button', { name: 'Security' }).click()
}

const logOutAndSubmitPassword = async (page: Page) => {
  const { logout } = createHelpers(page)
  await logout()
  await page.getByLabel('Email Address / Username').fill(E2E_TWO_FACTOR_USER)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()
}

const submitLoginCode = async (page: Page, code: string) => {
  await page.getByRole('textbox').fill(code)
  await page.getByRole('button', { name: 'Verify Code' }).click()
}

// Retries reuse the seeded user, so a failed attempt must not leave
// two-factor on. Deactivating only needs a logged in user.
const disableTwoFactor = async (
  request: APIRequestContext,
  secret: string,
  used: string[],
) => {
  const api = process.env.FLAGSMITH_API_URL || Project.api
  const login = await (
    await request.post(`${api}auth/login/`, {
      data: { email: E2E_TWO_FACTOR_USER, password: PASSWORD },
    })
  ).json()
  const { key } = login.ephemeral_token
    ? await (
        await request.post(`${api}auth/login/code/`, {
          data: {
            code: await freshCode(secret, used),
            ephemeral_token: login.ephemeral_token,
          },
        })
      ).json()
    : login
  await request.post(`${api}auth/app/deactivate/`, {
    headers: { Authorization: `Token ${key}` },
  })
}

let enabledSecret: string | undefined
const usedCodes: string[] = []

test.describe('Two-factor authentication', () => {
  test.afterEach(async ({ request }) => {
    if (!enabledSecret) return
    await disableTwoFactor(request, enabledSecret, usedCodes)
    enabledSecret = undefined
  })

  test('Two-factor can be enabled, used to log in, and disabled @oss', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000)
    // The production deploy runs against the released API, which only seeds
    // this user once an API release includes it
    const api = process.env.FLAGSMITH_API_URL || Project.api
    const seeded = await request.post(`${api}auth/login/`, {
      data: { email: E2E_TWO_FACTOR_USER, password: PASSWORD },
    })
    if (seeded.status() === 400) {
      log('Skipping two-factor test, user not seeded on this API.')
      test.skip()
      return
    }
    const { login } = createHelpers(page)
    const used = usedCodes
    const verify = page.getByRole('button', { name: 'Verify Code' })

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

    log('The right code enables two-factor and shows backup codes')
    await page.getByLabel('Pin code').fill(await freshCode(secret, used))
    await page
      .getByRole('button', { name: 'Register with two-factor app' })
      .click()
    await expect(page.getByText('Two Factor has been enabled')).toBeVisible()
    enabledSecret = secret
    const backupCodes = page
      .locator('div:has(> ul)')
      .filter({ hasText: 'recovery codes' })
      .getByRole('listitem')
    await expect(backupCodes.first()).toBeVisible()
    const backupCode = (await backupCodes.first().textContent())?.trim()
    expect(backupCode).toBeTruthy()
    if (!backupCode) return

    log('Logging in asks for a code, and a wrong one is refused')
    await logOutAndSubmitPassword(page)
    await expect(verify).toBeVisible()
    await submitLoginCode(page, '000000')
    await expect(page.getByText('Invalid pin code')).toBeVisible()

    log('A backup code logs in')
    await submitLoginCode(page, backupCode)
    await page.waitForURL(/\/organisation\//)

    log('A code from the app logs in')
    await logOutAndSubmitPassword(page)
    await expect(verify).toBeVisible()
    await submitLoginCode(page, await freshCode(secret, used))
    await page.waitForURL(/\/organisation\//)

    log('Disable two-factor')
    await openSecurityTab(page)
    await page.getByRole('button', { name: 'Disable two-factor' }).click()
    await expect(
      page.getByRole('button', { name: 'Enable Two-Factor Authentication' }),
    ).toBeVisible()
    enabledSecret = undefined

    log('Logging in no longer asks for a code')
    await logOutAndSubmitPassword(page)
    await page.waitForURL(/\/organisation\//)
    await expect(verify).toHaveCount(0)
  })
})
