<script setup lang="ts">
/* global HTMLInputElement -- DOM types; src/ configures no browser globals */
import { computed, nextTick, ref, useId, watch } from 'vue';
import { ApiError } from '../api/client.ts';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import TermTrigger from './TermTrigger.vue';

// The SEC identity's fields, shared by the first-run screen and Settings
// (D450, D453, D516): the name and the email of the engine's user. It sends the
// text once and then shows what the engine stored, so a typo is caught from the
// stored value, not the typed one (D451). The application keeps no copy (D452):
// the text lives in the fields and in the engine's answer.
const props = defineProps<{
  initialName: string;
  initialEmail: string;
  saveLabel: string;
}>();
const emit = defineEmits<{ saved: [identity: string] }>();

const { t } = useMessages();
const engine = useEngine();
const action = useAction();
const name = ref(props.initialName);
const email = ref(props.initialEmail);
const blank = ref(false);
const nameInput = ref<HTMLInputElement | null>(null);
const emailInput = ref<HTMLInputElement | null>(null);
const nameId = useId();
const emailId = useId();
const messageId = useId();

// The stored values as the engine last returned them, shown read-only after a
// save until the person chooses to edit them.
const stored = ref<{ name: string; email: string } | null>(null);

// A value the engine refuses has its own message, which never holds the value.
const refusal = computed(() => {
  const error = action.failure.value;
  return error instanceof ApiError &&
    error.reasonCode === 'invalid_parameter' &&
    error.reason
    ? { text: error.reason, lang: error.contentLanguage }
    : null;
});
const hasError = computed(() => blank.value || action.failure.value !== null);

async function save(): Promise<void> {
  if (action.pending.value) return;
  if (name.value.trim() === '' || email.value.trim() === '') {
    blank.value = true;
    return;
  }
  blank.value = false;
  const attemptName = name.value;
  const attemptEmail = email.value;
  const result = await action.run(() =>
    engine.secIdentity.save(attemptName, attemptEmail),
  );
  if (result?.ok !== true) return;
  stored.value = {
    name: result.value.name ?? attemptName.trim(),
    email: result.value.email ?? attemptEmail.trim(),
  };
  emit('saved', `${stored.value.name} ${stored.value.email}`);
}

// Cancel puts the fields back as they were when the form opened.
function cancel(): void {
  name.value = props.initialName;
  email.value = props.initialEmail;
  blank.value = false;
  action.clear();
}

async function edit(): Promise<void> {
  name.value = stored.value?.name ?? name.value;
  email.value = stored.value?.email ?? email.value;
  stored.value = null;
  await nextTick();
  nameInput.value?.focus();
}

watch(hasError, async (shown) => {
  if (!shown) return;
  await nextTick();
  (name.value.trim() === '' ? nameInput : emailInput).value?.focus();
});
</script>

<template>
  <div class="identity-form">
    <p>
      <i18n-t keypath="identity.intro" scope="global" tag="span">
        <template #identity>
          <TermTrigger term-id="sec-identity" :name="t('identity.term')">{{
            t('identity.term')
          }}</TermTrigger>
        </template>
      </i18n-t>
    </p>
    <template v-if="stored === null">
      <form novalidate @submit.prevent="save()">
        <label :for="nameId">{{ t('identity.nameLabel') }}</label>
        <input
          :id="nameId"
          ref="nameInput"
          v-model="name"
          type="text"
          autocomplete="name"
          :spellcheck="false"
          maxlength="100"
          :aria-invalid="hasError ? 'true' : undefined"
          :aria-describedby="hasError ? messageId : undefined"
          @input="blank = false"
        />
        <label :for="emailId">{{ t('identity.emailLabel') }}</label>
        <input
          :id="emailId"
          ref="emailInput"
          v-model="email"
          type="text"
          inputmode="email"
          autocomplete="email"
          autocapitalize="off"
          :spellcheck="false"
          maxlength="100"
          :aria-invalid="hasError ? 'true' : undefined"
          :aria-describedby="hasError ? messageId : 'identity-example'"
          @input="blank = false"
        />
        <p id="identity-example" class="example">{{ t('identity.example') }}</p>
        <div class="actions">
          <button
            type="submit"
            class="primary"
            :aria-disabled="action.pending.value ? 'true' : 'false'"
          >
            {{ action.pending.value ? t('identity.saving') : saveLabel }}
          </button>
          <button type="button" @click="cancel()">
            {{ t('actions.cancel') }}
          </button>
        </div>
        <p v-if="blank" :id="messageId" class="field-message" role="alert">
          {{ t('identity.required') }}
        </p>
        <p
          v-else-if="refusal !== null"
          :id="messageId"
          class="field-message"
          role="alert"
          :lang="refusal.lang ?? undefined"
        >
          {{ refusal.text }}
        </p>
        <ActionFailure
          v-else-if="action.failure.value !== null"
          :id="messageId"
          class="field-message"
          :error="action.failure.value"
          @retry="save()"
        />
      </form>
    </template>
    <div v-else role="status">
      <p>
        {{ t('identity.savedAs', { name: stored.name, email: stored.email }) }}
      </p>
      <p>{{ t('identity.check') }}</p>
      <button type="button" @click="edit()">{{ t('identity.edit') }}</button>
    </div>
  </div>
</template>

<style scoped>
form {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-block: var(--space-3);
}

label {
  flex-basis: 100%;
}

input {
  flex: 1 1 20rem;
  max-inline-size: 32rem;
}

.actions {
  display: flex;
  flex-basis: 100%;
  gap: var(--space-2);
  justify-content: flex-end;
}

.example {
  color: var(--color-text-secondary);
  flex-basis: 100%;
  font-size: var(--font-size-small);
  margin: 0;
}

.field-message {
  color: var(--color-negative);
  flex-basis: 100%;
  margin: 0;
}
</style>
