<script setup lang="ts">
/* global Event, HTMLElement, HTMLInputElement, navigator, setTimeout -- DOM types and the clipboard; src/ configures no browser globals */
import { computed, onMounted, ref } from 'vue';
import {
  grantableScopes,
  scopesAfterChange,
  type ClientDocument,
  type EngineCareState,
  type GrantableScope,
} from '../api/engineCare.ts';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import { formatInstant } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import OutcomePill from './OutcomePill.vue';
import PanelSection from './PanelSection.vue';
import TableScroll from './TableScroll.vue';
import TermName from './TermName.vue';

// The Engine panel in Settings (D536 to D539, D556, D578 to D589): the
// engine's status, the start at login, the diagnostic report, Restart and
// Stop, and the applications connected to the engine. The engine's own
// service commands and API do the work; the panel only asks and shows.
const { t, plural, locale } = useMessages();
const engine = useEngine();
function careOf(): EngineCareState {
  if (engine.care === null)
    throw new Error('The Engine panel needs the care of the engine.');
  return engine.care;
}
const care = careOf();
const { status, clients, care: shell } = care;

const loadFailure = ref<unknown>(null);
const login = useAction();
const report = useAction();
const stopping = useAction();
const asked = useAction();
const reportPath = ref<string | null>(null);
const revealFailure = ref<unknown>(null);
const mode = ref<
  'restart-busy' | 'stop-busy' | 'remove' | 'permissions' | null
>(null);
const target = ref<ClientDocument | null>(null);
const opener = ref<HTMLElement | null>(null);
const chosen = ref<GrantableScope[]>([]);
const names = ref<Record<string, string>>({});
const copied = ref(false);
const checking = ref(false);
const checkedAt = ref<string | null>(null);
// A check shows at least this long, so the person sees that it happened.
const minimumCheck = 400;

async function load(): Promise<void> {
  loadFailure.value = null;
  try {
    await care.load();
    checkedAt.value = new Date().toISOString();
  } catch (error) {
    loadFailure.value = error;
  }
}

// Check again: reads everything again and says when it did (D536).
async function check(): Promise<void> {
  if (checking.value) return;
  checking.value = true;
  await Promise.all([
    load(),
    new Promise((resolve) => setTimeout(resolve, minimumCheck)),
  ]);
  checking.value = false;
}
onMounted(() => {
  void load();
  for (const scope of grantableScopes)
    void engine.terms
      .term('Scope', scope)
      .then((resolved) => {
        names.value = { ...names.value, [scope]: resolved.text };
      })
      .catch(() => {});
});

const instant = (value: string) => formatInstant(locale.value, value);
const waiting = computed(() => status.value?.queued_refresh_ids.length ?? 0);
const heldHidden = computed(() =>
  (target.value?.scopes ?? []).filter(
    (scope) => scope === 'admin' || scope === 'engine_admin',
  ),
);

async function setLoginStart(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  await login.run(() => care.setLoginStart(input.checked));
}

async function makeReport(): Promise<void> {
  revealFailure.value = null;
  const result = await report.run(() => care.makeReport());
  if (result?.ok === true) reportPath.value = result.value;
}

async function reveal(): Promise<void> {
  revealFailure.value = null;
  if (reportPath.value === null) return;
  try {
    await care.reveal(reportPath.value);
  } catch (error) {
    revealFailure.value = error;
  }
}

async function copyRequest(id: string): Promise<void> {
  await navigator.clipboard.writeText(id);
  copied.value = true;
}

// Restart and Stop first ask for a stop that waits for no refresh. Only when
// the engine says that a refresh runs or waits does the person decide (D583).
async function act(event: Event, kind: 'restart' | 'stop'): Promise<void> {
  opener.value = event.currentTarget as HTMLElement;
  const result = await stopping.run(() =>
    kind === 'restart' ? care.restart(true) : care.stop(true),
  );
  if (result?.ok === true && result.value === 'busy') {
    asked.clear();
    mode.value = kind === 'restart' ? 'restart-busy' : 'stop-busy';
    return;
  }
  if (result?.ok === true && kind === 'restart') await load();
}

function ask(
  event: Event,
  next: 'remove' | 'permissions',
  client: ClientDocument,
): void {
  opener.value = event.currentTarget as HTMLElement;
  asked.clear();
  target.value = client;
  chosen.value = grantableScopes.filter((scope) =>
    client.scopes.includes(scope),
  );
  mode.value = next;
}

function close(): void {
  mode.value = null;
  target.value = null;
}

async function confirm(): Promise<void> {
  const client = target.value;
  if (mode.value === 'restart-busy' || mode.value === 'stop-busy') {
    const restart = mode.value === 'restart-busy';
    const result = await asked.run(() =>
      restart ? care.restart(false) : care.stop(false),
    );
    if (result?.ok !== true) return;
    close();
    if (restart) await load();
    return;
  }
  if (client === null) return;
  const result = await asked.run(() =>
    mode.value === 'remove'
      ? care.removeClient(client.client_id)
      : care.changeScopes(
          client.client_id,
          scopesAfterChange(client.scopes, chosen.value),
        ),
  );
  if (result?.ok === true) close();
}

const dialogTitle = computed(() => {
  const name = target.value?.name ?? '';
  if (mode.value === 'restart-busy') return t('engineCare.restartBusy.title');
  if (mode.value === 'stop-busy') return t('engineCare.stopBusy.title');
  if (mode.value === 'remove') return t('engineCare.remove.title', { name });
  return t('engineCare.permissions.title', { name });
});
const confirmLabel = computed(() => {
  if (mode.value === 'restart-busy') return t('engineCare.restartBusy.confirm');
  if (mode.value === 'stop-busy') return t('engineCare.stopBusy.confirm');
  if (mode.value === 'remove') return t('engineCare.remove.confirm');
  return t('engineCare.permissions.confirm');
});
const pendingLabel = computed(() =>
  mode.value === 'remove'
    ? t('engineCare.remove.pending')
    : mode.value === 'permissions'
      ? t('engineCare.permissions.pending')
      : t('engineCare.working'),
);
</script>

<template>
  <PanelSection heading-id="engine-heading">
    <template #title>{{ t('engineCare.heading') }}</template>
    <ActionFailure
      v-if="loadFailure !== null"
      :error="loadFailure"
      @retry="load()"
    />
    <p v-else-if="status === null || shell === null || clients === null">
      {{ t('common.loading') }}
    </p>
    <template v-else>
      <dl class="facts">
        <dt>{{ t('engineCare.version') }}</dt>
        <dd>{{ status.engine_version }}</dd>
        <dt>{{ t('engineCare.since') }}</dt>
        <dd>{{ instant(status.started_at) }}</dd>
        <dt>{{ t('engineCare.refresh') }}</dt>
        <dd>
          {{
            status.running_refresh_id === null
              ? t('engineCare.refreshNone')
              : t('engineCare.refreshRunning')
          }}
          {{ waiting > 0 ? plural('engineCare.refreshWaiting', waiting) : '' }}
        </dd>
        <dt>{{ t('engineCare.next') }}</dt>
        <dd>
          {{
            status.next_scheduled_run === null
              ? t('engineCare.nextNone')
              : instant(status.next_scheduled_run)
          }}
        </dd>
        <dt>{{ t('engineCare.error') }}</dt>
        <dd v-if="status.latest_error === null">
          {{ t('engineCare.errorNone') }}
        </dd>
        <dd v-else>
          <TermName
            code-set="FailureReasonCode"
            :code="status.latest_error.reason_code"
          />
          · {{ instant(status.latest_error.occurred_at) }} ·
          {{
            t('engineCare.requestId', { id: status.latest_error.request_id })
          }}
          <button
            type="button"
            @click="copyRequest(status.latest_error.request_id)"
          >
            {{ copied ? t('engineCare.copied') : t('engineCare.copy') }}
          </button>
        </dd>
      </dl>
      <div class="actions">
        <button
          type="button"
          :aria-disabled="checking ? 'true' : 'false'"
          @click="check()"
        >
          {{
            checking ? t('engineCare.checking') : t('engineSetup.checkAgain')
          }}
        </button>
        <span v-if="checkedAt !== null" class="note">{{
          t('engineCare.checkedAt', { time: instant(checkedAt) })
        }}</span>
      </div>
      <label class="check">
        <input
          type="checkbox"
          :checked="shell.loginStart"
          :aria-disabled="login.pending.value ? 'true' : 'false'"
          @change="setLoginStart($event)"
        />
        {{ t('engineCare.loginStart') }}
      </label>
      <ActionFailure
        v-if="login.failure.value !== null"
        :error="login.failure.value"
      />
      <div class="actions">
        <button
          type="button"
          :aria-disabled="stopping.pending.value ? 'true' : 'false'"
          @click="act($event, 'restart')"
        >
          {{
            stopping.pending.value
              ? t('engineCare.working')
              : t('engineCare.restart')
          }}
        </button>
        <button
          type="button"
          :aria-disabled="stopping.pending.value ? 'true' : 'false'"
          @click="act($event, 'stop')"
        >
          {{
            stopping.pending.value
              ? t('engineCare.working')
              : t('engineCare.stop')
          }}
        </button>
      </div>
      <ActionFailure
        v-if="stopping.failure.value !== null"
        :error="stopping.failure.value"
      />
      <h3>{{ t('engineCare.reportHeading') }}</h3>
      <p v-if="reportPath !== null">
        {{ t('engineCare.reportSaved', { path: reportPath }) }}
      </p>
      <div class="actions">
        <button
          type="button"
          :aria-disabled="report.pending.value ? 'true' : 'false'"
          @click="makeReport()"
        >
          {{
            report.pending.value
              ? t('engineCare.reporting')
              : t('engineCare.report')
          }}
        </button>
        <button v-if="reportPath !== null" type="button" @click="reveal()">
          {{ t('engineCare.reveal') }}
        </button>
      </div>
      <ActionFailure
        v-if="report.failure.value !== null"
        :error="report.failure.value"
        @retry="makeReport()"
      />
      <ActionFailure v-if="revealFailure !== null" :error="revealFailure" />
      <h3>{{ t('engineCare.clientsHeading') }}</h3>
      <TableScroll>
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('engineCare.columns.name') }}</th>
              <th scope="col">{{ t('engineCare.columns.added') }}</th>
              <th scope="col">{{ t('engineCare.columns.permissions') }}</th>
              <th scope="col">{{ t('engineCare.columns.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="client in clients" :key="client.client_id">
              <th scope="row">{{ client.name }}</th>
              <td>{{ instant(client.created_at) }}</td>
              <td>
                <span class="scopes">
                  <OutcomePill
                    v-for="scope in client.scopes"
                    :key="scope"
                    code-set="Scope"
                    :code="scope"
                    tone="neutral"
                  />
                </span>
              </td>
              <td>
                <template v-if="client.client_id === shell.clientId">{{
                  t('engineCare.thisApp')
                }}</template>
                <span v-else class="actions">
                  <button
                    type="button"
                    @click="ask($event, 'permissions', client)"
                  >
                    {{ t('engineCare.permissions.button') }}
                  </button>
                  <button type="button" @click="ask($event, 'remove', client)">
                    {{ t('engineCare.remove.button') }}
                  </button>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </TableScroll>
    </template>
    <ConfirmDialog
      v-if="mode !== null"
      :title="dialogTitle"
      :confirm-label="confirmLabel"
      :pending-label="pendingLabel"
      :pending="asked.pending.value"
      :error="asked.failure.value"
      :opener="opener"
      @confirm="confirm()"
      @cancel="close()"
      @retry="confirm()"
    >
      <p v-if="mode === 'restart-busy'">
        {{ t('engineCare.restartBusy.body') }}
      </p>
      <template v-else-if="mode === 'stop-busy'">
        <p>{{ t('engineCare.stopBusy.body') }}</p>
        <p>{{ t('engineCare.stopBusy.scheduled') }}</p>
      </template>
      <p v-else-if="mode === 'remove'">
        {{ t('engineCare.remove.body', { name: target?.name ?? '' }) }}
      </p>
      <template v-else>
        <label v-for="scope in grantableScopes" :key="scope" class="check">
          <input
            v-model="chosen"
            type="checkbox"
            :value="scope"
            :disabled="scope === 'read'"
            :checked="scope === 'read' ? true : undefined"
          />
          {{ names[scope] ?? scope }}
        </label>
        <p v-if="heldHidden.length > 0">
          {{ t('engineCare.permissions.kept') }}
          <!-- Plain names: a dialog is modal, so a term's panel behind it could not be used. -->
          <TermName
            v-for="scope in heldHidden"
            :key="scope"
            code-set="Scope"
            :code="scope"
            plain
          />
        </p>
      </template>
    </ConfirmDialog>
  </PanelSection>
</template>

<style scoped>
.facts {
  display: grid;
  gap: var(--space-1) var(--space-4);
  grid-template-columns: max-content 1fr;
  margin: 0 0 var(--space-3);
}

.facts dt {
  font-weight: var(--font-weight-medium);
}

.facts dd {
  margin: 0;
}

.check {
  align-items: baseline;
  display: flex;
  gap: var(--space-2);
  margin-block: var(--space-3);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
  margin-block: var(--space-2);
}

.note {
  color: var(--color-text-secondary);
}

.scopes {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
