import { test, expect } from '../test-setup';
import { byId, log, createHelpers, LONG_TIMEOUT, visualSnapshot } from '../helpers';
import { E2E_USER, PASSWORD, E2E_TEST_PROJECT } from '../config';

test.describe('Flag Tests', () => {
  test('Feature flags can be created, toggled, edited, and deleted across environments @oss', async ({ page }, testInfo) => {
    const {
      click,
      createFeature,
      createRemoteConfig,
      deleteFeature,
      editRemoteConfig,
      editVariantLabel,
      gotoFeatures,
      gotoProject,
      login,
      scrollBy,
      selectEnvironment,
      tryItExpect,
      toggleFeature,
      waitForElementVisible,
      waitForFeatureSwitch,
      waitForToastsToClear,
    } = createHelpers(page);

    log('Login')
    await page.goto('/login', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('[name="email"]', { state: 'visible' })
    await visualSnapshot(page, 'login', testInfo)

    await login(E2E_USER, PASSWORD)
    await visualSnapshot(page, 'project-list', testInfo)

    await gotoProject(E2E_TEST_PROJECT)

    log('Switching to development first')
    await selectEnvironment('Development')

    log('Create Features')
    await click('#features-link')

    await createFeature({ name: 'header_enabled', value: false })
    await createRemoteConfig({ name: 'header_size', value: 'big' })
    await createRemoteConfig({ name: 'mv_flag', value: 'big', mvs: [
      { value: 'medium', weight: 100 },
      { value: 'small', weight: 0 },
    ]})

    await waitForToastsToClear()
    await visualSnapshot(page, 'features-list', testInfo)

    log('Create Short Life Feature')
    await createFeature({ name: 'short_life_feature', value: false })
    await scrollBy(0, 15000)

    log('Delete Short Life Feature')
    await deleteFeature('short_life_feature')
    await scrollBy(0, 30000)

    log('Toggle Feature')
    await toggleFeature('header_enabled', true)

    log('Try it')
    const json = await tryItExpect('header_enabled', 'enabled', true)
    expect(json.header_size.value).toBe('big')
    expect(json.mv_flag.value).toBe('big')

    log('Edit variant label')
    await editVariantLabel('mv_flag', 0, 'variant_medium')

    log('Update feature')
    await editRemoteConfig('header_size', 12)

    log('Try it again')
    await tryItExpect('header_size', 'value', 12)

    log('Change feature value to boolean')
    await editRemoteConfig('header_size', false)

    log('Try it again 2')
    await tryItExpect('header_size', 'value', false)

    log('Switch environment')
    // Navigate back to features list so environment switcher is visible in navbar
    await gotoFeatures()
    // Wait for page to be fully loaded and features page to be ready
    await page.waitForLoadState('load')
    await waitForElementVisible('#show-create-feature-btn')

    // Wait a moment for environment switcher to render
    await page.waitForTimeout(500)

    // Now we're definitely in development, switch to production
    log('Switching to production')
    await selectEnvironment('Production')

    log('Feature should be off under different environment')
    await waitForFeatureSwitch('header_enabled', 'off')

    await visualSnapshot(page, 'features-list-production', testInfo)

    log('Clear down features')
    // Ensure features list is fully loaded before attempting to delete
    await waitForFeatureSwitch('header_enabled', 'off')
    await deleteFeature('header_size')
    await deleteFeature('header_enabled')
  });

  test('Value editor validates the value against the chosen format @oss', async ({
    page,
  }) => {
    const {
      click,
      closeModal,
      featureValueField,
      gotoProject,
      login,
      waitForElementVisible,
    } = createHelpers(page)

    log('Login')
    await login(E2E_USER, PASSWORD)
    await gotoProject(E2E_TEST_PROJECT)
    await waitForElementVisible(byId('features-page'))

    log('Open the create feature drawer')
    await click('#show-create-feature-btn')
    await waitForElementVisible(featureValueField())

    const formats = page.getByRole('group', { name: 'Value format' })
    const validationError = page.locator('#language-validation-error')

    log('Malformed XML reports an error against the .xml format')
    await featureValueField().fill('<a></b>')
    await formats.getByRole('button', { name: '.xml' }).click()
    await expect(validationError).toBeVisible()

    log('A well-formed document clears it')
    await featureValueField().fill('<a>value</a>')
    await expect(validationError).toHaveCount(0)

    log('Invalid JSON reports against .json, valid JSON clears it')
    await formats.getByRole('button', { name: '.json' }).click()
    await expect(validationError).toBeVisible()
    await featureValueField().fill('{ "colour": "blue" }')
    await expect(validationError).toHaveCount(0)

    await closeModal()
  })

  test('Feature flags can have tags added and be archived @oss', async ({ page }, testInfo) => {
    const {
      addTagToFeature,
      archiveFeature,
      click,
      clickByText,
      closeModal,
      createFeature,
      createTag,
      deleteFeature,
      gotoFeature,
      gotoFeatures,
      gotoProject,
      login,
      waitForToast,
      waitForToastsToClear,
    } = createHelpers(page);

    log('Login')
    await login(E2E_USER, PASSWORD)
    await gotoProject(E2E_TEST_PROJECT)

    log('Create Tags')
    // Navigate to features first to ensure we're in the right context
    await gotoFeatures()

    // Create first tag
    await createTag('bug', '#FF6B6B')

    // Create second tag
    await createTag('feature-request', '#4ECDC4')

    log('Create Feature with Settings')
    await createFeature({ name: 'test_flag_with_tags', value: true, description: 'Test flag for tag and archive operations' })

    log('Create additional feature to keep filters visible')
    await createFeature({ name: 'keep_filters_visible', value: false })

    log('Open Feature and Add Tags')
    await gotoFeature('test_flag_with_tags')
    await addTagToFeature('bug')
    await addTagToFeature('feature-request')

    // Save the feature settings
    await waitForToastsToClear()
    await clickByText('Update Settings');
    await waitForToast()
    await closeModal()

    log('Open the feature from the keyboard')
    const editRow = page.getByRole('button', {
      exact: true,
      name: 'Edit test_flag_with_tags',
    })
    // Reach it by Tab order: the copy button comes right after it
    await page
      .locator('.feature-row', { has: editRow })
      .getByRole('button', { name: 'Copy feature name' })
      .focus()
    await page.keyboard.press('Shift+Tab')
    await expect(editRow).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#create-feature-modal')).toBeVisible({ timeout: LONG_TIMEOUT })
    await closeModal()

    log('Archive Feature')
    await gotoFeature('test_flag_with_tags')
    await waitForToastsToClear()
    await archiveFeature()
    await waitForToast()

    log('Verify Archive')
    await closeModal()

    // Verify archived feature is not visible by default
    await expect(page.locator('[data-test^="feature-item-"]').filter({
      has: page.locator(`span:text-is("test_flag_with_tags")`)
    })).toHaveCount(0, { timeout: LONG_TIMEOUT })

    log('Enable archived filter')
    // The trigger's name includes the count of selected tags
    const tagsFilter = page.getByRole('button', { name: /^Tags/ })
    await tagsFilter.click()
    await page.getByRole('dialog', { name: 'Tags' }).getByRole('button', { name: 'archived' }).click()
    await tagsFilter.click()

    log('Verify archived feature is now visible')
    // Wait for the features list to update and verify archived feature appears
    const archivedFeature = page.locator('[data-test^="feature-item-"]').filter({
      has: page.locator(`span:text-is("test_flag_with_tags")`)
    }).first()
    await archivedFeature.waitFor({ state: 'visible', timeout: 5000 })

    await visualSnapshot(page, 'features-archived-filter', testInfo)

  });
});
