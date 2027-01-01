<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue';
import PanelSection from '../components/PanelSection.vue';
import { appVersion, sandboxMode } from '../appVersion.ts';
import { useScreenData } from '../api/useScreenData.ts';
import ScreenState from '../components/ScreenState.vue';
import { formatList } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import { registerScreen } from '../composables/useTrail.ts';

const { t, locale } = useMessages();
const { state, reload } = useScreenData((client) => client.get('/v1/info'), []);

// The trail's label for this screen (D382); it has no screen above it.
registerScreen({ label: () => t('nav.about'), parents: () => [] });
</script>

<template>
  <h1>{{ t('nav.about') }}</h1>
  <PanelSection heading-id="app-heading">
    <template #title>{{ t('about.app.heading') }}</template>
    <div class="lead">
      <AppIcon />
      <p>{{ t('about.app.intro') }}</p>
    </div>
    <dl>
      <dt>{{ t('about.app.labels.version') }}</dt>
      <dd>{{ appVersion }}</dd>
      <dt>{{ t('about.app.labels.mode') }}</dt>
      <dd>
        {{
          sandboxMode ? t('about.app.mode.sandbox') : t('about.app.mode.normal')
        }}
      </dd>
      <dt>{{ t('about.app.labels.license') }}</dt>
      <dd>{{ t('about.app.license') }}</dd>
    </dl>
  </PanelSection>
  <PanelSection heading-id="engine-heading">
    <template #title>{{ t('engine.heading') }}</template>
    <ScreenState
      v-if="state.kind !== 'ready'"
      :state="state"
      @retry="reload()"
    />
    <dl v-else>
      <dt>{{ t('engine.labels.version') }}</dt>
      <dd>{{ state.data.data.engine_version }}</dd>
      <dt>{{ t('engine.labels.apiVersions') }}</dt>
      <dd>{{ formatList(locale, state.data.data.api_versions) }}</dd>
      <dt>{{ t('engine.labels.schemaVersion') }}</dt>
      <dd>{{ state.data.data.schema_version }}</dd>
      <dt>{{ t('engine.labels.secIdentity') }}</dt>
      <dd>
        {{
          state.data.data.sec_identity_configured
            ? t('engine.secIdentity.configured')
            : t('engine.secIdentity.notConfigured')
        }}
      </dd>
      <dt>{{ t('engine.labels.languages') }}</dt>
      <dd :lang="state.data.contentLanguage ?? undefined">
        {{
          formatList(
            locale,
            state.data.data.locales.map((item) => item.name),
          )
        }}
      </dd>
    </dl>
  </PanelSection>
</template>

<style scoped>
.lead {
  align-items: flex-start;
  display: flex;
  gap: var(--space-3);
}

.lead p {
  margin-block-start: 0;
}

.lead .app-icon {
  block-size: 4rem;
  inline-size: 4rem;
}

dt {
  font-weight: var(--font-weight-medium);
}

dd {
  margin-block-end: var(--space-3);
  margin-inline-start: 0;
}
</style>
