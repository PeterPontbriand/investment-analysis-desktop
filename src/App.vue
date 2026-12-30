<script setup lang="ts">
/* global console, document, HTMLElement, KeyboardEvent, MutationObserver, ResizeObserver, window, CSSStyleSheet -- the browser's console and DOM types; src/ configures no browser globals */
import {
  computed,
  onBeforeUnmount,
  onErrorCaptured,
  onMounted,
  ref,
  watch,
} from 'vue';
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router';
import { useEngine } from './api/engine.ts';
import AppBreadcrumb from './components/AppBreadcrumb.vue';
import ConfirmDialog from './components/ConfirmDialog.vue';
import DataUpgrade from './components/DataUpgrade.vue';
import FirstRun from './components/FirstRun.vue';
import LearnMoreLink from './components/LearnMoreLink.vue';
import WorkspaceBanner from './components/WorkspaceBanner.vue';
import DetailsPanel from './components/DetailsPanel.vue';
import EngineSetup from './components/EngineSetup.vue';
import EngineStopped from './components/EngineStopped.vue';
import PreviewSwitch from './components/PreviewSwitch.vue';
import RefreshMarker from './components/RefreshMarker.vue';
import TryItPane from './components/TryItPane.vue';
import { openTryIt, tryItDocked, tryItPaneId } from './composables/useTryIt.ts';
import { closePanel } from './composables/useDetailsPanel.ts';
import {
  currentScreen,
  markSidebarNavigation,
  takeCrumbNavigation,
  trail,
} from './composables/useTrail.ts';
import { scrollToTop, setTrailBarMeasure } from './composables/useTrailBar.ts';
import { useMessages } from './i18n/index.ts';
import { firstRunDismissed, setFirstRunDismissed } from './preferences.ts';

const { t } = useMessages();
const route = useRoute();
const router = useRouter();
const engine = useEngine();

// Closing the window while a refresh runs asks first (D255). The question is
// the application's own dialog; with no refresh running the window closes.
// The shared service goes on with the refresh after the window closes, so it
// asks nothing (D534).
const closeAsked = ref(false);
engine.platform.onCloseRequested(() => {
  if (engine.keepsRunning.value) return false;
  if (!engine.follower.running.value) return false;
  closeAsked.value = true;
  return true;
});
// A refresh that ends while the question is open takes away its reason, so
// the window closes as if "Close" had been chosen (D264).
watch(
  () => engine.follower.running.value,
  (running) => {
    if (running || !closeAsked.value) return;
    closeAsked.value = false;
    void engine.platform.closeWindow();
  },
);

// The first-run screen (D448): shown when the engine says no SEC identity is in
// use and it was not left before. It stays up after a save, so the person sees
// what the engine stored, until they continue (D451).
const firstRunOpen = ref(false);
let firstRunClosed = false;
watch(
  [
    () => engine.secIdentity.document.value,
    () => engine.setup.value.kind,
    () => engine.info.supportsWorkspaces.value,
  ],
  ([document, setup, supported]) => {
    if (firstRunClosed || firstRunOpen.value) return;
    if (setup !== 'none' || supported !== true || document === null) return;
    if (document.sec_identity_configured || firstRunDismissed.value) return;
    firstRunOpen.value = true;
  },
  { immediate: true },
);
// After all data was removed the person is new again: the first-run screen
// shows once more (D483).
watch(
  () => engine.database.erased.value,
  () => {
    firstRunClosed = false;
    firstRunOpen.value = false;
  },
);

// The one-time update of the saved data (D475): shown in place of every
// screen until the person continues, so its result stays readable.
const upgradeOpen = ref(false);
watch(
  () => engine.database.upgradeNeeded.value,
  (needed) => {
    if (needed) upgradeOpen.value = true;
  },
  { immediate: true },
);
async function finishUpgrade(): Promise<void> {
  upgradeOpen.value = false;
  closePanel({ returnFocus: false });
  trail.value = [];
  // The Overview is the home screen (D569).
  await router.replace({ name: 'overview' });
}

async function finishFirstRun(screen: string): Promise<void> {
  firstRunClosed = true;
  firstRunOpen.value = false;
  setFirstRunDismissed();
  await router.replace({ name: screen });
}

// The window title says when the sample workspace is in use (D334).
watch(
  () => engine.workspace.active.value,
  (active) => {
    const title =
      active === 'sample'
        ? t('app.sampleName', { name: t('app.name') })
        : t('app.name');
    document.title = title;
    engine.platform.setWindowTitle(title).catch(() => {});
  },
);

// F1 opens a term's panel from a field (D328). A webview may answer F1 with
// a help page of its own, so the application keeps the key for itself.
function keepF1(event: KeyboardEvent): void {
  if (event.key === 'F1') event.preventDefault();
}
// A sample workspace removed with the command line shows when the window is
// used again (D455).
function readWorkspace(): void {
  if (engine.info.supportsWorkspaces.value === true)
    void engine.workspace.load().catch(() => {});
  // The data can have been changed with the command line too (D475).
  if (engine.database.supported.value === true && !upgradeOpen.value)
    void engine.database.load().catch(() => {});
}
onMounted(() => {
  document.addEventListener('keydown', keepF1);
  window.addEventListener('focus', readWorkspace);
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', keepF1);
  window.removeEventListener('focus', readWorkspace);
});

// A screen that fails to render is replaced by one message, and the navigation
// keeps working (D171). Going to another screen clears the message.
const renderFailed = ref(false);
onErrorCaptured((error) => {
  console.error(error);
  renderFailed.value = true;
  return false;
});
watch(
  () => route.fullPath,
  () => {
    renderFailed.value = false;
  },
);
// The panel's content belongs to the screen it was opened on, which a
// navigation replaces; focus is not returned to a trigger that is gone.
watch(
  () => route.path,
  () => closePanel({ returnFocus: false }),
);

// The one navigation trail (D380 to D384): the screens the reader came
// through, or, with none, the screens above the current one.
const crumbs = computed(() =>
  trail.value.length > 0 ? trail.value : (currentScreen.value?.parents() ?? []),
);

// While a screen of its own replaces every other (setup, the one-time update,
// first run), no sidebar item is the current one (D498).
const currentValue = computed(() =>
  engine.setup.value.kind !== 'none' || upgradeOpen.value || firstRunOpen.value
    ? 'false'
    : 'page',
);

// Choosing a sidebar item while the first-run screen is up leaves it, as
// "Skip for now" does (D497).
function leaveFirstRun(): void {
  if (!firstRunOpen.value) return;
  firstRunClosed = true;
  firstRunOpen.value = false;
  setFirstRunDismissed();
}

// Try it opens its pane beside the screen on show and goes nowhere.
function tryItFromSidebar(): void {
  leaveFirstRun();
  openTryIt();
}

// A sidebar item starts the trail afresh (D381), also when it names the screen
// already shown, which makes no navigation.
function fromSidebar(to: RouteLocationRaw): void {
  leaveFirstRun();
  if (router.resolve(to).fullPath === route.fullPath) trail.value = [];
  else markSidebarNavigation();
}

// The bar stays at the top while the screen scrolls, unless it would take more
// than a quarter of the window (D383). Its height is the page's scroll padding,
// so whatever a link or focus scrolls into view stops clear of it (D384).
const main = ref<HTMLElement | null>(null);
const bar = ref<HTMLElement | null>(null);
const sticky = ref(true);
let barObserver: ResizeObserver | null = null;
// The height goes in a stylesheet of its own, not a style attribute, so the
// page holds no inline style.
const barSheet =
  typeof CSSStyleSheet === 'undefined' ||
  document.adoptedStyleSheets === undefined
    ? null
    : new CSSStyleSheet();
if (barSheet !== null)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, barSheet];

function measureBar(): void {
  const height = bar.value?.getBoundingClientRect().height ?? 0;
  // Beside the Try it steps of a narrow window the screen scrolls by itself and
  // is lower than the window; anywhere else it is at least as high.
  const room = Math.min(
    window.innerHeight,
    main.value?.clientHeight || window.innerHeight,
  );
  sticky.value = height <= room / 4;
  barSheet?.replaceSync(
    `:root { --trail-block-size: ${sticky.value ? height : 0}px; }`,
  );
}
onMounted(() => {
  setTrailBarMeasure(measureBar);
  measureBar();
  window.addEventListener('resize', measureBar);
  if (bar.value !== null && typeof ResizeObserver !== 'undefined') {
    barObserver = new ResizeObserver(measureBar);
    barObserver.observe(bar.value);
  }
});
onBeforeUnmount(() => {
  setTrailBarMeasure(() => {});
  window.removeEventListener('resize', measureBar);
  barObserver?.disconnect();
});

// After a crumb is used, focus moves to the screen's main heading once it
// shows; a guide keeps its own focus rule (D369, D384).
let headingWatch: MutationObserver | null = null;
function focusMainHeading(main: HTMLElement): void {
  headingWatch?.disconnect();
  const focus = (): boolean => {
    const heading = main.querySelector<HTMLElement>('h1');
    if (heading === null) return false;
    if (!heading.hasAttribute('tabindex'))
      heading.setAttribute('tabindex', '-1');
    // The screen is at its top already (D646).
    heading.focus({ preventScroll: true });
    return true;
  };
  if (focus() || typeof MutationObserver === 'undefined') return;
  const watcher = new MutationObserver(() => {
    if (focus()) watcher.disconnect();
  });
  watcher.observe(main, { childList: true, subtree: true });
  headingWatch = watcher;
  window.setTimeout(() => watcher.disconnect(), 10_000);
}
// A screen opens at its top, wherever the screen before it was scrolled to; a
// guide then goes to the section its address names (D646).
watch(
  () => route.path,
  () => {
    scrollToTop();
    if (
      !takeCrumbNavigation() ||
      route.name === 'help-document' ||
      route.name === 'help-desktop-guide'
    )
      return;
    if (main.value !== null) focusMainHeading(main.value);
  },
  { flush: 'post' },
);
onBeforeUnmount(() => headingWatch?.disconnect());
</script>

<template>
  <div class="shell">
    <header class="sidebar">
      <p class="product">{{ t('app.name') }}</p>
      <nav :aria-label="t('nav.label')">
        <ul>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'getting-started' }"
              @click="fromSidebar({ name: 'getting-started' })"
              >{{ t('nav.gettingStarted') }}</RouterLink
            >
          </li>
          <li v-if="engine.workspace.active.value === 'sample'">
            <button
              type="button"
              class="nav-action"
              :aria-controls="tryItPaneId"
              :aria-expanded="tryItDocked"
              @click="tryItFromSidebar()"
            >
              {{ t('nav.tryIt') }}
            </button>
          </li>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'overview' }"
              @click="fromSidebar({ name: 'overview' })"
              >{{ t('nav.overview') }}</RouterLink
            >
          </li>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'analyze' }"
              @click="fromSidebar({ name: 'analyze' })"
              >{{ t('nav.analyze') }}</RouterLink
            >
          </li>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'watchlists' }"
              @click="fromSidebar({ name: 'watchlists' })"
              >{{ t('nav.watchlists') }}</RouterLink
            >
          </li>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'refreshes' }"
              @click="fromSidebar({ name: 'refreshes' })"
              >{{ t('nav.refreshes') }}</RouterLink
            >
            <RefreshMarker />
          </li>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'runs' }"
              @click="fromSidebar({ name: 'runs' })"
              >{{ t('nav.runs') }}</RouterLink
            >
          </li>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'help' }"
              @click="fromSidebar({ name: 'help' })"
              >{{ t('nav.help') }}</RouterLink
            >
          </li>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'about' }"
              @click="fromSidebar({ name: 'about' })"
              >{{ t('nav.about') }}</RouterLink
            >
          </li>
          <li>
            <RouterLink
              :aria-current-value="currentValue"
              :to="{ name: 'settings' }"
              @click="fromSidebar({ name: 'settings' })"
              >{{ t('nav.settings') }}</RouterLink
            >
          </li>
        </ul>
      </nav>
      <div class="preferences">
        <PreviewSwitch />
      </div>
    </header>
    <TryItPane
      v-if="engine.setup.value.kind === 'none' && !upgradeOpen && !firstRunOpen"
    />
    <main ref="main" class="content">
      <div ref="bar" class="trail-bar" :class="{ sticky }">
        <WorkspaceBanner />
        <AppBreadcrumb :crumbs="crumbs" />
      </div>
      <EngineSetup v-if="engine.setup.value.kind !== 'none'" />
      <EngineStopped v-else-if="engine.state.value.kind === 'stopped'" />
      <DataUpgrade v-else-if="upgradeOpen" @done="finishUpgrade()" />
      <FirstRun v-else-if="firstRunOpen" @done="finishFirstRun($event)" />
      <div v-else-if="renderFailed" role="alert" class="failure">
        <p>{{ t('state.renderFailed') }}</p>
      </div>
      <p
        v-else-if="
          engine.state.value.kind === 'ready' && !engine.database.checked.value
        "
        role="status"
      >
        {{ t('common.loading') }}
      </p>
      <template v-else>
        <LearnMoreLink />
        <RouterView v-slot="{ Component, route: shown }">
          <!-- A screen opened with another parameter is a new screen. -->
          <component :is="Component" :key="shown.path" />
        </RouterView>
      </template>
    </main>
    <DetailsPanel />
    <ConfirmDialog
      v-if="closeAsked"
      :title="t('close.title')"
      :confirm-label="t('close.closeAnyway')"
      :pending-label="t('close.closeAnyway')"
      :pending="false"
      :error="null"
      :opener="null"
      @confirm="engine.platform.closeWindow()"
      @cancel="closeAsked = false"
      @retry="engine.platform.closeWindow()"
    />
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  min-block-size: 100vh;
}

/* The sidebar stays in place while the content scrolls, and scrolls by itself
   when the window is shorter than it (D379). */
.sidebar {
  align-self: flex-start;
  block-size: calc(100vh - 2 * var(--space-4));
  display: flex;
  flex-direction: column;
  border-inline-end: var(--border-width) solid var(--color-border);
  flex: 0 0 var(--sidebar-size);
  inset-block-start: 0;
  overflow-y: auto;
  padding: var(--space-4) var(--space-3);
  position: sticky;
}

.product {
  font-size: var(--font-size-large);
  font-weight: var(--font-weight-medium);
  margin-block: 0 var(--space-6);
}

.preferences {
  border-block-start: var(--border-width) solid var(--color-border);
  margin-block-start: auto;
  padding-block-start: var(--space-3);
}

.sidebar ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sidebar li {
  margin-block-end: var(--space-1);
}

.sidebar a,
.sidebar .nav-action {
  border: var(--border-width) solid transparent;
  border-radius: var(--radius-control);
  color: var(--color-text-secondary);
  display: block;
  padding: var(--space-1) var(--space-2);
  text-decoration-line: none;
}

.sidebar a:hover,
.sidebar a:focus-visible {
  text-decoration-line: none;
}

.sidebar .nav-action {
  background: none;
  inline-size: 100%;
  text-align: start;
}

.sidebar a[aria-current='page'] {
  background: var(--color-surface-raised);
  color: var(--color-text);
}

.failure {
  background: var(--color-surface-raised);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-control);
  padding: var(--space-3) var(--space-4);
}

.content {
  flex: 1;
  min-inline-size: 0;
  padding: var(--space-4) var(--space-6);
}

/* With the Try it steps below it (TryItPane), the screen ends above them and
   scrolls by itself, so the two scroll bars are one above the other (D648). */
@media (max-width: 60rem) {
  .try-it-pane + .content {
    block-size: 65vh;
    box-sizing: border-box;
    overflow-y: auto;
  }
}

/* Above the comparison's sticky column (1), below the details panel (10) and
   the preview popup (20). */
.trail-bar {
  background: var(--color-surface);
}

.trail-bar:not(:empty) {
  padding-block: var(--space-2);
}

.trail-bar.sticky {
  inset-block-start: 0;
  position: sticky;
  z-index: 5;
}
</style>

<style>
/* What a link or focus scrolls into view stops below the sticky trail (D384). */
html,
main {
  scroll-padding-block-start: var(--trail-block-size, 0);
}
</style>
