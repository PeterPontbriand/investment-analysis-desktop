<script setup lang="ts">
/* global HTMLElement -- DOM types; src/ configures no browser globals */
import { computed } from 'vue';
import { useEngine } from '../api/engine.ts';
import type { PriceCellState } from '../composables/useWatchlistPrices.ts';
import {
  isPanelOpenFor,
  panelId,
  togglePanel,
} from '../composables/useDetailsPanel.ts';
import { useResolvedName } from '../composables/useResolvedName.ts';
import { formatDate, formatPriceNumber } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import OutcomePill from './OutcomePill.vue';
import PriceDetails from './PriceDetails.vue';

// The price of one table row (D653 to D658): the number with its currency code
// as the engine writes it, a second line for a close from an earlier session,
// a caution pill for a current price that is not recent, and a caution pill in
// place of the number when the engine has no price. The price opens the
// price's details in the screen's one details panel (D657).
const props = defineProps<{
  ticker: string;
  asOf: string | null;
  cell: PriceCellState;
}>();

const { t, locale } = useMessages();
const engine = useEngine();
const owner = {};

const item = computed(() =>
  props.cell?.kind === 'item' ? props.cell.item : null,
);

const text = computed(() => {
  const price = item.value?.price;
  if (price === null || price === undefined) return null;
  const number = formatPriceNumber(locale.value, price);
  const currency = item.value?.quote_currency ?? null;
  return currency === null ? number : t('prices.amount', { number, currency });
});

const closeOf = computed(() =>
  item.value?.reason_code === 'earlier_session' && item.value.price_date
    ? t('prices.closeOf', {
        date: formatDate(locale.value, item.value.price_date),
      })
    : null,
);

// A current price that is not recent shows its freshness; an as-of price is
// `historical` and its date says which day it is from (D658).
const freshness = computed(() => {
  const status = item.value?.quote_freshness ?? null;
  return status === null ||
    status === 'recent_retrieval' ||
    status === 'historical'
    ? null
    : status;
});

const outcomeName = useResolvedName(
  () => engine.terms.term('PriceOutcome', item.value?.outcome ?? 'unavailable'),
  [() => item.value?.outcome],
);

const expanded = computed(() => isPanelOpenFor(owner));

function open(trigger: HTMLElement): void {
  if (item.value === null) return;
  togglePanel({
    owner,
    trigger,
    title: t('prices.panelTitle', { ticker: props.ticker }),
    body: PriceDetails,
    props: { item: item.value, asOf: props.asOf },
  });
}
</script>

<template>
  <span v-if="cell?.kind === 'loading'" class="placeholder" aria-busy="true"
    ><span class="visually-hidden">{{ t('prices.loading') }}</span></span
  >
  <template v-else-if="item !== null">
    <button
      v-if="item.outcome === 'ok' && text !== null"
      type="button"
      class="price"
      :aria-expanded="expanded ? 'true' : 'false'"
      :aria-controls="panelId"
      @click="open($event.currentTarget as HTMLElement)"
    >
      {{ text }}
    </button>
    <button
      v-else-if="outcomeName !== null"
      type="button"
      class="price"
      :aria-expanded="expanded ? 'true' : 'false'"
      :aria-controls="panelId"
      @click="open($event.currentTarget as HTMLElement)"
    >
      <OutcomePill
        :code="item.outcome"
        :label="outcomeName.text"
        tone="caution"
      />
    </button>
    <OutcomePill
      v-if="freshness !== null"
      :code="freshness"
      code-set="QuoteFreshnessStatus"
      tone="caution"
    />
    <span v-if="closeOf !== null" class="close-of">{{ closeOf }}</span>
  </template>
</template>

<style scoped>
.price {
  background: none;
  border: none;
  color: inherit;
  cursor: pointer;
  font: inherit;
  padding: 0;
  text-align: start;
  text-decoration: underline dotted currentcolor;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.2em;
}

.price:hover,
.price:focus-visible,
.price[aria-expanded='true'] {
  text-decoration-style: solid;
}

.close-of {
  color: var(--color-text-secondary);
  display: block;
  font-size: var(--font-size-small);
}

/* A moving bar stands in for a price on its way: no percentage. */
.placeholder {
  animation: price-pulse 1.2s ease-in-out infinite;
  background: var(--color-surface-raised);
  border-radius: var(--radius-control);
  display: inline-block;
  block-size: 1em;
  inline-size: 5em;
  vertical-align: middle;
}

@keyframes price-pulse {
  50% {
    opacity: 0.4;
  }
}

@media (prefers-reduced-motion: reduce) {
  .placeholder {
    animation: none;
  }
}
</style>
