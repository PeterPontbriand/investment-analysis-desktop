<script setup lang="ts">
import PanelSection from '../components/PanelSection.vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useEngine } from '../api/engine.ts';
import { desktopGuide } from '../api/desktopGuide.ts';
import {
  focusHelpTarget,
  groupElementId,
  sectionElementId,
} from '../api/helpLinks.ts';
import { searchHelp, type SearchGuide } from '../api/helpSearch.ts';
import { useScreenData } from '../api/useScreenData.ts';
import ScreenState from '../components/ScreenState.vue';
import TermTrigger from '../components/TermTrigger.vue';
import { useMessages } from '../i18n/index.ts';
import { registerScreen } from '../composables/useTrail.ts';

// The engine's guides and glossary (D369), from the cached help index.
const { t } = useMessages();
const route = useRoute();
const engine = useEngine();
const { state, reload } = useScreenData(
  () => engine.terms.helpIndex(),
  ['help'],
);

// An address that names a group shows that group, on load and whenever the
// hash changes. The route object is shared, and changes before the screen goes.
watch(
  [state, () => route.hash],
  () => {
    if (
      state.value.kind === 'ready' &&
      route.name === 'help' &&
      route.hash !== ''
    )
      focusHelpTarget(route.hash);
  },
  { flush: 'post' },
);

// The Help search (D613, D614). The terms come from the cached help index. The
// guides' text loads once, when the person first types, and the engine's
// guides that fail to load leave the other results in place.
//
// The words are in the screen's address, so a crumb comes back to the results.
const router = useRouter();
const wordsOf = (value: unknown): string =>
  typeof value === 'string' ? value : '';
const query = ref(wordsOf(route.query.q));
watch(query, (text) => {
  if (text !== wordsOf(route.query.q))
    void router.replace({
      name: 'help',
      query: text === '' ? {} : { q: text },
    });
});
watch(
  () => route.query.q,
  (value) => {
    if (route.name === 'help') query.value = wordsOf(value);
  },
);
const engineGuides = ref<SearchGuide[]>([]);
const guidesLoad = ref<'idle' | 'loading' | 'done'>('idle');
const guidesFailed = ref(false);

async function loadGuides(): Promise<void> {
  if (guidesLoad.value !== 'idle' || state.value.kind !== 'ready') return;
  guidesLoad.value = 'loading';
  const documents = state.value.data.data.documents;
  const loaded = await Promise.allSettled(
    documents.map((document) => engine.terms.helpDocument(document.id)),
  );
  engineGuides.value = loaded.flatMap((result, index) => {
    const guide = result.status === 'fulfilled' ? result.value : null;
    return guide === null
      ? []
      : [
          {
            id: documents[index]?.id ?? null,
            title: guide.data.title,
            introduction: guide.data.introduction,
            sections: guide.data.sections,
          },
        ];
  });
  guidesFailed.value = loaded.some((result) => result.status === 'rejected');
  guidesLoad.value = 'done';
}

watch(
  [query, state],
  ([text]) => {
    if (text.trim() !== '') void loadGuides();
  },
  { immediate: true },
);

const searching = computed(() => query.value.trim() !== '');
const results = computed(() =>
  state.value.kind !== 'ready'
    ? null
    : searchHelp(
        query.value,
        state.value.data.data.groups.flatMap((group) => group.terms),
        [{ id: null, ...desktopGuide }, ...engineGuides.value],
      ),
);

// The trail's label for this screen (D382); it has no screen above it.
registerScreen({
  label: () =>
    searching.value
      ? t('help.searchCrumb', { words: query.value.trim() })
      : t('nav.help'),
  parents: () => [],
});
</script>

<template>
  <h1>{{ t('nav.help') }}</h1>
  <PanelSection v-if="state.kind !== 'ready'" heading-id="help-guides">
    <template #title>{{ t('help.guides') }}</template>
    <ul>
      <li>
        <RouterLink :to="{ name: 'help-desktop-guide' }" lang="en">{{
          desktopGuide.title
        }}</RouterLink>
      </li>
    </ul>
  </PanelSection>
  <ScreenState v-if="state.kind !== 'ready'" :state="state" @retry="reload()" />
  <template v-else>
    <form class="search" role="search" @submit.prevent>
      <label for="help-search">{{ t('help.searchLabel') }}</label>
      <input
        id="help-search"
        v-model="query"
        type="search"
        autocomplete="off"
      />
    </form>
    <template v-if="searching && results !== null">
      <p role="status">
        <template v-if="guidesLoad === 'loading'">{{
          t('help.searchLoading')
        }}</template>
        <template v-else-if="results.total === 0">{{
          t('help.searchNone')
        }}</template>
        <template v-else-if="results.hidden > 0">{{
          t('help.searchMore', { count: results.hidden })
        }}</template>
      </p>
      <p v-if="guidesFailed && guidesLoad === 'done'">
        {{ t('help.searchGuideFailed') }}
      </p>
      <PanelSection
        v-if="results.guides.length > 0"
        heading-id="help-hits-guides"
      >
        <template #title>{{ t('help.searchGuides') }}</template>
        <ul class="hits">
          <li
            v-for="hit in results.guides"
            :key="`${hit.guideId}/${hit.sectionId}`"
          >
            <RouterLink
              :to="
                hit.guideId === null
                  ? {
                      name: 'help-desktop-guide',
                      hash:
                        hit.sectionId === null
                          ? ''
                          : `#${sectionElementId(hit.sectionId)}`,
                    }
                  : {
                      name: 'help-document',
                      params: { documentId: hit.guideId },
                      hash:
                        hit.sectionId === null
                          ? ''
                          : `#${sectionElementId(hit.sectionId)}`,
                    }
              "
              >{{ hit.guideTitle
              }}<template v-if="hit.sectionId !== null">
                · {{ hit.heading }}</template
              ></RouterLink
            >
            <p>{{ hit.extract }}</p>
          </li>
        </ul>
      </PanelSection>
      <PanelSection
        v-if="results.terms.length > 0"
        heading-id="help-hits-terms"
      >
        <template #title>{{ t('help.searchTerms') }}</template>
        <ul class="hits">
          <li v-for="hit in results.terms" :key="hit.termId">
            <TermTrigger :term-id="hit.termId" :name="hit.name">{{
              hit.name
            }}</TermTrigger>
            <p>{{ hit.extract }}</p>
          </li>
        </ul>
      </PanelSection>
    </template>
    <PanelSection v-if="!searching" heading-id="help-guides">
      <template #title>{{ t('help.guides') }}</template>
      <ul :lang="state.data.contentLanguage ?? undefined">
        <li>
          <RouterLink :to="{ name: 'help-desktop-guide' }" lang="en">{{
            desktopGuide.title
          }}</RouterLink>
        </li>
        <li v-for="guide in state.data.data.documents" :key="guide.id">
          <RouterLink
            :to="{ name: 'help-document', params: { documentId: guide.id } }"
            >{{ guide.title }}</RouterLink
          >
        </li>
      </ul>
    </PanelSection>
    <PanelSection
      v-for="group in searching ? [] : state.data.data.groups"
      :key="group.id"
      :heading-id="groupElementId(group.id)"
      focusable
      :lang="state.data.contentLanguage ?? undefined"
    >
      <template #title>{{ group.title }}</template>
      <ul class="terms">
        <li v-for="term in group.terms" :key="term.id">
          <TermTrigger :term-id="term.id" :name="term.name">{{
            term.name
          }}</TermTrigger>
        </li>
      </ul>
    </PanelSection>
  </template>
</template>

<style scoped>
.search {
  margin-block-end: var(--space-3);
}

.search input {
  display: block;
  inline-size: 100%;
  max-inline-size: 28rem;
}

.hits {
  list-style: none;
  padding-inline-start: 0;
}

.hits p {
  margin-block: 0 var(--space-2);
}

/* Each item has the indent, so the bullets of every column have their room. */
.terms {
  columns: 16rem;
  padding-inline-start: 0;
}

.terms li {
  break-inside: avoid;
  margin-inline-start: 2.5rem;
}

/* A name that wraps starts beside its bullet. */
.terms :deep(.term-trigger) {
  vertical-align: top;
}
</style>
