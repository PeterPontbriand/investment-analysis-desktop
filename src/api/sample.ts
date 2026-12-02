import {
  computed,
  ref,
  shallowRef,
  type ComputedRef,
  type Ref,
  type ShallowRef,
} from 'vue';
import type { ApiClient } from './client.ts';
import type { components } from './schema.ts';

export type SampleDocument = components['schemas']['SampleDocument'];
export type SampleState = components['schemas']['SampleStateName'];

// How often a running build is read (D458).
export const sampleFollowInterval = 1000;

export type Sample = {
  // The pristine sample's document, as last read; null until read.
  document: ShallowRef<SampleDocument | null>;
  state: ComputedRef<SampleState | null>;
  // True while a build is being followed here.
  following: Ref<boolean>;
  // The failure of the last read while following, if any.
  followFailure: ShallowRef<unknown>;
  load(): Promise<SampleDocument>;
  // Starts building, or rebuilding, the sample and follows it to its end (D458).
  build(): Promise<SampleDocument>;
  // Follows a build the engine already runs; does nothing when none runs.
  follow(): void;
  remove(): Promise<SampleDocument>;
};

// The sample workspace's pristine sample, which the engine builds and owns
// (D332). The application asks for a build, reads its progress and removes it;
// it never builds, copies or deletes a database itself.
export function createSample(client: () => Promise<ApiClient>): Sample {
  const document = shallowRef<SampleDocument | null>(null);
  const following = ref(false);
  const followFailure = shallowRef<unknown>(null);

  async function load(): Promise<SampleDocument> {
    const api = await client();
    const result = await api.get('/v1/sample');
    document.value = result.data;
    return result.data;
  }

  function follow(): void {
    if (following.value) return;
    if (document.value?.state !== 'building') return;
    following.value = true;
    followFailure.value = null;
    const step = async (): Promise<void> => {
      try {
        const read = await load();
        if (read.state !== 'building') {
          following.value = false;
          return;
        }
      } catch (error) {
        followFailure.value = error;
        following.value = false;
        return;
      }
      setTimeout(() => void step(), sampleFollowInterval);
    };
    setTimeout(() => void step(), sampleFollowInterval);
  }

  return {
    document,
    state: computed(() => document.value?.state ?? null),
    following,
    followFailure,
    load,
    async build() {
      const api = await client();
      const result = await api.post('/v1/sample');
      document.value = result.data;
      follow();
      return result.data;
    },
    follow,
    async remove() {
      const api = await client();
      const result = await api.delete('/v1/sample');
      document.value = result.data;
      return result.data;
    },
  };
}
