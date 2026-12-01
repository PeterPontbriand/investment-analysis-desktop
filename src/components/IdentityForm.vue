<script setup lang="ts">
/* global HTMLInputElement -- DOM types; src/ configures no browser globals */
import { computed, nextTick, ref, useId, watch } from 'vue';
import { ApiError } from '../api/client.ts';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import TermTrigger from './TermTrigger.vue';

// The SEC identity's field, shared by the first-run screen and Settings
// (D450, D453). It sends the text once and then shows what the engine
// stored, so a typo is caught from the stored value, not the typed one
// (D451). The application keeps no copy (D452): the text lives in the field
// and in the engine's answer.
const props = defineProps<{ initial: string; saveLabel: string }>();
const emit = defineEmits<{ saved: [identity: string] }>();

const { t } = useMessages();
const engine = useEngine();
const action = useAction();
const text = ref(props.initial);
const blank = ref(false);
const input = ref<HTMLInputElement | null>(null);
const inputId = useId();
const messageId = useId();

// The stored value as the engine last returned it, shown read-only after a
// save until the person chooses to edit it.
const stored = ref<string | null>(null);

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
  if (text.value.trim() === '') {
    blank.value = true;
    return;
  }
  blank.value = false;
  const attempt = text.value;
  const result = await action.run(() => engine.secIdentity.save(attempt));
  if (result?.ok !== true) return;
  stored.value = result.value.identity ?? attempt.trim();
  emit('saved', stored.value);
}

async function edit(): Promise<void> {
  text.value = stored.value ?? text.value;
  stored.value = null;
  await nextTick();
  input.value?.focus();
}

watch(hasError, async (shown) => {
  if (!shown) return;
  await nextTick();
  input.value?.focus();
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
        <label :for="inputId">{{ t('identity.label') }}</label>
        <input
          :id="inputId"
          ref="input"
          v-model="text"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          :spellcheck="false"
          maxlength="200"
          :aria-invalid="hasError ? 'true' : undefined"
          :aria-describedby="hasError ? messageId : 'identity-example'"
          @input="blank = false"
        />
        <button
          type="submit"
          class="primary"
          :aria-disabled="action.pending.value ? 'true' : 'false'"
        >
          {{ action.pending.value ? t('identity.saving') : saveLabel }}
        </button>
        <p id="identity-example" class="example">{{ t('identity.example') }}</p>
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
      <p>{{ t('identity.savedAs', { identity: stored }) }}</p>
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

input {
  flex: 1 1 20rem;
  max-inline-size: 32rem;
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
