// The prices of the watchlist screen (GUI.5n, D652 to D669), against the
// engine mock. Every price here is synthetic.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
  engineUrl,
  mockEngine,
  showWatchlists,
  watchlistReply,
  type Handler,
} from './engine-mock.ts';
import * as actions from '../fixtures/api/actions.ts';
import {
  infoWithPrices,
  priceItem,
  pricesReply,
} from '../fixtures/api/prices.ts';
import { failure, ok, type Reply } from '../fixtures/api/server.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

test.use({ allowedHttpStatuses: [400, 503] });

// Core holds ACME with no date, ACME as of 2025-12-31 and ZED as of
// 2026-10-30. This is what the mock engine answers for each request group.
const answers: Record<string, ReturnType<typeof priceItem>[]> = {
  current: [priceItem('ACME', 48.12)],
  '2025-12-31': [priceItem('ACME', 41.5, { price_date: '2025-12-31' })],
  '2026-10-30': [
    priceItem('ZED', 1234.5, {
      quote_currency: 'GBp',
      price_date: '2026-10-29',
      reason_code: 'earlier_session',
      quote_freshness: 'historical',
    }),
  ],
};

type Call = { asOf: string | null; tickers: string | null; age: string | null };

function engine(
  calls: Call[],
  options: {
    prices?: boolean;
    reply?: (call: Call) => Reply | undefined;
  } = {},
): Handler {
  return (url) => {
    if (url.pathname === '/v1/info' && options.prices !== false)
      return ok(infoWithPrices);
    if (url.pathname !== '/v1/prices') return undefined;
    const call: Call = {
      asOf: url.searchParams.get('as_of'),
      tickers: url.searchParams.get('tickers'),
      age: url.searchParams.get('max_age_seconds'),
    };
    calls.push(call);
    return (
      options.reply?.(call) ??
      pricesReply(answers[call.asOf ?? 'current'] ?? [], call.asOf)
    );
  };
}

async function openCore(page: Page, handler: Handler) {
  const mock = await mockEngine(page, handler);
  await page.goto(engineUrl);
  await showWatchlists(page);
  await page.getByRole('link', { name: 'Core' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Core');
  return mock;
}

const panel = (page: Page) => page.locator('#details-panel');
const rows = (page: Page) =>
  page.getByRole('table').first().locator('tbody tr');
const priceText = (number: string, currency: string) =>
  en.prices.amount.replace('{number}', number).replace('{currency}', currency);

test.describe('prices on the watchlist screen', () => {
  test('shows a price in each row, asked for in groups: current first, then each day', async ({
    page,
  }) => {
    const calls: Call[] = [];
    await openCore(page, engine(calls));
    await expect(
      page.getByRole('columnheader', { name: en.watchlist.columns.price }),
    ).toBeVisible();
    await expect(rows(page).nth(0)).toContainText(priceText('48.12', 'USD'));
    await expect(rows(page).nth(1)).toContainText(priceText('41.50', 'USD'));
    await expect(rows(page).nth(2)).toContainText(priceText('1,234.50', 'GBp'));
    // The close of an earlier session says so (D654).
    await expect(rows(page).nth(2)).toContainText(
      en.prices.closeOf.replace('{date}', 'Oct 29, 2026'),
    );
    await expect(rows(page).nth(1)).not.toContainText(
      en.prices.closeOf.replace('{date}', ''),
    );
    expect(calls).toEqual([
      { asOf: null, tickers: 'ACME', age: null },
      { asOf: '2025-12-31', tickers: 'ACME', age: null },
      { asOf: '2026-10-30', tickers: 'ZED', age: null },
    ]);
  });

  test('gives one price to two rows with the same ticker and no date', async ({
    page,
  }) => {
    const calls: Call[] = [];
    await openCore(page, engine(calls));
    await expect(rows(page).nth(0)).toContainText('48.12');
    // ACME is asked for twice only because its two entries ask for different
    // days, never twice for the same day.
    expect(calls.filter((call) => call.asOf === null)).toHaveLength(1);
  });

  test('shows the summary line, and the data terms with the source name', async ({
    page,
  }) => {
    const calls: Call[] = [];
    await openCore(page, engine(calls));
    const [before, after] = en.prices.summary.split('{time}');
    const escape = (text: string) =>
      text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await expect(page.locator('.summary').first()).toHaveText(
      new RegExp(`^${escape(before ?? '')}.+${escape(after ?? '')}$`),
    );
    await expect(page.locator('.data-terms')).toHaveText(
      `${en.dataTerms.label} ${en.dataTerms.personalUseOnly}${en.dataTerms.end} ${en.dataTerms.sources} Yahoo Finance${en.dataTerms.end}`,
    );
  });

  test('opens the details of a price in the details panel', async ({
    page,
  }) => {
    const calls: Call[] = [];
    await openCore(page, engine(calls));
    await page
      .getByRole('button', { name: priceText('1,234.50', 'GBp') })
      .click();
    await expect(panel(page)).toContainText(
      en.prices.panelTitle.replace('{ticker}', 'ZED'),
    );
    await expect(panel(page)).toContainText(priceText('1,234.50', 'GBp'));
    await expect(panel(page)).toContainText(en.prices.closeOfLabel);
    await expect(panel(page)).toContainText('Oct 29, 2026');
    await expect(panel(page)).toContainText(en.prices.retrievedAt);
    await expect(panel(page)).toContainText('Yahoo Finance');
  });

  test('shows a missing price as the engine words it, never as zero', async ({
    page,
  }) => {
    const calls: Call[] = [];
    await openCore(
      page,
      engine(calls, {
        reply: (call) =>
          call.asOf === null
            ? pricesReply([
                priceItem('ACME', null, {
                  reason_code: 'provider_no_data',
                  reason: 'The data source has no price for ACME.',
                }),
              ])
            : undefined,
      }),
    );
    await expect(rows(page).nth(0)).toContainText('Price Unavailable');
    await expect(rows(page).nth(0)).not.toContainText('0.00');
    await rows(page)
      .nth(0)
      .getByRole('button', { name: 'Price Unavailable' })
      .click();
    await expect(panel(page)).toContainText(
      'The data source has no price for ACME.',
    );
  });

  test('shows a pill for a current price that is not recent', async ({
    page,
  }) => {
    const calls: Call[] = [];
    await openCore(
      page,
      engine(calls, {
        reply: (call) =>
          call.asOf === null
            ? pricesReply([
                priceItem('ACME', 48.12, { quote_freshness: 'expired' }),
              ])
            : undefined,
      }),
    );
    await expect(rows(page).nth(0)).toContainText('Expired Quote');
    // A recent price and an as-of price show no pill.
    await expect(rows(page).nth(1)).not.toContainText('Quote');
    await expect(rows(page).nth(2)).not.toContainText('Quote');
  });

  test('sends no price request after an entry is removed, and the other rows keep their prices', async ({
    page,
  }) => {
    const calls: Call[] = [];
    const prices = engine(calls);
    let removed = false;
    await openCore(page, async (url, request) => {
      if (request.method === 'DELETE') {
        removed = true;
        return ok(actions.removal(1));
      }
      return (
        (await prices(url, request)) ??
        (removed
          ? watchlistReply(url, request.method, actions.afterRemoval)
          : undefined)
      );
    });
    await expect(rows(page).nth(2)).toContainText('1,234.50');
    const before = calls.length;
    await page
      .getByRole('button', {
        name: en.watchlist.removeEntry
          .replace('{index}', '1')
          .replace('{ticker}', 'ACME')
          .replace('{strategy}', 'Momentum'),
      })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.watchlist.removeAction })
      .click();
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).nth(0)).toContainText('41.50');
    await expect(rows(page).nth(1)).toContainText('1,234.50');
    expect(calls).toHaveLength(before);
  });

  test('"Update prices" asks again for current prices, accepting a price at most 60 seconds old', async ({
    page,
  }) => {
    const calls: Call[] = [];
    await openCore(page, engine(calls));
    await expect(rows(page).nth(2)).toContainText('1,234.50');
    await page.getByRole('button', { name: en.prices.update }).click();
    await expect.poll(() => calls.length).toBe(6);
    expect(calls.slice(3)).toEqual([
      { asOf: null, tickers: 'ACME', age: '60' },
      { asOf: '2025-12-31', tickers: 'ACME', age: null },
      { asOf: '2026-10-30', tickers: 'ZED', age: null },
    ]);
    await expect(rows(page).nth(0)).toContainText('48.12');
  });

  test('"Update prices" keeps every price on screen until its own answer replaces it', async ({
    page,
  }) => {
    const calls: Call[] = [];
    let release: () => void = () => undefined;
    let hold = false;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const prices = engine(calls, {
      reply: (call) =>
        call.asOf === null && call.age === '60'
          ? pricesReply([priceItem('ACME', 49.99)])
          : undefined,
    });
    await openCore(page, async (url, request) => {
      if (hold && url.pathname === '/v1/prices') await held;
      return prices(url, request);
    });
    await expect(rows(page).nth(2)).toContainText('1,234.50');
    hold = true;
    await page.getByRole('button', { name: en.prices.update }).click();
    // While the requests wait, the old prices stay and no row changes size.
    await expect(rows(page).nth(0)).toContainText('48.12');
    await expect(rows(page).nth(2)).toContainText('1,234.50');
    await expect(page.locator('.placeholder')).toHaveCount(0);
    release();
    await expect(rows(page).nth(0)).toContainText('49.99');
    await expect(rows(page).nth(2)).toContainText('1,234.50');
  });

  test('shows a failed request in the notification block and asks again with "Try again"', async ({
    page,
  }) => {
    const calls: Call[] = [];
    let broken = true;
    await openCore(
      page,
      engine(calls, {
        reply: (call) =>
          broken && call.asOf === '2026-10-30'
            ? failure(400, 'invalid_parameter', 'The date is later than today.')
            : undefined,
      }),
    );
    const notice = page.getByRole('status').filter({
      hasText: en.prices.failed,
    });
    await expect(notice).toContainText('The date is later than today.');
    // The requests after the failed one are still sent, and the table works.
    await expect(rows(page).nth(0)).toContainText('48.12');
    await expect(rows(page).nth(2)).not.toContainText('1,234.50');
    await expect(page.locator('.summary')).toHaveCount(0);
    broken = false;
    await notice.getByRole('button', { name: en.common.tryAgain }).click();
    await expect(rows(page).nth(2)).toContainText('1,234.50');
    await expect(notice).toHaveCount(0);
  });

  test('shows no column and sends no request to an engine without prices', async ({
    page,
  }) => {
    const calls: Call[] = [];
    await openCore(page, engine(calls, { prices: false }));
    await expect(rows(page)).toHaveCount(3);
    await expect(
      page.getByRole('columnheader', { name: en.watchlist.columns.price }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: en.prices.update }),
    ).toHaveCount(0);
    expect(calls).toEqual([]);
  });

  test('the price column has no sort button', async ({ page }) => {
    await openCore(page, engine([]));
    const header = page.getByRole('columnheader', {
      name: en.watchlist.columns.price,
    });
    await expect(header).toBeVisible();
    await expect(header.getByRole('button', { name: /sort/i })).toHaveCount(0);
  });
});
