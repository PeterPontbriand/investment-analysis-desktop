// The explanation of a run that has no number, against a real engine (GUI.5a1):
// what the run detail screen shows under the headline is compared with what
// the engine serves for the same run. Nothing here hard-codes provider data.
// See README.md in this folder.
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import { expect, openApp, test } from './real-engine.ts';

const noProviders = 'The data providers cannot be reached from this machine.';
const ticker = 'NTR.TO';

type RunDocument = {
  explanation: components['schemas']['ExplanationPart'] | null;
};

test.describe('the explanation of a run with no number', () => {
  test('shows the parts the engine serves for the run, and its term', async ({
    page,
    engine,
  }) => {
    test.skip(!engine.providers, noProviders);
    // The command ends with a failure code when the run has no number; the
    // run is saved all the same.
    await engine.cli(['graham-number', ticker, '--save-run']);
    const runs = await engine.get<components['schemas']['RunsListDocument']>(
      `/v1/runs?ticker=${ticker}`,
    );
    const id = runs.body.items[0]?.analysis_run_id;
    expect(id, `the engine saved no run of ${ticker}`).toBeDefined();
    const document = (await engine.get<RunDocument>(`/v1/runs/${id}`)).body;
    const explanation = document.explanation;
    // The engine explains a run it could not give a number for.
    expect(explanation, 'the engine served no explanation').not.toBeNull();

    await openApp(page, engine);
    await page
      .getByRole('navigation', { name: en.nav.label })
      .getByRole('link', { name: en.nav.runs })
      .click();
    await page
      .locator('tbody tr')
      .filter({ hasText: ticker })
      .locator('th a')
      .first()
      .click();
    const section = page.locator('section[aria-labelledby="run-explanation"]');
    await expect(section).toBeVisible();
    const parts = [
      [en.runDetail.explanation.needs, explanation!.needs],
      [en.runDetail.explanation.found, explanation!.found],
      [en.runDetail.explanation.whyNoNumber, explanation!.why_no_number],
      [en.runDetail.explanation.youCan, explanation!.you_can],
    ].filter((part): part is [string, string] => part[1] !== null);
    await expect(section.locator('dt')).toHaveText(parts.map((p) => p[0]));
    await expect(section.locator('dd')).toHaveText(parts.map((p) => p[1]));

    // The heading opens the term the engine names for the explanation.
    const termName = await engine.termById(explanation!.term);
    await section.getByRole('heading').getByRole('button').click();
    await expect(page.locator('#details-panel')).toContainText(termName);
  });
});
