import { test, expect } from '../test-setup';
import {
  byId,
  createHelpers,
  getFlagsmith,
  log,
  visualSnapshot,
} from '../helpers';
import { E2E_ONBOARDING_RELOAD_USER, PASSWORD } from '../config';

// The onboarding flow (the new_flow arm of onboarding_new_flow), at
// /getting-started. Pins the variant instead of reading the real flag, so this
// runs whatever the experiment is set to.
test.describe('Onboarding', () => {
  test('New user connects via the onboarding flow, after a reload before the organisation exists @oss', async ({
    page,
  }, testInfo) => {
    const { addErrorLogging, click, setText, waitForElementVisible } =
      createHelpers(page);
    const flagsmith = await getFlagsmith();

    await addErrorLogging();

    // Flagsmith-on-Flagsmith requests carry the environment key header; the
    // app's own API calls don't.
    await page.route('**/identities/', async (route) => {
      if (!route.request().headers()['x-environment-key']) {
        return route.fallback();
      }
      const response = await route.fetch();
      const json = await response.json();
      json.flags = (json.flags ?? []).map((flag) =>
        flag.feature?.name === 'onboarding_new_flow'
          ? { ...flag, enabled: true, variant: 'new_flow' }
          : flag,
      );
      await route.fulfill({ json, response });
    });

    // Fail the first organisation create, so the reload below happens while
    // the user still has no organisation. That used to send the user to
    // /create, and onboarding then made a second organisation.
    const createOrganisation = '**/api/v1/organisations/';
    await page.route(createOrganisation, (route) =>
      route.request().method() === 'POST' ? route.abort() : route.fallback(),
    );

    // Drive the verify console's real first-evaluation signal: Edge
    // reports to Core, which the page polls at onboarding-status/. Flip
    // firstEvaluated to simulate that landing (there's no real SDK eval here).
    let firstEvaluated = false;
    await page.route(/onboarding-status\//, (route) =>
      route.fulfill({
        json: {
          first_evaluated_at: firstEvaluated ? '2024-01-01T00:00:00Z' : null,
          first_evaluated_sdk_label: firstEvaluated ? 'flagsmith-js-sdk' : null,
        },
      }),
    );

    // A step heading means bootstrap settled (loader, then heading/error).
    const flowReady = async () =>
      page
        .getByRole('heading', { name: /Welcome|flip it/ })
        .first()
        .waitFor({ state: 'visible', timeout: 30000 });

    // The page polls every few seconds, so the strip turns live shortly after.
    const waitConnected = () =>
      expect(page.getByText(/You’re live/)).toBeVisible({
        timeout: 15000,
      });

    // The features page syncs the slideout state to the URL with
    // history.replace, which aborts a full navigation that is still in
    // flight - let the page settle and retry.
    const gotoOnboarding = async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          await page.goto('/getting-started');
          return;
        } catch (e) {
          if (attempt >= 2) throw e;
          await page.waitForTimeout(1000);
        }
      }
    };

    // A retry needs a user without an organisation, and the first attempt made
    // one, so each retry signs up its own user. Teardown only removes the base
    // user, so the retry address is unique per run.
    const email =
      testInfo.retry === 0
        ? E2E_ONBOARDING_RELOAD_USER
        : E2E_ONBOARDING_RELOAD_USER.replace(
            '@',
            `+retry${testInfo.retry}-${Date.now()}@`,
          );

    log('Sign up');
    await page.goto('/');
    await click(byId('jsSignup'));
    await waitForElementVisible(byId('firstName'));
    await setText(byId('firstName'), 'Bullet');
    await setText(byId('lastName'), 'Train');
    await setText(byId('email'), email);
    await setText(byId('password'), PASSWORD);
    const createAborted = page.waitForEvent('requestfailed', {
      predicate: (request) =>
        request.method() === 'POST' &&
        new URL(request.url()).pathname.endsWith('/organisations/'),
      timeout: 30000,
    });
    await click(byId('signup-btn'));

    // Don't navigate manually - a goto races the post-signup auth and bounces to
    // /?redirect=. The app routes a getting-started user here itself, so just wait.
    log('Land on the onboarding flow');
    await page.waitForURL((url) => url.pathname === '/getting-started', {
      timeout: 30000,
    });
    await createAborted;

    log('Reload before the organisation exists');
    await page.unroute(createOrganisation);
    await page.reload();
    await flowReady();
    expect(new URL(page.url()).pathname).toBe('/getting-started');

    log('Answer the role question and skip the goal');
    await page.getByText('Developer', { exact: true }).click();
    await expect(page.getByRole('radio', { name: /Developer/ })).toBeChecked();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page
      .getByRole('heading', { name: /get you live/ })
      .waitFor({ state: 'visible' });
    await visualSnapshot(page, 'onboarding-flow', testInfo);

    await expect(page.getByText('Listening for your app…')).toBeVisible();

    log('Copy the snippets');
    const copyInstall = page.getByRole('button', {
      name: 'Copy install command',
    });
    await copyInstall.click();
    await expect(copyInstall).toContainText('Copied');
    const copySnippet = page.getByRole('button', { name: 'Copy code snippet' });
    await copySnippet.click();
    await expect(copySnippet).toContainText('Copied');

    // Renaming lives on the install step, so it happens before connecting.
    // Names are immutable, so this deletes and recreates the flag.
    log('Rename the flag');
    const flagInput = page.getByLabel('Edit flag');
    await flagInput.fill('renamed_demo_flag');
    await flagInput.press('Enter');

    // Wait for the rename to persist before reloading - it's a delete + recreate,
    // and reloading too early aborts the requests. The toast fires once both land.
    await expect(page.getByText('Flag name updated')).toBeVisible({
      timeout: 20000,
    });

    // Reload to prove it persisted (bootstrap reuses the renamed flag).
    await page.reload();
    await flowReady();
    await expect(page.getByLabel('Edit flag')).toHaveValue('renamed_demo_flag');

    // The first evaluation lands; the page polls onboarding-status/ and moves
    // to the flip step on its own - no reload needed.
    log('First evaluation received, the strip turns live');
    firstEvaluated = true;
    await waitConnected();
    await expect(page.getByRole('heading', { name: /flip it/ })).toBeVisible();

    // Names the SDK that reported the evaluation, from the mocked
    // first_evaluated_sdk_label above.
    await expect(page.getByText(/flagsmith-js-sdk/)).toBeVisible();
    await visualSnapshot(page, 'onboarding-connected', testInfo);

    log('Toggle the flag');
    const flagSwitch = page.getByRole('switch', {
      name: 'Toggle renamed_demo_flag',
    });
    await expect(flagSwitch).toBeEnabled();
    const wasChecked = (await flagSwitch.getAttribute('class'))?.includes(
      'switch-checked',
    );
    // A failed save reverts the switch without an error, so check the save
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() !== 'GET' &&
        /\/(featurestates|versions)\//.test(response.url()),
    );
    await flagSwitch.click();
    expect((await saved).ok()).toBe(true);
    await expect(flagSwitch).toHaveClass(
      wasChecked ? /switch-unchecked/ : /switch-checked/,
    );

    // The next-quest cards show once connected, each deep-linking to the
    // flag's real config (nothing faked).
    log('Next-quest cards link to the real config');
    await expect(
      page.getByRole('heading', { name: 'Choose your next quest' }),
    ).toBeVisible();

    await page.getByRole('button', { name: /Gradual rollout/ }).click();
    // Gated on onboarding_rollout_quest: on, the quest modal opens first and
    // "Create a rollout segment" lands on the tab the card used to link to.
    if (flagsmith.hasFeature('onboarding_rollout_quest')) {
      await expect(
        page.getByRole('heading', { name: 'How to roll out gradually today' }),
      ).toBeVisible();
      await page
        .getByRole('button', { name: 'Create a rollout segment' })
        .click();
    }
    await expect(page).toHaveURL(
      /\/features\?feature=\d+&tab=segment-overrides/,
    );

    await gotoOnboarding();
    await flowReady();
    await waitConnected();
    await page.getByRole('button', { name: /Remote config/ }).click();
    await expect(page).toHaveURL(/\/features\?feature=\d+&tab=value/);

    await gotoOnboarding();
    await flowReady();
    await waitConnected();
    await page.getByRole('button', { name: /Experiment/ }).click();
    await expect(page).toHaveURL(/\/experiments$/);
  });
});
