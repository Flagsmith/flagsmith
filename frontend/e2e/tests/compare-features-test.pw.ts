import type { Page } from '@playwright/test'
import { test, expect } from '../test-setup'
import {
  createEnvironment,
  createHelpers,
  createProject,
  LONG_TIMEOUT,
  log,
} from '../helpers'
import { E2E_USER, PASSWORD } from '../config'

// Alpha and Beta serve the same value and Gamma a different one, so comparing
// against Alpha fades Beta's value and not Gamma's.
const VALUES: Record<string, string> = {
  Alpha: 'shared',
  Beta: 'shared',
  Gamma: 'gamma',
}

const environmentRow = (page: Page, name: string) =>
  page
    .locator('.list-item')
    .filter({ has: page.getByRole('radio', { name, exact: true }) })

// The fade sits on the cell that wraps the value
const valueCell = (page: Page, name: string) =>
  environmentRow(page, name)
    .locator('[data-test^="feature-value-"]')
    .locator('..')

const selectFeature = async (page: Page, featureName: string) => {
  await page.getByRole('button', { name: 'Feature Values' }).click()
  await page.getByRole('combobox', { name: 'Feature' }).click()
  await page.getByRole('option', { exact: true, name: featureName }).click()
  await expect(page.locator('[data-test^="feature-value-"]')).toHaveCount(
    Object.keys(VALUES).length,
    { timeout: LONG_TIMEOUT },
  )
}

test.describe('Compare feature values', () => {
  test('toggles a feature and compares against another environment @oss', async ({
    page,
    request,
  }) => {
    const { login, waitForModalToClose } = createHelpers(page)
    const runId = Date.now()

    log('Create a project with one environment per value')
    const { api, headers, project } = await createProject(
      request,
      `Compare Toggle Project ${runId}`,
    )
    const environments = []
    for (const name of Object.keys(VALUES)) {
      environments.push(
        await createEnvironment(request, headers, api, name, project.id),
      )
    }

    log('Create one feature, off everywhere, with a value per environment')
    const featureName = `e2e_compare_toggle_${runId}`
    const featureRes = await request.post(
      `${api}projects/${project.id}/features/`,
      { data: { initial_value: 'unset', name: featureName }, headers },
    )
    expect(featureRes.ok()).toBeTruthy()
    const feature = (await featureRes.json()) as { id: number }

    for (const environment of environments) {
      const statesUrl = `${api}environments/${environment.api_key}/featurestates/`
      const states = await (
        await request.get(`${statesUrl}?feature=${feature.id}`, { headers })
      ).json()
      const state = states.results[0] as { id: number }
      const res = await request.put(`${statesUrl}${state.id}/`, {
        data: {
          ...state,
          enabled: false,
          feature_state_value: VALUES[environment.name],
        },
        headers,
      })
      expect(res.ok()).toBeTruthy()
    }

    await login(E2E_USER, PASSWORD)
    await page.goto(`/project/${project.id}/compare`)
    await selectFeature(page, featureName)

    log('Compare against Alpha: Beta matches it, Gamma does not')
    await page.getByRole('radio', { exact: true, name: 'Alpha' }).check()
    await expect(valueCell(page, 'Beta')).toHaveClass(/faded/)
    await expect(valueCell(page, 'Gamma')).not.toHaveClass(/faded/)

    log('Toggle Gamma on')
    const gammaSwitch = environmentRow(page, 'Gamma').getByRole('switch')
    await expect(gammaSwitch).toHaveText('Off')
    await gammaSwitch.click()
    await page.locator('#confirm-toggle-feature-btn').click()
    await waitForModalToClose()
    await expect(gammaSwitch).toHaveText('On', { timeout: LONG_TIMEOUT })

    log('The toggle is saved, not just shown')
    await page.reload()
    await selectFeature(page, featureName)
    await expect(environmentRow(page, 'Gamma').getByRole('switch')).toHaveText(
      'On',
      { timeout: LONG_TIMEOUT },
    )

    log('Compare against Gamma: neither Alpha nor Beta matches its value')
    await page.getByRole('radio', { exact: true, name: 'Gamma' }).check()
    await expect(valueCell(page, 'Alpha')).not.toHaveClass(/faded/)
    await expect(valueCell(page, 'Beta')).not.toHaveClass(/faded/)
  })
})
