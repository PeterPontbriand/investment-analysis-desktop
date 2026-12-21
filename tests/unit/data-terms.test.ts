import { describe, expect, it } from 'vitest';
import {
  licenseClassLabels,
  licenseClassOrder,
  mergeLicenseClasses,
  mergeProviderIds,
} from '../../src/composables/dataTerms.ts';
import { compareDataTerms } from '../../src/views/compareModel.ts';
import { coreComparison } from '../fixtures/api/compare.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

// D626, D627, D628, D629: the data terms line is built from what the engine
// serves, in the engine's order, and never guessed.
describe('merging license classes', () => {
  it('gives no class when no list holds one', () => {
    expect(mergeLicenseClasses()).toEqual([]);
    expect(mergeLicenseClasses([], null, undefined)).toEqual([]);
  });

  it('keeps one class once and puts several in the engine order', () => {
    expect(
      mergeLicenseClasses(
        ['user_supplied', 'personal_use_only'],
        ['open', 'personal_use_only'],
      ),
    ).toEqual(['open', 'personal_use_only', 'user_supplied']);
  });

  it('drops a class that the application does not know', () => {
    expect(mergeLicenseClasses(['open', 'public_domain'])).toEqual(['open']);
  });

  it('names every class with a message and an engine term', () => {
    for (const item of licenseClassOrder) {
      const label = licenseClassLabels[item];
      expect(label.term).toMatch(/^license-/);
      const [group, key] = label.message.split('.') as ['dataTerms', string];
      expect((en[group] as Record<string, string>)[key]).toBeTruthy();
    }
  });

  it('lists each provider once in the order first seen', () => {
    expect(mergeProviderIds(['sec', 'yahoo'], ['yahoo', 'boc'], null)).toEqual([
      'sec',
      'yahoo',
      'boc',
    ]);
  });
});

describe('the data terms of a comparison', () => {
  it('takes the classes of every cell and the providers of every run', () => {
    const document = structuredClone(coreComparison);
    const runs = document.rows.flatMap((row) =>
      row.entries.flatMap((entry) => (entry.run === null ? [] : [entry.run])),
    );
    const [first, second] = runs;
    first!.headline!.cells[0]!.license_classes = ['personal_use_only'];
    second!.headline!.cells[0]!.license_classes = ['open', 'personal_use_only'];
    first!.providers = ['yahoo'];
    second!.providers = ['yahoo', 'sec_edgar'];
    expect(compareDataTerms(document)).toEqual({
      classes: ['open', 'personal_use_only'],
      providers: ['yahoo', 'sec_edgar'],
    });
  });

  it('gives nothing for a comparison that holds no provider data', () => {
    expect(compareDataTerms(coreComparison).classes).toEqual([]);
  });
});
