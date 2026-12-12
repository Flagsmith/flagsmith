import { Locator, Page, expect } from '@playwright/test';

// A CSS/data-test string, or a Locator built from role and accessible name.
type SelectorOrLocator = string | Locator;
import { LONG_TIMEOUT, SHORT_TIMEOUT, byId, log, logUsingLastSection, getFlagsmith } from './utils.playwright';
import { readSession } from '../sessions';

// Re-export for backwards compatibility
export { LONG_TIMEOUT, SHORT_TIMEOUT, byId, log, logUsingLastSection, getFlagsmith };


export type MultiVariate = { value: string; weight: number };

export type Rule = {
  name: string;
  operator: string;
  value: string | number | boolean;
  ors?: Rule[];
};

const SEGMENT_OPERATOR_LABELS: Record<string, string> = {
  EQUAL: 'Exactly Matches (=)',
  NOT_EQUAL: 'Does not match (!=)',
  PERCENTAGE_SPLIT: '% Split',
  GREATER_THAN: '>',
  GREATER_THAN_INCLUSIVE: '>=',
  LESS_THAN: '<',
  LESS_THAN_INCLUSIVE: '<=',
  'GREATER_THAN:semver': 'SemVer >',
  'GREATER_THAN_INCLUSIVE:semver': 'SemVer >=',
  'LESS_THAN:semver': 'SemVer <',
  'LESS_THAN_INCLUSIVE:semver': 'SemVer <=',
  MODULO: 'Modulo',
  CONTAINS: 'Contains',
  NOT_CONTAINS: 'Does not contain',
  REGEX: 'Matches regex',
  IS_SET: 'Is set',
  IS_NOT_SET: 'Is not set',
  IN: 'In',
};

// Page-based helper functions
export class E2EHelpers {
  constructor(private page: Page) {}

  // The value editors are selected by role and accessible name rather than a
  // data-test. The label reads "Control Value" once the feature has variations,
  // hence the alternation; the weight chip is a labelAfter sibling, so it stays
  // out of the accessible name.
  featureValueField(): Locator {
    return this.page
      .locator('#create-feature-modal')
      .getByRole('textbox', { name: /^(Value|Control Value)$/ });
  }

  variationValueField(index: number): Locator {
    return this.page.getByRole('textbox', { name: 'Variation Value' }).nth(index);
  }

  // The override's own label is "Value", or "Segment Control Value" once the
  // feature has variations. Anchored, because getByRole matches the name as a
  // substring and the row also holds read-only "Variation Value" editors.
  segmentOverrideValueField(index: number): Locator {
    return this.page
      .locator(byId(`segment-override-${index}`))
      .getByRole('textbox', { name: /^(Value|Segment Control Value)$/ });
  }

  async isElementExists(selector: string): Promise<boolean> {
    return await this.page.locator(byId(selector)).count() > 0;
  }

  async setText(selector: SelectorOrLocator, text: string) {
    logUsingLastSection(`Set text ${selector} : ${text}`);
    const element = typeof selector === 'string' ? this.page.locator(selector).first() : selector;
    await element.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await element.clear();
    if (text) {
      await element.fill(text);
    }
  }

  async waitForElementVisible(selector: SelectorOrLocator, timeout: number = LONG_TIMEOUT) {
    logUsingLastSection(`Waiting element visible ${selector}`);
    const element = typeof selector === 'string' ? this.page.locator(selector).first() : selector;
    await element.waitFor({
      state: 'visible',
      timeout
    });
  }

  // Asserts a navbar link is reachable. A link can either be shown inline, or
  // collapsed into the OverflowNav "more" menu when the navbar runs out of
  // horizontal space (e.g. when a feature flag adds an extra item). Try inline
  // first; if it isn't visible, open the overflow menu and retry. Only fails if
  // the link is reachable via neither.
  async waitForNavElementVisible(selector: string) {
    logUsingLastSection(`Waiting nav element visible (inline or overflow) ${selector}`);
    const element = this.page.locator(selector).first();
    try {
      await element.waitFor({ state: 'visible', timeout: SHORT_TIMEOUT });
      return;
    } catch {
      const overflowButton = this.page.getByRole('button', { name: /^More (project|organisation|environment) pages$/ }).filter({ visible: true }).first();
      if (await overflowButton.isVisible()) {
        await overflowButton.click();
      }
      await element.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    }
  }

  async waitForElementNotClickable(selector: string) {
    logUsingLastSection(`Waiting element not clickable ${selector}`);
    const element = this.page.locator(selector).first();
    await element.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await expect(element).toBeDisabled();
  }

  async waitForElementClickable(selector: string) {
    logUsingLastSection(`Waiting element clickable ${selector}`);
    const element = this.page.locator(selector).first();
    await element.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await expect(element).toBeEnabled();
  }

  async navigateToSegment(name: string) {
    const segmentList = this.page.locator('#segment-list');
    const segmentElement = segmentList.locator('[data-test^="segment-"][data-test$="-name"]').filter({ hasText: name }).first();
    await segmentElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await segmentElement.scrollIntoViewIfNeeded();
    await segmentElement.click();
  }

  async waitForElementNotExist(selector: string) {
    logUsingLastSection(`Waiting element not exist ${selector}`);
    await expect(this.page.locator(selector)).toHaveCount(0, { timeout: 10000 });
  }

  async waitForModalToClose() {
    await this.waitForElementNotExist('.modal-backdrop');
  }

  async waitForPageFullyLoaded() {
    await this.page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {
      // Silently continue if timeout - DOM might already be loaded
    });
  }

  async waitForToastsToClear() {
    await expect(this.page.locator('.toast-message')).toHaveCount(0, { timeout: LONG_TIMEOUT });
  }

  async waitForToast() {
    await this.waitForElementVisible('.toast-message', LONG_TIMEOUT);
    await this.waitForToastsToClear();
  }

  async getInputValue(selector: string): Promise<string> {
    const element = this.page.locator(selector).first();
    await element.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    return await element.inputValue();
  }

  async scrollBy(x: number, y: number) {
    await this.page.evaluate(({ x, y }) => {
      window.scrollBy(x, y);
    }, { x, y });
  }

  async gotoFeatures() {
    await this.click('#features-link');
    await this.waitForElementVisible('#show-create-feature-btn');
    await this.waitForPageFullyLoaded();
  }

  async click(selector: string) {
    await this.waitForElementVisible(selector);
    const element = this.page.locator(selector).first();
    await expect(element).toBeAttached({ timeout: LONG_TIMEOUT });
    try {
      await element.scrollIntoViewIfNeeded();
    } catch {
      // Element may have been re-rendered, re-query and retry
      await expect(this.page.locator(selector).first()).toBeAttached({ timeout: LONG_TIMEOUT });
      await this.page.locator(selector).first().scrollIntoViewIfNeeded();
    }
    await expect(this.page.locator(selector).first()).toBeEnabled({ timeout: LONG_TIMEOUT });
    await this.page.locator(selector).first().click();
  }

  async clickByText(text: string, element: string = 'button') {
    logUsingLastSection(`Click by text ${text} ${element}`);
    const selector = this.page.locator(element).filter({ hasText: text }).first();
    await selector.scrollIntoViewIfNeeded();
    await expect(selector).toBeEnabled({ timeout: 5000 });
    await selector.hover();
    await selector.click();
  }

  async gotoSegments() {
    await this.click('#segments-link');
    await this.waitForElementVisible(byId('show-create-segment-btn'));
  }

  async gotoProject(projectName: string) {
    logUsingLastSection(`Navigate to project: ${projectName}`);
    // Use exact text matching (quoted string) to avoid substring matches like "Test Project" matching "My Test Project 2"
    const projectLink = this.page.locator('a').filter({ has: this.page.locator(`text="${projectName}"`) }).first();
    await projectLink.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await projectLink.click();
    // Cards go to /project/:id, which redirects to an environment page
    await this.page.waitForURL(/\/project\/\d+\/environment\//, { timeout: LONG_TIMEOUT });
    await this.waitForPageFullyLoaded();
  }

  // Reuses the session saved in global setup when there is one, so most
  // logins skip the form. Login itself is covered by login-test.
  async login(
    email: string = process.env.E2E_USER || '',
    password: string = process.env.E2E_PASS || '',
  ) {
    const session = readSession(email, password);
    if (!session) {
      await this.loginWithForm(email, password);
      return;
    }
    const context = this.page.context();
    await context.clearCookies();
    await context.addCookies(session.cookies);
    await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
    await this.waitForLoggedIn();
  }

  async loginWithForm(email: string, password: string) {
    for (let i = 0; i < 3; i++) {
      if (this.page.url().includes('/login')) break;
      try {
        await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
      } catch {
        // Navigation may be interrupted by a redirect, retry
      }
    }
    // Wait for both fields to be visible
    await this.waitForElementVisible('[name="email"]');
    await this.waitForElementVisible('[name="password"]');
    await this.setText('[name="email"]', email);
    await this.setText('[name="password"]', password);
    await this.click('#login-btn');
    await this.waitForLoggedIn();
  }

  private async waitForLoggedIn() {
    // Wait for navigation to complete - either to an organization or create page
    await this.page.waitForURL((url) => {
      return url.pathname.includes('/organisation/') || url.pathname.includes('/create');
    }, { timeout: LONG_TIMEOUT });

    // Check if we're on the create page (no organizations)
    const currentUrl = this.page.url();
    if (currentUrl.includes('/create')) {
      // User has no organizations, we're on the create page
      log('User has no organizations, on create page');
    } else {
      // Wait for the project manage widget to be present and projects to load
      await this.waitForElementVisible('#project-manage-widget');
    }
    // Wait for loading to complete - either project list or no projects message appears
    await this.page.waitForFunction(() => {
      const widget = document.querySelector('#project-manage-widget');
      if (!widget) return true; // If no widget, we're on create page - that's ok
      // Check if loader is gone and content is visible
      const hasLoader = widget.querySelector('.centered-container .loader');
      return !hasLoader;
    }, { timeout: LONG_TIMEOUT });
  }

  async gotoAccountSettings() {
    const flagsmith = await getFlagsmith()
    const hasPersonas = flagsmith.hasFeature('persona_based_views')
    await this.click('#account-settings-link');
    if (hasPersonas) {
      await this.click('#account-settings');
    }
  }

  async logout() {
    try {
      await this.gotoAccountSettings();
      await this.click('#logout-link');
      await this.waitForElementVisible('#login-page');
    } catch (e) {
      console.log('Could not log out:', e);
    }
  }

  async assertTextContent(selector: string, expectedText: string) {
    await expect(this.page.locator(selector)).toContainText(expectedText);
  }

  // Add client script for error logging
  async addErrorLogging() {
    await this.page.addInitScript(() => {
      window.addEventListener('error', (e) => {
        console.error('Page error:', e.message, e.filename, e.lineno, e.colno);
      });
      window.addEventListener('unhandledrejection', (e) => {
        console.error('Unhandled promise rejection:', e.reason);
      });
    });
  }

  // Navigate to traits page for a specific user
  async gotoTraits(identifier: string) {
    await this.click('#features-link');
    await this.click('#users-link');
    const userRow = this.page.locator('[data-test^="user-item-"]').filter({ hasText: identifier }).first();
    await userRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await userRow.locator('a').first().click();
    await this.page.waitForLoadState('networkidle');
    await this.waitForElementVisible('#add-trait');
  }

  // Navigate to a user
  async goToUser(identifier: string) {
    await this.click('#features-link');
    await this.click('#users-link');
    const userRow = this.page.locator('[data-test^="user-item-"]').filter({ hasText: identifier }).first();
    await userRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await userRow.locator('a').first().click();
  }

  // Navigate to a feature
  async gotoFeature(name: string) {
    const featureRow = this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${name}")`)
    }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await featureRow.dispatchEvent('click');
    await this.waitForElementVisible('#create-feature-modal');
    await this.waitForElementVisible(this.featureValueField());
  }

  // Create a feature
  async createFeature({ name, value, description = 'description' }: { name: string, value?: string | boolean | number, description?: string }) {
    await this.gotoFeatures();
    await this.click('#show-create-feature-btn');
    await this.setText(byId('featureID'), name);
    await this.setText(byId('featureDesc'), description);
    if (value) {
      await this.click(byId('toggle-feature-button'));
    }
    await this.click(byId('create-feature-btn'));
    await this.waitForElementVisible(byId('update-feature-btn'), LONG_TIMEOUT);
    // Wait for feature to appear in the list behind the modal before closing
    const featureElement = this.page.locator('[data-test^="feature-item-"]', { hasText: name }).first();
    await featureElement.waitFor({ state: 'attached', timeout: LONG_TIMEOUT });
    await this.closeModal();
    await featureElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  // Create a remote config
  async createRemoteConfig({ name, value, description = 'description', defaultOff, mvs = [] }: { name: string, value: string | number | boolean, description?: string, defaultOff?: boolean, mvs?: MultiVariate[] }) {
    const expectedValue = typeof value === 'string' ? `"${value}"` : `${value}`;
    await this.gotoFeatures();
    await this.click('#show-create-feature-btn');
    await this.setText(byId('featureID'), name);
    await this.setText(this.featureValueField(), `${value}`);
    await this.setText(byId('featureDesc'), description);
    if (!defaultOff) {
      await this.click(byId('toggle-feature-button'));
    }
    for (let i = 0; i < mvs.length; i++) {
      const v = mvs[i];
      await this.click(byId('add-variation'));
      await this.page.waitForTimeout(200);
      await this.setText(this.variationValueField(i), v.value);
      await this.setText(byId(`featureVariationWeight${v.value}`), `${v.weight}`);
      await this.page.waitForTimeout(100);
    }
    await this.click(byId('create-feature-btn'));
    const timeout = mvs.length > 0 ? 45000 : 20000;
    await this.waitForElementVisible(byId('update-feature-btn'), timeout);
    // Wait for feature to appear in the list behind the modal before closing
    const featureElement = this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${name}")`)
    }).first();
    await featureElement.waitFor({ state: 'attached', timeout });
    await this.closeModal();
    await featureElement.waitFor({ state: 'visible', timeout });
    const valueElement = featureElement.locator('[data-test^="feature-value-"]');
    await expect(valueElement).toHaveText(expectedValue, { timeout });
  }

  // Delete a feature
  async deleteFeature(name: string) {
    const index = await this.getFeatureIndexByName(name);
    await this.clickFeatureAction(name);
    await this.click(byId(`feature-remove-${index}`));
    await this.setText('[name="confirm-feature-name"]', name);
    await this.click('#confirm-remove-feature-btn');
    await this.waitForElementNotExist('.modal-open');
    await expect(this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${name}")`)
    })).toHaveCount(0, { timeout: LONG_TIMEOUT });
  }

  // Toggle a feature
  async toggleFeature(name: string, value: boolean) {
    const featureRow = this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${name}")`)
    }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    const currentState = value ? 'off' : 'on';
    const switchElement = featureRow.locator(`[data-test^="feature-switch-"][data-test$="-${currentState}"]`).first();
    await switchElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await switchElement.click();
    await this.click('#confirm-toggle-feature-btn');
    await this.waitForModalToClose();
    const newState = value ? 'on' : 'off';
    const newSwitchElement = featureRow.locator(`[data-test^="feature-switch-"][data-test$="-${newState}"]`).first();
    await newSwitchElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  // Create a trait
  async createTrait(name: string, value: string | boolean | number) {
    await this.click('#add-trait');
    await this.waitForElementVisible('#create-trait-modal');
    await this.setText('[name="traitID"]', name);
    await this.setText('[name="traitValue"]', `${value}`);
    await this.click('#create-trait-btn');
    await this.page.waitForTimeout(2000);
    await this.page.reload();
    const traitNameElement = this.page.locator('[class*="js-trait-key-"]').filter({ hasText: new RegExp(`^${name}$`) });
    await traitNameElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    const className = await traitNameElement.getAttribute('class');
    const index = className?.match(/js-trait-key-(\d+)/)?.[1];
    const expectedValue = typeof value === 'string' ? `"${value}"` : `${value}`;
    await expect(this.page.locator(byId(`user-trait-value-${index}`))).toContainText(expectedValue);
  }

  // Delete a trait
  async deleteTrait(name: string) {
    const traitElement = this.page.locator('[class*="js-trait-key-"]').filter({ hasText: new RegExp(`^${name}$`) });
    await traitElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    const className = await traitElement.getAttribute('class');
    const index = className?.match(/js-trait-key-(\d+)/)?.[1];
    await this.click(byId(`delete-user-trait-${index}`));
    await this.click('#confirm-btn-yes');
    await this.page.waitForFunction((traitName) => {
      const traitElements = document.querySelectorAll('[class*="js-trait-key-"]');
      for (const element of traitElements as any) {
        if (element.textContent?.trim() === traitName) {
          return false;
        }
      }
      return true;
    }, name, { timeout: LONG_TIMEOUT });
  }

  // Clone a segment
  async cloneSegment(name: string, clonedName: string) {
    const segmentRow = this.page.locator('.list-item').filter({ hasText: name }).first();
    const actionButton = segmentRow.getByRole('button', { exact: true, name: `More actions for ${name}` });
    await actionButton.click();
    const cloneButton = segmentRow.locator('[data-test^="segment-clone-"]');
    await cloneButton.click();
    await this.setText('[name="clone-segment-name"]', clonedName);
    await this.click('#confirm-clone-segment-btn');
    await this.page.locator('.list-item').filter({ hasText: clonedName }).first().waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  // Delete a segment
  async deleteSegment(name: string) {
    const segmentRow = this.page.locator('.list-item').filter({ hasText: name }).first();
    const actionButton = segmentRow.getByRole('button', { exact: true, name: `More actions for ${name}` });
    await actionButton.click();
    const removeButton = segmentRow.locator('[data-test^="segment-remove-"]');
    await removeButton.click();
    await this.setText('[name="confirm-segment-name"]', name);
    await this.click('#confirm-remove-segment-btn');
    await this.waitForModalToClose();
    await expect(this.page.locator('.list-item').filter({ hasText: name })).toHaveCount(0, { timeout: LONG_TIMEOUT });
  }

  // Close modal
  async closeModal() {
    log('Close Modal');
    // Click top-left (on modal backdrop) to close
    await this.page.mouse.click(10, 10);
    await this.waitForElementNotExist('.modal-open');
  }

  // Save feature segments
  async saveFeatureSegments() {
    await this.waitForToastsToClear();
    await this.click('#update-feature-segments-btn');
    await this.waitForToast();
    await this.closeModal();
    await this.waitForElementNotExist('#create-feature-modal');
  }

  // Wait and refresh
  async waitAndRefresh(waitFor: number = 3000) {
    await this.page.waitForTimeout(waitFor);
    await this.page.reload();
    await this.waitForPageFullyLoaded();
  }

  // Create a role
  async createRole(name: string, users: number[]) {
    await this.click(byId('tab-item-roles'));
    await this.click(byId('create-role'));
    await this.setText(byId('role-name'), name);
    await this.waitForToastsToClear();
    await this.click(byId('save-role'));
    await this.waitForToast();
    await this.closeModal();
    // Click on the role by its name
    const roleRow = this.page.locator('[data-test^="role-"]').filter({ hasText: name }).first();
    await roleRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await roleRow.click();
    // Wait for modal and General tab content to fully load before switching tabs
    await this.waitForElementVisible('.modal-open');
    await this.waitForElementVisible(byId('role-name'));
    await this.page.waitForLoadState('networkidle');
    await this.click(byId('members-tab'));
    await this.click(byId('assigned-users'));
    for (const userId of users) {
      await this.click(byId(`assignees-list-item-${userId}`));
    }
    await this.closeModal();
  }

  // The identity's values can lag a trait, override or segment change, so
  // reload until the expected value shows rather than reloading once.
  async assertUserFeatureValueAfterReload(name: string, expectedValue: string) {
    await expect(async () => {
      await this.page.reload();
      await this.waitForPageFullyLoaded();
      const featureRow = this.page.locator('[data-test^="user-feature-"]', { hasText: name }).first();
      await expect(featureRow.locator('[data-test^="user-feature-value-"]')).toHaveText(expectedValue, {
        timeout: SHORT_TIMEOUT,
      });
    }).toPass({ timeout: LONG_TIMEOUT * 2 });
  }

  // Assert user feature value
  async assertUserFeatureValue(name: string, expectedValue: string) {
    const featureRow = this.page.locator('[data-test^="user-feature-"]', { hasText: name }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    const valueElement = featureRow.locator('[data-test^="user-feature-value-"]');
    await expect(valueElement).toHaveText(expectedValue, { timeout: LONG_TIMEOUT });
  }

  // Wait for user feature switch state
  async waitForUserFeatureSwitch(name: string, state: 'on' | 'off') {
    const featureRow = this.page.locator('[data-test^="user-feature-"]', { hasText: name }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    const switchElement = featureRow.locator(`[data-test^="user-feature-switch-"][data-test$="-${state}"]`);
    await switchElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  // Click user feature switch
  async clickUserFeatureSwitch(name: string, state: 'on' | 'off') {
    const featureRow = this.page.locator('[data-test^="user-feature-"]', { hasText: name }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    const switchElement = featureRow.locator(`[data-test^="user-feature-switch-"][data-test$="-${state}"]`).first();
    await switchElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await switchElement.dispatchEvent('click');
  }

  // Click user feature (to open edit modal)
  async clickUserFeature(name: string) {
    const featureRow = this.page.locator('[data-test^="user-feature-"]', { hasText: name }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await featureRow.dispatchEvent('click');
  }

  // Assert input value
  async assertInputValue(selector: string, value: string) {
    await expect(this.page.locator(selector)).toHaveValue(value);
  }

  // Wait for feature switch state (in features list)
  async waitForFeatureSwitch(name: string, state: 'on' | 'off') {
    const featureRow = this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${name}")`)
    }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    const switchElement = featureRow.locator(`[data-test^="feature-switch-"][data-test$="-${state}"]`);
    await switchElement.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  // Delete segment from the segment detail page
  async deleteSegmentFromPage(name: string) {
    await this.click(byId('remove-segment-btn'));
    await this.setText('[name="confirm-segment-name"]', name);
    await this.click('#confirm-remove-segment-btn');
    await this.waitForModalToClose();
    await this.waitForElementVisible(byId('show-create-segment-btn'));
  }

  // Set segment rule
  async setSegmentRule(ruleIndex: number, orIndex: number, name: string, operator: string, value: string | number | boolean) {
    const ruleRow = this.page
      .locator('.panel-rule-wrapper')
      .nth(ruleIndex)
      .locator('.rule__row')
      .nth(orIndex);
    const propertySelect = ruleRow.getByRole('combobox', { name: 'Trait / Context value' });
    await propertySelect.click();
    await propertySelect.fill(name);
    await this.page.getByRole('option', { name, exact: true }).click();
    if (operator) {
      await ruleRow.getByRole('combobox', { name: 'Operator' }).click();
      await this.page
        .getByRole('option', {
          name: SEGMENT_OPERATOR_LABELS[operator] || operator,
          exact: true,
        })
        .click();
    }
    await this.waitForElementVisible(byId(`rule-${ruleIndex}-value-${orIndex}`));
    await this.setText(byId(`rule-${ruleIndex}-value-${orIndex}`), `${value}`);
  }

  // Create a segment
  async createSegment(
    name: string,
    rules?: Rule[],
    topLevelRuleType: 'ALL' | 'ANY' = 'ALL',
  ) {
    await this.click(byId('show-create-segment-btn'));
    const flagsmith = await getFlagsmith();
    const segmentSources = flagsmith.getValue(
      'create_segment_with_external_sources',
      {
        fallback: null,
        json: true,
      },
    );
    if (
      flagsmith.hasFeature('create_segment_with_external_sources') &&
      Array.isArray(segmentSources) &&
      segmentSources.some((source) => source?.visible !== false)
    ) {
      await this.click(byId('create-segment-manually'));
    }
    await this.setText(byId('segmentID'), name);
    if (flagsmith.hasFeature('segment_any_rule_type')) {
      await this.click(byId(`top-level-rule-type-${topLevelRuleType}`));
    }
    if (rules && rules.length > 0) {
      for (let x = 0; x < rules.length; x++) {
        const rule = rules[x];
        if (x > 0) {
          await this.click(byId('add-rule'));
          await this.waitForSegmentRule(x, 0);
        }
        await this.setSegmentRule(x, 0, rule.name, rule.operator, rule.value);
        if (rule.ors) {
          for (let orIndex = 0; orIndex < rule.ors.length; orIndex++) {
            const or = rule.ors[orIndex];
            await this.click(byId(`rule-${x}-or`));
            await this.waitForSegmentRule(x, orIndex + 1);
            await this.setSegmentRule(x, orIndex + 1, or.name, or.operator, or.value);
          }
        }
      }
    }
    await this.click(byId('create-segment'));
    await this.waitForModalToClose();
    const element = this.page.locator('[data-test^="segment-"][data-test$="-name"]').filter({ hasText: name });
    await element.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  private async waitForSegmentRule(ruleIndex: number, orIndex: number) {
    await this.page
      .locator('.panel-rule-wrapper')
      .nth(ruleIndex)
      .locator('.rule__row')
      .nth(orIndex)
      .getByRole('combobox', { name: 'Trait / Context value' })
      .waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  // Open segment override dropdown and select a segment
  // Pick the segment by name where other tests share the project, since the
  // option order then depends on what they created
  private async openSegmentOverride(index: number, segment: number | string = 0) {
    const dropdown = this.page.getByRole('combobox', { name: 'Segment' }).first();
    const isDropdownVisible = await dropdown.isVisible().catch(() => false);
    if (!isDropdownVisible) {
      await this.openFeatureTab('Segment Overrides');
    }
    await dropdown.click();
    const options = this.page.getByRole('option');
    const option = typeof segment === 'string' ? options.filter({ hasText: segment }).first() : options.nth(segment);
    await option.click();
    await this.waitForElementVisible(this.segmentOverrideValueField(index));
  }

  // Add segment override for boolean flags
  async addSegmentOverride(index: number, value: boolean, segment: number | string = 0, mvs: MultiVariate[] = []) {
    await this.openSegmentOverride(index, segment);
    if (mvs && mvs.length > 0) {
      for (const v of mvs) {
        const weightSelector = `.segment-overrides ${byId(`featureVariationWeight${v.value}`)}`;
        await this.waitForElementVisible(weightSelector);
        await this.setText(weightSelector, `${v.weight}`);
        await this.page.waitForTimeout(100);
      }
      await this.page.waitForTimeout(500);
    }
    if (value) {
      await this.click(byId(`segment-override-toggle-${index}`));
    }
  }

  // Add a remote config override for a segment picked by name, so other
  // segments in a shared project can't shift the selection
  async addSegmentOverrideConfigForSegment(segmentName: string, value: string) {
    await this.openFeatureTab('Segment Overrides');
    await this.page.getByRole('combobox', { name: 'Segment' }).first().click();
    await this.page
      .getByRole('option')
      .filter({ hasText: segmentName })
      .first()
      .click();
    await this.waitForElementVisible(this.segmentOverrideValueField(0));
    await this.setText(this.segmentOverrideValueField(0), value);
    await this.click(byId('segment-override-toggle-0'));
  }

  // Add segment override for remote configs
  async addSegmentOverrideConfig(index: number, value: string | number | boolean, segment: number | string = 0) {
    await this.openSegmentOverride(index, segment);
    await this.setText(this.segmentOverrideValueField(index), `${value}`);
    await this.click(byId(`segment-override-toggle-${index}`));
  }

  // Set segment override index (for reordering)
  async setSegmentOverrideIndex(index: number, newIndex: number) {
    await this.openFeatureTab('Segment Overrides');
    await this.setText(byId(`sort-${index}`), `${newIndex}`);
  }

  // Edit remote config
  async editRemoteConfig(featureName: string, value: string | number | boolean, toggleFeature: boolean = false, mvs: MultiVariate[] = []) {
    await this.gotoFeatures();
    const featureRow = this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${featureName}")`)
    }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await featureRow.dispatchEvent('click');
    await this.waitForElementVisible(byId('update-feature-btn'));
    if (value !== '') {
      await this.setText(this.featureValueField(), `${value}`);
    }
    if (mvs.length > 0) {
      await this.page.waitForTimeout(500);
      for (const v of mvs) {
        const selector = byId(`featureVariationWeight${v.value}`);
        await this.waitForElementVisible(selector);
        const input = this.page.locator(selector);
        await input.clear();
        await this.page.waitForTimeout(100);
        await input.fill(`${v.weight}`);
        await this.page.waitForTimeout(100);
        await input.blur();
        await this.page.waitForTimeout(500);
      }
    }
    if (toggleFeature) {
      await this.click(byId('toggle-feature-button'));
    }
    if (mvs.length > 0 || value !== '') {
      await this.page.waitForTimeout(1500);
    }
    await this.waitForToastsToClear();
    await this.click(byId('update-feature-btn'));
    await this.waitForToast();
    await this.closeModal();
    await this.waitForElementNotExist('#create-feature-modal');
  }

  // Edit a variant's label (the multivariate option key) and verify it persists
  async editVariantLabel(featureName: string, index: number, label: string) {
    await this.gotoFeatures();
    const featureRow = this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${featureName}")`)
    }).first();
    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await featureRow.dispatchEvent('click');
    await this.waitForElementVisible(byId('update-feature-btn'));
    await this.click(byId(`featureVariationKeyEdit${index}`));
    await this.setText(byId(`featureVariationKeyInput${index}`), label);
    await this.click(byId(`featureVariationKeySave${index}`));
    await expect(this.page.locator(byId(`featureVariationKey${index}`))).toHaveText(label);
    await this.waitForToastsToClear();
    await this.click(byId('update-feature-btn'));
    await this.waitForToast();
    await this.closeModal();
    await this.waitForElementNotExist('#create-feature-modal');
    // Reopen the feature and verify the label was saved
    await featureRow.dispatchEvent('click');
    await this.waitForElementVisible(byId('update-feature-btn'));
    await expect(this.page.locator(byId(`featureVariationKey${index}`))).toHaveText(label);
    await this.closeModal();
    await this.waitForElementNotExist('#create-feature-modal');
  }

  // Create an environment
  async createEnvironment(name: string) {
    await this.page.waitForLoadState('networkidle');
    await this.waitForElementVisible('[name="envName"]');
    const nameInput = this.page.locator('[name="envName"]').first();
    await nameInput.click();
    await nameInput.fill(name);
    await this.click('#create-env-btn');
    await this.waitForEnvironmentSelect();
  }

  private environmentSelect() {
    return this.page.getByRole('combobox', { name: 'Environment' });
  }

  async waitForEnvironmentSelect() {
    await this.environmentSelect().waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  async waitForSelectedEnvironment(name: string) {
    await expect(this.environmentSelect().locator('xpath=../..')).toContainText(name, {
      timeout: LONG_TIMEOUT,
    });
  }

  async selectEnvironment(name: string) {
    await this.environmentSelect().click();
    await this.page.getByRole('option', { name, exact: true }).click();
  }

  // Create a project of the test's own, so environments it changes can't
  // become the one other tests land on. Call it from the projects page,
  // where login lands.
  async createProject(name: string) {
    log(`Create project ${name}`);
    await this.click('.btn-project-create');
    await this.waitForElementVisible(byId('projectName'));
    await this.setText(byId('projectName'), name);
    await this.click(byId('create-project-btn'));
    await this.waitForElementVisible(byId('features-page'));
  }

  // Create organisation and project
  async createOrganisationAndProject(organisationName: string, projectName: string) {
    log('Create Organisation');
    await this.click(byId('home-link'));
    await this.click(byId('create-organisation-btn'));
    await this.setText('[name="orgName"]', organisationName);
    await this.click('#create-org-btn');
    await this.page.waitForURL(/\/organisation\/\d+/, { timeout: LONG_TIMEOUT });
    await this.waitForElementVisible(byId('project-manage-widget'));
    await this.page.waitForFunction(() => {
      const widget = document.querySelector('#project-manage-widget');
      if (!widget) return false;
      const hasLoader = widget.querySelector('.centered-container .loader');
      return !hasLoader;
    }, { timeout: LONG_TIMEOUT });

    log('Create Project');
    await this.click('.btn-project-create');
    await this.setText(byId('projectName'), projectName);
    await this.click(byId('create-project-btn'));
    await this.waitForElementVisible(byId('features-page'));
  }

  // Get text content of an element
  async getText(selector: string): Promise<string> {
    return await this.page.locator(selector).innerText();
  }

  // Parse try it results
  async parseTryItResults(): Promise<Record<string, any>> {
    const text = await this.getText('#try-it-results');
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error('Try it results are not valid JSON');
    }
  }

  // Click try-it and retry until the result contains the expected key with the expected value.
  // Uses waitForResponse to know when fresh data has arrived before reading results.
  async tryItExpect(key: string, field: string, expected: any, maxRetries: number = 10) {
    for (let i = 0; i < maxRetries; i++) {
      const responsePromise = this.page.waitForResponse(response =>
        response.url().includes('/flags/') && response.request().method() === 'GET'
      );
      await this.click('#try-it-btn');
      await responsePromise;
      await this.waitForElementVisible('#try-it-results');
      const json = await this.parseTryItResults();
      if (json[key] && json[key][field] === expected) {
        return json;
      }
      log(`Try-it attempt ${i + 1}: expected ${key}.${field}=${expected}, got ${JSON.stringify(json[key]?.[field])}. Retrying...`);
      await this.page.waitForTimeout(1000);
    }
    throw new Error(`Try-it failed after ${maxRetries} attempts: ${key}.${field} never became ${expected}`);
  }

  async openFeatureTab(name: string) {
    const label = new RegExp(`^${name}`);
    // A tab is a button; in the "More tabs" menu it is an option
    const tab = this.page
      .getByRole('button', { name: label })
      .or(this.page.getByRole('menuitemradio', { name: label }))
      .filter({ visible: true });
    if (!(await tab.count())) {
      await this.page.getByRole('button', { exact: true, name: 'More tabs' }).click();
    }
    await tab.first().click();
  }

  // Go to feature versions
  async goToFeatureVersions(featureName: string) {
    await this.gotoFeature(featureName);
    await this.openFeatureTab('History');
  }

  // Compare version
  async compareVersion(
    featureName: string,
    versionIndex: number,
    compareOption: 'LIVE' | 'PREVIOUS' | null,
    oldEnabled: boolean,
    newEnabled: boolean,
    oldValue?: any,
    newValue?: any,
  ) {
    await this.goToFeatureVersions(featureName);
    await this.click(byId(`history-item-${versionIndex}-compare`));
    if (compareOption) {
      const name = compareOption === 'LIVE' ? 'Live Version' : 'Previous Version';
      await this.page.getByRole('button', { exact: true, name }).filter({ visible: true }).click();
    }

    // Wait for comparison modal to fully load data
    await this.page.waitForTimeout(2000);

    // Use .first() to handle cases where multiple comparison modals might exist in DOM
    await expect(this.page.locator(byId('old-enabled')).first()).toHaveText(`${oldEnabled}`);
    await expect(this.page.locator(byId('new-enabled')).first()).toHaveText(`${newEnabled}`);
    if (oldValue !== undefined && newValue !== undefined) {
      await this.assertDiffString(
        // The value diff can sit in an inactive tab, e.g. when only variations changed.
        this.page
          .getByRole('group', { includeHidden: true, name: 'Value diff' })
          .first(),
        oldValue,
        newValue,
      );
    }
    await this.closeModal();
  }

  // Assert what a DiffString renders. Changed values are shown by
  // react-diff-viewer as a removed (`-`) line and an added (`+`) line.
  async assertDiffString(diff: Locator, oldValue: any, newValue: any) {
    const toText = (value: any) => (value === null ? '' : `${value}`);
    const oldText = toText(oldValue);
    const newText = toText(newValue);

    if (oldText === newText) {
      await expect(diff).toHaveText(oldText === '' ? 'No Value.' : oldText);
      return;
    }

    const removedLines = diff.locator('tr:has(td pre:text-is("-")) td:last-child');
    const addedLines = diff.locator('tr:has(td pre:text-is("+")) td:last-child');
    if (oldText === '') {
      await expect(removedLines).toHaveCount(0);
    } else {
      await expect(removedLines).toHaveText([oldText]);
    }
    if (newText === '') {
      await expect(addedLines).toHaveCount(0);
    } else {
      await expect(addedLines).toHaveText([newText]);
    }
  }

  // Assert number of versions
  async assertNumberOfVersions(featureName: string, versions: number) {
    await this.goToFeatureVersions(featureName);
    await this.waitForElementVisible(byId(`history-item-${versions - 2}-compare`));
    await this.closeModal();
  }

  // Get feature index by name
  async getFeatureIndexByName(featureName: string): Promise<number> {
    const featureRow = this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${featureName}")`)
    }).first();

    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });

    const dataTest = await featureRow.getAttribute('data-test');
    const index = dataTest?.match(/feature-item-(\d+)/)?.[1];

    if (!index) {
      throw new Error(`Could not find index for feature: ${featureName}`);
    }

    return parseInt(index, 10);
  }

  /**
   * Click a feature's action button (3-dot menu) and wait for the dropdown to open.
   *
   * This helper includes retry logic to handle a race condition in Firefox where
   * clicking the action button sometimes fails to open the dropdown menu. The issue
   * occurs due to a timing conflict between:
   * 1. Playwright's scroll-into-view behavior causing element instability
   * 2. The useOutsideClick hook listening for mouseup events
   * 3. React's state update after the button click
   *
   * When the element is "not stable" (moving due to scroll), Playwright waits and
   * retries. However, there's a small timing window where the click can complete
   * successfully (React receives the click event) but the dropdown immediately
   * closes due to a spurious outside-click detection.
   *
   * The retry mechanism works around this by:
   * 1. Attempting to click the action button
   * 2. Waiting briefly for the dropdown to appear
   * 3. If the dropdown doesn't appear, retrying the click (up to maxRetries times)
   */
  async clickFeatureAction(featureName: string, maxRetries: number = 3): Promise<void> {
    const actionButton = this.page.getByRole('button', { exact: true, name: `More actions for ${featureName}` });

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      logUsingLastSection(`Clicking feature action button (attempt ${attempt}/${maxRetries})`);

      await actionButton.scrollIntoViewIfNeeded();
      await actionButton.click();

      try {
        // Use a shorter timeout for the dropdown check since we'll retry if it fails
        await this.page.locator('.feature-action__list').first().waitFor({
          state: 'visible',
          timeout: 2000
        });
        // Dropdown appeared, we're done
        return;
      } catch {
        if (attempt === maxRetries) {
          // Final attempt failed, throw with helpful context
          throw new Error(
            `Feature action dropdown for "${featureName}" did not open after ${maxRetries} attempts. ` +
            `This may indicate a race condition with the useOutsideClick hook.`
          );
        }
        // Dropdown didn't appear, wait a moment before retrying
        logUsingLastSection(`Dropdown did not appear, retrying...`);
        await this.page.waitForTimeout(100);
      }
    }
  }

  // Wait for feature switch by name and state to be clickable or not clickable
  async waitForFeatureSwitchClickable(featureName: string, state: 'on' | 'off', clickable: boolean = true) {
    const featureRow = this.page.locator('[data-test^="feature-item-"]').filter({
      has: this.page.locator(`span:text-is("${featureName}")`)
    }).first();

    await featureRow.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });

    const element = featureRow.locator(`[data-test^="feature-switch-"][data-test$="-${state}"]`).first();
    await element.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    if (clickable) {
      await expect(element).toBeEnabled({ timeout: LONG_TIMEOUT });
    } else {
      await expect(element).toBeDisabled({ timeout: LONG_TIMEOUT });
    }
  }

  // Set user permission
  async setUserPermission(
    email: string,
    permission: string,
    entityName: string | null,
    entityLevel?: 'project' | 'environment' | 'organisation',
    parentName?: string,
  ) {
    const permissionsMap: Record<string, string> = {
      'APPROVE_CHANGE_REQUEST': 'environment',
      'CREATE_CHANGE_REQUEST': 'environment',
      'CREATE_ENVIRONMENT': 'project',
      'CREATE_FEATURE': 'project',
      'CREATE_PROJECT': 'organisation',
      'DELETE_FEATURE': 'project',
      'MANAGE_IDENTITIES': 'environment',
      'MANAGE_SEGMENTS': 'project',
      'MANAGE_SEGMENT_OVERRIDES': 'environment',
      'MANAGE_TAGS': 'project',
      'MANAGE_USERS': 'organisation',
      'MANAGE_USER_GROUPS': 'organisation',
      'UPDATE_FEATURE_STATE': 'environment',
      'VIEW_AUDIT_LOG': 'project',
      'VIEW_ENVIRONMENT': 'environment',
      'VIEW_IDENTITIES': 'environment',
      'VIEW_PROJECT': 'project',
    };
    await this.click(byId('users-and-permissions'));
    await this.click(byId(`user-${email}`));
    const level = permissionsMap[permission] || entityLevel;
    await this.click(byId(`${level}-permissions-tab`));
    if (parentName) {
      await this.page.getByRole('dialog').getByRole('combobox', { name: 'Project' }).click();
      await this.page.getByRole('option', { name: parentName, exact: true }).click();
    }
    if (entityName) {
      await this.click(byId(`permissions-${entityName.toLowerCase()}`));
    }
    // Wait for the permission save (POST/PUT) to commit before closing, so a later read can't race the grant.
    const savePromise = this.page.waitForResponse(
      (res) =>
        res.url().includes('/user-permissions/') &&
        ['POST', 'PUT'].includes(res.request().method()) &&
        res.ok(),
      { timeout: LONG_TIMEOUT },
    );
    if (permission === 'ADMIN') {
      await this.click(byId(`admin-switch-${level}`));
    } else {
      await this.click(byId(`permission-switch-${permission}`));
    }
    await savePromise;
    await this.closeModal();
  }

  // Create a tag
  async createTag(label: string, color: string = '#FF6B6B') {
    logUsingLastSection(`Creating tag: ${label}`);
    // Open a feature modal to access tag creation
    await this.click('#show-create-feature-btn');
    await this.waitForElementVisible('#create-feature-modal');

    // Click the "Add Tag" button to open tag interface
    await this.page.waitForLoadState('networkidle');
    const addTagButton = this.page.locator('button').filter({ hasText: 'Add Tag' });
    await addTagButton.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await addTagButton.scrollIntoViewIfNeeded();
    await addTagButton.click();

    // Wait for either the create tag modal or the "Add New Tag" button
    const addNewTagButton = this.page.locator('button').filter({ hasText: 'Add New Tag' });
    const tagLabelInput = this.page.locator(byId('tag-label'));

    // Wait for one of them to appear
    await Promise.race([
      addNewTagButton.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {}),
      tagLabelInput.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {})
    ]);

    // If "Add New Tag" button is visible, click it
    const hasAddNewTagButton = await addNewTagButton.isVisible().catch(() => false);
    if (hasAddNewTagButton) {
      await addNewTagButton.click();
    }

    // Fill in tag details
    await this.setText(byId('tag-label'), label);
    await this.page.waitForTimeout(300);

    // Click the first available color
    const firstColor = this.page.locator('.tag--select').first();
    await firstColor.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await firstColor.click();
    await this.page.waitForTimeout(300);

    // Save the tag
    const saveButton = this.page.locator('button').filter({ hasText: 'Save Tag' });
    await saveButton.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await expect(saveButton).toBeEnabled({ timeout: LONG_TIMEOUT });
    await saveButton.click();
    await this.page.waitForTimeout(1000);

    // Close the modals by clicking outside
    await this.closeModal();
  }

  // Add a tag to a feature (must be called when feature modal is open)
  async addTagToFeature(tagLabel: string) {
    logUsingLastSection(`Adding tag to feature: ${tagLabel}`);

    // Wait for feature modal to be visible
    await this.waitForElementVisible('#create-feature-modal');

    // Navigate to Settings tab
    const settingsTab = this.page.locator('[data-test="settings"]');
    const isSettingsVisible = await settingsTab.isVisible().catch(() => false);
    if (isSettingsVisible) {
      await settingsTab.click();
      await this.page.waitForTimeout(500);
    }

    // Click the "Add Tag" button to open tag selection
    const addTagButton = this.page.locator('button').filter({ hasText: 'Add Tag' });
    await addTagButton.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await addTagButton.scrollIntoViewIfNeeded();
    await addTagButton.click();

    // Wait for tag list to appear
    const tagList = this.page.locator('.tag-list');
    await tagList.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });

    // Find and click the tag using JavaScript to bypass visibility checks
    await this.page.evaluate((label) => {
      const tagList = document.querySelector('.tag-list');
      if (!tagList) return false;

      // Find the element containing the tag text
      const elements = Array.from(tagList.querySelectorAll('*'));
      const tagElement = elements.find(el =>
        el.textContent?.trim() === label || el.textContent?.includes(label)
      );

      if (tagElement) {
        // Scroll it into view within the container
        tagElement.scrollIntoView({ block: 'center', behavior: 'auto' });

        // Find the clickable parent (usually has cursor:pointer or is a checkbox)
        let clickable = tagElement;
        let current = tagElement;
        while (current && current !== tagList) {
          const style = window.getComputedStyle(current);
          if (style.cursor === 'pointer' || current.tagName === 'INPUT') {
            clickable = current;
            break;
          }
          current = current.parentElement;
        }

        // Click it
        clickable.click();
        return true;
      }
      return false;
    }, tagLabel);
  }

  // Archive a feature (must be called when feature modal is open)
  async archiveFeature() {
    logUsingLastSection('Archiving feature');

    // Wait for feature modal to be visible
    await this.waitForElementVisible('#create-feature-modal');

    // Navigate to Settings tab if not already there
    const settingsTab = this.page.locator('[data-test="settings"]');
    const isVisible = await settingsTab.isVisible().catch(() => false);
    if (isVisible) {
      await settingsTab.click();
      await this.page.waitForTimeout(500);
    }

    // Find the switch button with role="switch" near the "Archived" text
    const archiveSwitch = this.page.locator('button[role="switch"]').filter({
      has: this.page.locator('text=/Archived/i')
    }).or(
      this.page.locator('.setting').filter({ hasText: /Archived/i }).locator('button[role="switch"]')
    ).first();

    await archiveSwitch.scrollIntoViewIfNeeded();
    await archiveSwitch.click();

    // Save the feature settings - use the visible Update button
    const updateButton = this.page.locator(byId('update-feature-btn')).filter({ hasText: 'Update Settings' });
    await updateButton.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await updateButton.click();
  }

  // Navigate to a project by name
  // Navigate to change requests page
  async gotoChangeRequests() {
    log('Navigate to change requests');
    await this.click('#change-requests-link');
  }

  // Create a change request from feature modal
  async createChangeRequest(
    title: string,
    description: string,
    {
      openWith = '#update-feature-btn',
      scheduleFor,
    }: {
      // The tab's save button, e.g. '#update-feature-segments-btn'
      openWith?: string;
      // A date in the picker's format, e.g. 'January 1, 2099 12:00 PM'
      scheduleFor?: string;
    } = {},
  ) {
    log(`Create change request: ${title}`);

    // Click the update/create change request button
    // When four-eyes is enabled, this button says "Create Change Request"
    await this.click(openWith);
    await this.page.waitForTimeout(1000);

    // Fill in title using placeholder
    const titleField = this.page.locator('input[placeholder="My Change Request"]');
    await titleField.waitFor({ state: 'visible' });
    await titleField.fill(title);

    // Fill in description using placeholder
    const descField = this.page.locator('textarea[placeholder="Add an optional description..."]');
    await descField.fill(description);

    if (scheduleFor) {
      const scheduleField = this.page.getByLabel('Schedule Change');
      await scheduleField.fill(scheduleFor);
      await scheduleField.press('Enter');
      await this.page
        .getByText('This change will be scheduled to go live at')
        .waitFor({ state: 'visible' });
    } else {
      // The date picker needs to be set - click on it to trigger current date/time
      // Find the date input and click it
      const dateInput = this.page.locator('.react-datepicker__input-container input').first();
      await dateInput.click();
      await this.page.waitForTimeout(300);

      // Click "Now" or today's date to set it
      // The datepicker should appear - click on today
      const todayButton = this.page.locator('.react-datepicker__today-button, .react-datepicker__day--today').first();
      await todayButton.click();
      await this.page.waitForTimeout(500);
    }

    // Click create/save button - look for enabled button
    const saveButton = this.page.locator('button').filter({ hasText: /Save|Create/ }).filter({ hasNotText: 'Cancel' }).last();
    await saveButton.waitFor({ state: 'visible' });

    // Wait for button to be enabled
    await expect(saveButton).toBeEnabled({ timeout: 5000 });
    await this.waitForToastsToClear();
    await saveButton.click();

    await this.waitForToast();
  }

  // Save an open change request's edits from its feature modal
  async updateChangeRequest() {
    log('Update change request');
    await this.click('#update-feature-btn');
    const updateButton = this.page.getByRole('button', { name: 'Update', exact: true });
    await updateButton.waitFor({ state: 'visible' });
    await this.waitForToastsToClear();
    await updateButton.click();
    // Checked before it clears, as waitForToast waits for it to go
    await expect(
      this.page.locator('.toast-message').filter({ hasText: /Updated Change Request #\d+/ }),
    ).toBeVisible({ timeout: LONG_TIMEOUT });
    await this.waitForToastsToClear();
  }

  // Open the feature modal for an unapproved change request, from its page
  async editChangeRequest() {
    log('Edit change request');
    await this.page.getByRole('button', { name: 'Edit', exact: true }).click();
    await this.waitForElementVisible('#create-feature-modal');
  }

  // Enable feature versioning for the current environment
  async enableFeatureVersioning() {
    log('Enable feature versioning');
    await this.click('#env-settings-link');
    await this.click(byId('enable-versioning'));
    await this.click('#confirm-btn-yes');
    // Feature versioning is enabled asynchronously on the backend
    await this.waitForElementVisible(byId('feature-versioning-enabled'));
    await this.waitForElementVisible('.toast-message');
    await this.waitForToastsToClear();
  }

  // Open a change request from the list
  async openChangeRequest(index: number = 0) {
    log(`Open change request at index ${index}`);
    await this.waitForElementVisible('.list-item.clickable');
    const changeRequestItem = this.page.locator('.list-item.clickable').nth(index);
    await changeRequestItem.click();
  }

  // Approve a change request
  async approveChangeRequest() {
    log('Approve change request');
    await this.click(byId('approve-change-request-btn'));
    // Wait for button state to change to verify approval
    await this.page.locator('button:has-text("Approved")').waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  // Publish a change request
  async publishChangeRequest() {
    log('Publish change request');
    await this.click(byId('publish-change-request-btn'));
    await this.click('#confirm-btn-yes'); // Confirm publish
    // Wait for "Committed at" text to appear to verify publish succeeded
    await this.page.locator('text=/Committed at/').waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
  }

  // Enable change requests for an environment
  async enableChangeRequests(minimumApprovals: number = 1) {
    log(`Enable change requests with ${minimumApprovals} approval(s) for environment`);

    // Navigate to environment settings
    await this.click('#env-settings-link');
    await this.page.waitForTimeout(500);

    // Wait for the settings page to load
    await this.waitForElementVisible('h5:has-text("Feature Change Requests")');

    // Get all visible switches - Feature Change Requests should be the last visible one
    const allSwitches = this.page.locator('button[role="switch"]:visible');
    const switchCount = await allSwitches.count();
    log(`Found ${switchCount} visible switches on page`);

    const changeRequestToggle = allSwitches.last();

    // Check if it's already on by checking aria-checked attribute
    const isChecked = await changeRequestToggle.getAttribute('aria-checked');
    log(`Change request toggle aria-checked: "${isChecked}"`);

    // Click if it's off
    if (isChecked !== 'true') {
      log('Clicking change request toggle to turn ON');
      await changeRequestToggle.scrollIntoViewIfNeeded();
      await changeRequestToggle.click({ force: true });
      await this.page.waitForTimeout(2000);

      // Log new state
      const newChecked = await changeRequestToggle.getAttribute('aria-checked');
      log(`After click, aria-checked: "${newChecked}"`);
    } else {
      log('Toggle already ON, skipping click');
    }

    // Set minimum approvals - the input appears after toggling on
    const approvalInput = this.page.locator('input[placeholder="Minimum number of approvals"]');
    await approvalInput.waitFor({ state: 'visible', timeout: LONG_TIMEOUT });
    await approvalInput.fill(minimumApprovals.toString());

    // Save environment settings
    await this.waitForToastsToClear();
    await this.click('#save-env-btn');
    await this.waitForToast();
    await this.page.waitForTimeout(1000);
  }

  // Verify change request count
  async assertChangeRequestCount(count: number) {
    log(`Assert change request count: ${count}`);
    if (count === 0) {
      await this.page.waitForTimeout(1000);
      const changeRequests = this.page.locator('.change-request-item');
      await expect(changeRequests).toHaveCount(0);
    } else {
      await this.waitForElementVisible('.change-request-item');
      const changeRequests = this.page.locator('.change-request-item');
      await expect(changeRequests).toHaveCount(count);
    }
  }
}

// Export a factory function to create helpers for a page
// Returns an object with all methods bound to the instance so destructuring works
export function createHelpers(page: Page): E2EHelpers {
  const instance = new E2EHelpers(page);
  // Auto-bind all methods so destructuring works
  const proto = Object.getPrototypeOf(instance);
  const methodNames = Object.getOwnPropertyNames(proto).filter(
    name => name !== 'constructor' && typeof (instance as any)[name] === 'function'
  );
  const helpers: Record<string, any> = {};
  for (const name of methodNames) {
    helpers[name] = (instance as any)[name].bind(instance);
  }
  return helpers as E2EHelpers;
}

