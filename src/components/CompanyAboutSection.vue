<script setup lang="ts">
import { computed, useId, watch } from 'vue';
import type { CompanyAbout } from '../api/companyAbout.ts';
import { useEngine } from '../api/engine.ts';
import type { IdentitySource } from '../api/identitySource.ts';
import { useAction } from '../composables/useAction.ts';
import { useCompanyAbout } from '../composables/useCompanyAbout.ts';
import { formatCount, formatInstant } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import ClampedText from './ClampedText.vue';
import ExternalLink from './ExternalLink.vue';
import ScreenState from './ScreenState.vue';
import TermTrigger from './TermTrigger.vue';

// "About the company" in the ticker details panel (D416, D417): what the
// engine holds about the company of a current ticker, with when it was checked
// and which source gave it. Every value is shown as served; a missing field
// has no line. Opening the panel reads the stored details; the engine's data
// source is asked only when the user presses the button.
// With no identity stored, the button that looks the details up also asks the
// panel to look the identity up (D419): two independent requests.
const props = defineProps<{
  source: IdentitySource;
  identityMissing: boolean;
}>();
// The license classes of the stored details, for the panel's data terms line
// (D628); empty while nothing is stored.
const emit = defineEmits<{
  lookUpIdentity: [];
  classesChanged: [classes: readonly string[]];
}>();

const { t, locale } = useMessages();
const engine = useEngine();
const { state, noneFound, reload, show, showNoneFound } = useCompanyAbout(
  () => props.source,
);
const lookup = useAction();
const headingId = useId();

async function lookUp(): Promise<void> {
  if (props.identityMissing && state.value.kind === 'none')
    emit('lookUpIdentity');
  await lookUpDetails();
}

async function lookUpDetails(): Promise<void> {
  const result = await lookup.run(() =>
    engine.companyAbout.lookUp(props.source.ticker),
  );
  if (!result?.ok) return;
  if (result.value.kind === 'found') show(result.value.about);
  else showNoneFound();
}

const isEmpty = (about: CompanyAbout): boolean =>
  about.description === null &&
  about.website === null &&
  about.country === null &&
  about.employees === null &&
  about.chief_executive === null &&
  about.industry === null;

// What the engine holds stays shown when a lookup finds nothing: such a lookup
// leaves the stored record as it is.
const stored = computed(() =>
  state.value.kind === 'stored' ? state.value.about : null,
);
watch(
  stored,
  (about) => emit('classesChanged', about?.license_classes.document ?? []),
  { immediate: true },
);
const showsDetails = computed(
  () => stored.value !== null && !isEmpty(stored.value),
);
// A lookup found nothing, or what is stored holds no detail at all.
const showsNone = computed(
  () =>
    (state.value.kind === 'stored' || state.value.kind === 'none') &&
    (noneFound.value || !showsDetails.value),
);

// The opener allows https addresses only (D368): any other address is shown as
// text.
const isLink = (address: string): boolean => address.startsWith('https://');

const checked = computed(() => {
  const about = stored.value;
  if (about === null) return null;
  return t('companyAbout.checked', {
    date: formatInstant(locale.value, about.refreshed_at),
    source: engine.info.providerName(about.provider_id) ?? about.provider_id,
  });
});

const canAct = computed(
  () => state.value.kind === 'stored' || state.value.kind === 'none',
);
const actionLabel = computed(() => {
  if (lookup.pending.value) return t('companyAbout.lookingUp');
  return state.value.kind === 'stored'
    ? t('companyAbout.checkAgain')
    : t('companyAbout.lookUp');
});
</script>

<template>
  <section class="about" :aria-labelledby="headingId">
    <h3 :id="headingId">
      <TermTrigger term-id="company-about" :name="t('companyAbout.heading')">{{
        t('companyAbout.heading')
      }}</TermTrigger>
    </h3>
    <p v-if="state.kind === 'loading'">{{ t('common.loading') }}</p>
    <ScreenState
      v-else-if="state.kind === 'error'"
      :state="{ kind: 'error', error: state.error }"
      @retry="reload()"
    />
    <template v-else>
      <p v-if="showsDetails" class="stamp">
        <TermTrigger
          term-id="company-about"
          :name="t('companyAbout.heading')"
          >{{ t('companyAbout.currentNote') }}</TermTrigger
        >
      </p>
      <template v-if="showsDetails && stored !== null">
        <ClampedText
          v-if="stored.description !== null"
          :text="stored.description"
        />
        <dl class="fields">
          <template v-if="stored.website !== null">
            <dt>{{ t('companyAbout.website') }}</dt>
            <dd>
              <ExternalLink
                v-if="isLink(stored.website)"
                :href="stored.website"
                >{{ stored.website }}</ExternalLink
              >
              <template v-else>{{ stored.website }}</template>
            </dd>
          </template>
          <template v-if="stored.country !== null">
            <dt>{{ t('companyAbout.country') }}</dt>
            <dd>{{ stored.country }}</dd>
          </template>
          <template v-if="stored.employees !== null">
            <dt>{{ t('companyAbout.employees') }}</dt>
            <dd>{{ formatCount(locale, stored.employees) }}</dd>
          </template>
          <template v-if="stored.chief_executive !== null">
            <dt>{{ t('companyAbout.chiefExecutive') }}</dt>
            <dd>
              {{
                stored.chief_executive.title === null
                  ? stored.chief_executive.name
                  : t('companyAbout.chiefExecutiveWithTitle', {
                      name: stored.chief_executive.name,
                      title: stored.chief_executive.title,
                    })
              }}
            </dd>
          </template>
          <template v-if="stored.industry !== null">
            <dt>
              <TermTrigger
                term-id="company-industry"
                :name="t('companyAbout.industry')"
                >{{ t('companyAbout.industry') }}</TermTrigger
              >
            </dt>
            <dd>{{ stored.industry }}</dd>
          </template>
        </dl>
      </template>
      <p v-if="checked !== null" class="stamp">{{ checked }}</p>
      <p v-if="showsNone" class="none-found">
        {{ t('companyAbout.noneFound', { ticker: source.ticker }) }}
      </p>
      <p v-if="canAct" class="actions">
        <button
          type="button"
          :aria-disabled="lookup.pending.value ? 'true' : 'false'"
          @click="lookUp()"
        >
          {{ actionLabel }}
        </button>
      </p>
    </template>
    <div v-if="lookup.failure.value !== null" role="alert">
      <ActionFailure :error="lookup.failure.value" @retry="lookUpDetails()" />
    </div>
  </section>
</template>

<style scoped>
.about {
  border-block-start: var(--border-width) solid var(--color-border);
  margin-block-start: var(--space-4);
  padding-block-start: var(--space-3);
}

h3 {
  font-size: var(--font-size-body);
  margin-block: 0 var(--space-2);
}

.fields {
  display: grid;
  gap: var(--space-1) var(--space-3);
  grid-template-columns: max-content 1fr;
  margin-block: var(--space-3) 0;
}

.fields dt {
  color: var(--color-text-secondary);
}

.fields dd {
  margin: 0;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.stamp {
  color: var(--color-text-secondary);
  font-size: var(--font-size-small);
}

.actions {
  margin-block-start: var(--space-3);
}
</style>
