<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useEngine } from '../api/engine.ts';
import type { PriceItem } from '../api/prices.ts';
import { mergeLicenseClasses } from '../composables/dataTerms.ts';
import {
  formatDate,
  formatInstant,
  formatPriceNumber,
} from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import DataTermsLine from './DataTermsLine.vue';
import TermName from './TermName.vue';
import VenueName from './VenueName.vue';

// The body of the details panel for one price (D657). Each line shows only
// what the engine gives; the words for the outcome, the freshness, the source
// and the reason are the engine's terms, never the application's.
const props = defineProps<{ item: PriceItem; asOf: string | null }>();

const { t, locale } = useMessages();
const engine = useEngine();

onMounted(() => {
  void engine.info.load().catch(() => {});
});

const amount = computed(() => {
  const price = props.item.price;
  if (price === null) return null;
  const number = formatPriceNumber(locale.value, price);
  return props.item.quote_currency === null
    ? number
    : t('prices.amount', { number, currency: props.item.quote_currency });
});

const requestedDay = computed(() =>
  props.asOf === null
    ? null
    : formatDate(locale.value, props.asOf.slice(0, 10)),
);

const source = computed(
  () =>
    engine.info.providerName(props.item.provider_id) ?? props.item.provider_id,
);

const classes = computed(() =>
  mergeLicenseClasses(props.item.license_classes.document),
);
</script>

<template>
  <dl class="lines">
    <template v-if="amount !== null">
      <dt>
        {{
          requestedDay === null
            ? t('prices.current')
            : t('prices.asOf', { date: requestedDay })
        }}
      </dt>
      <dd>{{ amount }}</dd>
    </template>
    <template v-if="requestedDay !== null && item.price_date !== null">
      <dt>{{ t('prices.closeOfLabel') }}</dt>
      <dd>{{ formatDate(locale, item.price_date) }}</dd>
    </template>
    <template v-if="item.retrieved_at !== null">
      <dt>{{ t('prices.retrievedAt') }}</dt>
      <dd>{{ formatInstant(locale, item.retrieved_at) }}</dd>
    </template>
    <template v-if="item.observed_at !== null">
      <dt>{{ t('prices.observedAt') }}</dt>
      <dd>{{ formatInstant(locale, item.observed_at) }}</dd>
    </template>
    <template v-if="item.quote_freshness !== null">
      <dt>{{ t('prices.freshness') }}</dt>
      <dd>
        <TermName
          code-set="QuoteFreshnessStatus"
          :code="item.quote_freshness"
        />
      </dd>
    </template>
    <template v-if="item.source !== null">
      <dt>{{ t('prices.source') }}</dt>
      <dd><TermName code-set="SourceKind" :code="item.source" /></dd>
    </template>
    <template v-if="item.listing_venue !== null">
      <dt>{{ t('prices.venue') }}</dt>
      <dd><VenueName :part="item.listing_venue" /></dd>
    </template>
    <dt>{{ t('prices.dataSource') }}</dt>
    <dd>{{ source }}</dd>
    <template v-if="item.reason_code !== null && item.outcome !== 'ok'">
      <dt>{{ t('prices.reason') }}</dt>
      <dd>
        <span v-if="item.reason !== null" class="reason">{{
          item.reason
        }}</span>
        <TermName code-set="PriceReasonCode" :code="item.reason_code" />
      </dd>
    </template>
  </dl>
  <DataTermsLine :classes="classes" />
</template>

<style scoped>
.lines {
  display: grid;
  gap: var(--space-1) var(--space-3);
  grid-template-columns: max-content 1fr;
  margin-block: 0 var(--space-3);
}

dt {
  color: var(--color-text-secondary);
}

dd {
  margin: 0;
}

.reason {
  display: block;
}
</style>
