<script setup lang="ts">
import { computed, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import type { IdentitySource } from '../api/identitySource.ts';
import { mergeLicenseClasses } from '../composables/dataTerms.ts';
import { isDescribed } from '../composables/tickerDetailLines.ts';
import { useAction } from '../composables/useAction.ts';
import { useTickerDetails } from '../composables/useTickerDetails.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import CompanyAboutSection from './CompanyAboutSection.vue';
import CurrentDetails from './CurrentDetails.vue';
import DataTermsLine from './DataTermsLine.vue';
import ScreenState from './ScreenState.vue';
import TickerDetailLines from './TickerDetailLines.vue';

// The body of the details panel for a ticker (D285, D290, D291, D292, D303). A
// ticker with no stored profile offers "Look up"; a stored profile shows its
// checked date and offers nothing. A lookup only happens when the user chooses
// it.
const props = defineProps<{ source: IdentitySource }>();
// A lookup stored or changed the current profile.
const emit = defineEmits<{ profileChanged: [] }>();

const { t } = useMessages();
const engine = useEngine();
const { details, reload, showProfile } = useTickerDetails(() => props.source);
const lookup = useAction();

async function lookUp(): Promise<void> {
  const result = await lookup.run(() =>
    engine.identities.lookUp(props.source.ticker),
  );
  if (result?.ok) {
    showProfile(result.value);
    emit('profileChanged');
  }
}

// One line for the profile and the company details together (D628).
const aboutClasses = ref<readonly string[]>([]);
const dataTermClasses = computed(() =>
  mergeLicenseClasses(
    details.value.kind === 'described'
      ? details.value.lines.licenseClasses
      : [],
    aboutClasses.value,
  ),
);

const canLookUp = computed(
  () => props.source.kind === 'currentProfile' && details.value.kind === 'none',
);
</script>

<template>
  <p v-if="details.kind === 'loading'">{{ t('common.loading') }}</p>
  <ScreenState
    v-else-if="details.kind === 'error'"
    :state="{ kind: 'error', error: details.error }"
    @retry="reload()"
  />
  <p v-else-if="details.kind === 'none'">
    {{ t('tickerDetails.noneStored', { ticker: source.ticker }) }}
  </p>
  <template v-else>
    <TickerDetailLines
      v-if="isDescribed(details.lines) || details.lines.stamp !== null"
      :lines="details.lines"
    />
    <p v-if="!isDescribed(details.lines)">
      {{
        t(
          details.current
            ? 'tickerDetails.noneDescribed'
            : 'tickerDetails.noneKept',
          { ticker: source.ticker },
        )
      }}
    </p>
  </template>
  <DataTermsLine :classes="dataTermClasses" />
  <p v-if="canLookUp" class="actions">
    <button
      type="button"
      class="primary"
      :aria-disabled="lookup.pending.value ? 'true' : 'false'"
      @click="lookUp()"
    >
      {{
        lookup.pending.value
          ? t('tickerDetails.lookingUp')
          : t('tickerDetails.lookUp')
      }}
    </button>
  </p>
  <div v-if="lookup.failure.value !== null" role="alert">
    <ActionFailure :error="lookup.failure.value" @retry="lookUp()" />
  </div>
  <!-- A saved run's own part shows only what the run recorded; today's profile
       and company details sit apart under Current details (D416, D420). -->
  <CurrentDetails
    v-if="source.kind === 'runIdentity'"
    :ticker="source.ticker"
    :run-id="source.runId"
  />
  <CompanyAboutSection
    v-if="source.kind === 'currentProfile'"
    :source="source"
    :identity-missing="canLookUp"
    @look-up-identity="lookUp()"
    @classes-changed="(classes) => (aboutClasses = classes)"
  />
</template>

<style scoped>
.actions {
  margin-block-start: var(--space-3);
}
</style>
