import type { Page } from '@playwright/test'
import { test, expect } from '../test-setup'
import { createHelpers, LONG_TIMEOUT, log } from '../helpers'
import { E2E_USER, PASSWORD } from '../config'
import { readSession } from '../sessions'
import Project from '../../common/project'

// Seeded with Development and Production; the feature name is unique per run
const PROJECT_NAME = 'My Test Project'

type ApiList<T> = T[] | { results: T[] }

const unwrap = <T>(body: ApiList<T>): T[] =>
  Array.isArray(body) ? body : body.results

// The saved session's `t` cookie holds the API token
const token = () =>
  readSession(E2E_USER, PASSWORD)?.cookies.find((c) => c.name === 't')?.value

const environmentRow = (page: Page, name: string) =>
  page
    .locator('.list-item')
    .filter({ has: page.getByRole('radio', { exact: true, name }) })

const enabledCell = (page: Page, name: string) =>
  environmentRow(page, name)
    .locator('.table-column')
    .filter({ has: page.getByRole('switch') })

const valueCell = (page: Page, name: string) =>
  environmentRow(page, name)
    .locator('[data-test^="feature-value-"]')
    .locator('..')

// The radio input is visually hidden
const compareAgainst = async (page: Page, name: string) => {
  const radio = page.getByRole('radio', { exact: true, name })
  await page.locator('label', { has: radio }).click()
  await expect(radio).toBeChecked()
}

const selectFeature = async (page: Page, featureName: string) => {
  await page.getByRole('button', { name: 'Feature Values' }).click()
  await page.getByRole('combobox', { name: 'Feature' }).click()
  await page.getByRole('option', { exact: true, name: featureName }).click()
  // Other tests add environments here, so don't count rows
  for (const name of ['Development', 'Production']) {
    await expect(valueCell(page, name)).toBeVisible({ timeout: LONG_TIMEOUT })
  }
}

test.describe('Compare feature values', () => {
  test('toggles a feature and compares against another environment @oss', async ({
    page,
    request,
  }) => {
    const { login, waitForModalToClose } = createHelpers(page)
    const api = Project.api
    const headers = { Authorization: `Token ${token()}` }

    log('Find the seeded project')
    const organisation = unwrap<{ id: number; name: string }>(
      await (await request.get(`${api}organisations/`, { headers })).json(),
    ).find((o) => o.name === 'Bullet Train Ltd')
    expect(organisation).toBeTruthy()
    const project = unwrap<{ id: number; name: string }>(
      await (
        await request.get(`${api}projects/?organisation=${organisation?.id}`, {
          headers,
        })
      ).json(),
    ).find((p) => p.name === PROJECT_NAME)
    expect(project).toBeTruthy()

    log('Create a feature, off and with the same value in both environments')
    const featureName = `e2e_compare_toggle_${Date.now()}`
    const featureRes = await request.post(
      `${api}projects/${project?.id}/features/`,
      { data: { initial_value: 'shared', name: featureName }, headers },
    )
    expect(featureRes.ok()).toBeTruthy()

    await login(E2E_USER, PASSWORD)
    await page.goto(`/project/${project?.id}/compare`)
    await selectFeature(page, featureName)

    log('Compare against Development: Production matches it')
    await compareAgainst(page, 'Development')
    await expect(enabledCell(page, 'Production')).toHaveClass(/faded/)
    await expect(valueCell(page, 'Production')).toHaveClass(/faded/)

    log('Toggle Production on')
    const productionSwitch = environmentRow(page, 'Production').getByRole(
      'switch',
    )
    await expect(productionSwitch).toHaveText('Off')
    await productionSwitch.click()
    await page.locator('#confirm-toggle-feature-btn').click()
    await waitForModalToClose()
    await expect(productionSwitch).toHaveText('On', { timeout: LONG_TIMEOUT })
    await expect(enabledCell(page, 'Production')).not.toHaveClass(/faded/)

    log('The toggle is saved, not just shown')
    await page.reload()
    await selectFeature(page, featureName)
    await expect(
      environmentRow(page, 'Production').getByRole('switch'),
    ).toHaveText('On', { timeout: LONG_TIMEOUT })

    log('Compare against Production: Development differs in enabled only')
    await compareAgainst(page, 'Production')
    await expect(enabledCell(page, 'Development')).not.toHaveClass(/faded/)
    await expect(valueCell(page, 'Development')).toHaveClass(/faded/)

    log('Open the feature from the keyboard')
    const edit = page.getByRole('button', {
      name: `Edit ${featureName} in Production`,
    })
    await edit.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#create-feature-modal')).toBeVisible({
      timeout: LONG_TIMEOUT,
    })
  })
})
